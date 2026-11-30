export const commissionBookingFilter = "status.in.(confirmed,picked_up,returned,completed),and(status.eq.cancelled,cancel_fee_amount.gt.0)";

type BookingRevenue = { status: string; cancel_fee_amount: number; total_price: number; agent_markup_total?: number };

export function hasKeptFee(booking: BookingRevenue) {
  return booking.status === "cancelled" && Number(booking.cancel_fee_amount) > 0;
}

export function earnsCommission(booking: BookingRevenue) {
  return hasKeptFee(booking) || ["confirmed", "picked_up", "returned", "completed"].includes(booking.status);
}

export function bookingRevenue(booking: BookingRevenue) {
  const total = Number(booking.total_price);
  const markup = Number(booking.agent_markup_total ?? 0);
  if (!hasKeptFee(booking)) return total - markup;
  const fee = Number(booking.cancel_fee_amount);
  return markup > 0 && total > 0 ? Math.round(fee * (total - markup) / total * 100) / 100 : fee;
}

export function manilaMonth(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(date);
}
