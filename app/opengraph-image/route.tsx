import { SITE_URL } from "@/lib/site-url";
import { SharePill, Wordmark, shareGradient, shareImage } from "@/lib/site/share-images";

const tiles = [
  { label: "Car", angle: -8, offset: 10, icon: "M5 17h14v-5l-2-5H7l-2 5v5Zm0-5h14M7 17v2m10-2v2M8 14h1m6 0h1" },
  { label: "Motorcycle", angle: 6, offset: 22, icon: "M8 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm14 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM5 16l4-7h4l6 7m-6-7 1-4h3m-4 4h-3l2 7h-7" },
  { label: "With driver", angle: -5, offset: 8, icon: "M15 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2H5Z" },
];

export function GET() {
  return shareImage(logo => (
    <div style={{ display: "flex", width: "100%", height: "100%", padding: 64, background: shareGradient, color: "white", fontFamily: "Inter" }}>
      <div style={{ display: "flex", width: 705, flexDirection: "column", gap: 21 }}>
        <Wordmark logo={logo} />
        <div style={{ display: "flex", flexDirection: "column", fontSize: 78, fontWeight: 700, lineHeight: 1.03, letterSpacing: -3 }}>
          <span>Rent a car or</span><span>motorcycle in Bohol</span>
        </div>
        <div style={{ display: "flex", fontSize: 34 }}>Book online from local owners</div>
        <SharePill>{new URL(SITE_URL).host}</SharePill>
      </div>
      <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", gap: 23, paddingRight: 15, paddingLeft: 16 }}>
        {tiles.map(({ label, angle, offset, icon }) => <div key={label} style={{ display: "flex", alignItems: "center", gap: 14, marginLeft: offset, width: 292, padding: "20px 20px", borderRadius: 20, background: "white", color: "#0A3D91", fontSize: 32, fontWeight: 700, transform: `rotate(${angle}deg)` }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#0A47B1" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
          {label}
        </div>)}
      </div>
    </div>
  ));
}
