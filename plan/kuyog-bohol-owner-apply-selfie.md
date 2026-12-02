# Kuyog Bohol — Owner Application Step 5: Selfie With ID Taken Inside the Page (Instructions for Codex)

Designs are on the design canvas, row "Owner application step 5: selfie with ID taken in the page (sample)": **Step 5: take a selfie with your ID**, **Live camera with guides**, **Check your photo**, **Camera blocked: try again or phone camera**, **Photo added, send application** (all mobile, 390px).

Today step 5 of the owner application ("Photos and documents", `components/apply/ApplyForm.tsx`) shows five upload rows (car photos, OR/CR, license, valid ID, payment QR). That is a lot to do on a phone in one go, and owners have to leave the page to take photos. Decision:
1. **Step 5 asks for one thing only: a selfie holding the owner's ID.** It is the one document that shows a real person with a real ID.
2. **Car photos, OR/CR, license, valid ID and payment QR become optional at application time** and are added later from the owner dashboard, when they are actually needed (a vehicle needs 3 photos and a verified QR to go public anyway).
3. **The selfie is taken with a live camera inside the page**, so the owner does not leave the form. A phone-camera file input is the fallback.

Related specs: `kuyog-bohol-light-signup-handover-messages.md` (light owner application, documents later), `kuyog-bohol-approve-missing-documents.md` (admin approval with missing documents), `kuyog-bohol-owner-profile-and-fixes.md` (owner profile, where documents can be added later), `kuyog-bohol-easy-signup.md`.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing routes, layouts or data fetching.

## Rules
- Only the **form and the upload step** change. No change to the plan picker, About you, Your vehicle, How you rent it, approval logic, fees, credits or agents.
- The selfie is **private**: stored in the existing private application-documents storage, visible only to admins (and to nobody else), never public, never in link previews. Use signed URLs for admin viewing.
- **Retention:** delete the selfie file and its reference **30 days after the application is approved or rejected** (scheduled job as used for the handover proof; report which job mechanism exists). Keep the fact that a selfie was provided and reviewed (timestamp, admin).
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, success `#12703A`, warning `#8A5A00` on `#FFF2D6`. Inter headings, Work Sans body. 44px targets, text 16px or larger on mobile, visible focus.
- Privacy copy: "Only our team can see your photo. It is stored privately and deleted after we decide." Add one sentence to the privacy notice about the selfie and its retention. Have Jabez review it.

## 0. Look at the code first and report
Open `components/apply/ApplyForm.tsx` (step titles, `uploadRow`, `chooseFiles`, `submit`, the `UploadKind` type, `fieldsByStep`), `app/apply/actions.ts` (how files are validated and uploaded, size and type limits, storage bucket and paths), the `applicationSchema`, `components/owner/owner-application-form.tsx` (the older form, report whether it is still used), `app/admin/owner-applications/*` (how documents are listed and what counts as missing), the storage bucket policies for application documents, `lib/onboarding/*` for what is asked after approval, and `components/customer/mobile-document-card.tsx` (existing `capture` usage). Report which documents are required today, how files are uploaded (single request or per file), and any difference from this file. **Report before coding.**

## 1. Step 5 content
Boards: *Step 5: take a selfie with your ID*, *Photo added, send application*.
- Step title stays "Step 5 of 5", renamed **Verify it's you** (update the step list and the sidebar).
- Heading **Take a selfie with your ID**; line "Hold your valid ID next to your face. We must be able to read your name." An illustration (face and ID), three ticks: "Good light, no dark shadows", "Your face and the ID are both in view", "The name on the ID is easy to read". Primary button **Open camera**. Note: "Car photos, license, registration and payment QR can be added later from your dashboard."
- **Send application** stays disabled until a selfie is added and the terms are ticked. After a photo is taken the screen shows a card with a thumbnail, **Photo added**, a **Retake** link, the terms checkbox ("I agree to the Terms and Privacy notice."), the privacy note, and **Send application** enabled.
- **Remove the other four upload rows from the application** (car photos, OR/CR, license, valid ID, payment QR) and the related validation. Keep the code path available for a later "Documents" screen in the owner dashboard; add an optional **Add documents now** link under the note that reveals the old rows only if the product owner wants it (default: hidden). Update the `applicationSchema` and `UploadKind` accordingly (`selfie_id` required, others optional), and make sure the server action accepts an application with only the selfie.
- Older applications and applications submitted without a selfie (before this change) keep working in the admin screen.

