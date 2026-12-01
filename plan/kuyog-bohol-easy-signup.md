# Kuyog Bohol — Easier Sign-up for Owners and Agents Who Are Not Used to Gadgets (Instructions for Codex)

Designs are on the design canvas, row "Easier sign-up for owners and agents who are not used to gadgets (sample)": **Create account: simple password**, **friendly hint**, **suggest a password**, **Email code: enter email**, **enter the code**, **Invitation: choose how to sign in** (all mobile, 390px).

Problem: some owners and agents, especially older people and people who rarely use phones, cannot finish creating a password. Today the password must have 10 or more characters with an uppercase letter, a lowercase letter, a number and a symbol, must not contain their name or email, and must not be a common or patterned password. The rules checklist is hard to read and the error is easy to misunderstand, so they give up or ask for help.

Goal: **anyone can get into their account without remembering a hard password.** Three ways in, in this order of ease: **Email code** (no password), **Continue with Google** (already exists), **Create a password** (simpler rules plus a "Suggest a password" button).

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing routes, layouts or data fetching.

## Rules
- **Security stays reasonable.** Length matters more than symbols. Keep: minimum length, not a common password, not containing the person's name or email. Drop: mandatory uppercase, number and symbol. Never store or log passwords; the admin never sees or sets one.
- Supabase Auth does the work (`signUp`, `signInWithOtp`, `verifyOtp`, `signInWithOAuth`). Do not build custom auth or send codes yourself. Check the Supabase password settings in the project (dashboard minimum length and character requirements) and report them: if the dashboard enforces its own rules they must match the app rules or sign-up will still fail.
- No change to roles, approvals, booking, payments, credits or agent and owner logic. A person who signs in with a code lands in the same place as one who signs in with a password.
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, success `#12703A`, warning `#8A5A00` on `#FFF2D6`. Inter headings, Work Sans body.
- **Large and calm for older users:** body text 17px or more, field text 19px, fields 60px high, primary buttons 60px, inputs at 16px or more (stops iOS zoom), 44px minimum targets, no tiny grey hints, visible focus, errors in plain words in `role="alert"`, never red-only.
- Language switch **English / Bisaya** at the top of every sign-up screen, remembered for the next visit. Bisaya copy comes from the existing content file, add missing strings there.

## 0. Look at the code first and report
Open `components/customer/auth-form.tsx` (sign-up, sign-in, error mapping, Google), `lib/auth/password-policy.ts`, `components/auth/password-field.tsx`, `app/agent/accept/page.tsx`, `app/auth/confirm/route.ts`, `app/auth/invitation/actions.ts`, the owner application and invitation pages, the sign-up pages for customers, owners and agents, the Supabase config in the repo (`supabase/config.toml` password rules, OTP length and expiry, email templates, rate limits, redirect URLs) and the email helper. Report: which pages use the password field, whether the same form serves customers, owners and agents, the current Supabase password requirements, OTP expiry and rate limits, whether email templates can show the 6-digit code (`{{ .Token }}`), and any difference from this file. Report before coding.

## 1. Simpler password rules
Boards: *simple password*, *friendly hint*.
- New policy in `lib/auth/password-policy.ts`: **at least 10 characters** (letters, numbers or spaces; spaces allowed in the middle, so a short sentence works), maximum 72 bytes (bcrypt limit, unchanged), not a common password (keep the existing list), not containing the person's email or name (keep).
- Remove the requirements for uppercase, number and symbol. Remove the strength bar. Show **two ticks only**: "10 or more letters, numbers or spaces" and "Not a common password". Ticks are 24px circles with a check, and the state is also in text, not colour only.
- Helper text under the field: "A short sentence works well. You can use spaces." Example hint in the error: "Try a short sentence, like 'my boat ride 2026'."
- **Show** (eye) toggle is a labelled button ("Show" / "Hide"), 72px wide, and keeps the password visible for the session so people can check what they typed. Default: hidden, but never forget the choice while the form is open.
- Errors are friendly and specific, one at a time: too short → "Almost there. Add a few more letters."; common → "This password is too easy to guess. Try a short sentence."; contains name or email → "Please do not use your name or email in the password."
- Existing accounts keep working; the policy applies to new passwords and password resets. Update the unit tests for the policy. If the Supabase dashboard has stricter rules, report them and the setting to change (do not change dashboard settings yourself).
- Apply the same field to sign-up, reset password, accept-invitation (owner, agent, staff) and any change-password form.

