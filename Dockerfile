FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    dos2unix \
    supervisor \
    && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY package.json tsconfig.json ./
COPY next.config.ts ./
COPY src ./src
COPY app ./app
COPY components ./components
COPY lib ./lib
COPY middleware.ts ./
COPY fixtures ./fixtures
COPY data/workspace-password.hash.example ./data/workspace-password.hash
COPY scripts ./scripts

RUN npx playwright install chromium --with-deps

RUN dos2unix /app/scripts/docker-entrypoint.sh /app/scripts/linux-ci-verify.sh \
    && chmod +x /app/scripts/docker-entrypoint.sh /app/scripts/linux-ci-verify.sh \
    && cp /app/scripts/supervisord.conf /etc/supervisor/supervisord.conf

RUN mkdir -p /data
ENV DATABASE_PATH=/data/monday-brief.db
ENV ARTIFACT_ROOT=/data/artifacts

EXPOSE 3000
ENV HOSTNAME=0.0.0.0
ENV BRIEFLOOP_RUNTIME_HEALTH=1
ENTRYPOINT ["/app/scripts/docker-entrypoint.sh"]
CMD ["supervisord", "-n", "-c", "/etc/supervisor/supervisord.conf"]