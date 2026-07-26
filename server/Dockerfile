# Built with context = repository root (Railway default for monorepos).
# Local: docker compose --profile app up --build (see server/docker-compose.yml)

FROM node:20-bookworm-slim

WORKDIR /app

# Native deps for some extractors (e.g. word-extractor).
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    python3 \
    make \
    g++ \
  && rm -rf /var/lib/apt/lists/*

COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

COPY server/src ./src
RUN mkdir -p uploads

ENV NODE_ENV=production
EXPOSE 8000

# API + worker in one container so /uploads is shared for file indexing.
CMD ["npm", "run", "start:all"]
