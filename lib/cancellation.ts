export const refundOwnerCopy = "The refund is sent by the vehicle owner. Kuyog Bohol helps record and track it.";
export const cancellableStatuses = ["awaiting_payment", "payment_review", "confirmed"];

export function refundSupportCopy(days: number) {
  return `The owner sends your refund to the account you paid from. Contact support if you haven't received it within ${days} days.`;
}

export function cancellationRule(hours: number, percent: number) {
  return `Cancel at least ${hours} hours before pickup for a full refund. After the cutoff, the owner keeps ${percent}% of your verified down payment.`;
}

export function formatCutoff(date: string) {
  return new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date(date)) + " (Manila time)";
}

export function refundMoney(amount: number) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(amount);
}

export function cancellationPreview({ start, pickupTime, pickupHour, hours, reservation, percent }: {
  start?: string;
  pickupTime?: string;
  pickupHour?: number;
  hours: number;
  reservation: number;
  percent: number;
}) {
  const time = pickupTime ?? (pickupHour == null ? "" : `${String(pickupHour).padStart(2, "0")}:00`);
  const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
  const deadlineTimestamp = start && validTime ? Date.parse(`${start}T${time}:00+08:00`) - hours * 3_600_000 : Number.NaN;
  const deadline = Number.isFinite(deadlineTimestamp) ? new Date(deadlineTimestamp) : null;
  const fee = Math.round(reservation * percent) / 100;
  return { deadline, fee, refund: reservation - fee };
}

export type CancellationSnapshot = {
  cancel_free_until: string | null;
  cancel_fee_percent: number | null;
  amount_paid_online: number;
};
