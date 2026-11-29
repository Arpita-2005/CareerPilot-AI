# syntax=docker/dockerfile:1

# ---- build stage -----------------------------------------------------------
FROM node:24-alpine AS builder
RUN echo "os-refresh 2026-11-29" && apk upgrade --no-cache && apk add --no-cache libc6-compat
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY next.config.ts tsconfig.json postcss.config.mjs ./
COPY src ./src
COPY public ./public
RUN npm run build

# ---- runtime stage ---------------------------------------------------------
FROM node:24-alpine AS runner
RUN echo "os-refresh 2026-11-29" && apk upgrade --no-cache && apk add --no-cache libc6-compat
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Persistence lives in Supabase PostgreSQL (DATABASE_URL), so the runtime keeps
# no local state and needs no writable data directory or native build tools.
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "server.js"]
