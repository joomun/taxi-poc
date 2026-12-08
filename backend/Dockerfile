FROM node:22-alpine
WORKDIR /app
COPY package.json server.js ./
COPY data/seed.json ./data/seed.json
ENV PORT=8787 SERVE_FRONTEND=0
EXPOSE 8787
# Mount a volume on /app/data so prices survive restarts
CMD ["node", "server.js"]
