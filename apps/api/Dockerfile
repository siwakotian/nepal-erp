FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache openssl && corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
RUN pnpm install --filter @erp/api... --frozen-lockfile=false

FROM deps AS build
ENV DATABASE_URL="postgresql://erp:erp@postgres:5432/nepal_erp?schema=public"
COPY apps/api apps/api
RUN pnpm --filter @erp/api prisma:generate
RUN pnpm --filter @erp/api build

FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache openssl && corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/apps/api apps/api
WORKDIR /app/apps/api
EXPOSE 3001
CMD ["pnpm", "start"]
