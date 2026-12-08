FROM node:22-alpine AS build
WORKDIR /frontend
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . ./
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile Caddyfile.railway security-headers.caddy /etc/caddy/
COPY --from=build /frontend/dist /srv
# On Railway (it sets RAILWAY_ENVIRONMENT_NAME) use Caddyfile.railway, otherwise the Docker Compose
# Caddyfile. CADDYFILE=<name> picks one by hand.
CMD ["sh", "-c", "f=${CADDYFILE:-$([ -n \"$RAILWAY_ENVIRONMENT_NAME$RAILWAY_ENVIRONMENT_ID\" ] && echo Caddyfile.railway || echo Caddyfile)}; exec caddy run --config /etc/caddy/$f --adapter caddyfile"]
