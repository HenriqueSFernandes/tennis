# ── Build stage ───────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# ── Runtime stage ─────────────────────────────────────────────────────────────
FROM nginx:alpine AS runtime

# OCI labels: Harbor's UI shows title/vendor from these
LABEL org.opencontainers.image.title="tennis-frontend" \
      org.opencontainers.image.description="rio-tinto: self-hosted riotinto.pt tennis court booking assistant — web frontend" \
      org.opencontainers.image.vendor="HenriqueSFernandes" \
      org.opencontainers.image.source="https://github.com/HenriqueSFernandes/tennis"

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
