FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web-admin/package.json apps/web-admin/package.json
RUN pnpm install --filter @erp/web-admin... --frozen-lockfile=false

FROM deps AS build
COPY apps/web-admin apps/web-admin
RUN pnpm --filter @erp/web-admin build

FROM node:22-alpine
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/apps/web-admin apps/web-admin
WORKDIR /app/apps/web-admin
EXPOSE 3000
CMD ["pnpm", "start"]
