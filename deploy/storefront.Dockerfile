# Build from the repository root: docker build -f deploy/storefront.Dockerfile -t metal-storefront .
FROM node:22-slim AS build
RUN npm install -g bun@1.4.5
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile
ARG NEXT_PUBLIC_SHOP_NAME
ARG NEXT_PUBLIC_SHOP_PHONE
ARG NEXT_PUBLIC_SITE_URL
ENV STANDALONE=1 NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_SHOP_NAME=$NEXT_PUBLIC_SHOP_NAME NEXT_PUBLIC_SHOP_PHONE=$NEXT_PUBLIC_SHOP_PHONE NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
RUN cd apps/storefront && bun run build && cp -r public .next/standalone/apps/storefront/ && cp -r .next/static .next/standalone/apps/storefront/.next/

FROM node:22-slim
ENV NODE_ENV=production PORT=8000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/storefront/.next/standalone ./
USER node
EXPOSE 8000
CMD ["node", "apps/storefront/server.js"]
