import { Resend } from "resend";

let resend;
export function getResend() {
  if (!resend) {
    if (!process.env.RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY not set");
    }
    resend = new Resend(process.env.RESEND_API_KEY);
  }
  return resend;
}

export async function sendVerificationEmail({ to, code, purpose }) {
  if (!process.env.RESEND_API_KEY) {
    if (process.env.NODE_ENV === "production") {
      throw Object.assign(new Error("Email service is not configured on the server"), { status: 503 });
    }
    console.warn(`[DEV EMAIL] Verification code for ${to} (${purpose}): ${code}`);
    return { devCode: code };
  }
  const r = getResend();
  const subject = purpose === "register" ? "Verify your email for CalSnap"
    : purpose === "login" ? "Your CalSnap sign-in code"
    : purpose === "google-link" ? "Link Google account to CalSnap"
    : "Reset your CalSnap password";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
      <div style="background: linear-gradient(135deg, #111 0%, #333 100%); border-radius: 20px; padding: 32px; text-align: center;">
        <div style="font-size: 48px; margin-bottom: 16px;">📸</div>
        <h1 style="color: #fff; margin: 0 0 8px; font-size: 28px;">CalSnap</h1>
        <p style="color: #aaa; margin: 0 0 24px;">Snap a photo. Know your calories.</p>
        
        <div style="background: #fff; border-radius: 16px; padding: 24px; text-align: center;">
          <p style="color: #666; margin: 0 0 16px; font-size: 16px;">Your verification code:</p>
          <div style="font-size: 42px; font-weight: 800; letter-spacing: 8px; color: #111; font-family: monospace;">${code}</div>
          <p style="color: #999; margin: 16px 0 0; font-size: 14px;">Expires in 10 minutes</p>
        </div>
        
        <p style="color: #888; margin: 24px 0 0; font-size: 13px;">
          If you didn't request this, you can safely ignore this email.
        </p>
      </div>
    </div>
  `;

  const { data, error } = await r.emails.send({
    from: process.env.EMAIL_FROM || "CalSnap <noreply@calsnap.ai>",
    to,
    subject,
    html,
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function sendWelcomeEmail({ to, name }) {
  if (!process.env.RESEND_API_KEY) return null;
  const r = getResend();
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
      <div style="background: linear-gradient(135deg, #111 0%, #333 100%); border-radius: 20px; padding: 32px; text-align: center;">
        <div style="font-size: 48px; margin-bottom: 16px;">📸</div>
        <h1 style="color: #fff; margin: 0 0 8px; font-size: 28px;">Welcome to CalSnap, ${name}!</h1>
        <p style="color: #aaa; margin: 0 0 24px;">Snap a photo. Know your calories.</p>
        
        <div style="background: #fff; border-radius: 16px; padding: 24px; text-align: left;">
          <h2 style="color: #111; margin: 0 0 16px; font-size: 20px;">Get started:</h2>
          <ul style="color: #333; margin: 0; padding-left: 20px; line-height: 1.8;">
            <li>Tap <strong>+</strong> to log your first meal</li>
            <li>Snap a photo or describe what you ate</li>
            <li>AI estimates calories & macros instantly</li>
            <li>Track weight, steps, water & progress</li>
          </ul>
        </div>
        
        <a href="${process.env.APP_URL || 'https://calsnap.ai'}" 
           style="display: inline-block; margin-top: 24px; padding: 14px 28px; background: #111; color: #fff; 
                  border-radius: 999px; font-weight: 600; text-decoration: none;">
          Open CalSnap
        </a>
      </div>
    </div>
  `;

  const { data, error } = await r.emails.send({
    from: process.env.EMAIL_FROM || "CalSnap <noreply@calsnap.ai>",
    to,
    subject: "Welcome to CalSnap! 📸",
    html,
  });

  if (error) throw new Error(error.message);
  return data;
}