import type { ListingIssue } from "./listing";
import { paymentPeso } from "@/lib/payment-format";

export type Language = "en" | "ceb";

export const mobileOwnerHomeCopy = {
  en: {
    step: "Step 1 of 3", addFirst: "Add your first vehicle",
    intro: "Customers can book as soon as it is listed. You set the price and you approve every booking.",
    steps: ["Photos", "Rates", "Go live"], add: "Add a vehicle", guide: "Read the deposit guide",
    setup: "Before customers can book", qr: "Payment QR", qrDetail: "Set up your down payment QR.",
    credits: "Owner credits", creditDetail: "Add credits to accept bookings.",
    done: "Done", todo: "To do", review: "In review", unknown: "Unavailable",
    earnings: "Your earnings and charts will show here after your first booking.",
    liveEarnings: "Your first booking will start your earnings chart.",
    live: "Your vehicle is live", liveDetail: "Customers can find it and send booking requests now.",
    share: "Share link", copy: "Copy link", copied: "Copied", copyError: "Could not copy the link.",
    shareError: "Could not open the share sheet.", linkPending: "Your booking link is being prepared.",
    tips: "Get your first booking", facebook: "Share your link on Facebook", photos: "Add more photos", availability: "Check your availability",
    recent: "Recent bookings", seeAll: "See all", noBookings: "No bookings yet",
    requests: "Requests will show here as soon as a customer books.",
    hiddenTitle: "Not visible to customers yet", vehicle: "Your vehicle", hidden: "Hidden", active: "Active",
    selfDrive: "Self-drive", driver: "With driver", both: "Two rental options", perDay: "/day",
  },
  ceb: {
    step: "Lakang 1 sa 3", addFirst: "Idugang ang imong unang sakyanan",
    intro: "Makapa-book ang mga customer inig makita na kini sa listahan. Ikaw ang magtakda sa presyo ug moapruba sa matag booking.",
    steps: ["Mga litrato", "Presyo", "I-publish"], add: "Dugang og sakyanan", guide: "Basaha ang giya sa deposito",
    setup: "Sa dili pa makapa-book ang mga customer", qr: "QR sa bayad", qrDetail: "I-set up ang QR para sa paunang bayad.",
    credits: "Credits sa tag-iya", creditDetail: "Dugang og credits aron makadawat og booking.",
    done: "Nahuman", todo: "Buhaton", review: "Gisusi pa", unknown: "Dili magamit",
    earnings: "Makita dinhi ang imong kita ug mga tsart human sa unang booking.",
    liveEarnings: "Magsugod ang tsart sa imong kita sa unang booking.",
    live: "Makita na ang imong sakyanan", liveDetail: "Makita na kini sa mga customer ug makapadala na sila og hangyo sa booking.",
    share: "Ipaambit ang link", copy: "Kopyaha ang link", copied: "Nakopya", copyError: "Wala makopya ang link.",
    shareError: "Wala maablihi ang menu sa pagpaambit.", linkPending: "Giandam pa ang imong booking link.",
    tips: "Kuhaa ang imong unang booking", facebook: "Ipaambit ang imong link sa Facebook", photos: "Dugang og mga litrato", availability: "Susiha ang libreng mga petsa",
    recent: "Bag-ong mga booking", seeAll: "Tan-awa tanan", noBookings: "Wala pay booking",
    requests: "Makita dinhi ang mga hangyo inig book sa customer.",
    hiddenTitle: "Dili pa makita sa mga customer", vehicle: "Imong sakyanan", hidden: "Gitago", active: "Aktibo",
    selfDrive: "Ikaw ang modrayb", driver: "Naay drayber", both: "Duha ka paagi sa pag-abang", perDay: "/adlaw",
  },
};

