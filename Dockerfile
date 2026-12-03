# Stage 1: Build React Frontend
FROM node:22-slim AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Production Server (serves API + built Frontend + Media)
FROM node:22-slim
WORKDIR /app/server

# Install ffmpeg (optional, needed only if running db:init sample generator)
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*

COPY server/package*.json ./
RUN npm ci --omit=dev

COPY server/ ./
COPY --from=client-builder /app/client/dist /app/client/dist

RUN mkdir -p /app/server/uploads/thumbnails /app/server/uploads/videos /app/server/uploads/tmp

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000
CMD ["node", "src/server.js"]
