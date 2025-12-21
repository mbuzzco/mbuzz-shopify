# syntax=docker/dockerfile:1

FROM node:20-slim AS builder
WORKDIR /app

RUN apt-get update -qq && \
    apt-get install --no-install-recommends -y openssl && \
    rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx prisma generate && npm run build

FROM node:20-slim
WORKDIR /app

RUN apt-get update -qq && \
    apt-get install --no-install-recommends -y openssl curl && \
    rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:3000/ || exit 1

COPY prisma ./prisma
RUN npx prisma generate

COPY --from=builder /app/build ./build

RUN mkdir -p /data && chown -R node:node /data /app
USER node

ENV NODE_ENV=production
ENV DATABASE_URL="file:/data/shopify.sqlite"
ENV PORT=3000

EXPOSE 3000

CMD ["sh", "-c", "npx prisma db push && npx remix-serve ./build/server/index.js"]
