FROM node:24-trixie-slim
WORKDIR /srv/paco
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates ffmpeg python3 python3-pil python3-numpy g++ libespeak-ng1 espeak-ng-data \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi && \
    npm install -g pnpm@11.25.0 && pnpm install --frozen-lockfile
COPY app/auth/config.ts ./app/auth/config.ts
COPY lib/studio ./lib/studio
COPY worker ./worker

ENV NODE_ENV=production PACO_KIT_DIR=/mnt/kit PACO_CACHE_DIR=/var/cache/paco
# Les sources peuvent être en mode 0600 sur le poste de construction.
RUN chmod a+r package.json tsconfig.json && chmod -R a+rX app lib worker \
    && mkdir -p /var/cache/paco && chown node:node /var/cache/paco
USER node
ENTRYPOINT ["/srv/paco/node_modules/.bin/tsx", "worker/runner.ts"]
