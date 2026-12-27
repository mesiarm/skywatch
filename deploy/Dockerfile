FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY apps ./apps
ENV NODE_ENV=production
# Sem sa pripája volume s odbermi.
RUN mkdir data && chown node:node data
USER node
CMD ["node", "--use-system-ca", "apps/server/src/main.js"]