## 2. "Suggest a password for me"
Board: *suggest a password*.
- Secondary button under the password field: **Suggest a password for me**. Opens a bottom sheet "Your new password" with a large dashed box showing **three random common words and a number** (for example "river cheese boat 47"), a note "Write it on paper and keep it safe. If you forget it, you can sign in with an email code.", and buttons **Use this password** (fills the field and shows it) and **Another one**.
- Generate in the browser with `crypto.getRandomValues` from a bundled list of about 2,000 short, easy, non-offensive English words (4 to 7 letters). Do not call a server. Do not log or store the suggestion. About 30 bits or more is enough; the number adds a bit more. Report the word list size.
- Keyboard and screen reader: the sheet is a `role="dialog"` with focus trap, Escape closes it, and the suggested password is announced.

## 3. Sign in with an email code (no password)
Boards: *email code: enter email*, *enter the code*.
- Add **Email me a code** to the sign-up and sign-in screens as a clear text link under the password field ("Email me a code instead") and as a full button on the invitation screen (section 4). A returning user on the sign-in screen sees **Email me a code** next to "Forgot password".
- Screen 1: heading "Sign in with an email code", line "No password needed. We send a 6-digit code to your email.", an **Email** field and a sticky **Send me a code** button with the line "We never share your email."
- Screen 2: heading "Enter your code", "We sent a 6-digit code to {email}.", six large boxes (68px high, `inputmode="numeric"`, `autocomplete="one-time-code"` so iPhone and Android offer the code from the email), the tip "Can't find it? Check your spam or junk folder.", a countdown "Send a new code in 0:30" that becomes a **Send a new code** button, and a sticky **Continue**. Pasting six digits fills all boxes. Auto-submit when the sixth digit is entered is optional; keep the Continue button.
- Implementation: `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: <see below> } })` then `supabase.auth.verifyOtp({ email, token, type: 'email' })`. Update the Supabase email template for the magic link / OTP email so it shows the **6-digit code in large text** (`{{ .Token }}`) and no confusing link (or keep the link as a second option; report which you chose). Keep the sender and the existing SMTP setup.
- **New people:** from the sign-up screen the code flow creates the account (`shouldCreateUser: true`) after the person has entered **name** and accepted terms; the name is saved to the profile exactly like the password flow. From the sign-in screen use `shouldCreateUser: false` and show a friendly message if no account exists: "We could not find an account with this email. Create an account instead."
- **Owners and agents:** the account type is decided by the invitation or application, not by how they sign in. The code must verify the same email that was invited; an invitation to one email cannot be accepted by a code sent to another.
- Errors in plain words: wrong code → "That code is not right. Check the 6 digits and try again."; expired → "This code has expired. We can send you a new one."; too many tries → "Too many tries. Please wait a few minutes." Keep what the person typed. Codes expire after the Supabase default (report it, 10 minutes is fine) and work once.
- Rate limits: rely on Supabase and also limit on the page (resend every 30 seconds, at most 5 codes per email per hour). Do not reveal whether an email has an account on the sign-up screen beyond the message above.
- Add the same option to the **invitation** pages (section 4), and to the reset-password screen as an alternative ("Email me a code instead").

