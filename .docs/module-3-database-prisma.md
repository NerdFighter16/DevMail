# Module 3: Database Architecture & Prisma ORM

This document contains a comprehensive deep-dive into the database architecture, schema design, and Prisma ORM implementation details used in the DevMail project.

---

### Section 1: Relational Data Modeling

**Q1: Walk me through your database schema. How did you model the relationships between Accounts, Threads, Emails, and Email Addresses?**
**Answer:**
* **Account to Thread:** A one-to-many relationship. Each `Account` (a user's connected Gmail) owns multiple `Thread` records. The `Thread` table has an `accountId` foreign key.
* **Thread to Email:** A one-to-many relationship. Each `Thread` acts as a parent container for multiple `Email` records, connected via `threadId` on the `Email` model.
* **Email to EmailAddress:** This is the most complex part of the schema. Instead of duplicating email strings across every email, I normalized it into a standalone `EmailAddress` table. 
* **The Implementation:** In `schema.prisma`, the `Email` model connects to `EmailAddress` using multiple distinct relation names:
  * `@relation("FromEmail")` (One-to-many: an email has one sender)
  * `@relation("ToEmails")`, `@relation("CcEmails")`, `@relation("BccEmails")`, `@relation("ReplyToEmails")` (Many-to-many: an email can have multiple recipients, and an address can receive multiple emails).
* **The Trade-off:** This normalization makes the database slightly more complex to write to (requiring nested upserts), but it prevents massive data bloat and makes queries like "Find all emails sent to X" incredibly fast.

---

### Section 2: Upserting & Idempotency

**Q2: When syncing emails to the database in `sync-to-db.ts`, why did you use `upsert` instead of `create`?**
**Answer:**
* **The Problem:** The Gmail API's synchronization is not strictly linear. If a user moves an email to the trash, or if our sync job fails halfway and restarts, we might process the same `message.id` multiple times. Using `create` would throw unique constraint violations or create duplicate emails.
* **The Solution:** I designed the sync process to be completely **idempotent** using Prisma's `upsert`.
* **The Implementation Details:**
  1. For `EmailAddress`: I check if the address exists based on the `@@unique([accountId, address])` constraint. If it exists, I update the display `name`; if not, I create it.
  2. For `Thread`: I upsert using `email.threadId`. If it exists, I update the `lastMessageDate`, `participantIds`, and its status (e.g., if a new email makes the thread 'sent').
  3. For `Email`: I upsert using `email.id`. If the email already exists, it simply updates metadata like `sysLabels` or `emailLabel` (e.g., shifting from 'inbox' to 'trash').

---

### Section 3: Database Optimization

**Q3: Looking at your `schema.prisma`, you added several `@@index` directives. Explain why you added them and the specific problems they solve in your application.**
**Answer:**
* **The Problem:** As the `Email` and `Thread` tables grow to hundreds of thousands of rows across multiple users, full table scans would cripple the application's performance, especially for the main UI views.
* **The Implementation:** I strategically added indexes to fields that are heavily used in `WHERE` clauses and `ORDER BY` operations.
  * `@@index([accountId])` on `Thread`: When loading a user's dashboard, I immediately query threads belonging to their specific `accountId`. This index turns a full table scan into a rapid lookup.
  * `@@index([emailLabel])` on `Email`: In the UI, users filter their inbox by tabs (Inbox, Draft, Sent). Querying `where: { emailLabel: 'inbox' }` would be slow without this index.
  * `@@index([sentAt])` on `Email` & `@@index([lastMessageDate])` on `Thread`: The email client always sorts threads and emails chronologically. These indexes optimize the `orderBy: { sentAt: 'desc' }` queries.

---

### Section 4: Concurrency Control

**Q4: Syncing a user's inbox could involve parsing and writing thousands of emails. How did you handle the database load to prevent connections from dropping or timing out?**
**Answer:**
* **The Problem:** When I initially built the sync engine, iterating over hundreds of emails and firing `prisma.upsert` for every single one simultaneously exhausted the Postgres connection pool, leading to `Timeout` and `Connection Limit Exceeded` errors.
* **The Solution:** I implemented strict concurrency control in Node.js using the `p-limit` library in `sync-to-db.ts`.
* **The Implementation Details:** 
  * I initialized a limit: `const limit = pLimit(10);`
  * When writing to Orama (the vector search index), I wrapped the insert logic in the limit function: `limit(async () => { await oramaClient.insert(doc) })`.
  * For database operations, I opted for sequential processing: `for (const [index, email] of emails.entries()) { await upsertEmail(...) }`. This guarantees that the nested relational upserts for `EmailAddress`, `Thread`, and `Email` don't create race conditions or lock the database tables, ensuring rock-solid stability even on constrained deployment environments.
