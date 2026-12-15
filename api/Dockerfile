# Build context is the repo root (see release.yml) so the root
# package-lock.json pins the exact dependency tree. The runtime layout
# is unchanged: /app/dist, /app/prisma, /app/node_modules.

# ── Build stage ───────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
COPY api/package.json ./api/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --workspace=api

COPY api/tsconfig.json ./api/tsconfig.json
COPY api/tsup.config.ts ./api/tsup.config.ts
COPY api/prisma ./api/prisma
COPY api/src ./api/src

RUN cd api && npx prisma generate
RUN npm run build --workspace=api

# ── Runtime stage ─────────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime

# OCI labels: Harbor's UI shows title/vendor from these
LABEL org.opencontainers.image.title="tennis-api" \
      org.opencontainers.image.description="rio-tinto: self-hosted riotinto.pt tennis court booking assistant — REST API" \
      org.opencontainers.image.vendor="HenriqueSFernandes" \
      org.opencontainers.image.source="https://github.com/HenriqueSFernandes/tennis"

WORKDIR /app

COPY package.json package-lock.json ./
COPY api/package.json ./api/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --workspace=api --omit=dev

COPY api/prisma ./prisma/
COPY --from=builder /app/api/dist ./dist

VOLUME ["/data"]

ENV PORT=3000
ENV DATA_DIR=/data

EXPOSE 3000

CMD ["node", "dist/index.mjs"]
