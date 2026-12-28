FROM node:20-slim

WORKDIR /app

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev

# Copy application source and 3D assets
COPY server.js ./
COPY src ./src
COPY public ./public

# Persistent data folder for game_db.json & .token_secret
RUN mkdir -p /app/data

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=2567

EXPOSE 2567

CMD ["node", "server.js"]