export const authCopy = {
  en: {
    create: "Create your account", welcomeBack: "Welcome back", signIn: "Sign in", google: "Continue with Google",
    code: "Email me a code", codeInstead: "Email me a code instead", password: "Password", makePassword: "Create a password",
    usePassword: "Sign in with a password", newPassword: "New password", confirm: "Confirm password", update: "Update password",
    email: "Email", name: "Full name", or: "or", back: "Back", forgot: "Forgot password?", cancelReset: "Cancel password reset",
    sendReset: "Email me a reset link", resetSent: "If an account exists for that address, we sent a password reset link.",
    confirmed: "Open the confirmation link in your email to finish setting up your account.",
    invitedConfirm: "Confirm your email, then return to your original invitation to finish accepting it.",
    resendConfirm: "Resend confirmation email", confirmationSent: "A new confirmation email was sent. Check your inbox and spam.",
    help: "Need help?", contactWays: "We can help you by phone or Messenger.", contact: "Contact our support team.",
    agree: "I agree to the", terms: "Terms of Service", and: "and", privacy: "Privacy Policy",
    acceptTerms: "Agree to the Terms and Privacy Policy to continue.", already: "Already have an account?", newHere: "New to Kuyog Bohol?",
    show: "Show", hide: "Hide", met: "Met.", required: "Required.", min: "10 or more letters, numbers or spaces",
    uncommon: "Not a common password", hint: "A short sentence works well. You can use spaces.",
    example: "Try a short sentence, like ‘my boat ride 2026’.", mismatch: "The passwords do not match.",
    rules: { length: "Almost there. Add a few more letters.", bytes: "This password is too long. Try a shorter sentence.", common: "This password is too easy to guess. Try a short sentence.", personal: "Please do not use your name or email in the password." },
    suggest: "Suggest a password for me", suggestedTitle: "Your new password", another: "Another one",
    useSuggestion: "Use this password", suggestionHelp: "Write it on paper and keep it safe. If you forget it, you can sign in with an email code.",
    codeTitle: "Sign in with an email code", codeSubtitle: "No password needed. We send a 6-digit code to your email.",
    signupCodeSubtitle: "We email you a 6-digit code. No password needed.", signupDocumentNote: "No documents needed. The owner checks your license and ID when you meet.", mobile: "Mobile number",
    sendCode: "Send me a code", neverShare: "We never share your email.", enterCode: "Enter your code",
    sent: (email: string) => `We sent a 6-digit code to ${email}.`, spam: "Can't find it? Check your spam or junk folder.",
    resendIn: (time: string) => `Send a new code in ${time}`, resend: "Send a new code", continue: "Continue",
    noEmail: "Still no email? Check spam, or use Google or a password instead.",
    wrongCode: "That code is not right. Check the 6 digits and try again.", expiredCode: "This code has expired. We can send you a new one.",
    tooMany: "Too many tries. Please wait a few minutes.", noAccount: "We could not find an account with this email. Create an account instead.",
    offline: "You’re offline. Your entries are still here. Try again when you’re connected.", busy: "Please wait…",
    needsInternet: "Needs internet to continue", slow: "Slow connection. This may take a bit longer.",
    badEmail: "Enter a valid email address.", emailUnavailable: "The confirmation email couldn’t be sent. Try again later or contact support.",
    unavailable: "The sign-in service is unavailable. Try again in a moment.", badLogin: "Check your email and password, or use an email code.",
    needsConfirmation: "Confirm your email before signing in. You can resend the confirmation email.",
    duplicate: "You may already have an account. Sign in or use an email code.", captcha: "Complete the security check again and retry.",
    linkExpired: "This password link is invalid or has expired. You can sign in with an email code.",
    saveFailed: "We could not save your password. Try again or request a new link.",
    saved: "Your password has been updated.", ownerContinue: "Continue to owner dashboard",
    welcome: (name: string) => `Welcome, ${name}`, agentInvite: (business: string) => `${business} invited you to be their agent. Choose how to sign in.`,
    staffInvite: (business: string) => `${business} invited you to help with vehicle handovers. Choose how to sign in.`,
    ownerInvite: "Your owner application was approved. Choose how to sign in.",
    inviteHint: "Not sure? Choose ‘Email me a code’. You don’t need a password.",
    inviteReady: (business: string) => `You’re signed in. Accept the invitation from ${business} to continue.`,
    acceptInvite: "Accept invitation", acceptFailed: "We could not accept the invitation. Try again or contact support.",
    customerInvite: "You’re invited to Kuyog Bohol", customerInviteIntro: "Open your invitation to set up your account.",
    openInvite: "Set up my account", openInviteFailed: "We couldn’t open your invitation. Try again shortly.",
    wrongInvite: (email: string) => `Please use the email ${email} that received the invitation.`,
    googleCancelled: "Google sign-in was cancelled. You can try again or use an email code.",
    googleError: "Google sign-in could not be completed. Please try again.",
    ownerEmailMismatch: "Use the email that received your owner invitation. You can also sign in with an email code.",
    settings: "Account access is temporarily unavailable.", changeEmail: "Change email",
    guide: { title: "Signing in without a password", steps: ["Open the sign-in page and choose Email me a code.", "Enter your account email and tap Send me a code.", "Check your email or spam folder. Enter the six digits and tap Continue."] },
  },
  ceb: {
    create: "Paghimo og account", welcomeBack: "Maayong pagbalik", signIn: "Sulod sa account", google: "Padayon gamit ang Google",
    code: "Padad-i ko og code sa email", codeInstead: "Padad-i na lang ko og code sa email", password: "Password", makePassword: "Paghimo og password",
    usePassword: "Sulod gamit ang password", newPassword: "Bag-ong password", confirm: "Balika ang password", update: "Usba ang password",
    email: "Email", name: "Kompletong ngalan", or: "o", back: "Balik", forgot: "Nakalimot sa password?", cancelReset: "Kanselaha ang pag-reset",
    sendReset: "I-email ang link sa pag-reset", resetSent: "Kon adunay account niini nga email, nagpadala mi og link sa pag-reset.",
    confirmed: "Ablihi ang link sa imong email aron mahuman ang paghimo sa account.",
    invitedConfirm: "Kumpirmaha ang email, dayon ablihi pag-usab ang orihinal nga imbitasyon aron dawaton kini.",
    resendConfirm: "Ipadala pag-usab ang email sa pagkumpirma", confirmationSent: "Nagpadala mi og bag-ong email sa pagkumpirma. Tan-awa ang inbox ug spam.",
    help: "Kinahanglan og tabang?", contactWays: "Makatabang mi pinaagi sa telepono o Messenger.", contact: "Kontaka ang among support team.",
    agree: "Miuyon ko sa", terms: "Mga Termino sa Serbisyo", and: "ug", privacy: "Patakaran sa Privacy",
    acceptTerms: "Uyoni ang mga termino ug patakaran sa privacy aron makapadayon.", already: "Naa na kay account?", newHere: "Bag-o sa Kuyog Bohol?",
    show: "Ipakita", hide: "Tagoa", met: "Natuman.", required: "Kinahanglan.", min: "10 o labaw pa ka letra, numero o espasyo",
    uncommon: "Dili kasagarang password", hint: "Maayo ang mubo nga hugpong sa pulong. Pwede ang mga espasyo.",
    example: "Sulayi ang mubo nga hugpong, sama sa ‘my boat ride 2026’.", mismatch: "Dili pareho ang duha ka password.",
    rules: { length: "Hapit na. Dugangi pa og mga letra.", bytes: "Taas ra ang password. Sulayi ang mas mubo nga hugpong.", common: "Sayon ra tag-anon kini nga password. Sulayi ang mubo nga hugpong.", personal: "Ayaw gamita ang imong ngalan o email sa password." },
    suggest: "Hatagi ko og password", suggestedTitle: "Imong bag-ong password", another: "Lain pa",
    useSuggestion: "Gamita kini nga password", suggestionHelp: "Isulat sa papel ug tagoa sa luwas nga lugar. Kon malimot ka, pwede kang mosulod gamit ang code sa email.",
    codeTitle: "Sulod gamit ang code sa email", codeSubtitle: "Walay password nga kinahanglan. Magpadala mi og 6 ka numero sa imong email.",
    signupCodeSubtitle: "Magpadala mi og 6 ka numero sa imong email. Dili kinahanglan og password.", signupDocumentNote: "Dili kinahanglan og dokumento. Susihon sa tag-iya ang imong lisensya ug ID inig magkita mo.", mobile: "Numero sa cellphone",
    sendCode: "Padad-i ko og code", neverShare: "Dili namo ipaambit ang imong email.", enterCode: "Isulod ang imong code",
    sent: (email: string) => `Nagpadala mi og 6 ka numero sa ${email}.`, spam: "Wala makita? Tan-awa ang spam o junk folder.",
    resendIn: (time: string) => `Makapangayo og bag-ong code human sa ${time}`, resend: "Padala og bag-ong code", continue: "Padayon",
    noEmail: "Wala pa gihapon? Tan-awa ang spam, o gamita ang Google o password.",
    wrongCode: "Dili sakto ang code. Susiha ang 6 ka numero ug sulayi pag-usab.", expiredCode: "Na-expire na ang code. Makapadala mi og bag-o.",
    tooMany: "Daghan na kaayong pagsulay. Hulat og pipila ka minuto.", noAccount: "Wala mi kakita og account niini nga email. Paghimo una og account.",
    offline: "Wala kay koneksyon. Naa pa ang imong gi-type. Sulayi pag-usab kon konektado na ka.", busy: "Palihog hulat…",
    needsInternet: "Kinahanglan og internet aron makapadayon", slow: "Hinay ang koneksyon. Basin madugay kini.",
    badEmail: "Isulod ang balidong email.", emailUnavailable: "Wala mapadala ang email sa pagkumpirma. Sulayi unya o kontaka ang support.",
    unavailable: "Dili magamit karon ang serbisyo sa pagsulod. Sulayi unya.", badLogin: "Susiha ang email ug password, o gamita ang code sa email.",
    needsConfirmation: "Kumpirmaha ang email una. Mahimo nimong ipadala pag-usab ang email sa pagkumpirma.",
    duplicate: "Basin naa na kay account. Sulod o gamita ang code sa email.", captcha: "Kompletoha pag-usab ang security check ug sulayi.",
    linkExpired: "Dili balido o na-expire na ang link. Pwede kang mosulod gamit ang code sa email.",
    saveFailed: "Wala ma-save ang password. Sulayi pag-usab o pangayo og bag-ong link.",
    saved: "Nausab na ang imong password.", ownerContinue: "Padayon sa dashboard sa tag-iya",
    welcome: (name: string) => `Maayong pag-abot, ${name}`, agentInvite: (business: string) => `Giimbitar ka sa ${business} nga mahimong ahente. Pilia ang paagi sa pagsulod.`,
    staffInvite: (business: string) => `Giimbitar ka sa ${business} nga motabang sa pagtugyan sa sakyanan. Pilia ang paagi sa pagsulod.`,
    ownerInvite: "Naaprobahan ang imong aplikasyon isip tag-iya. Pilia ang paagi sa pagsulod.",
    inviteHint: "Dili sigurado? Pilia ang ‘Padad-i ko og code sa email’. Dili kinahanglan og password.",
    inviteReady: (business: string) => `Nakasulod na ka. Dawata ang imbitasyon gikan sa ${business} aron makapadayon.`,
    acceptInvite: "Dawata ang imbitasyon", acceptFailed: "Wala madawat ang imbitasyon. Sulayi pag-usab o kontaka ang support.",
    customerInvite: "Giimbitar ka sa Kuyog Bohol", customerInviteIntro: "Ablihi ang imbitasyon aron ma-set up ang imong account.",
    openInvite: "I-set up ang akong account", openInviteFailed: "Wala maablihi ang imbitasyon. Sulayi pag-usab unya.",
    wrongInvite: (email: string) => `Gamita ang email nga ${email} nga nakadawat sa imbitasyon.`,
    googleCancelled: "Gikansela ang pagsulod gamit ang Google. Sulayi pag-usab o gamita ang code sa email.",
    googleError: "Wala mahuman ang pagsulod gamit ang Google. Sulayi pag-usab.",
    ownerEmailMismatch: "Gamita ang email nga nakadawat sa imbitasyon isip tag-iya. Pwede usab kang mosulod gamit ang code sa email.",
    settings: "Dili pa magamit ang pagsulod sa account.", changeEmail: "Usba ang email",
    guide: { title: "Pagsulod nga walay password", steps: ["Ablihi ang sign-in page ug pilia ang Padad-i ko og code sa email.", "Isulod ang email sa imong account ug pindota ang Padad-i ko og code.", "Tan-awa ang email o spam folder. Isulod ang unom ka numero ug pindota ang Padayon."] },
  },
};
export const languages = { en: "English", ceb: "Bisaya" } as const;
export const pickupReminders = ["Bring your driver’s license", "Arrive 10 minutes early"] as const;

