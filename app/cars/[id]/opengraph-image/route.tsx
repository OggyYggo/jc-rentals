import sharp from "sharp";
import type { NextRequest } from "next/server";
import { agentRefPattern } from "@/lib/agents/model";
import { getPublicPromoCar, lowestDailyRate } from "@/lib/promo/data";
import { PesoSymbol, SharePill, Wordmark, shareGradient, shareImage } from "@/lib/site/share-images";
import { SITE_URL } from "@/lib/site-url";

async function imageAsJpegDataUrl(url: string | null) {
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || !origin) return null;
  try {
    const photo = new URL(url);
    if (photo.origin !== new URL(origin).origin || !photo.pathname.startsWith("/storage/v1/object/public/car-photos/")) return null;
    const response = await fetch(photo, { next: { revalidate: 3600 }, redirect: "error", signal: AbortSignal.timeout(1100) });
    if (!response.ok) return null;
    const jpeg = await sharp(Buffer.from(await response.arrayBuffer()))
      .rotate().resize(1200, 630, { fit: "cover" }).jpeg({ quality: 85 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest, { params }: RouteContext<"/cars/[id]/opengraph-image">) {
  const { id } = await params;
  const car = agentRefPattern.test(id) ? await getPublicPromoCar(id) : null;
  const photo = await imageAsJpegDataUrl(car?.photoUrl ?? null);
  const hidePrice = request.nextUrl.searchParams.get("price") === "hidden" || request.nextUrl.searchParams.has("ref");
  const price = car && !hidePrice ? lowestDailyRate(car, car.rates) : undefined;
  const fullName = car ? [car.brand, car.model].filter(Boolean).join(" ") : "Find your Bohol ride";
  const name = fullName.length > 50 ? `${fullName.slice(0, 48).trimEnd()}…` : fullName;

  return shareImage(logo => (
    <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", background: shareGradient, color: "white", fontFamily: "Inter" }}>
      {photo && <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: "100%", height: "100%", background: "linear-gradient(180deg, rgba(10,35,66,.55) 0%, rgba(10,35,66,0) 27%, rgba(10,35,66,.75) 60%, #0A2342 100%)" }} />
      </>}
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", padding: 64 }}>
        <Wordmark logo={logo} />
        <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
          <div style={{ display: "flex", color: "#EAF4FF", fontSize: 30, fontWeight: 700, letterSpacing: 2 }}>
            {car?.vehicle_type === "motorcycle" ? "MOTORCYCLE RENTAL IN BOHOL" : car ? "CAR RENTAL IN BOHOL" : "CAR AND MOTORCYCLE RENTALS"}
          </div>
          <div style={{ display: "flex", fontSize: 80, fontWeight: 700, lineHeight: 1.04, letterSpacing: -3, overflowWrap: "break-word" }}>{name}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 32 }}>
            {price !== undefined && <SharePill><span style={{ marginRight: 8 }}>From</span><PesoSymbol size={30} color="#0A3D91" /><span>{`${price.toLocaleString("en-PH")} / day`}</span></SharePill>}
            <span>{`Book on ${new URL(SITE_URL).host}`}</span>
          </div>
        </div>
      </div>
    </div>
  ));
}
