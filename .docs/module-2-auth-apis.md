# Module 2: Authentication & External APIs

This document contains a comprehensive deep-dive into the authentication mechanisms, OAuth 2.0 flows, and external API integrations (Gmail API) used in the DevMail project.

---

### Section 1: OAuth 2.0 Flow

**Q1: Walk me through the OAuth 2.0 flow when a user connects their Gmail account to DevMail.**
**Answer:**
Let's follow a hypothetical user named "Alice":
* **Step 1: The Request:** Alice clicks "Sign in". We redirect her to Google's Auth server (`https://accounts.google.com/o/oauth2/v2/auth`). In the URL, we pass our `Client ID` (our public app ID, e.g., `482910...apps.googleusercontent.com`) and the specific permissions we want.
* **Step 2: User Consent:** Alice logs into Google, sees what our app wants to do, and clicks "Accept".
* **Step 3: The Code:** Google redirects Alice back to our app's callback URL (e.g., `http://localhost:3000/api/auth/callback/google`) with a temporary **Authorization Code** embedded in the URL parameters (e.g., `?code=4/0AeaYSH_...`). *Why a code instead of the token directly?* For security! If Google sent the actual Access Token in the URL, it could be stolen by malicious browser extensions or saved in browser history. This code acts as a safe, temporary ticket.
* **Step 4: The Exchange:** Behind the scenes, our Next.js backend quietly takes that temporary ticket and makes a direct, secret POST request to Google's token endpoint (`https://oauth2.googleapis.com/token`) using our `Client Secret` (our private password, e.g., `GOCSPX-abc123XYZ...`). Because this happens server-to-server, the browser never sees the actual tokens. Google verifies the code and our secret, and hands us the real prizes: an **Access Token** (e.g., `ya29.a0AfB_...`) and a **Refresh Token** (e.g., `1//0eF_...`).
* **Step 5: Storage:** We immediately save Alice's `Access Token` and `Refresh Token` securely in our Postgres database (inside the `Account` table) to use for future Gmail API calls on her behalf.

**Q2: What is the difference between an Access Token and a Refresh Token, and why do we need both in DevMail?**
**Answer:**
* **Access Token:** This token is passed in the authorization header of every request to the Gmail API. It proves we have the user's consent. For security, Google expires it quickly (typically 1 hour).
* **Refresh Token:** Because DevMail requires persistent background syncing (via `syncEmails` in `gmail-account.ts`), we cannot ask the user to sign in every hour. The Refresh Token is a long-lived credential stored securely in Postgres. When the Access Token expires, the Google API SDK uses the Refresh Token to securely request a new Access Token without user intervention.

**Q3: How exactly do you handle silent token refreshes during a background email sync in your codebase?**
**Answer:**
* **The Implementation:** In `src/lib/gmail-account.ts`, I instantiate the `google.auth.OAuth2` client and set the current credentials using `oauth2Client.setCredentials()`. 
* **The Event Listener:** I attach an event listener to the client: `oauth2Client.on('tokens', async (tokens) => { ... })`.
* **The Flow:** When I make an API call to fetch or send emails, the Google SDK automatically detects if the current Access Token is expired. If it is, the SDK handles the refresh internally using the Refresh Token. When the SDK receives the new tokens, my `tokens` event listener fires.
* **Database Update:** Inside the listener, I capture the new `access_token` and run a `db.account.update` Prisma query to overwrite the old token in the database. This ensures the database always has valid credentials for the next sync job.

---

### Section 2: Auth.js (NextAuth) Integration

**Q4: You're using NextAuth (Auth.js) combined with `@auth/prisma-adapter`. Explain how NextAuth interacts with your database.**
**Answer:**
* **The Architecture:** DevMail needs persistent access to the Gmail API, so we must store OAuth tokens in a database. I configured NextAuth to use `@auth/prisma-adapter`, which maps authentication state directly to Postgres.
* **The Schema Mapping:** When a user logs in, NextAuth automatically populates three tables defined in `schema.prisma`:
  1. `User`: Stores the basic profile (Name, Email, Image).
  2. `Account`: Stores the OAuth provider details (Google). Crucially, this holds the `access_token` and `refresh_token`. *(Note: These tokens cannot be hashed because our backend needs to read the raw string to send to Google. Hashing is a one-way irreversible process. To secure them, they would need to be symmetrically encrypted).*
  3. `Session`: Stores a unique `sessionToken` (e.g., `5f8a9b...`), the `userId`, and an expiration date. 

