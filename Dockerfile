FROM node:24 AS build
WORKDIR /app
RUN npm install -g pnpm@9
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .

FROM node:24-slim AS runtime
WORKDIR /app
RUN chown node:node /app
COPY --from=build --chown=node:node /app ./
ENV PORT=3000
EXPOSE 3000
USER node
CMD ["npm", "start"]
