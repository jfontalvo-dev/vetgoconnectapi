# syntax=docker/dockerfile:1.4
# ─────────────────────────────────────────────────────────────────────────────
#  VetGoConnect API — Production Dockerfile
#  Target: Google Cloud Run  |  Runtime: Deno 2.x on Alpine Linux
#
#  Layer-caching strategy:
#    1. Copy deno.json + deno.lock (only changes when deps change)
#    2. deno install --frozen  ← cached until deps change
#    3. Copy source            ← invalidated only when code changes
#    4. deno cache src/main.ts ← TypeScript compilation baked into image
# ─────────────────────────────────────────────────────────────────────────────

# Pin to a specific Deno release for reproducible builds.
# Update this value intentionally when upgrading Deno.
ARG DENO_VERSION=2.3.3
FROM denoland/deno:alpine-${DENO_VERSION}

LABEL org.opencontainers.image.title="VetGoConnect API" \
      org.opencontainers.image.description="VetGoConnect veterinary platform backend — Deno + Hono + PostgreSQL" \
      org.opencontainers.image.source="https://github.com/your-org/vetgoconnect-api"

WORKDIR /app

# ─── Deno module cache ───────────────────────────────────────────────────────
# Store the cache in a dedicated directory so it survives the COPY step below.
ENV DENO_DIR=/deno-dir

# ─── Security: non-root user ─────────────────────────────────────────────────
# Create group + user and pre-allocate the cache dir with correct ownership.
RUN addgroup -S vetgo \
    && adduser -S vetgo -G vetgo \
    && mkdir /deno-dir \
    && chown vetgo:vetgo /deno-dir

# Drop to non-root for all subsequent RUN / CMD instructions
USER vetgo

# ─── Dependency layer (cache-friendly) ───────────────────────────────────────
# Copy ONLY the manifests first.  Docker will reuse this layer — and the next
# `deno install` layer — on every rebuild where deno.json/deno.lock are unchanged.
COPY --chown=vetgo:vetgo deno.json deno.lock ./

# Download & lock every dependency (JSR packages → DENO_DIR, npm → node_modules).
# --frozen ensures the lockfile is never modified during the build.
RUN deno install --frozen

# ─── Application source ───────────────────────────────────────────────────────
# node_modules/ is excluded by .dockerignore; the one created above is preserved.
COPY --chown=vetgo:vetgo . .

# ─── Ahead-of-time compilation ───────────────────────────────────────────────
# Type-checks all files and bakes the V8 bytecode into the image.
# Cold-start latency on Cloud Run drops significantly with this step.
RUN deno cache src/main.ts

# ─── Runtime ─────────────────────────────────────────────────────────────────
# Cloud Run injects PORT at container start; 8000 is the local fallback.
EXPOSE 8000

# Health check used by local `docker run`; Cloud Run uses its own probe.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- "http://localhost:${PORT:-8000}/health" || exit 1

# Explicit permission flags — principle of least privilege.
# --unstable-cron is required for Deno.cron (vaccine reminders).
CMD [ \
  "deno", "run", \
  "--allow-net", \
  "--allow-env", \
  "--allow-read", \
  "--unstable-cron", \
  "src/main.ts" \
]
