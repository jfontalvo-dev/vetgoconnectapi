#!/usr/bin/env bash
# =============================================================================
#  The Novapet API — GCP Deployment Script
#  Usage: bash deploy.sh [--skip-build] [--skip-secrets]
#
#  Prerequisites:
#    • gcloud CLI installed and authenticated  (gcloud auth login)
#    • Docker running locally (only needed for local image test, not Cloud Build)
#    • A Cloud SQL PostgreSQL instance already created
# =============================================================================
set -euo pipefail

# ─── 1. CONFIGURATION — edit all values marked ★ ─────────────────────────────

PROJECT_ID="your-gcp-project-id"          # ★ GCP project ID
REGION="us-central1"                       # ★ Cloud Run & Artifact Registry region
SERVICE_NAME="the-novapet-api"
DENO_VERSION="2.3.3"                       # Must match ARG DENO_VERSION in Dockerfile

# Cloud SQL instance name (format: PROJECT:REGION:INSTANCE_NAME)
CLOUD_SQL_INSTANCE="${PROJECT_ID}:${REGION}:the-novapet-db"   # ★

# Artifact Registry
AR_REPO="the-novapet"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}"

# Dedicated service account (least-privilege)
SERVICE_ACCOUNT="the-novapet-sa@${PROJECT_ID}.iam.gserviceaccount.com"  # ★ (create below)

# Frontend origin for CORS  ★
CORS_ORIGIN="https://your-frontend-domain.com"

# OTP configuration
OTP_EXPIRES_IN_MINUTES="10"

# GCP Notification Cloud Function URL (leave empty to keep console fallback)
GCP_NOTIFICATION_FUNCTION_URL=""           # ★ set after you deploy the function

# ─── Parse flags ─────────────────────────────────────────────────────────────
SKIP_BUILD=false
SKIP_SECRETS=false
for arg in "$@"; do
  case $arg in
    --skip-build)   SKIP_BUILD=true ;;
    --skip-secrets) SKIP_SECRETS=true ;;
  esac
done

# ─── 2. SET ACTIVE PROJECT ───────────────────────────────────────────────────
echo "▶ Setting GCP project to ${PROJECT_ID}..."
gcloud config set project "${PROJECT_ID}"

# ─── 3. ENABLE REQUIRED APIs ─────────────────────────────────────────────────
echo "▶ Enabling GCP APIs (idempotent)..."
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  sqladmin.googleapis.com \
  secretmanager.googleapis.com \
  artifactregistry.googleapis.com \
  iam.googleapis.com

# ─── 4. ARTIFACT REGISTRY — create repository if it doesn't exist ────────────
echo "▶ Ensuring Artifact Registry repository exists..."
gcloud artifacts repositories describe "${AR_REPO}" \
  --location="${REGION}" > /dev/null 2>&1 || \
gcloud artifacts repositories create "${AR_REPO}" \
  --repository-format=docker \
  --location="${REGION}" \
  --description="The Novapet container images"

# Authorize Docker to push to Artifact Registry
gcloud auth configure-docker "${REGION}-docker.pkg.dev" --quiet

# ─── 5. SERVICE ACCOUNT — create if it doesn't exist ─────────────────────────
echo "▶ Ensuring service account exists..."
gcloud iam service-accounts describe "${SERVICE_ACCOUNT}" > /dev/null 2>&1 || \
gcloud iam service-accounts create "the-novapet-sa" \
  --display-name="The Novapet Cloud Run SA" \
  --description="Least-privilege SA for the-novapet-api on Cloud Run"

# Grant only the roles the service actually needs
for ROLE in \
  roles/cloudsql.client \
  roles/secretmanager.secretAccessor \
  roles/run.invoker; do
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${SERVICE_ACCOUNT}" \
    --role="${ROLE}" \
    --condition=None \
    --quiet
done

