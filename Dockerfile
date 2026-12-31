FROM node:22-alpine
RUN apk add --no-cache libc6-compat openssl curl
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# Public values are built into the browser bundle, so they are needed here.
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_DEMO_VIDEO_URL
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY} \
    NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL} \
    NEXT_PUBLIC_DEMO_VIDEO_URL=${NEXT_PUBLIC_DEMO_VIDEO_URL} \
    NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in \
    NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up \
    NEXT_TELEMETRY_DISABLED=1 \
    WORKFLOW_TARGET_WORLD=@workflow/world-postgres \
    PORT=3000

COPY . .
# Nothing connects to a database during the build; Prisma only needs an address to be set.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run build && chown -R node:node .next

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1
CMD ["npm", "start"]
