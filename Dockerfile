ARG BUILD_PLATFORM=linux/amd64
ARG NODE_IMAGE=node:lts-alpine

FROM --platform=${BUILD_PLATFORM} ${NODE_IMAGE} AS base

FROM base AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app


COPY package.json yarn.lock* package-lock.json* pnpm-lock.yaml* ./
RUN npm install -g corepack@latest && corepack enable pnpm && pnpm i


FROM base AS builder
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .


ENV NEXT_TELEMETRY_DISABLED=1

# Dummy values so src/env.ts Zod validation passes during `next build`.
# Real values are injected at runtime by Cloud Run via Secret Manager.
ENV DATABASE_URL="test"
ENV SCALEWAY_ACCESS_KEY="test"
ENV SCALEWAY_SECRET_KEY="test"
ENV SCALEWAY_PROJECT_ID="test"
ENV SCALEWAY_ORGANIZATION_ID="test"
ENV STRIPE_SECRET_KEY="test"
ENV STRIPE_WEBHOOK_SECRET="test"
ENV STRIPE_ACCOUNT_ID="test"
ENV KAJABI_CLIENT_ID="test"
ENV KAJABI_CLIENT_SECRET="test"
ENV KAJABI_SITE_ID="test"

RUN npm install -g pnpm
RUN pnpm run db:generate
RUN pnpm build

FROM base AS runner
RUN apk add --no-cache openssl
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

RUN mkdir .next
RUN chown nextjs:nodejs .next

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --chown=nextjs:nodejs prisma ./prisma/
COPY --from=builder --chown=nextjs:nodejs /app/src/content ./src/content

USER nextjs

EXPOSE $PORT

ENV PORT=8080
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
