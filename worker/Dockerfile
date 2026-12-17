FROM node:24-trixie-slim@sha256:dba4ec110a0d6a2f5c030319586a231e634325e344b80577e25f9cbf303aa6f7
WORKDIR /srv/paco
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates ffmpeg python3 python3-pil python3-numpy g++ libespeak-ng1 espeak-ng-data \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi && \
    npm install -g pnpm@11.25.0 && pnpm install --frozen-lockfile

ENV NODE_ENV=production PACO_KIT_DIR=/mnt/kit PACO_CACHE_DIR=/var/cache/paco PACO_HEALTH_FILE=/tmp/paco-heartbeat
# Le contexte est limité par Dockerfile.dockerignore, sans kit ni secrets.
# Une seule couche pour les sources et les contrôles hors réseau.
RUN --network=none --mount=type=bind,target=/source \
    cp -R /source/app /source/config /source/lib /source/worker . \
    && chmod a+r package.json tsconfig.json && chmod -R a+rX app config lib worker \
    && install -d -m 0700 -o node -g node /var/cache/paco \
    && python3 -c 'import numpy, PIL' && ffprobe -version >/dev/null \
    && ffmpeg -hide_banner -encoders | grep -qw libx264 \
    && node_modules/.bin/tsx -e 'require("./worker/studio-reconcile"); require("./worker/weekly"); require("./worker/health"); require("./worker/library"); require("./worker/jobs"); require("./worker/tiktok")'
USER node
ENTRYPOINT ["/srv/paco/node_modules/.bin/tsx", "worker/runner.ts"]
HEALTHCHECK --interval=60s --start-period=90s --timeout=10s --retries=2 \
    CMD ["node","-e","const stamp = Date.parse(require('node:fs').readFileSync(process.env.PACO_HEALTH_FILE,'utf8')); const age = Date.now() - stamp; process.exit(age >= 0 && age < 180000 ? 0 : 1)"]
