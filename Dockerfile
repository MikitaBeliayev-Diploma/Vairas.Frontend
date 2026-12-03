# Angular SPA image: production build served by unprivileged nginx.
# The browser calls same-origin /api (apiBaseUrl "" in public/config.json); nginx forwards it to the Gateway
# named by GATEWAY_URL at container start, so one image serves every environment.
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
ENV GATEWAY_URL=http://gateway:8080
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist/vairas/browser /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