# ─── 6. SECRETS — create in Secret Manager (run once; skip on re-deploys) ────
if [[ "${SKIP_SECRETS}" == "false" ]]; then
  echo "▶ Creating Secret Manager secrets..."
  echo ""
  echo "  You will be prompted for each secret value."
  echo "  For DATABASE_URL use the format:"
  echo "  postgresql://DB_USER:DB_PASSWORD@localhost/DB_NAME"
  echo "  Keep 'localhost' as the host — it is ignored at runtime when"
  echo "  DB_SOCKET_PATH is set; the socket takes precedence."
  echo ""

  create_or_update_secret() {
    local name="$1"
    local prompt="$2"
    read -rsp "  ${prompt}: " value
    echo ""
    if gcloud secrets describe "${name}" > /dev/null 2>&1; then
      printf '%s' "${value}" | gcloud secrets versions add "${name}" --data-file=-
      echo "  ✓ Updated secret: ${name}"
    else
      printf '%s' "${value}" | gcloud secrets create "${name}" \
        --replication-policy=automatic \
        --data-file=-
      echo "  ✓ Created secret: ${name}"
    fi
    # Grant the service account access to each secret
    gcloud secrets add-iam-policy-binding "${name}" \
      --member="serviceAccount:${SERVICE_ACCOUNT}" \
      --role="roles/secretmanager.secretAccessor" \
      --quiet
  }

  create_or_update_secret "vetgo-db-url"              "DATABASE_URL (postgresql://user:pass@/dbname)"
  create_or_update_secret "vetgo-jwt-secret"          "JWT_SECRET (>=32 random chars)"
  create_or_update_secret "vetgo-gcp-function-secret" "GCP_FUNCTION_SECRET (shared header secret)"
fi

# ─── 7. BUILD IMAGE WITH CLOUD BUILD ─────────────────────────────────────────
if [[ "${SKIP_BUILD}" == "false" ]]; then
  echo ""
  echo "▶ Building image with Google Cloud Build..."
  echo "  Image: ${IMAGE}:latest"
  echo ""

  gcloud builds submit \
    --tag "${IMAGE}:latest" \
    --build-arg "DENO_VERSION=${DENO_VERSION}" \
    --timeout=20m \
    .

  echo "  ✓ Build complete."
fi

# ─── 8. DEPLOY TO CLOUD RUN ──────────────────────────────────────────────────
echo ""
echo "▶ Deploying to Cloud Run (${REGION})..."

# Build the --set-env-vars string (non-secret values only)
ENV_VARS="DENO_ENV=production"
ENV_VARS+=",CORS_ORIGIN=${CORS_ORIGIN}"
ENV_VARS+=",DB_SOCKET_PATH=/cloudsql/${CLOUD_SQL_INSTANCE}"
ENV_VARS+=",DATABASE_SSL=disable"
ENV_VARS+=",OTP_EXPIRES_IN_MINUTES=${OTP_EXPIRES_IN_MINUTES}"
if [[ -n "${GCP_NOTIFICATION_FUNCTION_URL}" ]]; then
  ENV_VARS+=",GCP_NOTIFICATION_FUNCTION_URL=${GCP_NOTIFICATION_FUNCTION_URL}"
fi

gcloud run deploy "${SERVICE_NAME}" \
  --image "${IMAGE}:latest" \
  --platform managed \
  --region "${REGION}" \
  --service-account "${SERVICE_ACCOUNT}" \
  --add-cloudsql-instances "${CLOUD_SQL_INSTANCE}" \
  --set-env-vars "${ENV_VARS}" \
  --set-secrets "DATABASE_URL=vetgo-db-url:latest,JWT_SECRET=vetgo-jwt-secret:latest,GCP_FUNCTION_SECRET=vetgo-gcp-function-secret:latest" \
  --min-instances 0 \
  --max-instances 10 \
  --memory 512Mi \
  --cpu 1 \
  --port 8000 \
  --timeout 30 \
  --allow-unauthenticated

echo ""
echo "✅ Deployment complete!"
echo ""
SERVICE_URL=$(gcloud run services describe "${SERVICE_NAME}" \
  --platform managed \
  --region "${REGION}" \
  --format "value(status.url)")
echo "   Service URL : ${SERVICE_URL}"
echo "   Health check: ${SERVICE_URL}/health"
echo ""
echo "Next steps:"
echo "  • Run DB migrations: gcloud run jobs execute the-novapet-migrate --region ${REGION}"
echo "  • View logs:         gcloud run services logs read ${SERVICE_NAME} --region ${REGION}"
echo "  • Update secrets:    gcloud secrets versions add vetgo-jwt-secret --data-file=-"
