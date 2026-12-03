FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY frontend/scripts/build-web.mjs frontend/scripts/validate-web-assets.mjs frontend/scripts/conference-assets.mjs ./frontend/scripts/
COPY frontend/src ./frontend/src
COPY frontend/public ./frontend/public
COPY threejs-conference/LICENSE ./threejs-conference/
COPY threejs-conference/public ./threejs-conference/public
COPY database/catalog.json ./database/catalog.json
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node backend/server.mjs ./backend/server.mjs
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "backend/server.mjs"]
