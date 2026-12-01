# Kuyog Bohol — Admin Approves an Owner With Missing Documents (Instructions for Codex)

Designs are on the design canvas, row "Admin approves an owner with missing documents: warning, not a block (sample)": **documents missing, approve**, **all documents uploaded**, **confirm: tick required**, **confirm: ticked, can approve**, **audit log entry** (admin mobile, 390px).

Today an admin can approve an owner application even when the license, ID or registration was never uploaded. Nothing checks the documents: the Approve button in `components/admin/owner-applications.tsx` is only disabled while busy, `approveOwnerApplication` in `app/admin/owner-applications/actions.ts` checks only that the application is pending, and the database function `admin_complete_owner_application` checks pending status, matching email and non-admin account. The confirmation box does not mention documents.

Decision: **keep it possible** (Jabez sometimes approves people he knows personally), but make it a **conscious, recorded choice**, not an accident. Warning, not a hard block.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing routes or data fetching.

## Rules
- Approval stays possible for admins only (existing `getAdminContext` and `is_admin()` checks). No change to what approval creates (owner account, invite email, Starter plan, hidden draft vehicle), or to reject and request-changes.
- **The server decides, not the browser.** The missing-documents list is computed on the server from the application row; the client only sends whether the admin ticked the confirmation. A tampered request without the tick must be rejected when documents are missing.
- Documents covered: `license`, `id`, `registration` (the same three the admin list shows). Do not add new required documents.
- Brand tokens: primary `#0A47B1`, success `#12703A`, warning `#8A5A00` on `#FFF2D6`, danger `#A12A2A`. Inter headings, Work Sans body. 44px targets, text 13px or larger, dialogs trap focus, status not by colour alone.

## 0. Look at the code first and report
Open `components/admin/owner-applications.tsx` (how `documents` flags are built and the `review` function), `app/admin/owner-applications/page.tsx`, `app/admin/owner-applications/actions.ts`, the `admin_complete_owner_application` function (latest version in `supabase/migrations`), the `owner_applications` table (where the document paths are stored), `lib/audit/*` and `lib/audit/labels.ts`, and the owner application form (which documents are required there today). Report: whether the application form already makes all three documents required, so how an application can be missing any (old applications, optional fields, upload failure), the exact column names, and any difference from this file. Report before coding.

## 1. Application detail (admin)
Boards: *documents missing, approve* and *all documents uploaded*.
- Under the owner name show a **Documents** card listing Driver license, Valid ID and Vehicle registration (OR/CR). Each row: **Uploaded** (green chip) plus a **View** link (the existing `DocumentLink`), or **Missing** (warning chip).
- When any are missing show a warning line: "{n} documents are missing. You can still approve, but you will be asked to confirm."
- The **Approve** button stays enabled. When all documents are uploaded nothing changes from today.

## 2. Confirmation when documents are missing
Boards: *confirm: tick required* and *confirm: ticked, can approve*.
- Replace the normal confirm with a bottom sheet (mobile) or dialog (desktop): title "Approve with missing documents?", a warning box listing exactly what is not uploaded, the line "This creates the owner account and sends the invite to {email}.", and a required checkbox "I checked this owner another way (for example, I know them personally)."
- **Approve anyway** is disabled until the box is ticked. **Cancel** closes. The checkbox is 28px with a 44px+ tap row.
- When no documents are missing keep today's confirm text unchanged.

## 3. Server
- Change `approveOwnerApplication(id, options?: { acknowledgeMissingDocuments?: boolean })`. Load the application, compute missing documents server-side. If any are missing and `acknowledgeMissingDocuments` is not `true`, return `{ error: "Documents are missing. Confirm that you checked this owner another way.", missingDocuments: [...] }` without inviting or changing anything.
- Do this check **before** `inviteUserByEmail`, so a rejected request does not send an email or create an auth user.
- No database function change is required, but if the audit entry is written inside the SQL function, add an optional parameter or write a second audit entry from the server action (report which, follow the existing audit pattern).

## 4. Audit
Board: *audit log entry*.
- Record on approval: who (admin), which application and owner (email masked as `j***@email.com` where the audit page masks), whether documents were missing, **which ones**, and that the admin confirmed "checked another way".
- Show a chip **Approved with missing documents** on that audit entry and add labels in `lib/audit/labels.ts`.
- Optional, small: on the admin owner detail page show a muted line "Approved with missing documents: Valid ID, Registration" so it is visible later. Skip if it needs a migration beyond the audit entry and report it.

## 5. States
- Server rejects (tick missing): show the error in the sheet, keep it open.
- Approval fails for another reason: existing error handling.
- Double click: Approve anyway shows a spinner and cannot be submitted twice.
- Desktop: same content in a centred dialog.

## 6. Tests
1. All documents uploaded: approval works exactly as before, normal confirm text, no extra audit flag.
2. Documents missing: the warning line and Missing chips show; Approve opens the sheet; **Approve anyway** is disabled until the box is ticked.
3. Tamper test: call `approveOwnerApplication` for an application with missing documents without the acknowledgement. It is rejected, no auth user is created and no email is sent.
4. After approving with the tick: owner account, plan and draft vehicle are created as today; the audit entry lists the missing documents and the confirmation.
5. Reject and Request changes are unchanged.
6. Non-admins cannot approve (existing guard).
7. 360px and 390px, and 1280px: sheet and dialog fit, nothing hidden behind the sticky bar, keyboard and screen reader can tick and confirm.
8. `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## Out of scope
Making documents a hard requirement, new required documents, document verification or OCR, changes to vehicle approval, plans, credits or the invite flow.

## Codex prompt
*"Read `kuyog-bohol-approve-missing-documents.md`. First report how owner applications store their documents, how the Approve button and `approveOwnerApplication` work today, and how the audit log records approvals. Then add the Documents card with Uploaded and Missing status, the warning and the confirmation sheet with the required checkbox, the server-side check that rejects approval without the acknowledgement when documents are missing (before any invite is sent), and the audit entry with the missing documents and the 'Approved with missing documents' label. Change nothing else about approval, rejection, plans, credits or invites. Run lint, typecheck and build, compare 390px and 1280px screenshots, run the tests in section 6, and list anything you could not verify."*
