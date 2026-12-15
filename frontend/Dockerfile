# Build context is the repo root (see release.yml) so the root
# package-lock.json pins the exact dependency tree.

# ── Build stage ───────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
COPY api/package.json ./api/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --workspace=frontend

COPY frontend/ ./frontend/

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build --workspace=frontend

# ── Runtime stage ─────────────────────────────────────────────────────────────
FROM nginx:alpine AS runtime

# OCI labels: Harbor's UI shows title/vendor from these
LABEL org.opencontainers.image.title="tennis-frontend" \
      org.opencontainers.image.description="rio-tinto: self-hosted riotinto.pt tennis court booking assistant — web frontend" \
      org.opencontainers.image.vendor="HenriqueSFernandes" \
      org.opencontainers.image.source="https://github.com/HenriqueSFernandes/tennis"

COPY --from=builder /app/frontend/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
