# Kuyog Bohol — Admin Invites a Customer (Instructions for Codex)

Designs are on the design canvas, row "Admin invites a customer": **Customers: invite button and Invited filter**, **Invite customer: form**, **sent**, **copy link for Messenger**, **email already has an account** (admin mobile), **Invite email the customer receives**, **Customer sets password** (mobile).

Goal: an admin can invite a person to join as a **customer** by email, or by copying a one-time link to send on Messenger. The customer sets their **own password** and uploads their **own documents**. The admin never sees or sets a password and never uploads documents for them.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing layouts, routes or data fetching.

## Rules
- **Admins only.** Use the same admin guard as the rest of `/admin` (`getAdminContext`). Owners, handover staff and customers cannot invite.
- **No password handling by admin.** Use Supabase Auth's invite flow. Do not create users with a password, do not display or store tokens beyond what Supabase returns.
- **Do not create documents, bookings or payments for the customer.** Invited customers go through the normal verification (license, ID, selfie).
- Reuse what exists: `supabase.auth.admin.inviteUserByEmail` (already used in `app/admin/owner-applications/actions.ts`), `app/auth/confirm/route.ts` (already accepts `type=invite`), the audit log mechanism, the existing admin UI components (`components/admin/ui.tsx`), email sending (Resend, as used by staff invites) and the brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, success `#12703A` on `#E3F7EA`, warning `#8A5A00` on `#FFF2D6`, danger `#A12A2A` on `#FDE8E8`. Inter headings, Work Sans body.
- Do not change booking, payment, credits, owner or staff logic. Do not change existing customer verification, archive or review behavior.
- Accessibility: 44px touch targets, visible focus, labelled inputs, errors in `role="alert"`, text 13px or larger.

## 0. Look at the code first and report
Open `app/admin/customers/page.tsx`, `components/admin/customer-manager.tsx`, `app/admin/owner-applications/actions.ts` (how `inviteUserByEmail` and the redirect URL are used), `app/auth/confirm/route.ts` (invite handling and where each role is sent), `app/account/welcome/page.tsx`, the sign-up/auth form and its terms and privacy acceptance, how `profiles` rows are created (trigger or code) and what `role` a new auth user gets, `lib/audit/*` (how admin actions are recorded and labelled), the email helper used by `lib/staff/actions.ts`, and Supabase auth settings in the repo (redirect URLs, invite expiry). Report: how a customer profile is created today, whether the invite flow creates the profile with `role = 'customer'` and the full name, how invite expiry works, and any difference from this file. Report before coding.

## 1. Where it lives (admin mobile and desktop)
Board: *Customers: invite button and Invited filter*.
- On `/admin/customers` add an **Invite** button (top right of the heading, 44px). It opens the invite form (mobile: full page with a back button to Customers; desktop: a centered dialog).
- Add a filter chip **Invited {n}** to the existing chips. It lists pending invites. Pending invites do not count in "All" until accepted (accepted invites become normal customers and appear in All).
- Invited rows show a dashed avatar, the name, the email and "sent today / 3 days ago", a chip **Invited** (or **Expires soon** during the last 2 days, or **Expired**), and two actions: **Resend** and **Cancel invite**.
- Keep the page working if the invite storage is not migrated yet (same pattern as the existing "requires migration" notice).

## 2. Invite form
Board: *Invite customer: form*.
- Heading "Invite a customer" and one line: "They set their own password and upload their own documents."
- Fields: **Full name** (required), **Email** (required, validated), **Mobile number** (optional, Philippine format, normalized the same way the app normalizes phones elsewhere).
- A two-way control: **Send email** (default) or **Copy link**.
- Primary button **Send invite** (or **Create link** in link mode). Disabled until name and a valid email are present. Show a spinner and prevent double submit.
- **Duplicate check before sending** (board *email already has an account*): if the email already belongs to an auth user or profile, do not send anything. Show a red box "This email already has an account" with the customer's name, join month and booking count, and a button **Open customer**. If the email belongs to an **owner**, **admin** or **staff** account, say "This email belongs to another kind of account" and offer no open link to details. Do not reveal more than names the admin can already see.
- If there is already a **pending invite** to that email, offer **Resend** instead of creating a second one.
- Rate limit: at most 20 invites per admin per hour, and at most 3 sends to the same email per day (message "Try again later").

## 3. Sending
Board: *Invite customer: sent*.
- **Send email:** use Supabase invite for the email with the app's `/auth/confirm` redirect so the link lands in the existing confirm route (`type=invite`) and then the customer area. Send the branded email (board *Invite email the customer receives*) through the existing email helper: subject "You're invited to Kuyog Bohol", the customer's first name, one button **Set up my account**, one line that the link works once and expires in 7 days, and one line "If you weren't expecting this, you can ignore this email. Nothing is created until you set a password." Add an `idempotencyKey` so a double click does not send twice.
- **Copy link** (board *copy link for Messenger*): generate a one-time invite link server-side (`auth.admin.generateLink` with type `invite`), return it only to the admin who requested it, show it with **Copy link** and **Share** (use the Web Share API when available). Show the warning: "Anyone with this link can open Jose's account setup. Send it only to Jose. It works once and expires in 7 days." Do not log or store the link; store only that an invite was created.
- Sent screen: a green check, "Invite sent" and "We emailed {email}. The link works for 7 days.", a small summary (customer, status Invited, sent by), and buttons **Invite another** and **Done**.
- On failure show the error in plain words ("We couldn't send the email. Try again or copy the link instead.") and keep the form values.

