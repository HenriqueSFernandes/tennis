# ── Build stage ───────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json ./
RUN npm install

COPY tsconfig.json ./
COPY prisma/ ./prisma/
COPY src/ ./src/

RUN npx prisma generate && npm run build

# ── Runtime stage ─────────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime

# OCI labels: Harbor's UI shows title/vendor from these
LABEL org.opencontainers.image.title="tennis-api" \
      org.opencontainers.image.description="rio-tinto: self-hosted riotinto.pt tennis court booking assistant — REST API" \
      org.opencontainers.image.vendor="HenriqueSFernandes" \
      org.opencontainers.image.source="https://github.com/HenriqueSFernandes/tennis"

WORKDIR /app

# Only copy production dependencies
COPY package.json ./
RUN npm install --omit=dev

COPY prisma/ ./prisma/
COPY --from=builder /app/dist ./dist

VOLUME ["/data"]

ENV PORT=3000
ENV DATA_DIR=/data

EXPOSE 3000

CMD ["node", "dist/index.mjs"]
