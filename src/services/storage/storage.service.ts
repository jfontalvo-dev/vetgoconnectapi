import { env } from "../../config/env.ts";

// ─── Internal token cache (module-level, shared across service instances) ────
let tokenCache: { value: string; expiresAt: number } | null = null;

// URL-safe base64 without padding — required for JWT signing
function base64url(data: string | Uint8Array): string {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

async function fetchTokenFromMetadataServer(): Promise<{ value: string; expiresAt: number }> {
  const resp = await fetch(
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
    { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(3_000) },
  );
  if (!resp.ok) throw new Error(`Metadata server returned ${resp.status}`);
  const data = await resp.json() as { access_token: string; expires_in: number };
  return {
    value: data.access_token,
    // Expire 60 s early to avoid using a token right at its edge
    expiresAt: Date.now() + (data.expires_in - 60) * 1_000,
  };
}

async function fetchTokenFromServiceAccountKey(keyPath: string): Promise<{ value: string; expiresAt: number }> {
  const raw = JSON.parse(await Deno.readTextFile(keyPath)) as {
    private_key: string;
    client_email: string;
  };

  // Strip PEM armor and decode to DER bytes
  const pem = raw.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\n/g, "");
  const keyBytes = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBytes,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const now = Math.floor(Date.now() / 1_000);
  const claims = {
    iss: raw.client_email,
    scope: "https://www.googleapis.com/auth/devstorage.read_write",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3_600,
  };

  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify(claims));
  const unsigned = `${header}.${payload}`;

  const sigBytes = await crypto.subtle.sign(
    { name: "RSASSA-PKCS1-v1_5" },
    cryptoKey,
    new TextEncoder().encode(unsigned),
  );
  const assertion = `${unsigned}.${base64url(new Uint8Array(sigBytes))}`;

  const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!tokenResp.ok) {
    const body = await tokenResp.text();
    throw new Error(`Token exchange failed (${tokenResp.status}): ${body}`);
  }

  const data = await tokenResp.json() as { access_token: string; expires_in: number };
  return {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1_000,
  };
}

async function getAccessToken(): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.expiresAt) return tokenCache.value;

  let result: { value: string; expiresAt: number };

  try {
    result = await fetchTokenFromMetadataServer();
  } catch {
    // Not on GCE/Cloud Run — fall back to local service account key
    const keyPath = env.GOOGLE_APPLICATION_CREDENTIALS;
    if (!keyPath) {
      throw new Error(
        "GCS credentials not available: not on GCE and GOOGLE_APPLICATION_CREDENTIALS is unset",
      );
    }
    result = await fetchTokenFromServiceAccountKey(keyPath);
  }

  tokenCache = result;
  return result.value;
}

// ─── StorageService ───────────────────────────────────────────────────────────

export class StorageService {
  readonly #bucket: string;

  constructor() {
    this.#bucket = env.GCS_BUCKET_NAME;
  }

  /**
   * Uploads a `File` (from multipart form data) to GCS.
   * Returns the public HTTPS URL.
   */
  async uploadFile(file: File, folder: string): Promise<string> {
    const ext = file.name.split(".").pop() ?? "bin";
    const objectName = `${folder}/${crypto.randomUUID()}.${ext}`;
    return await this.#upload(await file.arrayBuffer(), file.type, objectName);
  }

  /**
   * Uploads raw bytes with an explicit MIME type to GCS.
   * Returns the public HTTPS URL.
   */
  async uploadBytes(
    bytes: Uint8Array,
    mimeType: string,
    filename: string,
    folder: string,
  ): Promise<string> {
    const objectName = `${folder}/${crypto.randomUUID()}_${filename}`;
    return await this.#upload(bytes.buffer as ArrayBuffer, mimeType, objectName);
  }

  /**
   * Decodes a base64 (or base64url) string and uploads it to GCS.
   * Useful for clients that send the image as a JSON string instead of multipart.
   */
  async uploadBase64(
    b64: string,
    mimeType: string,
    filename: string,
    folder: string,
  ): Promise<string> {
    // Accept both standard base64 and base64url (mobile SDKs may use either)
    const normalized = b64.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return await this.uploadBytes(bytes, mimeType, filename, folder);
  }

  async #upload(buffer: ArrayBuffer, contentType: string, objectName: string): Promise<string> {
    const token = await getAccessToken();
    const encodedName = encodeURIComponent(objectName);

    const resp = await fetch(
      `https://storage.googleapis.com/upload/storage/v1/b/${this.#bucket}/o` +
        `?uploadType=media&name=${encodedName}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": contentType,
          "Content-Length": String(buffer.byteLength),
          // Set public cache for media assets
          "x-goog-meta-cache-control": "public, max-age=31536000",
        },
        body: buffer,
      },
    );

    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(`GCS upload failed (${resp.status}): ${body}`);
    }

    // Public URL — assumes the bucket grants allUsers Storage Object Viewer
    return `https://storage.googleapis.com/${this.#bucket}/${objectName}`;
  }
}

// Singleton — avoids re-reading the key file on every request
export const storageService = new StorageService();
