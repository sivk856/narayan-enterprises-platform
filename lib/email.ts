import nodemailer from "nodemailer";

export async function sendEmailOtp(to: string, code: string, purpose: "SIGNUP" | "LOGIN" | "PASSWORD_RESET") {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    throw new Error("Email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and SMTP_FROM.");
  }
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });
  const purposeText = purpose === "SIGNUP" ? "verify your email and create your account" : purpose === "LOGIN" ? "sign in to your account" : "reset your password";
  await transport.sendMail({
    from: SMTP_FROM,
    to,
    subject: "Your Narayan Enterprises verification code",
    text: `Your verification code to ${purposeText} is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#152b45"><h2>Narayan Enterprises</h2><p>Use this code to ${purposeText}:</p><div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:18px;background:#f1f5f9;border-radius:12px;text-align:center">${code}</div><p>This code expires in 10 minutes. Never share it with anyone.</p></div>`,
  });
}
