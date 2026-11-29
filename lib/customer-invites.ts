import { z } from "zod";
import { normalizeContactPhone } from "@/lib/contact/schema";

export const inviteInput = z.object({
  name: z.string().transform(value => value.trim().replace(/\s+/g, " ")).pipe(z.string().min(2, "Enter a full name.").max(80)),
  email: z.string().trim().max(120).email("Enter a valid email address.").toLowerCase(),
  phone: z.string().trim().max(40).refine(value => !value || Boolean(normalizeContactPhone(value)), "Enter a Philippine mobile number.")
    .transform(value => value ? normalizeContactPhone(value) : null),
  channel: z.enum(["email", "link"]),
});

export type InviteChannel = "email" | "link";
export type InviteRow = {
  id: string; email: string; full_name: string; created_at: string; expires_at: string;
  last_sent_at: string | null; auth_user_id: string | null; channel: InviteChannel;
};
export type InviteResult =
  | { kind: "pending"; id: string }
  | { kind: "customer"; id: string; name: string; joined: string; bookings: number }
  | { kind: "other_account" | "cancelled" }
  | { kind: "error"; error: string; id?: string }
  | { kind: "sent"; name: string; email: string; sentBy: string }
  | { kind: "link"; name: string; email: string; link: string };

export const inviteId = z.string().uuid();
