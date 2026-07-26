FROM node:20-bookworm-slim

WORKDIR /app

# Native deps for some extractors (e.g. word-extractor / canvas-adjacent packages).
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    python3 \
    make \
    g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
RUN mkdir -p uploads

ENV NODE_ENV=production
EXPOSE 8000

# API + worker in one container so /uploads is shared for file indexing.
CMD ["npm", "run", "start:all"]
