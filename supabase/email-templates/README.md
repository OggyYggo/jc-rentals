# Supabase Auth email templates

Paste each HTML file into Supabase Dashboard → Authentication → Emails, then set its subject:

| Template | Subject |
| --- | --- |
| `01-confirm-signup.html` | Confirm your Kuyog Bohol email |
| `02-invite-owner.html` | You are approved: set up your Kuyog Bohol owner account |
| `03-reset-password.html` | Reset your Kuyog Bohol password |
| `04-magic-link.html` | Your Kuyog Bohol sign-in code |
| `05-change-email.html` | Confirm your new Kuyog Bohol email |
| `06-reauthentication.html` | Your Kuyog Bohol confirmation code |

The logo URL uses `{{ .SiteURL }}/icon-192.png`. Set the Supabase Auth Site URL to the public app origin and add production, preview, and local app URLs to Redirect URLs. Configure Supabase SMTP with the verified Resend sending domain before sending to real users.

The links use `/auth/confirm`, which verifies Supabase token hashes and only redirects to allowed local paths. Signup confirmation opens the customer welcome page at `/account/welcome`. If you use the default confirmation template with an exact redirect allowlist, add `https://<app-origin>/auth/callback?next=/account/welcome` for each environment. Invite links go to `/owner/welcome`; recovery links go to `/auth/reset-password`.

Agent signup uses the same confirmation callback as regular signup. After confirming, the agent reopens the original invitation and signs in there if needed. Confirmation links issued by older versions can still return directly to the invitation.

For email-code access, install both the Confirm signup and Magic Link templates. Both show the six-digit code and retain the existing link as an alternative. In Authentication → Sign In / Providers → Email, verify a password minimum of 10, no mandatory character classes, and a six-digit Email OTP. Check the hosted OTP expiry and resend settings before launch. Supabase's documented resend default is 60 seconds. The app offers resend after 30 seconds and the hosted limit still applies.
