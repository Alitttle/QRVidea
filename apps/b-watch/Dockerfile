# Base image
FROM registry-vpc.cn-shenzhen.aliyuncs.com/polyv/npm-build:node20

# Create app directory
WORKDIR /data/service-render

# Bundle app source
COPY . .

ENV PORT=10400

# Install dependencies
RUN npm ci --unsafe-perm
RUN npm run build
RUN npm run publish

# Expose the port on which the app will run
EXPOSE 10400

# ---------------------------------------------------------------------------
# Private deploy (DEPLOY_MODE=private): inject runtime env — do NOT bake secrets
# into the image. Nuxt public runtimeConfig is overridable via NUXT_PUBLIC_* at
# container start. Typical compose/k8s env (see .env.private.example):
#   NUXT_PUBLIC_API_BASE_URL=http://127.0.0.1:30015
#   NUXT_SERVICE_API_DOMAIN=http://127.0.0.1:30015
#   NUXT_PUBLIC_PLAYER_SCRIPT_URL=http://127.0.0.1:30088/vod-player.min.js
#   NUXT_PUBLIC_VOD_HLS_DOMAIN=http://127.0.0.1:30090
# Cloud builds leave these unset and keep existing cicd/pm2 defaults.
# ---------------------------------------------------------------------------

# Start the server using the production build
ENTRYPOINT ["sh", "-c", "npm start"]
