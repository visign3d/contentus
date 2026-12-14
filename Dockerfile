FROM node:20-alpine

WORKDIR /app

# Copy standalone application files (zero external npm dependencies)
COPY package.json index.js supabaseAuth.js seed-supabase.js domains.md ./
COPY src ./src
COPY ui ./ui

# Create writable runtime directories for local cache & uploads
RUN mkdir -p /app/data /app/uploads && chown -R node:node /app

USER node

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4174
ENV MEMORY_PATH=/app/data/memory.json
ENV UPLOADS_DIR=/app/uploads
ENV AUTO_SYNC_SUPABASE=true

EXPOSE 4174

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4174) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "index.js"]
