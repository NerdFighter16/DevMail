# DevMail 🚀

A modern, AI-powered email client built with Next.js App Router, Prisma, and PostgreSQL. DevMail allows users to connect multiple Gmail accounts, sync their emails to a database, and interact with them using powerful semantic search, RAG (Retrieval-Augmented Generation), and an integrated AI chatbot.

## ✨ Features

- **Multi-Account Support**: Connect and manage multiple Gmail accounts seamlessly.
- **Smart Inbox Syncing**: Automatically syncs threads, emails, and contacts into a local PostgreSQL database for lightning-fast access.
- **AI Chatbot & Semantic Search**: Ask questions about your emails! Uses `@orama/orama` for local in-browser vector embeddings and semantic search, combined with `@ai-sdk/openai`.
- **Rich Text Editor**: Reply and compose emails directly using an integrated Tiptap-based rich text editor.
- **AI Smart Compose**: Generate intelligent replies and auto-complete sentences using `Cmd + J`.
- **Stripe Subscriptions**: Built-in Stripe integration for Pro limits (Premium plan unlocks unlimited credits).
- **Beautiful UI**: Built with Tailwind CSS, shadcn/ui, and Framer Motion for a stunning, responsive experience.

## 🛠️ Tech Stack

- **Framework**: [Next.js 16 (App Router)](https://nextjs.org/)
- **Language**: TypeScript
- **Database & ORM**: PostgreSQL & [Prisma](https://prisma.io/)
- **Authentication**: [NextAuth.js (Auth.js)](https://next-auth.js.org/) with Google Provider
- **State Management**: `@tanstack/react-query` & `jotai`
- **Vector Search**: [Orama](https://oramasearch.com/)
- **AI Integration**: Vercel AI SDK, Cohere, ONNX runtime (`@xenova/transformers`)
- **Payments**: Stripe
- **Styling**: Tailwind CSS, shadcn/ui, Radix UI

## 🚀 Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL database
- Google Cloud Console Project (with Gmail API enabled)
- Stripe Account (Optional, for premium features)
- OpenAI API Key (For AI generation)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/DEVDUTTSAHOO30/DevMail.git
   cd DevMail
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up Environment Variables**
   Create a `.env` file in the root directory based on `.env.example`:
   ```env
   # Database
   DATABASE_URL="postgresql://user:password@localhost:5432/devmail"

   # NextAuth Setup
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="your-super-secret-string"

   # Google OAuth (Gmail API enabled)
   GOOGLE_CLIENT_ID="your-google-client-id"
   GOOGLE_CLIENT_SECRET="your-google-client-secret"

   # AI Integration
   OPENAI_API_KEY="sk-..."

   # Stripe (Optional)
   STRIPE_SECRET_KEY="sk_test_..."
   STRIPE_WEBHOOK_SECRET="whsec_..."
   NEXT_PUBLIC_URL="http://localhost:3000"
   ```

4. **Initialize the Database**
   Push the Prisma schema to your PostgreSQL database and generate the Prisma client:
   ```bash
   npx prisma db push
   npx prisma generate
   ```

5. **Start the Development Server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) to view the app!

## 🐳 Docker Deployment

A multi-stage `Dockerfile` is included and optimized for production, specifically configured to handle native dependencies like Prisma and ONNX runtime.

```bash
docker compose up --build
```
*Note: Ensure your `DATABASE_URL` in the docker environment points to a reachable Postgres instance (e.g., `host.docker.internal` if testing locally).*

## 🔒 Stripe Webhook Setup
To test Stripe webhooks locally during development, use the Stripe CLI:
```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```
Take the webhook secret provided by the CLI and update your `.env` file.

## 📝 License

This project is licensed under the MIT License.
