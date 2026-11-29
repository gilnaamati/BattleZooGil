# Battlezoo game server (no npm dependencies). Serves the game and runs online matches.
FROM node:22-alpine
WORKDIR /app
COPY index.html ./
COPY assets ./assets
COPY src ./src
COPY server ./server
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server/server.js"]
