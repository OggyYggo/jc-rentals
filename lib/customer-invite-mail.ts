import { sendContactEmail } from "@/lib/contact/mail";

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function sendCustomerInvite(email: string, name: string, link: string, attempt: string) {
  const first = name.split(/\s+/)[0];
  const expiry = "This link works once and expires within 7 days.";
  const ignore = "If you weren’t expecting this, you can ignore this email.";
  const setup = "You choose your own password and which documents to upload.";
  return sendContactEmail({
    to: email,
    subject: "You're invited to Kuyog Bohol",
    idempotencyKey: `customer-invite/${attempt}`,
    text: `Hi ${first},\n\nYou’re invited to join Kuyog Bohol. ${setup}\n\nSet up my account: ${link}\n\n${expiry}\n${ignore}`,
    html: `<main style="font:16px Arial,sans-serif;color:#0F2342;max-width:520px;margin:24px auto;padding:24px;background:#F3F9FF;border-radius:16px"><p style="color:#0A3D91;font-weight:bold">Kuyog Bohol</p><h1 style="font-size:25px">Hi ${escapeHtml(first)}, you’re invited</h1><p>${setup}</p><p><a style="display:inline-block;background:#0A47B1;color:white;border-radius:10px;padding:14px 20px;text-decoration:none" href="${escapeHtml(link)}">Set up my account</a></p><p>${expiry}</p><p>${ignore}</p></main>`,
  });
}
