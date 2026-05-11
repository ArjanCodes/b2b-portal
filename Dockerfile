ARG BUILD_PLATFORM=linux/amd64
ARG NODE_IMAGE=node:22-alpine

FROM --platform=${BUILD_PLATFORM} ${NODE_IMAGE} AS base
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable && corepack prepare pnpm@10.22.0 --activate

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# Placeholder required because `next build` evaluates the env schema at build time.
ENV DATABASE_URL="test"

RUN pnpm run db:generate
RUN pnpm build

FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

RUN mkdir .next && chown nextjs:nodejs .next

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --chown=nextjs:nodejs prisma ./prisma/
COPY --from=builder --chown=nextjs:nodejs /app/src/content ./src/content

USER nextjs

ENV PORT=8080
ENV HOSTNAME="0.0.0.0"
EXPOSE $PORT

CMD ["node", "server.js"]
