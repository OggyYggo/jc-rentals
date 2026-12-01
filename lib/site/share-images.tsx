import type { ReactElement, ReactNode } from "react";
import { ImageResponse } from "next/og";
import { getPromoImageAssets } from "@/lib/promo/image-assets";
import { defaultShareImage } from "./public-metadata";

export const shareGradient = "linear-gradient(135deg, #0B63CE, #0A3D91)";

export function Wordmark({ logo, color = "white" }: { logo: string; color?: string }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 14, color, fontSize: 34, fontWeight: 700 }}>
    {/* ImageResponse needs the embedded image data directly. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={logo} alt="" width={52} height={52} style={{ objectFit: "contain", borderRadius: 12, background: "white" }} />
    Kuyog Bohol
  </div>;
}

export function SharePill({ children, blue = false }: { children: ReactNode; blue?: boolean }) {
  return <div style={{ display: "flex", alignSelf: "flex-start", alignItems: "center", padding: "10px 20px", borderRadius: 999, background: blue ? "#0A47B1" : "white", color: blue ? "white" : "#0A3D91", fontSize: 30, fontWeight: 700 }}>{children}</div>;
}

// The bundled Inter subset omits the peso glyph.
export function PesoSymbol({ size, color }: { size: number; color: string }) {
  return <svg width={size * 0.68} height={size} viewBox="0 0 18 26" fill="none" stroke={color} strokeWidth="2.3">
    <path d="M4 23V4h6a5 5 0 0 1 0 10H4M1 8h17M1 11h17" />
  </svg>;
}

export async function shareImage(render: (logo: string) => ReactElement) {
  const { fonts, logo } = await getPromoImageAssets();
  return new ImageResponse(render(logo), {
    width: defaultShareImage.width,
    height: defaultShareImage.height,
    fonts,
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
