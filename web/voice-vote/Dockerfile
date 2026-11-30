# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS build
WORKDIR /app/web/voice-vote
COPY web/voice-vote/package*.json ./
RUN npm ci
RUN npx playwright install --with-deps firefox
COPY web/voice-vote/src/ src/
COPY web/voice-vote/public/ public/
COPY web/voice-vote/index.html ./
COPY web/voice-vote/docker/vite.config.mjs docker/vite.config.mjs
COPY web/voice-vote/tests/audio-preload.test.mjs web/voice-vote/tests/audio-preload-browser.mjs tests/
COPY web/voice-vote/tests/portrait-pack.test.mjs tests/
COPY web/voice-vote/tests/head-layout-browser.mjs tests/
COPY web/voice-vote/tests/portrait-loading-browser.mjs tests/
COPY web/voice-vote/tests/fixtures/delayed-portrait.js tests/fixtures/
COPY web/voice-vote/tests/ranking-export-browser.mjs web/voice-vote/tests/ranking-export-fixture.html web/voice-vote/tests/ranking-export-fixture.jsx tests/
COPY web/voice-vote/tests/community-results-browser.mjs web/voice-vote/tests/community-results-fixture.jsx tests/
COPY web/voice-vote/tests/catalogue-cache-browser.mjs tests/
COPY web/voice-vote/tests/model-cache-browser.mjs web/voice-vote/tests/model-versions.test.mjs tests/
COPY web/voice-vote/model-versions.mjs ./
COPY web/voice-vote/viewer-equipment.mjs ./
COPY web/voice-vote/tests/viewer-equipment.test.mjs tests/
COPY web/voice-vote/portrait-pack.mjs web/voice-vote/portrait-pack-store.mjs ./
RUN node --test tests/audio-preload.test.mjs tests/portrait-pack.test.mjs tests/model-versions.test.mjs && npm run test:layout && npm run test:ranking && npm run test:community && npm run test:audio && node tests/catalogue-cache-browser.mjs && node tests/model-cache-browser.mjs
RUN npm run test:portraits
RUN node --test tests/viewer-equipment.test.mjs
RUN npm run build -- --config docker/vite.config.mjs

FROM node:24-alpine AS runtime
RUN apk add --no-cache nginx
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts && npm cache clean --force
COPY tools/import-forever-audio.js tools/import-forever-audio.js
COPY src/CameraModels.lua src/CameraProfiles.lua src/
COPY web/voice-vote/server.mjs web/voice-vote/portrait-camera.mjs web/voice-vote/viewer-lighting.mjs web/voice-vote/native-camera-samples.json web/voice-vote/portable-data.mjs web/voice-vote/serve.mjs web/voice-vote/
COPY web/voice-vote/diagnostics.mjs web/voice-vote/diagnostics.mjs
COPY web/voice-vote/viewer-equipment.mjs web/voice-vote/viewer-equipment.mjs
COPY web/voice-vote/portrait-pack-store.mjs web/voice-vote/portrait-pack-store.mjs
COPY web/voice-vote/model-versions.mjs web/voice-vote/model-versions.mjs
COPY web/voice-vote/docker/nginx.conf web/voice-vote/docker/nginx.conf
COPY --from=build /app/web/voice-vote/dist/ web/voice-vote/dist/
RUN mkdir -p /cache && chown node:node /cache
ENV NODE_ENV=production VOICE_VOTE_MODEL_CACHE=/cache
USER node
RUN --mount=type=bind,source=web/voice-vote/tests/nginx-compression.mjs,target=/tmp/nginx-compression.mjs,ro node /tmp/nginx-compression.mjs
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
CMD ["node","web/voice-vote/serve.mjs"]
