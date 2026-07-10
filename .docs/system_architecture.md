# System Architecture & Technical Analysis

This document contains a deep dive into the technical architecture, design decisions, and implementation details of the DevMail project. It serves as an internal reference for understanding the core mechanisms.

### 1. AI, Embeddings & RAG Architecture
**Q: Walk me through your RAG (Retrieval-Augmented Generation) pipeline. When a user asks a question in the chat, what happens behind the scenes?**
**Answer:** 
1. When a user sends a message, it hits the Next.js API route (`/api/chat`).
2. We initialize the `OramaManager` which loads the user's specific vector index from the PostgreSQL database (`account.oramaIndex`).
3. We take the user's prompt and generate a 384-dimensional vector embedding using the local `@xenova/transformers` pipeline (`Xenova/all-MiniLM-L6-v2`).
4. We perform a hybrid vector search using Orama against the user's synced emails to find the most relevant context. 
5. The retrieved email documents are stringified into a "Context Block" and injected into a system prompt.
6. Finally, we pass this enriched prompt to the Cohere API (`command-r-plus` model), which streams back a contextually accurate response.

**Q: Why did you choose to generate embeddings locally using `@xenova/transformers` (ONNX runtime) instead of using OpenAI's embedding API?**
**Answer:** Cost and latency. Generating embeddings for thousands of emails via an API like OpenAI would be expensive and slow down the email syncing process due to network round-trips. By using `@xenova/transformers`, the embedding generation runs locally on the server (using the `all-MiniLM-L6-v2` model), which avoids API costs and network latency.

**Q: Why did you choose Orama for your vector search instead of a database extension like `pgvector` for PostgreSQL?**
**Answer:** Orama is a highly optimized, in-memory search engine that supports both full-text (BM25) and vector search (Hybrid search). By storing the Orama index as a JSON snapshot in the `Account` table (`oramaIndex`) and loading it into memory, we achieve incredibly fast, localized search without needing to provision or scale a dedicated vector database or complex Postgres extensions.

---

### 2. Email Syncing & Gmail API
**Q: How do you handle Gmail OAuth token expiration?**
**Answer:** In the `GmailAccount` class, I utilize the `google.auth.OAuth2` client and set up an event listener (`oauth2Client.on('tokens')`). When an API call is made and the access token is expired, the Google SDK automatically uses the `refreshToken` to fetch a new one. The event listener intercepts this new token and updates the `Account` record in the database so the user doesn't have to constantly re-authenticate.

**Q: Parsing emails from the Gmail API is notoriously difficult due to MIME types. How did you extract the plain text/HTML body?**
**Answer:** I wrote a custom parser inside `getEmailBody`. It checks the payload structure. If the email is single-part, it decodes the base64 `body.data`. If it's multi-part (`payload.parts`), it iterates through the parts looking first for `text/html` and falling back to `text/plain`. It decodes the base64 payload into UTF-8 strings. Before sending it to the AI for embeddings, I use `turndown` to convert the HTML to clean Markdown, which significantly improves the quality of the embeddings.

---

### 3. Database Design & Prisma ORM
**Q: How did you model the relationships between Threads, Emails, and Email Addresses?**
**Answer:** 
- A **Thread** is the parent container. It has a one-to-many relationship with **Emails**.
- An **Email** contains standard metadata (subject, dates, etc.).
- **EmailAddress** is a standalone table to prevent data duplication. An `Email` relates to `EmailAddress` through multiple relations: `from` (one-to-many), and `to`, `cc`, `bcc`, `replyTo` (many-to-many).
- This normalized structure makes it highly efficient to query "all emails sent by X user" without doing expensive string matching.

**Q: When syncing emails to the database, you use `upsert` instead of `create`. Why?**
**Answer:** Email syncing is idempotent. Since the Gmail API might return the same email across different sync intervals, using `upsert` ensures we don't create duplicate records. If an email's ID already exists, we simply update its labels or metadata (like if a user moved an email to the trash). 

---

### 4. Performance & Concurrency
**Q: Generating embeddings for hundreds of emails during a sync is highly CPU/Memory intensive. How did you prevent your server from crashing (OOM errors)?**
**Answer:** I implemented concurrency control in two ways in `sync-to-db.ts`:
1. **Database operations:** I used the `p-limit` library to restrict Prisma upsert operations to a maximum of 10 concurrent promises.
2. **AI Embeddings:** For the local ONNX embedding generation, I specifically set the `batchSize` to 1. Processing embeddings one-by-one ensures that the server (especially on free-tier hosting) doesn't run out of memory, while the database operations can run in parallel asynchronously. I also check the DB first to skip generating embeddings for emails we've already processed.
