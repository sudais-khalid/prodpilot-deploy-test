FROM node:12 AS build
WORKDIR /usr/src/app
COPY package.json yarn.lock ./
RUN yarn
COPY . .
RUN yarn build

FROM node:12 AS runtime
WORKDIR /usr/src/app
RUN chown node:node /usr/src/app
COPY --from=build --chown=node:node /usr/src/app ./
USER node
CMD yarn start
