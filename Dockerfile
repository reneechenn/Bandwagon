# Bandwagon's crew server, for any host that runs a Dockerfile (Railway, Fly.io, Render).
# Builds the web app too, so the same address works in a browser.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx tsc -b && npx vite build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data WEB_DIR=/app/dist
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY src ./src
COPY --from=build /app/dist ./dist
# /data must be the host's persistent disk (attach a volume at /data in the host's
# dashboard), or accounts and photos vanish on redeploy. No VOLUME line: Railway refuses it.
EXPOSE 8080
HEALTHCHECK CMD node -e "fetch('http://localhost:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server/main.ts"]
