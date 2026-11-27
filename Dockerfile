# ============================================
# HubbleID Gateway - Production Dockerfile
# ============================================
FROM node:22-alpine AS base
WORKDIR /app

# 1. Install workspace dependencies
FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/gateway/package.json ./apps/gateway/
COPY apps/gateway/prisma ./apps/gateway/prisma
COPY apps/gateway/prisma.config.ts ./apps/gateway/prisma.config.ts
COPY apps/demo-client/package.json ./apps/demo-client/
COPY packages/sdk/package.json ./packages/sdk/
COPY packages/digilocker-adapter/package.json ./packages/digilocker-adapter/
RUN npm ci

# 2. Build workspace packages and Next.js gateway
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Dummy build-time env vars so Next.js/Prisma static analysis succeeds
ARG DATABASE_URL="postgresql://hubbleid:hubbleid@db:5432/hubbleid?schema=hubbleid"
ENV DATABASE_URL=${DATABASE_URL}

RUN npm run build --workspace=packages/digilocker-adapter \
  && npm run build --workspace=packages/sdk \
  && npm run build --workspace=apps/gateway

# 3. Production runtime
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/gateway ./apps/gateway

USER nextjs
EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy --config=apps/gateway/prisma.config.ts && npm run start --workspace=apps/gateway"]
