import { SITE_URL } from "@/lib/site-url";
import { starterShareTerms, type OwnerSharePath } from "./owner-share";
import { PesoSymbol, SharePill, Wordmark, shareImage } from "./share-images";

export async function renderOwnerShareImage(path: OwnerSharePath) {
  const { free, percent } = await starterShareTerms();
  const benefits = [
    free ? "Start free with Starter" : "List cars and motorcycles",
    percent ? `Starter: ${percent} on confirmed bookings` : "You confirm each booking",
    "You keep your own payment QR",
  ];

  return shareImage(logo => (
    <div style={{ display: "flex", width: "100%", height: "100%", padding: 64, alignItems: "center", gap: 28, background: "#EAF4FF", color: "#0F2342", fontFamily: "Inter" }}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 19 }}>
        <Wordmark logo={logo} color="#0A3D91" />
        <div style={{ display: "flex", flexDirection: "column", fontSize: 73, fontWeight: 700, lineHeight: 1.03, letterSpacing: -3 }}>
          <span>Get more bookings</span><span>for your vehicles</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {benefits.map(benefit => <div key={benefit} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 30, fontWeight: 700 }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#12703A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>
            {benefit}
          </div>)}
        </div>
        <SharePill blue>{`${new URL(SITE_URL).host}${path}`}</SharePill>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 15, width: 330, padding: 24, borderRadius: 26, background: "white", border: "2px solid #D6E6F7", fontSize: 30 }}>
        <span style={{ color: "#0A47B1", fontWeight: 700 }}>New booking</span>
        <span style={{ fontSize: 38, fontWeight: 700 }}>Toyota Vios</span>
        <span>Down payment</span>
        <div style={{ display: "flex", alignItems: "center", fontSize: 40, fontWeight: 700 }}><PesoSymbol size={40} color="#0F2342" /><span>1,080</span></div>
        <div style={{ display: "flex", justifyContent: "center", width: "100%", padding: 12, borderRadius: 14, background: "#0A47B1", color: "white", fontWeight: 700 }}>Confirm booking</div>
        <div style={{ display: "flex", padding: "8px 13px", borderRadius: 999, background: "#E3F7EA", color: "#12703A", fontWeight: 700 }}>Confirmed by you</div>
      </div>
    </div>
  ));
}
