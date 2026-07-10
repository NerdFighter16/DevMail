# Interview Preparation Syllabus: DevMail

This syllabus covers all the core concepts, technologies, and architectural decisions used in the DevMail project. Use this as a checklist to ensure you are fully prepared for any conceptual deep-dives from an interviewer.

## 1. Frontend & Full-Stack Architecture (Next.js)
* **Next.js App Router (v14+):** Understand the difference between Server Components and Client Components. Why use Server Components for fetching data vs Client Components for interactivity?
* **API Routes & Route Handlers:** How do you create RESTful endpoints in the App Router (e.g., `/api/chat/route.ts`)?
* **State Management:** 
  * Why use **Jotai** for atomic global state instead of Redux or Context API?
  * How does **React Query (@tanstack/react-query)** handle data fetching, caching, and background synchronization?
* **UI/UX & Styling:** Tailwind CSS utility classes, headless accessible components using Radix UI (shadcn/ui), and micro-animations with Framer Motion.

## 2. Authentication & External APIs
* **OAuth 2.0 Flow:** 
  * Deeply understand how OAuth works: Client ID, Client Secret, Authorization Code, Access Tokens, and Refresh Tokens.
  * How do you handle token expiration and silent token refreshes (implemented in `gmail-account.ts`)?
* **Auth.js (NextAuth):** How does it integrate with Prisma (`@auth/prisma-adapter`) to store users, sessions, and accounts?
* **Gmail API:** 
  * Fetching emails using `users.messages.list` and parsing full payloads.
  * Understanding MIME types (`text/plain`, `text/html`, attachments) and decoding base64 email bodies.
  * Sending emails via the API by constructing raw MIME messages.

## 3. Database Architecture & Prisma ORM
* **Relational Data Modeling:** 
  * Be able to draw or explain your database schema on a whiteboard.
  * Understand the relationships: `Account` -> `Thread` -> `Email`.
  * Explain the many-to-many relationship mapping between `Email` and `EmailAddress` (To, Cc, Bcc).
* **Upserting & Idempotency:** Why is syncing emails an idempotent operation? Explain how `prisma.upsert` prevents duplicate data when re-syncing.
* **Database Optimization:** Why did you add `@@index` to specific fields in your Prisma schema (e.g., `accountId`, `threadId`, `emailLabel`)? How do indexes speed up queries?
* **Concurrency Control:** Explain how you use `p-limit` in `sync-to-db.ts` to prevent overloading the database with too many concurrent writes.

## 4. Local AI & Embeddings (Xenova Transformers)
* **What are Embeddings?** Understand the concept of converting text into a high-dimensional vector array (384 dimensions) representing semantic meaning.
* **Local vs. Cloud Execution:** 
  * Why use `@xenova/transformers` locally instead of OpenAI's embedding API? (Cost, network latency, privacy).
  * What is the ONNX Runtime and how does it allow running Machine Learning models inside Node.js?
* **Memory Management:** Why must you process embeddings with a `batchSize` of 1? Explain the memory constraints of running ML models on Node.js (especially on free-tier hosting).

## 5. Vector Search Engine (Orama)
* **What is Orama?** Explain why you chose an in-memory search engine over a Postgres extension like `pgvector`.
* **Hybrid Search:** How does Orama combine Full-Text Search (BM25 - exact keyword matching) with Vector Search (Cosine Similarity - semantic matching)?
* **Index Persistence:** 
  * How is the Orama index created, and how do you define its schema?
  * How do you store the generated index? (You serialize it to JSON and save it in the `Account` table under the `oramaIndex` field).
  * How is it loaded back into memory for querying during the chat flow?

## 6. Retrieval-Augmented Generation (RAG)
* **The RAG Concept:** Be able to explain the entire flow: User Query -> Embed Query -> Vector Search for Context -> Inject Context into Prompt -> Send to LLM.
* **LLM Integration (Cohere):** 
  * Why Cohere (`command-r-plus`) instead of GPT-4? 
  * How do you structure a system prompt to prevent hallucinations (e.g., instructing the AI to only answer based on the provided context block)?
* **Data Pre-processing:** Why do you use `turndown` to convert HTML email bodies to Markdown before generating embeddings? (It cleans out HTML noise, resulting in much higher quality semantic embeddings).

## 7. Deployment & Infrastructure
* **Dockerization:** Explain your `Dockerfile` multi-stage build. Why is it tricky to deploy Prisma and ONNX runtime inside Docker? (Native binary compilation for specific architectures like linux/amd64).
