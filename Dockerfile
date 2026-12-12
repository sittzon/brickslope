# Brickslope: the game, fieldkit's static host and the shared resort. No npm dependencies, so there is nothing to install.
FROM node:22-alpine
ENV NODE_ENV=production PORT=8080 HOST=0.0.0.0 TOYS_FILE=/data/toys.json TELEMETRY_FILE=/data/telemetry.jsonl
# the build shown in ⚙️ (the image has no .git): compose.yaml passes them on
ARG GIT_COMMIT=""
ARG GIT_BRANCH=""
ENV GIT_COMMIT=$GIT_COMMIT GIT_BRANCH=$GIT_BRANCH
WORKDIR /app
COPY package.json server.js resort.js build-info.js telemetry.js ./
COPY shared ./shared
COPY public ./public
# the engine parts the server and the page use (not its tests or examples)
COPY fieldkit/package.json ./fieldkit/
COPY fieldkit/server ./fieldkit/server
COPY fieldkit/pwa ./fieldkit/pwa
COPY fieldkit/core ./fieldkit/core
COPY fieldkit/wire ./fieldkit/wire
COPY fieldkit/gfx ./fieldkit/gfx
COPY fieldkit/quality ./fieldkit/quality
COPY fieldkit/client ./fieldkit/client
COPY fieldkit/audio ./fieldkit/audio
COPY fieldkit/input ./fieldkit/input
# the toys on the snow outlive a restart (a volume: the container itself is read-only)
RUN mkdir -p /data && chown node /data
VOLUME /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server.js"]
