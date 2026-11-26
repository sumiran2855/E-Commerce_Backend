FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages ./packages
COPY apps/inventory-service ./apps/inventory-service
RUN pnpm install --frozen-lockfile && pnpm --filter inventory-service build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/apps/inventory-service/dist ./dist
COPY --from=builder /app/apps/inventory-service/package.json ./package.json
EXPOSE 4005
CMD ["node", "dist/main.js"]
