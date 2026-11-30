export function normalizePaymentReference(reference: string) {
  return reference.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function paymentDate(value: string) {
  return new Date(value).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });
}

export function paymentPeso(value: number) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(value);
}

export function downPaymentQuote(total: number, rate: number) {
  const fraction = Math.max(0.1, Math.min(1, rate));
  const dueNow = Math.round(total * fraction * 100) / 100;
  return { dueNow, balanceAtPickup: total - dueNow, percent: fraction * 100 };
}

export const safetyDepositCopy = "Refundable. The owner returns it after the vehicle comes back in good condition.";

export function paymentDeadline(booking: { payment_due_at: string | null; payment_resubmit_due_at: string | null }) {
  return [booking.payment_due_at, booking.payment_resubmit_due_at].filter(Boolean).sort().at(-1);
}
