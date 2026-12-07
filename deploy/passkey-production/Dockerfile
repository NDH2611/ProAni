FROM node:22-alpine
WORKDIR /app
COPY entry.mjs policy.mjs index.html browser.mjs ./
USER 1000:1000
CMD ["node","/app/entry.mjs"]