## 2. Live camera in the page
Boards: *Live camera with guides*, *Check your photo*.
- **Open camera** opens a full-screen overlay (dialog with focus trap) using `navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })`. Render into a `<video autoplay playsinline muted>` (`playsinline` is required on iPhone).
- Overlay: top bar **Cancel** and "Selfie with ID"; the live view with two dashed guides, an oval for the face and a rounded box for the ID; a hint "Face in the oval. Hold your ID in the box."; a large round **Take photo** button (min 72px, `aria-label="Take photo"`). Mirror the preview for natural selfie feel but save the photo **unmirrored** so the ID text is readable.
- On **Take photo**: draw the current frame to a canvas, downscale to 1280px on the long side, `canvas.toBlob(..., "image/jpeg", 0.85)`, **stop all tracks immediately** (`stream.getTracks().forEach(t => t.stop())`), and open the **Check your photo** screen: the photo, "Can you see your face and read the name on your ID?", buttons **Use this photo** (primary) and **Retake** (restarts the camera). **Cancel** also stops the camera.
- Always stop the stream when the overlay closes, the page is hidden or the component unmounts. Handle `visibilitychange`.
- The result is a `File` named `selfie-id.jpg` held in the form state like the other files and uploaded with the form as today.
- No face detection, no liveness vendor, no OCR in this version. (Optional later: a simple brightness check that warns "The photo looks dark".)

## 3. Camera blocked or unavailable (and in-app browsers)
Board: *Camera blocked: try again or phone camera*.
- If `getUserMedia` is missing or fails (`NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError`, `SecurityError`), close the overlay and show the **We can't open the camera here** state: warning box "Camera access is blocked, or this app does not allow it.", help card (1. Tap Try again and choose Allow for the camera. 2. Opened from Messenger or Facebook? Tap the menu and choose Open in browser. 3. Or use your phone's camera below.), buttons **Try again** and **Use my phone camera**, and the line "Your other answers are saved. You will not lose them."
- **Use my phone camera** triggers `<input type="file" accept="image/*" capture="user">`. Run the result through the same resize step (client-side, 1280px, JPEG) and the same **Check your photo** screen.
- **In-app browsers:** detect Messenger, Facebook and Instagram in-app browsers from the user agent (`FBAN`, `FBAV`, `FB_IAB`, `Instagram`) and **skip straight to this state** with the "Open in browser" tip first, because live camera often does not work there. Report how you detect it and the tested devices.
- **Never lose the form.** Phone camera apps can reload the browser tab. Persist the text answers (not the photo) to `sessionStorage` on each step change and restore them on load; clear on successful submit. Do not store the selfie in browser storage.
- HTTPS is required for the camera; confirm production and preview URLs are HTTPS. On `localhost` it works for testing.

## 4. Admin side
- Admin application detail shows the **Selfie with ID** first, with the other documents listed under it as **Uploaded** or **Not provided** (see `kuyog-bohol-approve-missing-documents.md`; update its list of documents so the selfie is the main item and license, ID, OR/CR are shown as optional).
- Approval rule: an application **without a selfie** (older ones) keeps the existing confirmation sheet and the "I checked this owner another way" tick; applications submitted through the new form always have a selfie. Report any application that cannot be approved after the change.
- Add an audit entry "Admin viewed application selfie" the first time an admin opens the photo (who, when).