**Q4.5: Wait, if we have a Google Access Token, why do we need a Session at all? What is stored in it?**
**Answer:**
* **Two Different APIs:** The Google Access Token is used by our *backend* to talk to *Google* (the Gmail API). The Session is used by the *user's browser* to talk to *our backend* (DevMail).
* **The Security Flow Example:** We never send the Google Access Token to the user's browser. Let's trace the exact flow:
  1. Google gives our backend the **Access Token** (`ya29.a0AfB...`) and **Refresh Token** (`1//0eF...`).
  2. NextAuth saves these in the Postgres `Account` table, linked to the `userId` (`user_123`).
  3. To log the user into DevMail, NextAuth generates a completely separate, random string called a **Session Token** (e.g., `5f8a9b...`).
  4. NextAuth saves this `5f8a9b...` in the Postgres `Session` table, also linked to `userId` (`user_123`).
  5. Finally, NextAuth uses the `NEXTAUTH_SECRET` to cryptographically sign the Session Token and stores it in the user's browser as an HTTP-only cookie (specifically named `next-auth.session-token=5f8a9b.SignatureXYZ`).
  6. **The Result:** When the user visits `/dashboard`, their browser automatically sends the `next-auth.session-token` cookie. Our server verifies the signature, looks up `5f8a9b...` in the database, sees it belongs to `user_123`, and securely retrieves their `ya29...` Google Access Token from the database to fetch their emails.

**Q5: What does the `NEXTAUTH_SECRET` actually do? If an attacker gained access to your Postgres database, what is the risk?**
**Answer:**
* **The `NEXTAUTH_SECRET` Role:** It is a cryptographic key used to sign the Session Cookies sent to the browser so they cannot be forged.
  * *Example:* If NextAuth generates a session token `abc123`, it uses the `NEXTAUTH_SECRET` to sign it, resulting in a cookie like `abc123.SignatureXYZ`. If a user maliciously edits their browser cookie to pretend to be another user (e.g., `def456`), the signature won't match, and our server rejects the request.
* **The Database Risk:** If an attacker dumps the Postgres database, they can't forge new user sessions without the `NEXTAUTH_SECRET` environment variable. However, they *would* gain read access to the raw `access_token` and `refresh_token` stored in the `Account` table, theoretically allowing them to access users' Gmail inboxes via the Google API.
* **The Mitigation:** The primary remediation strategy is revocation. I would immediately log into the Google Cloud Console and revoke the OAuth App credentials. This action invalidates all leaked access and refresh tokens globally, cutting off the attacker's access instantly.

---

### Section 3: Gmail API Deep Dive

**Q6: Explain your logic for fetching emails. How do you decide what to fetch to optimize performance?**
**Answer:**
* **The Strategy:** In `src/lib/gmail-account.ts`, I use a two-step "metadata-first" approach in the `syncEmails` method.
* **Step 1:** I call `gmail.users.messages.list({ userId: 'me', maxResults: 10, q: 'newer_than:2d' })`. This query restricts the fetch to recent emails only, returning an array of lightweight `message.id` strings without the heavy payloads, which prevents overloading the system with years of history.
* **Step 2:** I iterate over the returned IDs and call `gmail.users.messages.get({ id: message.id, format: 'full' })` for each one to fetch the actual headers, body, and attachments.

**Q7: Walk me through your custom parser (`getEmailBody`), explain what MIME is, and how you extract the right content.**
**Answer:**
* **What is MIME?** MIME (Multipurpose Internet Mail Extensions) is a standard that allows emails to contain more than just basic text. It allows an email to have a "multipart" tree structure—meaning one email payload can simultaneously contain a plain text version, an HTML version, and file attachments, all bundled together.
* **The Parsing Logic & Example Flow:**
  1. **The Scenario:** We fetch an email that has formatting and an attachment. Google returns it as `multipart/mixed`.
  2. **The Check:** I check if it's a simple, single-part email (where `payload.body.data` exists). In our scenario, it's not. It has an array called `payload.parts`.
  3. **The Loop & Priority:** I recursively iterate through the `parts` array. 
     * Part 1 might be `application/pdf` (which I ignore for the text body).
     * Part 2 might be `multipart/alternative`, containing two sub-parts: `text/plain` and `text/html`.
     * I explicitly search for `mimeType === 'text/html'` first, because HTML preserves structural data like links and lists. If no HTML part exists, I fallback to searching for `text/plain`.
  4. **The Extraction:** I locate the `text/html` part. Its content is encoded in base64url format (e.g., `PHA+SGVsbG88L3A+`). I decode this base64 string into standard UTF-8 (which becomes `<p>Hello</p>`).
  5. **The Cleanup:** Crucially, before passing this text to the AI for vector embeddings, I pass the raw HTML string into the `turndown` library. This converts `<p>Hello</p>` into clean Markdown (`Hello`). Stripping out the noisy HTML tags drastically improves the semantic quality of the embeddings.

**Q8: How do you handle sending an email via the API?**
**Answer:**
* **The Challenge:** The `messages.send` endpoint requires the entire email to be formatted as an RFC 2822 compliant, base64url-encoded string.
* **The Implementation (`sendEmail`):**
  1. I construct a raw string array by pushing headers: `From: ...`, `To: ...`, `Subject: ...`.
  2. To maintain thread consistency, I explicitly append the `In-Reply-To` and `References` headers if it's a reply. This tells Gmail to group the message into the correct conversation thread.
  3. I append `MIME-Version: 1.0` and `Content-Type: text/html; charset=utf-8`.
  4. I push the HTML body, join the entire array with `\r\n`, encode it into base64, sanitize it to be URL-safe (replacing `+` with `-` and `/` with `_`), and pass the `raw` string to the API.
