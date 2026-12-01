export const agentRefPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const inviteTokenPattern = /^[0-9a-f]{64}$/;
export const MAX_MARKUP = 99_999_999.99;

export type AgentMode = "self_drive" | "with_driver";
export type Agent = {
  id: string; name: string; email: string; status: "invited" | "active" | "removed";
  max_markup_per_day: number | null; created_at: string; invite_expires_at: string | null;
};
export type AgentMembership = { id: string; name: string; business: string; active: boolean; max_markup_per_day: number | null };
export type AgentVehicle = { car_id: string; vehicle: string; photo: string | null; mode: AgentMode; owner_rate: number; markup: number; max_markup: number };
export type AgentBooking = {
  id: string; agent_id: string; reference: string; vehicle: string; start_date: string; end_date: string;
  amount: number; status: "owed" | "paid" | "pending" | "void" | "none"; earned_at: string | null;
};

export const agentFields = "id,name,email,status,max_markup_per_day,created_at,invite_expires_at";
export const agentModeLabel = (mode: AgentMode) => mode === "with_driver" ? "With driver" : "Self-drive";
export const validMarkup = (amount: number, limit = MAX_MARKUP) =>
  Number.isFinite(amount) && amount >= 0 && amount <= limit && Number(amount.toFixed(2)) === amount;

export function agentAcceptPath(value: string | null | undefined) {
  return value && /^\/agent\/accept\?token=[a-f0-9]{64}$/.test(value) ? value : null;
}

export function agentConfirmationReturnPath(redirectTo: string | null, origin: string) {
  if (!redirectTo) return null;
  const callback = URL.parse(redirectTo);
  if (callback?.origin !== origin || callback.pathname !== "/auth/callback") return null;
  return agentAcceptPath(callback.searchParams.get("next"));
}

export function agentVehicleLink(car: Pick<AgentVehicle,"car_id"|"mode">, agentId: string) {
  const params = new URLSearchParams({ ref: agentId, mode: car.mode === "with_driver" ? "driver" : "self" });
  return `/cars/${car.car_id}?${params}`;
}

export function agentEarnings(rows: AgentBooking[]) {
  return rows.reduce((totals, row) => {
    if (row.status === "owed" || row.status === "paid") totals[row.status] += Number(row.amount);
    return totals;
  }, { owed: 0, paid: 0 });
}

const messages: Record<string,string> = {
  AGENT_NOT_ALLOWED: "This action is no longer available. Refresh and try again.",
  AGENT_DUPLICATE: "This email already has an active invitation or access.",
  AGENT_INVALID_DETAILS: "Enter a name, a valid email and a valid optional markup cap.",
  AGENT_INVITE_INVALID: "This invitation has expired or already been used. Ask the owner to send another one.",
  AGENT_INVITE_ACCOUNT: "Use a verified customer account with the invited email. An account can be linked to one active agent account and cannot also have handover staff access.",
  AGENT_MARKUP_LIMIT: "Enter a markup at or below the maximum shown for this mode.",
  AGENT_BOOKING_NOT_OWED: "Only unpaid earnings from completed bookings can be marked paid. Refresh and check the list.",
  STAFF_INVITE_RATE: "You’ve reached today’s invitation limit. Try again tomorrow.",
};
export function agentError(code?: string) {
  return code && Object.hasOwn(messages, code) ? messages[code] : "Could not complete the request. Try again.";
}