## 4. Invitation: choose how to sign in (owner, agent, staff)
Board: *invitation: choose how to sign in*.
- On the accept-invitation pages (agent accept, owner and staff invites) show "Welcome, {first name}" and "{Owner or business name} invited you to be their agent. Choose how to sign in." with three large buttons in this order: **Continue with Google**, **Email me a code** (primary), then "or" and **Create a password**. A hint box: "Not sure? Choose 'Email me a code'. You don't need a password."
- All three end in the same account for the invited email. Google must match the invited email, otherwise show "Please use the email {masked email} that received the invitation." with the other options.
- Existing invite tokens and `verifyOtp` handling for invite, recovery and magic links keep working.

## 5. Help for people who need a hand
- On every sign-up screen add a small **Need help?** link (44px) that opens the existing contact or chat options and a line "We can help you by phone or Messenger." Show the platform support Messenger or phone from existing settings; do not hard-code numbers.
- **Admin help (optional, same task if small):** on the admin owner or agent detail page add **Send sign-in code to the owner** that triggers the same email code to the owner's email so the admin can stay on the phone and guide them. The admin never sees the code, a password or a link. Write an audit entry (who, which owner, when) and add labels in `lib/audit/labels.ts`. If this is large, skip it and list it as a follow-up.
- Add one Help guide "Signing in without a password" (English and Bisaya, 1 minute) to the owner and agent guides.

## 6. States
- Loading: buttons show a spinner and prevent double submit. Slow or offline: follow `kuyog-bohol-connection-states.md`; keep the typed values.
- Email not received: after 60 seconds show "Still no email? Check spam, or use Google or a password instead."
- The sticky bottom bar must not cover fields when the keyboard is open (test on small Android screens, 360px).
- No change to the desktop layout besides larger text and the same buttons; desktop centres the form in a card.

## 7. Privacy
- The code and email are used only to sign in. One sentence in the privacy notice if sign-in methods are listed: "You can sign in with Google, an email code or a password."
- Do not store passwords, codes or suggested passwords anywhere in your own tables or logs.

## 8. Tests
1. Password policy unit tests: "my boat ride 2026" passes; "boat" fails with the friendly message; a common password fails; a password containing the email or name fails; 73 bytes fails; no rule requires uppercase, number or symbol.
2. Sign-up with a simple sentence password works end to end for a customer, an owner invited by the admin, and an agent invited by an owner.
3. **Suggest a password** fills the field, the account can sign in with it, and nothing is sent to the server before submit.
4. Email code sign-up and sign-in: code arrives, 6 boxes accept it, paste works, `autocomplete="one-time-code"` offers the code on a phone, wrong and expired codes show the messages, resend works after 30 seconds, rate limits hold.
5. Invitation: the invited email can use code, Google or password and lands in the right area (agent area for an agent); a different email cannot accept the invitation.
6. Existing accounts with old strong passwords still sign in; password reset uses the new rules.
7. Supabase dashboard password rules do not contradict the app rules (report the values).
8. Bisaya switch changes all sign-up text and is remembered.
9. 360px and 390px: no horizontal scroll, sticky button never hides a field with the keyboard open, text 17px or more, fields 60px high; keyboard and screen reader can complete every flow.
10. `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## Out of scope
Phone number (SMS) login, passkeys, social logins other than Google, admin setting or viewing any password, auto-creating accounts for people without their email, changing customer verification or booking rules.

## Codex prompt
*"Read `kuyog-bohol-easy-signup.md`. First report where the password field and policy are used, the current Supabase password, OTP and email template settings, and how invitations are accepted today. Then simplify the password rules (10 or more characters, not common, no name or email, spaces allowed, no mandatory symbols), add the 'Suggest a password for me' sheet, add Email me a code sign-in and sign-up with six code boxes using `signInWithOtp` and `verifyOtp`, add the three-way sign-in choice on invitation pages, the English and Bisaya text, the Need help link and the Help guide. Do not change roles, approvals, booking, payments or credits, and never store passwords or codes. Run lint, typecheck and build, compare 360px and 390px screenshots, run the tests in section 8, and list anything you could not verify."*
