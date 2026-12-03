/**
 * Delivers the login code. Phase 2 sends a WhatsApp template (SMS fallback);
 * until then it logs to the server console.
 */
export async function sendLoginCode(phone: string, code: string): Promise<void> {
  console.info(`[otp] ${phone} → ${code}`);
}

/** Dev builds show the code in the sheet so the flow can be tested without WhatsApp. */
export const exposeDevCode = () => process.env.NODE_ENV !== "production" && !process.env.WHATSAPP_TOKEN;