export function creditSteps(language: Language, minimum: number | null, rate: number) {
  const percent = rate.toLocaleString("en-PH", { maximumFractionDigits: 4 });
  return language === "en" ? [
    `Each confirmed booking uses ${percent}% of its price as the platform fee.`,
    "The fee is held while a booking waits for confirmation.",
    minimum === null ? "Check Credits for the minimum balance needed to list vehicles." : `Keep at least ${paymentPeso(minimum)} so your vehicles stay listed.`,
  ] : [
    `Sa matag kumpirmadong booking, ${percent}% sa presyo ang bayad sa plataporma.`,
    "Ireserba ang bayad samtang naghulat og kumpirmasyon ang booking.",
    minimum === null ? "Tan-awa sa Credits ang minimum nga balanse para malista ang mga sakyanan." : `Pagbilin og labing menos ${paymentPeso(minimum)} aron magpabiling nakalista ang imong mga sakyanan.`,
  ];
}

export const onboardingCopy = {
  en: {
    title: "Finish setting up", intro: "Takes about 10 minutes. You can stop and come back.",
    count: (n: number) => `${n} of 5 done`, hide: "Hide for now", ready: "You’re ready for bookings",
    vehicles: "View my vehicles", dismiss: "Dismiss", start: "Start", open: "Open", loading: "Loading setup checklist",
    review: "Sent for review. We’ll notify you.", done: "Done",
    rows: ["Get approved as a partner", "Add your payment QR", "Add your first vehicle", "Top up starting credits", "Learn to confirm a down payment"],
    help: "Help and guides", sidebarHelp: "Help", helpIntro: "Short guides for owners.", replay: "Replay the quick tour",
    minute: (n: number) => `${n} min`, important: "Important", language: "Language",
    skip: "Skip", back: "Back", next: "Next", setup: "Start setup",
    progress: (n: number) => `Step ${n} of 4`, deadline: (hours: number) => `${hours} hours to review`,
    tourTitles: ["How a booking works", "Pay the platform fee", "Pickup pass and ID check", "Confirm before the deadline"],
    tourFlow: ["Customer requests dates", "Customer pays the down payment", "You check proof and confirm"],
    invoice: "Pay your platform fees when your invoice is due.",
    credits: (amount: string) => `Confirmed bookings use credits for the platform fee. Keep at least ${amount} available.`,
    creditsFallback: "Confirmed bookings use credits for the platform fee. Check Credits for your minimum balance.",
    pickup: "Ask for the pickup pass and a valid ID. Scan the QR and check the booking before handing over the vehicle.",
    confirm: "Open Payments to check the proof. Use the deadline shown on each booking to finish your review in time.",
    guides: [
      { title: "How a booking works", steps: ["Open Bookings to see the requested dates.", "Wait for the customer to send down payment proof.", "Check the proof and confirm the booking."] },
      { title: "Confirm a down payment", steps: ["Open Payments and select the booking.", "Match the amount and reference to the transfer you received.", "Confirm the booking before its review deadline."] },
      { title: "Scan the pickup pass", steps: ["Ask the customer for their pass and a valid ID.", "Open Scan pickup pass and scan the QR, or enter the backup code.", "Check the booking and mark the vehicle as picked up."] },
      { title: "How credits work", steps: [] },
      { title: "Add or edit a vehicle", steps: ["Open My vehicles and add a vehicle or select one to edit.", "Upload at least three photos and set a rental rate.", "Save and check the vehicle’s listing visibility."] },
      { title: "Contact support", steps: ["Find the booking reference or vehicle name.", "Describe what happened and what help you need.", "Send your message to our support inbox."] },
    ],
    depositsGuide: { title: "Deposits", steps: ["The down payment is paid online and holds the booking dates.", "A safety deposit is refundable. Collect it from self-drive customers at pickup and return it when the vehicle comes back in good condition.", "Open More, then Deposits, to set defaults for cars and motorcycles. Use My vehicles to change a particular listing.", "Changes apply to new bookings only. Existing bookings keep their terms."] },
    agentsGuide: { title: "Agents", steps: ["An agent shares links to your vehicles and brings you customers.", "The agent adds a daily markup to your rate. Customers pay one total price when they book through that link.", "You collect the rental payment and pay the agent after the trip is completed. Mark the booking paid in More, then Agents."] },
    payTitle: "Pay, then upload your proof.", payTip: "The owner checks it and confirms. Your dates are held until then.",
    passTitle: "Show this at pickup.", passTip: "Show this QR with a valid ID. The owner scans it to hand over the vehicle.",
    gotIt: "Got it", disable: "Don’t show tips",
  },
  ceb: {
    title: "Humana ang pag-set up", intro: "Mga 10 minutos ra. Pwede ka mohunong ug mobalik.",
    count: (n: number) => `${n} sa 5 ang nahuman`, hide: "Itago sa karon", ready: "Andam na ka sa pagdawat og booking",
    vehicles: "Tan-awa akong mga sakyanan", dismiss: "Isira", start: "Sugdi", open: "Ablihi", loading: "Nagkarga ang checklist",
    review: "Gisumite na para susihon. Pahibaw-on ka namo.", done: "Nahuman",
    rows: ["Maaprobahan isip partner", "Idugang ang imong QR sa bayad", "Idugang ang unang sakyanan", "Pag-top up sa unang credits", "Pagkat-on sa pagkumpirma sa down payment"],
    help: "Tabang ug mga giya", sidebarHelp: "Tabang", helpIntro: "Mubong giya para sa mga tag-iya.", replay: "Balika ang mubo nga tour",
    minute: (n: number) => `${n} min`, important: "Importante", language: "Pinulongan",
    skip: "Laktawi", back: "Balik", next: "Sunod", setup: "Sugdi ang pag-set up",
    progress: (n: number) => `Lakang ${n} sa 4`, deadline: (hours: number) => `${hours} ka oras sa pagsusi`,
    tourTitles: ["Giunsa ang booking", "Bayri ang plataporma", "Pickup pass ug pagsusi sa ID", "Kumpirmaha sa dili pa ang deadline"],
    tourFlow: ["Mangayo og petsa ang customer", "Mobayad og down payment ang customer", "Susiha ang resibo ug kumpirmaha"],
    invoice: "Bayri ang plataporma sa dili pa matapos ang takdang petsa sa invoice.",
    credits: (amount: string) => `Gigamit ang credits sa bayad sa plataporma sa matag kumpirmadong booking. Pagbilin og labing menos ${amount}.`,
    creditsFallback: "Gigamit ang credits sa bayad sa plataporma sa matag kumpirmadong booking. Tan-awa ang minimum sa Credits.",
    pickup: "Pangayoa ang pickup pass ug balidong ID. I-scan ang QR ug susiha ang booking sa dili pa itugyan ang sakyanan.",
    confirm: "Ablihi ang Payments ug susiha ang resibo. Sunda ang deadline sa matag booking aron mahuman ang pagsusi sa oras.",
    guides: [
      { title: "Giunsa ang booking", steps: ["Ablihi ang Bookings aron makita ang gipiling mga petsa.", "Hulata ang resibo sa down payment gikan sa customer.", "Susiha ang resibo ug kumpirmaha ang booking."] },
      { title: "Kumpirmaha ang down payment", steps: ["Ablihi ang Payments ug pilia ang booking.", "Itandi ang kantidad ug reference sa bayad nga imong nadawat.", "Kumpirmaha ang booking sa dili pa ang deadline sa pagsusi."] },
      { title: "I-scan ang pickup pass", steps: ["Pangayoa ang pass ug balidong ID sa customer.", "Ablihi ang Scan pickup pass ug i-scan ang QR o isulod ang backup code.", "Susiha ang booking ug markahi nga nakuha na ang sakyanan."] },
      { title: "Giunsa ang credits", steps: [] },
      { title: "Pagdugang o pag-usab og sakyanan", steps: ["Ablihi ang My vehicles ug pagdugang o pagpili og sakyanan.", "Pag-upload og labing menos tulo ka litrato ug pagbutang og presyo sa abang.", "I-save ug susiha kon makita ba ang listing."] },
      { title: "Kontaka ang support", steps: ["Pangitaa ang booking reference o ngalan sa sakyanan.", "Isaysay ang nahitabo ug unsang tabang ang imong gikinahanglan.", "Ipadala ang imong mensahe sa among support email."] },
    ],
    depositsGuide: { title: "Mga deposito", steps: ["Ang down payment bayran online aron mareserba ang mga petsa sa booking.", "Ang safety deposit para sa self-drive kolektahon sa pickup. Iuli kini kon maayo ang kondisyon sa sakyanan sa pagbalik.", "Ablihi ang More, dayon Deposits, aron magtakda og default nga kantidad para sa mga awto ug motorsiklo. Gamita ang My vehicles aron usbon ang usa ka listing.", "Para lang sa bag-ong mga booking ang mga kausaban. Magpabilin ang mga kondisyon sa kasamtangang mga booking."] },
    agentsGuide: { title: "Mga ahente", steps: ["Ang ahente mopaambit sa mga link sa imong mga sakyanan aron makadala og customer.", "Ang ahente modugang og kantidad kada adlaw sa imong presyo. Usa ra ka kinatibuk-ang presyo ang bayran sa customer kon mo-book pinaagi sa link.", "Ikaw ang modawat sa bayad sa abang ug mobayad sa ahente human sa biyahe. Markahi nga nabayran ang booking sa More, dayon Agents."] },
    payTitle: "Bayad una, dayon i-upload ang resibo.", payTip: "Susiha ug kumpirmahon kini sa tag-iya. Gigahin ang mga petsa para nimo hangtod makumpirma.",
    passTitle: "Ipakita kini sa pickup.", passTip: "Ipakita kining QR uban sa balidong ID. I-scan kini sa tag-iya aron itugyan ang sakyanan.",
    gotIt: "Sige", disable: "Ayaw ipakita ang mga tip",
  },
};

