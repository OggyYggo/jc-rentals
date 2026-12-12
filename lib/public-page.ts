export const pageCopy = {
  en: {
    feature: "Your own public page",
    missing: "No public page",
    marketplace: "Your vehicles appear on the Kuyog Bohol marketplace on every plan.",
    trust:
      "Book on Kuyog Bohol. Pick your dates, pay the down payment using the owner’s QR code and upload proof for review. Pay the rest at pickup.",
    privacy: "Please remove phone numbers and links. Customers book on Kuyog Bohol.",
  },
  ceb: {
    feature: "Imong kaugalingong publikong panid",
    missing: "Walay publikong panid",
    marketplace: "Makita ang imong mga sakyanan sa Kuyog Bohol sa tanang plano.",
    trust:
      "Pag-book sa Kuyog Bohol. Pilia ang mga petsa, bayri ang deposito gamit ang QR code sa tag-iya ug i-upload ang resibo aron masusi. Bayri ang nahibilin sa pagkuha sa sakyanan.",
    privacy:
      "Palihog tangtanga ang mga numero sa telepono ug mga link. Sa Kuyog Bohol mag-book ang mga kustomer.",
  },
};

export function containsContactDetails(value: string) {
  return /@|www\.|[\p{L}\d-]+\.\p{L}{2,}|[a-z]+:\/\/|\+63|(?:^|\D)09\d|\d(?:[\s().+-]*\d){6}/iu.test(value);
}

export type PageProfile = {
  business_name: string;
  slug: string;
  owner_id: string;
  vehicles: number;
  tagline: string | null;
  about: string | null;
  pickup_areas: string[];
  avatar_path: string | null;
  cover_path: string | null;
};
export type MyPage = PageProfile & {
  entitled: boolean;
  lapsed: boolean;
  is_published: boolean;
  updated_at: string;
  moderated: boolean;
};

export function pageImage(path: string) {
  return process.env.NEXT_PUBLIC_SUPABASE_URL + "/storage/v1/object/public/owner-pages/" + path;
}
