# =========================================================================
# Converiqo Enterprise Suite — Multi-Stage Production Dockerfile
# Security Hardened: Non-root user, minimal Alpine base, dumb-init PID 1
# =========================================================================

# --- Stage 1: Build & Dependencies ---
FROM node:20-alpine AS builder

WORKDIR /app

# Install native dependencies required for build and Prisma compilation
RUN apk add --no-cache openssl libc6-compat python3 make g++

# Install dependencies with frozen lockfile
COPY package.json package-lock.json ./
RUN npm ci

# Copy Prisma schema and generate type-safe client
COPY prisma ./prisma
RUN npx prisma generate

# Copy source and TypeScript configuration
COPY tsconfig.json ./
COPY src ./src

# Compile TypeScript to JavaScript in /dist
RUN npm run build

# Prune development dependencies for minimal production footprint
RUN npm prune --omit=dev

# --- Stage 2: Production Runtime ---
FROM node:20-alpine AS runner

WORKDIR /app

# Install minimal runtime dependencies (openssl for Prisma, dumb-init for clean signal handling)
RUN apk add --no-cache openssl dumb-init

# Security: Create and run under unprivileged non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Production environment configuration
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

# Copy runtime assets and artifacts from builder
COPY --from=builder --chown=nodejs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/prisma ./prisma

# Create uploads directory with appropriate ownership
RUN mkdir -p /app/uploads && chown -R nodejs:nodejs /app/uploads

USER nodejs

EXPOSE 3000

# Container liveness probe
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/server.js"]
