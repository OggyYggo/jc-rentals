import type { Metadata } from "next";

export const defaultShareImage = {
  url: "/opengraph-image?v=2",
  width: 1200,
  height: 630,
  alt: "Rent a car or motorcycle in Bohol with Kuyog Bohol",
};

export function publicMetadata(path: string, title: string, description: string, options: {
  absolute?: boolean;
  shareTitle?: string;
  shareDescription?: string;
  sharePath?: string;
  image?: typeof defaultShareImage;
} = {}): Metadata {
  const social = {
    title: options.shareTitle ?? title,
    description: options.shareDescription ?? description,
    images: [options.image ?? defaultShareImage],
  };
  return {
    title: options.absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      siteName: "Kuyog Bohol",
      locale: "en_PH",
      url: options.sharePath ?? path,
      ...social,
    },
    twitter: { card: "summary_large_image", ...social },
  };
}
