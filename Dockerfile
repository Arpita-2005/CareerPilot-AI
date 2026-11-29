# syntax=docker/dockerfile:1

# ---- build stage -----------------------------------------------------------
FROM node:24-alpine AS builder
# better-sqlite3 is a native module, so the toolchain is required when no
# prebuilt binary exists for this Node ABI.
RUN echo "os-refresh 2026-11-29" && apk upgrade --no-cache \
 && apk add --no-cache libc6-compat python3 make g++
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Copy only project sources: the host node_modules must never enter the image,
# because its native binaries are built for a different libc.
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
    HOSTNAME=0.0.0.0 \
    DATA_DIR=/app/.data

# Standalone output already contains the traced production node_modules,
# including the compiled better-sqlite3 binary.
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

RUN mkdir -p /app/.data && chown -R node:node /app/.data
USER node
EXPOSE 3000
CMD ["node", "server.js"]