## 5. Storage, validation, security
- Server validates the selfie like other uploads: JPEG or PNG or WebP, maximum 5 MB after client resize, image magic bytes checked, rejects other types, rejects more than one selfie.
- Storage path `${application_id}/selfie-id.jpg` (or existing naming) in the **private** bucket; no public URL; admin access by short-lived signed URL; owners and customers cannot read it; RLS or signed-URL-only access checked.
- Add a retention job: delete selfie objects 30 days after the application decision (approved, rejected or withdrawn) and null the path, writing an audit entry "Application selfie deleted".
- No new third-party services. No image is sent anywhere except to your storage.
- Rate-limit the application submit as today (Turnstile stays).

## 6. States and accessibility
- Loading: the camera overlay shows a spinner until the video plays; if it takes more than 8 seconds show the blocked state.
- Offline or slow upload: follow `kuyog-bohol-connection-states.md`; the selfie stays in memory so the owner can retry without retaking.
- Screen readers and keyboard: dialog labelled "Selfie with ID", focus on **Take photo** when it opens, Escape cancels, announce "Photo captured" in an `aria-live` region; the phone-camera fallback is always reachable for users who cannot use the live view.
- Reduced motion respected; text 16px or larger; targets 44px or larger.
- Desktop: the same flow works with a webcam; the overlay is a centred dialog 480px wide.

## 7. Tests
1. Step 5 shows only the selfie requirement; submit is disabled until the selfie is added and terms ticked; an application with only a selfie is accepted and appears in admin.
2. Live camera on Android Chrome and iPhone Safari: preview works, **Take photo** saves an unmirrored, readable JPEG at most 1280px, the camera light turns off after capture and after Cancel.
3. Permission denied (tap "Don't allow"): the blocked state appears, **Try again** re-prompts, **Use my phone camera** works and the same preview and resize steps run.
4. Messenger and Facebook in-app browser: the fallback state appears with the "Open in browser" tip; the phone-camera input works.
5. Form data survives a page reload after the phone camera (text answers restored; selfie must be retaken or re-added); nothing sensitive is left in browser storage after submit.
6. Server rejects a non-image, an oversize file, two selfies, and a request without a selfie from the new form.
7. The selfie is not publicly accessible (direct URL fails), admins can open it with a signed URL, other roles cannot; the view is audited.
8. Retention: simulate a decision 31 days ago, the file is deleted and audited; the application record remains.
9. Older applications and the admin approval flow still work; applications without a selfie show the confirmation sheet.
10. 360px and 390px: no horizontal scroll, buttons never hidden behind the keyboard or camera overlay, safe-area padding on iPhone; English and Bisaya strings in the content file.
11. `npm run lint`, `npx tsc --noEmit`, `npm run build`; add tests for the schema change, the file validation and the in-app browser detection.

## Out of scope
Face matching, liveness detection, ID text reading (OCR), identity verification vendors, requiring documents at application time, changing the approval rules, desktop redesign beyond the dialog, changes to customer sign-up.

## Codex prompt
*"Read `kuyog-bohol-owner-apply-selfie.md`. First report how step 5 of `components/apply/ApplyForm.tsx` and `app/apply/actions.ts` upload and validate documents today, which documents are required, where they are stored, and how the admin screen lists them. Then change step 5 so the only required item is a selfie with ID, taken with an in-page live camera (`getUserMedia`, front camera, face and ID guides, retake, client-side resize, tracks stopped on close), with a phone-camera file fallback and a special path for Messenger and Facebook in-app browsers, keep form answers saved across reloads, make the other four documents optional, store the selfie privately with signed-URL admin access, an audit entry and a 30-day retention job, and update the admin view. Change no plan, vehicle, rate, approval, fee or credit logic. Run lint, typecheck and build, test on a real phone, run the tests in section 7, and list anything you could not verify."*
