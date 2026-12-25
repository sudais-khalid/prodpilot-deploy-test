FROM node:10 AS build
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm install
COPY . .

FROM node:10 AS runtime
WORKDIR /usr/src/app
RUN chown node:node /usr/src/app
COPY --from=build --chown=node:node /usr/src/app ./
EXPOSE 3000
USER node
CMD [ "npm", "start" ]
