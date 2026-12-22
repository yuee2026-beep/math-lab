FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json index.html config.json ./
COPY src ./src
COPY assets ./assets
COPY teacher ./teacher
COPY scripts/build.mjs ./scripts/build.mjs
COPY backend ./backend
RUN node scripts/build.mjs && mkdir -p /data && chown node:node /data
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATABASE_PATH=/data/math-lab.sqlite
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "backend/server.mjs"]
