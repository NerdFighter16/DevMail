# Module 7: Deployment & Infrastructure

This module covers the Dockerization, multi-stage builds, and specific infrastructure challenges required to run a full-stack Next.js application containing native machine learning binaries (ONNX) and Prisma.

---

### Section 1: Dockerization (Layer by Layer)

**Q1: Walk me through your `Dockerfile`. What does each and every layer do, and why did you choose a multi-stage build?**
**Answer:**
I use a **Multi-Stage Build** to keep the final production image as small and secure as possible. By separating the dependencies and build processes from the final runner, I ensure that source code and heavy build tools are never shipped to production.

Here is the exact breakdown of my layers:

**Stage 1: `deps` (Dependencies)**
* `FROM node:20-slim`: Uses a lightweight Debian-based Node image.
* `RUN apt-get install -y openssl`: **Crucial Step.** Prisma's underlying query engine is written in Rust and requires native OpenSSL bindings to communicate with the database.
* `COPY package.json prisma/`: I explicitly copy the `prisma` folder *before* running `npm ci`. If I don't do this, the `postinstall` script fails because it can't find `schema.prisma` to generate the client.
* `RUN npm ci`: Clean installs the Node dependencies.

**Stage 2: `builder` (Compilation)**
* I copy the `node_modules` from the `deps` stage to save time.
* `ENV NEXT_TELEMETRY_DISABLED=1`: Disables Next.js analytics to speed up the build and preserve privacy.
* `RUN npx prisma generate`: Regenerates the TypeScript database client for the Linux architecture.
* `RUN npm run build`: Compiles the Next.js App Router. This generates the highly optimized `.next` folder, compiling Server Components and static HTML.

**Stage 3: `runner` (Production execution)**
* `RUN adduser --system nextjs`: Security best practice. I create a non-root user so that if the container is compromised, the attacker does not have root access to the host machine.
* `COPY --from=builder /app ./`: I copy *only* the compiled production files from the `builder` stage, leaving all the bloated source code behind.
* `ENV LD_LIBRARY_PATH=...`: **The hardest part of the deployment.** The ONNX Runtime (`@xenova/transformers`) requires native C++ shared object (`.so`) files to run machine learning models. I had to manually set the `LD_LIBRARY_PATH` to point Node.js exactly to `/app/node_modules/onnxruntime-node/bin/...` so it wouldn't crash when loading the AI model.
* `USER nextjs` & `CMD ["npm", "run", "start"]`: Switches to the secure user and boots the production Node.js server.

---

### Section 2: Orchestration (Docker Compose)

**Q2: How does your `docker-compose.yml` file manage the deployment?**
**Answer:**
My `docker-compose.yml` is designed to provide a unified, one-click orchestration layer for the Dockerfile.
* **The `web` Service:** It targets the `Dockerfile` in the current context (`.`).
* **Port Mapping (`"3000:3000"`):** It routes external HTTP traffic on port 3000 directly into the isolated Docker container's port 3000 where Next.js is listening.
* **Restart Policy (`restart: always`):** Ensures that if the Next.js server crashes (e.g., from an Out-Of-Memory error during heavy AI vector processing), the container automatically reboots itself to maximize uptime.
* **Environment Injection (`env_file: .env`):** It securely injects the `.env` file directly into the container at runtime. This provides the container with critical secrets (Postgres `DATABASE_URL`, Google OAuth `CLIENT_SECRET`, and the `COHERE_API_KEY`) without hardcoding them into the Docker image itself.

---

### Section 3: The Native Binary Challenge

**Q3: Why is it notoriously tricky to deploy Prisma and the ONNX runtime inside Docker, compared to a standard React app?**
**Answer:**
* **Standard JavaScript is Platform Agnostic:** A standard React/Node app is just JavaScript. It runs identically on a Mac, Windows, or Linux machine.
* **The Native Binary Problem:** Both Prisma and the ONNX Machine Learning Runtime are **not** just JavaScript. Under the hood, Prisma uses a highly optimized **Rust** engine, and ONNX uses a highly optimized **C++** engine. 
* **Architecture Mismatch:** These native engines must be compiled specifically for the operating system architecture they run on. If I develop the app locally on an Apple Silicon Mac (`darwin/arm64`), the native binaries downloaded to my `node_modules` are for Apple Silicon. When I try to run that exact code inside a Debian Docker container (`linux/amd64`), the app will instantly fatal-crash because Linux cannot read Apple binaries.
* **The Solution:** This is exactly why my Dockerfile manually installs `openssl` (for Prisma's Rust engine) and explicitly maps the `LD_LIBRARY_PATH` (for ONNX's C++ engine) directly inside the `linux/amd64` container, forcing them to download and link the correct Linux-specific native binaries during the `npm run build` stage.
