# 1) build
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_TG_BOT_URL=https://t.me/
ENV VITE_TG_BOT_URL=$VITE_TG_BOT_URL
RUN npm run build

# 2) serve
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
