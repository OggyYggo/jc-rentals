import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { readPage } from "./data";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const page = await readPage((await params).slug);
  if (!page) notFound();
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        background: "linear-gradient(130deg,#0A3D91,#0B63CE)",
        padding: 80,
        color: "white",
        fontSize: 42,
      }}
    >
      <div>Kuyog Bohol</div>
      <div style={{ fontSize: page.business_name.length > 34 ? 54 : 82, fontWeight: 700 }}>
        {page.business_name.slice(0, 90)}
      </div>
      <div style={{ display: "flex" }}>Car &amp; motorcycle rental in Bohol · {page.vehicles} vehicles</div>
    </div>,
    { ...size, headers: { "Cache-Control": "no-store" } },
  );
}