export function listingIssueCopy(issue: ListingIssue, language: Language) {
  const ceb = language === "ceb";
  const peso = (amount: number) => new Intl.NumberFormat("en-PH", {
    style: "currency", currency: "PHP", maximumFractionDigits: 2, minimumFractionDigits: 0,
  }).format(amount);
  switch (issue.kind) {
    case "inactive": return { text: ceb ? "Gi-off ang imong account. Kontaka kami." : "Your account is switched off. Contact us.", href: "/contact", action: ceb ? "Kontaka kami" : "Contact us" };
    case "qr": return { text: ceb ? "Wala pa ma-verify ang imong payment QR." : "Your payment QR is not verified yet.", href: "/owner/payment-settings", action: ceb ? "Setting sa bayad" : "Payment settings" };
    case "credits": return {
      text: ceb ? `Aduna kay ${peso(issue.available)} nga credits. Kinahanglan og ${peso(issue.minimum)} aron makita sa mga customer.`
        : `Your credits are ${peso(issue.available)}. You need ${peso(issue.minimum)} to appear to customers.`,
      href: "/owner/credits/top-up", action: ceb ? "Dugang credits" : "Top up credits",
    };
    case "invoice": return { text: ceb ? "Aduna kay overdue nga invoice." : "You have an overdue commission invoice.", href: "/owner/credits", action: ceb ? "Tan-awa ang invoice" : "View invoices" };
    case "publish": return { text: ceb ? "I-publish ang imong sakyanan." : "Publish your vehicle", href: `/owner/cars?edit=${issue.vehicleId}`, action: ceb ? "Usba ang sakyanan" : "Edit vehicle" };
    case "photos": return { text: ceb ? `${issue.count} sa 3 ka litrato ang nadugang` : `${issue.count} of 3 photos added`, href: `/owner/cars?edit=${issue.vehicleId}#vehicle-photos`, action: ceb ? "Dugang litrato" : "Add photos" };
    case "rate": return { text: ceb ? "Pagbutang og presyo kada adlaw" : "Add a daily rate", href: `/owner/cars?edit=${issue.vehicleId}#vehicle-rates`, action: ceb ? "Usba ang presyo" : "Edit rates" };
    case "addVehicle": return { text: ceb ? "Idugang ang imong unang sakyanan." : "Add your first vehicle", href: "/owner/cars?new=1", action: ceb ? "Dugang sakyanan" : "Add vehicle" };
    case "unknown": return { text: ceb ? "Dili namo masusi ang listing karon." : "We couldn’t check your listing status.", href: "/owner/help", action: ceb ? "Pangayo og tabang" : "Get help" };
  }
}
