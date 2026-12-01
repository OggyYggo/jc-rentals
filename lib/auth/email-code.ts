export const emailCodeLength = 6;
export const emailCodeCooldownMs = 30_000;
export const emailCodeWindowMs = 3_600_000;
export const emailCodeLimit = 5;

export function normalizeEmailCode(value: string) {
  return value.replace(/[^0-9]/g, "").slice(0, emailCodeLength);
}

export async function reserveEmailCode(email: string, now = Date.now()) {
  // Only store a browser-local rate-limit key and timestamps. Supabase enforces the server limits.
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase()));
  const key = "kb-otp-limit:" + Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    const recent = Array.isArray(stored) ? stored.filter(t => Number.isFinite(t) && t <= now && t > now - emailCodeWindowMs) as number[] : [];
    if (recent.length >= emailCodeLimit || recent.some(t => t > now - emailCodeCooldownMs)) return false;
    localStorage.setItem(key, JSON.stringify([...recent, now]));
  } catch {
    // Storage can be disabled. The resend timer and Supabase limits still apply.
  }
  return true;
}
