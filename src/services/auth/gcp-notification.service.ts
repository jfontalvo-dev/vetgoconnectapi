import { env } from "../../config/env.ts";

export type NotificationChannel = "email" | "sms";

export interface OtpDispatchPayload {
  channel: NotificationChannel;
  destination: string; // email address or E.164 phone number
  code: string;
  recipientName?: string;
}

/**
 * Dispatches OTP codes via a Google Cloud Function (HTTP trigger).
 *
 * Deployment architecture:
 *   API (Deno/Cloud Run) ──POST──▶ Cloud Function URL
 *                                      └─▶ Cloud Function (Node/Python) reads
 *                                            secrets from Secret Manager, then:
 *                                            • email → SendGrid / Gmail API
 *                                            • SMS   → Twilio / Google Cloud SMS
 *
 * Authentication: shared secret header (X-Function-Secret).
 * For production use OIDC service-account tokens instead; the Cloud Function
 * can then verify the identity without any shared secret at all.
 *
 * Dev fallback: when GCP_NOTIFICATION_FUNCTION_URL is absent the OTP is only
 * printed to stdout so local development never requires a live GCP deployment.
 */
export class GcpNotificationService {
  async dispatchOtp(payload: OtpDispatchPayload): Promise<void> {
    const functionUrl = env.GCP_NOTIFICATION_FUNCTION_URL;

    if (!functionUrl) {
      // Development / test — never reaches GCP
      console.log(
        `[DEV OTP] ${payload.channel.toUpperCase()} → ${payload.destination} | Code: ${payload.code} (expires in ${env.OTP_EXPIRES_IN_MINUTES} min)`,
      );
      return;
    }

    const response = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Replace with a service-account OIDC token in production:
        //   const { GoogleAuth } = await import("google-auth-library");
        //   const token = await new GoogleAuth().getIdTokenClient(functionUrl).getRequestHeaders();
        "X-Function-Secret": env.GCP_FUNCTION_SECRET,
      },
      body: JSON.stringify({
        channel: payload.channel,
        destination: payload.destination,
        templateData: {
          recipientName: payload.recipientName ?? "Usuario",
          code: payload.code,
          expiresInMinutes: env.OTP_EXPIRES_IN_MINUTES,
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `GCP notification failed [${response.status}]: ${detail || response.statusText}`,
      );
    }
  }
}
