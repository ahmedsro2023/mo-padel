/**
 * Delivers the login code. Phase 2 sends a WhatsApp template (SMS fallback);
 * until then it logs to the server console.
 */
export async function sendLoginCode(phone: string, code: string): Promise<void> {
  console.info(`[otp] ${phone} → ${code}`);
}

/**
 * Show the code on screen so the flow can be tested without WhatsApp:
 * always in development, and on a deployed test site when SHOW_LOGIN_CODE=1.
 * Turn SHOW_LOGIN_CODE off before real users sign up — anyone could log in as any phone.
 */
export const exposeDevCode = () =>
  !process.env.WHATSAPP_TOKEN && (process.env.NODE_ENV !== "production" || process.env.SHOW_LOGIN_CODE === "1");
