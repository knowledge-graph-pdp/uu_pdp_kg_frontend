FROM node:24-alpine3.24 AS builder

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

RUN npm run build


FROM nginxinc/nginx-unprivileged:1.30-alpine3.24 AS runtime

# Entrypoint nginx merender template ini ke /etc/nginx/conf.d/default.conf;
# hanya variabel yang terdefinisi (BACKEND_URL) yang disubstitusi.
ENV BACKEND_URL=http://host.docker.internal:8000

COPY nginx.conf.template /etc/nginx/templates/default.conf.template

COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD ["wget", "-qO-", "http://127.0.0.1:8080/healthz"]

CMD ["nginx", "-g", "daemon off;"]
