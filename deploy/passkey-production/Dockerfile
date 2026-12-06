FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-fund --no-audit && npm audit --omit=dev --audit-level=high && npm cache clean --force
COPY entry.mjs policy.mjs index.html browser.mjs ./
USER 1000:1000
CMD ["node","/app/entry.mjs"]
