# syntax=docker/dockerfile:1

FROM node:26-slim AS base
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# --- deps: install all dependencies -----------------------------------------
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# --- builder: generate prisma client & build the app ------------------------
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Guards against an empty public/ dir, which git doesn't track and Railway's
# build context can therefore omit entirely, breaking the runner stage COPY.
RUN mkdir -p public
RUN npx prisma generate
RUN npm run build

# --- migrator: self-contained Prisma CLI for `migrate deploy` at startup -----
# The traced standalone bundle only keeps modules the app imports at runtime,
# and the Prisma 7 CLI pulls in dependencies outside the @prisma scope (c12,
# effect, ...), so it gets its own install instead of being copied piecemeal
# out of the full node_modules. Version comes from the lockfile, Prisma pins
# its own dependencies exactly, and package.json's `overrides` are carried over.
FROM base AS migrator
WORKDIR /migrator
COPY package.json package-lock.json ./
RUN node -e ' \
      const v = require("./package-lock.json").packages["node_modules/prisma"].version; \
      const { overrides } = require("./package.json"); \
      require("fs").writeFileSync("package.json", JSON.stringify({ \
        private: true, \
        dependencies: { prisma: v }, \
        overrides, \
        allowScripts: { prisma: true, "@prisma/engines": true }, \
      })); \
    ' && rm package-lock.json && npm install --no-audit --no-fund
COPY prisma.config.ts ./
COPY prisma ./prisma

# --- runner: minimal production image ---------------------------------------
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder /app/package.json ./package.json

# Prisma CLI + config + migrations, used only by docker-entrypoint.sh.
COPY --from=migrator /migrator ./migrator

COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh

USER nextjs
EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]
