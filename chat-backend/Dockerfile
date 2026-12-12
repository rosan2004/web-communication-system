FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY server.js ./
COPY models ./models

RUN mkdir -p uploads

EXPOSE 3000

CMD ["npm", "start"]