## 4. Customer side
Board: *Customer sets password*.
- The link opens `/auth/confirm?...type=invite`. After verification, if the user has no password yet, show a set-password page: "Welcome, {first name}", the email (read-only), **Create password** (minimum 8 characters, show/hide), a required checkbox "I agree to the Terms and Privacy notice" (links to the existing pages) and **Create account**.
- After the password is set, send the customer to `/account/welcome` (the existing customer onboarding) so they see the "Get ready in 3 steps" / documents flow. The profile is a normal `customer` with `full_name` (and phone if given). They accept cancellation and booking terms at booking time as today.
- Expired or used link: a friendly page "This invitation has expired" with a **Ask for a new invite** button that opens the contact page. No account information is shown.
- Existing rule stays: admins and owners never land in the customer area.

## 5. Storage and rules
Add one small migration, following the repo's naming and RLS rules:
- Table `customer_invites`: `id`, `email` (lowercase, indexed), `full_name`, `phone` (nullable), `invited_by` (admin profile id), `created_at`, `expires_at` (7 days), `accepted_at`, `cancelled_at`, `last_sent_at`, `send_count`. One **pending** invite per email (partial unique index where `accepted_at is null and cancelled_at is null`).
- RLS: only admins can read or write; no access for customers, owners or staff. Use a `security definer` function (with `set search_path = ''`) for create, resend and cancel, so rate limits and the duplicate check happen in one place, and the function must check the caller is an admin.
- When the invited person first signs in via the invite, mark `accepted_at` (in the confirm route or a trigger), and make the account a customer with the invited name.
- Cancel invite: set `cancelled_at`, and revoke the pending auth user only if they never signed in (do not delete a person who has accepted).
- Do not store the invite link or token in your table.

## 6. Audit and privacy
- Write an audit entry for: invite created, resent, cancelled, and accepted. Record who (admin), the email (masked in lists as `j***@email.com` where the audit page already masks), and the channel (email or link). Add labels in `lib/audit/labels.ts`.
- Do not show the invited person's documents to anyone. Do not add document upload on the admin's side.
- Add one sentence to the existing privacy notice if it lists how accounts are created: "An administrator can invite you to join; you set your own password and choose what documents to upload."
- The invited person's name and email are used only to send the invite and create the account.

## 7. States
- Loading: the Invite button shows a spinner; the list keeps its skeleton.
- Empty Invited filter: "No pending invites." with an **Invite someone** button.
- Offline or slow: follow `kuyog-bohol-connection-states.md`.
- The Invited chip colors: Invited = warning, Expires soon = warning, Expired = muted gray with **Resend**.

## 8. Tests
1. Admin can open the form, invite by email, and see "Invite sent". The customer receives the branded email, opens the link, sets a password, accepts the terms and lands on `/account/welcome`.
2. Copy link mode: the link works once; a second use shows the expired page; the link is not saved in the database or logs.
3. Duplicate email (customer): no email is sent and the red box shows the customer with **Open customer**. Owner or admin email: generic "another kind of account" message.
4. Pending invite exists: the form offers **Resend**; resending updates `last_sent_at` and `send_count`; the old email link still works only if Supabase allows it, otherwise it is invalidated (report which).
5. Cancel invite before use: the link no longer works and the row leaves the Invited list. Cancel after acceptance is not offered.
6. Expiry: after 7 days the row shows **Expired** and Resend creates a new valid link.
7. Rate limits: the 21st invite in an hour and a 4th send to the same email in a day are rejected with "Try again later".
8. Non-admins (customer, owner, staff, signed out) cannot call the function, open the form or read `customer_invites` (test with the Supabase client directly).
9. The new customer cannot book until license, ID and selfie are approved, same as any customer. No documents, bookings or payments exist for an invited customer before they act.
10. Audit entries exist for create, resend, cancel and accept, with readable labels.
11. Mobile 390px and desktop 1280px: form, sent, copy-link and duplicate states look like the boards; nothing hidden behind the sticky bar; no horizontal scroll.
12. `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## Out of scope
Admin setting a password, admin uploading or approving documents on someone's behalf during invitation, admin booking or paying as a customer, bulk CSV invites, inviting owners (that is the owner application flow), SMS invites.

## Codex prompt
*"Read `kuyog-bohol-admin-invite-customer.md`. First report how customer profiles are created, how `inviteUserByEmail` and `/auth/confirm` handle invites today, how the audit log and email helper work, and where the welcome and terms pages are. Then implement the admin Invite button, the invite form with duplicate check and rate limits, sending by email and one-time copy link, the Invited list with Resend and Cancel, the customer set-password page, the `customer_invites` migration with admin-only RLS and a security-definer function, and the audit entries. The admin must never set a password or upload documents for the customer, and no link or token may be stored. Run lint, typecheck and build, run the tests in section 8, and list anything you could not verify."*
