# The backend and both panels. Build from the repository root:
#   docker build -f deploy/api.Dockerfile --build-arg MERCUR_BACKEND_URL=https://api.example.com -t metal-api .
FROM node:22-slim AS build
RUN npm install -g bun@1.4.5
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile
# The panels keep this address, so an image belongs to one environment.
ARG MERCUR_BACKEND_URL
ENV NODE_ENV=production MERCUR_BACKEND_URL=$MERCUR_BACKEND_URL MEDUSA_DISABLE_TELEMETRY=true
RUN cd apps/admin && bun run build && cd ../vendor && bun run build && cd ../../packages/api && bun run build

FROM node:22-slim
ENV NODE_ENV=production MEDUSA_DISABLE_TELEMETRY=true
WORKDIR /app
COPY --from=build --chown=node:node /app /app
WORKDIR /app/packages/api/.medusa/server
# Only used without S3_BUCKET. Mount volumes here to keep the files.
RUN mkdir -p static private/uploads && chown node:node static private private/uploads
USER node
EXPOSE 9000
CMD ["/app/packages/api/node_modules/.bin/medusa", "start"]
