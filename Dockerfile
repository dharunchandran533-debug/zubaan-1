# Stage 1: Install dependencies & build Vite client bundle
FROM node:22.23.5-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json* .npmrc ./
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi

COPY . .
RUN npm run build

# Stage 2: Minimal production runtime (Node 22 native TypeScript strip-types)
FROM node:22.23.5-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY package.json package-lock.json* .npmrc ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund; else npm install --omit=dev --no-audit --no-fund; fi

COPY --from=builder /app/dist ./dist
COPY server.ts ./server.ts
COPY server ./server
COPY src/utils/guardrails.ts ./src/utils/guardrails.ts
COPY src/types.ts ./src/types.ts

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/live/status || exit 1

CMD ["node", "server.ts"]
