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

**Q4: JWT vs. Database Sessions: Which one are you using in DevMail and why?**
**Answer:**
Even though I am connected to a database using the `PrismaAdapter`, I explicitly configured NextAuth to use the **JWT (JSON Web Token)** strategy (`session: { strategy: "jwt" }` in `src/auth.ts`).
* **Why JWT over Database Sessions?** 
  * **Performance & Scalability:** With database sessions, every single API request and page load requires a network round-trip to Postgres to check if the session string is valid. This adds latency and unnecessary database load. By using JWTs, the user's session data (like their `id`) is cryptographically signed and stored entirely inside the browser's HTTP-only cookie.
  * **Stateless Verification:** The Next.js server can instantly verify the JWT's signature mathematically without ever talking to the database. This makes protected API routes (like `/api/chat`) incredibly fast.
  * **The Trade-off:** The downside of JWTs is that you cannot instantly revoke a session (e.g., kicking a user out globally) without complex blocklists, whereas you can instantly delete a row in a database session table. However, for a high-performance email client where speed is paramount, JWT statelessness was the right architectural choice.

**Q5: How exactly is Authorization happening in your codebase? How do you secure API routes?**
**Answer:**
* **Authentication vs. Authorization:** Authentication is proving *who* you are (logging in via Google). Authorization is proving *what* you have access to.
* **The Implementation:** In Next.js App Router, I handle authorization directly inside Server Actions and Route Handlers (like `/api/chat/route.ts`). 
* **The Code Flow:**
  ```typescript
  import { auth } from "@/auth";

  export async function POST(req: Request) {
      // 1. Verify the JWT Session Cookie
      const session = await auth();
      if (!session || !session.user) {
          return new Response("Unauthorized", { status: 401 });
      }

      // 2. Tenant Isolation (Authorization)
      const { accountId } = await req.json();
      // I don't just trust the JWT. I explicitly construct my Postgres/pgvector
      // queries (e.g. `WHERE "accountId" = ${accountId}`) to guarantee the authenticated 
      // user can never accidentally query another tenant's vector embeddings.
  }
  ```
  Whenever a request hits my server, I call the `auth()` function. Under the hood, NextAuth reads the secure, HTTP-only cookie from the browser, mathematically verifies the JWT signature using the server's `AUTH_SECRET`, and extracts the `session.user.id`. If the signature is invalid or missing, the API rejects the request instantly with a `401 Unauthorized`.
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

---

### Section 4: Codebase File Mapping for Auth & APIs

**Q9: If an interviewer asks to see exactly where and how authentication and Gmail APIs are implemented in your codebase, walk me through the specific files and what they do.**
**Answer:**
* **File 1: `src/auth.ts` (The Auth Core)**
  * **What it signifies:** This is the central configuration file for NextAuth (Auth.js). 
  * **What the code does:** It defines the Google OAuth provider, passing in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. It initializes the `PrismaAdapter` to connect NextAuth to our Postgres database. Crucially, it defines custom logic in `createUser` to map Google's default profile (name, email, image) into our custom `User` schema (splitting `firstName` and `lastName` and saving `emailAdress`). It also sets the session strategy to "jwt" and defines callbacks to attach the user ID to the session.
* **File 2: `src/app/api/auth/[...nextauth]/route.ts` (The API Endpoint)**
  * **What it signifies:** NextAuth is a backend service. To let the browser talk to it, we need to expose it to the web. Next.js uses the bracket syntax `[...nextauth]` to create a "Catch-All Route". This means ANY network request that starts with `/api/auth/` is routed directly to this single file.
  * **Where is the routing configured? (The "Magic"):** If you look at `route.ts`, you won't see any explicit `if (url === '/signin')` routing logic. You only see `export const { GET, POST } = handlers`. 
    * The `handlers` object is generated in `src/auth.ts` by calling the `NextAuth()` function. 
    * Deep inside the `next-auth` library (in your `node_modules`), those `GET` and `POST` functions contain a massive switch statement that parses the incoming URL. 
    * By exporting them in `route.ts`, you are handing total control of the `/api/auth/*` endpoint over to the Auth.js library so it can do the routing for you.
  * **Concrete Examples of what happens inside Auth.js:**
    * **Example 1 (`/api/auth/signin`):** When Alice clicks "Login", the frontend redirects her to this URL. Next.js routes the request to this file. The Auth.js `GET` handler sees the word `signin`, automatically generates the correct Google OAuth URL (with our Client ID), and redirects Alice to Google's servers.
    * **Example 2 (`/api/auth/callback/google?code=4/0AeaYSH...`):** After Alice approves DevMail on Google, Google redirects her back to this URL. Next.js routes the request to this file. The Auth.js `GET` handler sees the word `callback`, strips the temporary `code` out of the URL, securely exchanges it with Google for the Access Token, and saves it in the database via Prisma!
    * **Example 3 (`/api/auth/session`):** Whenever the frontend UI needs to check if Alice is still logged in, it sends a GET request to this URL. The Auth.js `GET` handler verifies her cookie and returns her session data.
  * **The Takeaway:** Exactly! We do *not* need to manually write the API handler logic (like parsing URLs, exchanging codes, or verifying signatures) for *any* of these routes. Auth.js handles the entire complex lifecycle under the hood!
* **File 3: `src/lib/gmail-account.ts` (The API Engine)**
  * **What it signifies:** This is a custom wrapper class I built to encapsulate all interactions with the Gmail API. It bridges the gap between our stored OAuth tokens and Google's servers.
  * **What the code does:** 
    1. **Initialization:** In `getGmailClient()`, it instantiates `google.auth.OAuth2` using the `access_token` and `refresh_token` fetched from the database.
    2. **Event Listening:** It attaches an `oauth2Client.on('tokens')` listener. If the SDK silently refreshes an expired access token, this listener catches the new token and immediately updates our Postgres `Account` table using Prisma (`db.account.update`).
    3. **Fetching (`syncEmails`):** It executes the two-step fetch strategy (getting IDs first, then payloads) and parses the complex MIME tree (using `getEmailBody` and `getAttachments`) into a clean `EmailMessage` object.
    4. **Sending (`sendEmail`):** It manually constructs RFC 2822 compliant, base64url-encoded strings to send emails, ensuring thread consistency by injecting `In-Reply-To` headers.

**Q10: Wait, if you are using NextAuth for Google login, why do you have separate custom OAuth files like `/api/gmail-auth-url`, `/api/gmail/callback`, and `src/lib/gmail.ts`? Isn't that redundant?**
**Answer:**
* **The Architecture:** It is actually not redundant at all! It is a deliberate architectural pattern called **Separation of Authentication and Authorization (Progressive Consent)**.
* **1. NextAuth (Identity):** `src/auth.ts` and `/api/auth/*` handle *Authentication* (proving who the user is). When a user first signs up, NextAuth only asks Google for basic scopes (`openid`, `profile`, `email`). This creates a frictionless signup experience without scaring the user with heavy permission requests. 
* **2. Custom OAuth (API Access):** Once the user is logged into DevMail, they must explicitly "Connect their Inbox". This triggers `src/lib/gmail.ts` and `/api/gmail-auth-url`. This custom flow asks Google for the heavy, sensitive scopes (`gmail.readonly`, `gmail.send`). 
* **How they connect:** In `getGmailAuthUrl()`, I grab the NextAuth `userId` from the session and pass it to Google as the `state` parameter. When Google redirects back to `/api/gmail/callback`, I extract the `state` (which is the `userId`) and the `code`, fetch the heavy Access/Refresh tokens, and securely save them to that specific user's database record. This allows a single user to potentially connect multiple Gmail accounts in the future!
