# Module 2: Authentication & External APIs

This document contains a comprehensive deep-dive into the authentication mechanisms, OAuth 2.0 flows, and external API integrations (Gmail API) used in the DevMail project.

---

### Section 1: OAuth 2.0 Flow

**Q1: Walk me through the OAuth 2.0 flow when a user connects their Gmail account to DevMail. What exactly is happening from the moment they click "Sign in with Google"?**
**Answer:**
1. **Authorization Request:** When the user clicks sign in, the application redirects them to Google's OAuth 2.0 server. We pass along our `Client ID`, requested `Scopes` (e.g., read/write email access), and a `Redirect URI`.
2. **User Consent:** The user logs into Google and sees a consent screen outlining the permissions DevMail is asking for.
3. **Authorization Code:** Once the user grants permission, Google redirects them back to our specified `Redirect URI` with a temporary, short-lived `Authorization Code` in the URL query parameters.
4. **Token Exchange:** On our server backend, NextAuth intercepts this code and makes a secure, server-to-server POST request to Google, sending the `Authorization Code`, `Client ID`, and `Client Secret`.
5. **Access and Refresh Tokens:** Google validates the code and secret. If valid, it responds with an `Access Token` (short-lived, usually lasts 1 hour) and a `Refresh Token` (long-lived, used to get new access tokens). We store these tokens securely in our Postgres database against the user's `AuthAccount`.

**Q2: What is the difference between an Access Token and a Refresh Token, and why do we need both?**
**Answer:**
An **Access Token** is like a temporary hotel key card. It proves to the Gmail API that we are authorized to read or send emails on behalf of the user. However, for security reasons, it expires very quickly (e.g., after 1 hour). If it's intercepted by an attacker, the window of vulnerability is small.
A **Refresh Token** is like the master key kept at the front desk. It is stored securely in our database and never sent with every API request. When the access token expires, our server uses the refresh token to ask Google for a *new* access token without requiring the user to sign in again.

**Q3: How exactly do you handle silent token refreshes when the Access Token expires in the background (e.g., during a background email sync)?**
**Answer:**
In my `GmailAccount` class, I instantiate the `google.auth.OAuth2` client and set the stored access and refresh tokens using `oauth2Client.setCredentials()`. 
Crucially, I attach an event listener using `oauth2Client.on('tokens', async (tokens) => { ... })`. 
When I make a request to the Gmail API using this client, the Google SDK automatically checks if the access token is expired. If it is, the SDK uses the refresh token to fetch a new access token under the hood. When it receives the new token, my `tokens` event listener is triggered. Inside that listener, I catch the new `access_token` (and potentially a new `refresh_token`), and run a Prisma `update` query to save them to the `Account` table in the database. This ensures the database always has valid tokens for the next sync.

---

### Section 2: Auth.js (NextAuth) Integration

**Q4: You're using NextAuth (Auth.js) combined with `@auth/prisma-adapter`. Explain how NextAuth interacts with your database.**
**Answer:**
Normally, NextAuth can operate using just encrypted JWTs in cookies (stateless). However, because DevMail needs persistent access to the Gmail API for background syncing, we need to store the OAuth tokens permanently. 
By plugging the Prisma adapter into NextAuth, we tell it to store the session state and OAuth tokens directly in Postgres. 
When a user logs in, NextAuth automatically populates three main tables in my Prisma schema:
1. `User`: Stores the basic profile (Name, Email, Image).
2. `AuthAccount` / `Account`: Stores the OAuth provider details (Google), the `providerAccountId`, and crucially, the `access_token` and `refresh_token`.
3. `Session`: Stores the session token to keep the user logged in across page reloads.

**Q5: If an attacker gained access to your Postgres database, what is the risk regarding authentication, and how is it mitigated?**
**Answer:**
The primary risk is that the attacker would gain access to the `access_token` and `refresh_token` stored in the `Account` table, theoretically allowing them to access the users' Gmail accounts.
To mitigate this in production, environment variables like `NEXTAUTH_SECRET` are used to encrypt session tokens. Additionally, the tokens in the database should ideally be encrypted at rest. If a breach was detected, I would immediately go to the Google Cloud Console and revoke the OAuth app's credentials, which would instantly invalidate all leaked refresh and access tokens across the entire platform.

---

### Section 3: Gmail API Deep Dive

**Q6: Explain your logic for fetching emails. How do you decide what to fetch, and what endpoints do you hit?**
**Answer:**
I use a two-step process in the `syncEmails` method:
1. First, I call `gmail.users.messages.list({ userId: 'me', maxResults: 10, q: 'newer_than:2d' })`. This endpoint only returns a list of lightweight `message.id` strings. It does not return the email content. I filter this using the `q` parameter to only fetch recent emails (e.g., from the last 2 days) to avoid pulling the user's entire historical inbox during a standard delta sync.
2. Next, I iterate over those message IDs and call `gmail.users.messages.get({ id: message.id, format: 'full' })` for each one. This returns the complete payload, including headers, parts, and base64 encoded bodies.

**Q7: Emails can contain plain text, HTML, and attachments. This is known as a Multipart MIME structure. Walk me through your custom parser (`getEmailBody`) and how you extract the right content.**
**Answer:**
The Gmail API returns a nested tree structure for email parts depending on how the email was composed. 
In my `getEmailBody` parser:
1. I first check if it's a simple, single-part email where `payload.body.data` exists. If so, I decode it from base64.
2. If it's a complex email, it will have a `payload.parts` array. 
3. I iterate through the parts looking specifically for `mimeType === 'text/html'`. I prioritize HTML because it preserves structure (links, lists), which I later convert to Markdown using `turndown`.
4. If no `text/html` part is found, I do a fallback loop searching for `text/plain`. 
5. All valid data strings are decoded from base64 into a readable UTF-8 string before being saved to the database.

**Q8: How do you handle sending an email via the API? Why couldn't you just pass a JSON object with `{to: "...", body: "..."}`?**
**Answer:**
The Gmail API's `messages.send` endpoint requires the entire email to be formatted as an RFC 2822 compliant, base64url-encoded string. You can't just pass simple JSON.
In my `sendEmail` method:
1. I manually construct the raw email string by assembling the headers line-by-line: `From: ...`, `To: ...`, `Subject: ...`. 
2. I append important headers to maintain thread consistency, specifically `In-Reply-To` and `References`, which tell Gmail that this message belongs in a specific conversation thread.
3. I define the MIME version and Content-Type (`text/html; charset=utf-8`).
4. Finally, I append the body content, join all the lines with `\r\n` (carriage return + line feed), encode the entire string into base64, sanitize the base64 string to be URL-safe (replacing `+` with `-` and `/` with `_`), and pass that `raw` string to the API.
