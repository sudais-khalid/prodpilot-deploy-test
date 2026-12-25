FROM node:24 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-slim AS runtime
WORKDIR /app
RUN chown node:node /app
COPY --from=build --chown=node:node /app ./
ENV PORT=3000
EXPOSE 3000
USER node
CMD ["node", "dist/index.js"]
