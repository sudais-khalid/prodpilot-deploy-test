FROM node:20-alpine

COPY . .

RUN npm install

EXPOSE 8080
USER node
CMD [ "npm", "run", "server"]
