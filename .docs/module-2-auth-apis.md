# Module 2: Authentication & External APIs

This document contains a comprehensive deep-dive into the authentication mechanisms, OAuth 2.0 flows, and external API integrations (Gmail API) used in the DevMail project.

---

### Section 1: OAuth 2.0 Flow

**Q1: Walk me through the OAuth 2.0 flow when a user connects their Gmail account to DevMail.**
**Answer:**
*Think of this like a bouncer at a club checking a VIP list.*
* **Step 1: The Request:** The user clicks "Sign in". We redirect them to Google's server with our `Client ID` and the specific permissions (scopes) we want.
* **Step 2: User Consent:** The user logs in and approves our app.
* **Step 3: The Code:** Google sends the user back to our app with a temporary **Authorization Code** in the URL.
* **Step 4: The Exchange:** Our Next.js backend quietly takes that code and trades it directly with Google for the real prizes: an **Access Token** and a **Refresh Token**.
* **Step 5: Storage:** We save these tokens in our Postgres database (in the `Account` table) to use for future API calls.

* **Example for a user "Alice":**
  * `Client ID` (Our App's public ID): `482910...apps.googleusercontent.com`
  * `Client Secret` (Our App's private password): `GOCSPX-abc123XYZ...`
  * `Authorization Code` (The temporary ticket Alice gets): `4/0AeaYSH_...`
  * `Access Token` (Alice's 1-hour hotel key): `ya29.a0AfB_...`
  * `Refresh Token` (The master key reader to get Alice a new hotel key): `1//0eF_...`

**Q2: What is the difference between an Access Token and a Refresh Token, and why do we need both?**
**Answer:**
* **Access Token (The Hotel Room Key):** It gives us temporary access to read/write emails. For security, it expires very quickly (e.g., 1 hour). If someone steals it, the damage window is tiny.
* **Refresh Token (The Master Keycard Reader):** It never expires on its own. We keep it hidden securely in our database. When the Access Token (hotel key) expires, we use the Refresh Token to secretly ask Google for a brand new Access Token, meaning the user doesn't have to keep logging in every hour!

**Q3: How do you handle silent token refreshes during a background email sync?**
**Answer:**
* **The Problem:** We run background syncs, but what if the Access Token is expired? We can't ask the user to click a button!
* **The Solution:** In `gmail-account.ts`, I use Google's OAuth2 client which handles this automatically.
* **The Implementation:** 
  1. I attach an event listener: `oauth2Client.on('tokens', ...)`
  2. If an API call fails due to expiration, the SDK silently uses the Refresh Token to fetch a new Access Token.
  3. My event listener intercepts this new token.
  4. I immediately fire a Prisma `update` query to save this new token in my database so my backend stays perfectly in sync with Google.

---

### Section 2: Auth.js (NextAuth) Integration

**Q4: Explain how NextAuth interacts with your database using Prisma.**
**Answer:**
* **The Default:** Normally, NextAuth uses stateless, encrypted cookies (JWTs) and doesn't need a database.
* **The Pivot:** Because DevMail needs to constantly sync emails in the background, we *must* store the Google OAuth tokens permanently.
* **The Implementation:** I used `@auth/prisma-adapter`. Now, when a user logs in, NextAuth automatically manages three tables for me:
  1. `User`: Stores their Name and Email.
  2. `Account`: Stores the Google OAuth details (crucially, the `access_token` and `refresh_token`).
  3. `Session`: Stores the active browser session.

**Q5: If an attacker gained access to your Postgres database, what is the risk regarding authentication, and how is it mitigated?**
**Answer:**
* **The Risk:** The attacker could steal the `access_token` and `refresh_token` and read users' private Gmails.
* **The Mitigation:** 
  1. In production, I would ensure database encryption at rest.
  2. Session cookies are already encrypted using the `NEXTAUTH_SECRET`.
  3. **The Kill Switch:** If a breach happens, I can log into Google Cloud Console and revoke my OAuth App credentials. This instantly burns *all* stolen tokens worldwide, locking the attacker out completely.

---

### Section 3: Gmail API Deep Dive

**Q6: Explain your logic for fetching emails. How do you decide what to fetch?**
**Answer:**
* **The Strategy:** I use a two-step "lightweight-first" approach in `syncEmails`.
* **Step 1 (The Metadata):** I ask Google for *just* the IDs of recent emails using `gmail.users.messages.list` with a query `q: 'newer_than:2d'`. This is incredibly fast and prevents downloading a 10-year inbox history.
* **Step 2 (The Payload):** I iterate over those IDs and call `gmail.users.messages.get` with `format: 'full'` to get the actual heavy data (body, attachments, headers).

**Q7: Walk me through your custom parser (`getEmailBody`) and how you extract the right content from the MIME payload.**
**Answer:**
* **The Context:** Gmail sends emails in a confusing "tree" structure (Multipart MIME) because an email can have plain text, HTML, and attachments all at once.
* **The Logic Flow:**
  1. **Simple Check:** If the email is single-part (`payload.body.data`), I just decode it from base64.
  2. **Complex Check:** If it has `payload.parts`, I loop through them.
  3. **The Priority:** I explicitly search for `mimeType === 'text/html'` first, because HTML holds structural data (links, bold text). If no HTML exists, I fallback to `text/plain`.
  4. **The Cleanup:** I decode the base64 string, and pass the HTML into `turndown` to convert it into clean Markdown, which is vital for high-quality AI vector embeddings later!

**Q8: How do you handle sending an email via the API?**
**Answer:**
* **The Challenge:** You can't just send the Gmail API a JSON object like `{to: "bob", body: "hi"}`. It demands a fully compliant, base64-encoded RFC 2822 string.
* **The Process (`sendEmail`):**
  1. I manually build the email line-by-line: `From: ...`, `To: ...`, `Subject: ...`.
  2. **The Threading Secret:** I explicitly add `In-Reply-To` and `References` headers. This is the magic that tells Gmail to group this reply into an existing email thread.
  3. I append the HTML body.
  4. I join the lines, encode it to base64, make it URL-safe (replacing `+` and `/`), and fire it to the `messages.send` endpoint.
