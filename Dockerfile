# ==========================================
# 1. DEPENDENCIES STAGE
# ==========================================
FROM node:20-slim AS deps
# Install OpenSSL which is required for Prisma on Debian
RUN apt-get update && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Copy package files
COPY package.json package-lock.json* ./

# IMPORTANT: Copy prisma schema before running npm install, 
# because 'npm install' triggers 'postinstall: prisma generate'
COPY prisma ./prisma/

RUN npm ci

# ==========================================
# 2. BUILD STAGE
# ==========================================
FROM node:20-slim AS builder
# Install OpenSSL for Prisma
RUN apt-get update && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Set environment variables for build
ENV NEXT_TELEMETRY_DISABLED=1
ENV SKIP_ENV_VALIDATION=1

# Generate Prisma Client & Build Next.js
RUN npx prisma generate
RUN npm run build

# ==========================================
# 3. PRODUCTION RUNNER STAGE
# ==========================================
FROM node:20-slim AS runner
# Install OpenSSL for Prisma
RUN apt-get update && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV AUTH_TRUST_HOST=true

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy all files from builder (node_modules, .next, public, etc.)
COPY --from=builder --chown=nextjs:nodejs /app ./

# Help Node.js dlopen() find the native .so files for onnxruntime
ENV LD_LIBRARY_PATH="/app/node_modules/@xenova/transformers/node_modules/onnxruntime-node/bin/napi-v3/linux/x64:/app/node_modules/onnxruntime-node/bin/napi-v6/linux/x64:${LD_LIBRARY_PATH:-}"

USER nextjs
EXPOSE 3000

# Start standard Next.js server (much more stable with native dependencies)
CMD ["npm", "run", "start"]
