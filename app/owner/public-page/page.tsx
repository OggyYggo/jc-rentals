import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { PageProfileCard } from "@/components/page-profile";
import { PageShare } from "@/components/page-share";
import { getOwnerContext } from "@/lib/owner-context";
import { SITE_URL } from "@/lib/site-url";
import type { MyPage } from "@/lib/public-page";
import { Publish, SavedToast } from "./editor";

const card = "space-y-3 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm";
const cta =
  "sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] flex min-h-12 items-center justify-center rounded-full bg-[#0A47B1] font-semibold text-white shadow-lg lg:bottom-5";

export default async function MyPublicPage({ searchParams }: PageProps<"/owner/public-page">) {
  const { supabase } = await getOwnerContext();
  const { data, error } = await supabase.rpc("owner_get_my_public_page");
  if (error) throw error;
  const page = data as MyPage;
  const url = SITE_URL + "/o/" + page.slug;
  return (
    <div className="mx-auto max-w-xl space-y-5 pb-24 text-sm leading-6 text-[#0F2342]">
      <h1 className="text-2xl font-bold">My public page</h1>
      {!page.entitled ? (
        <>
          {page.lapsed && (
            <p className="rounded-xl bg-[#FFF2D6] p-4 text-[#8A5A00]">
              Your page is hidden because your plan ended. Renew to show it again.{" "}
              <Link href="/owner/plan" className="underline">
                Renew plan
              </Link>
            </p>
          )}
          <div className="relative overflow-hidden rounded-2xl">
            <div aria-hidden className="blur-sm">
              <div className="h-28 bg-linear-to-br from-blue-800 to-sky-300" />
              <div className="bg-white p-6 text-xl font-bold">{page.business_name}</div>
            </div>
            <LockKeyhole className="absolute inset-0 m-auto size-16 rounded-full bg-white p-4 text-blue-800" />
          </div>
          <section className={card}>
            <h2 className="text-xl font-bold">Get your own public page</h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>Show your business and pickup areas.</li>
              <li>Let customers check dates across your vehicles.</li>
              <li>Share one link or QR code.</li>
            </ul>
            <p>Included in Standard and Fleet. You are on Starter.</p>
            <p>Your vehicles stay on the Kuyog Bohol marketplace on every plan.</p>
          </section>
          <Link className={cta} href="/owner/plan">
            See plans
          </Link>
        </>
      ) : (
        <>
          {(await searchParams).saved && <SavedToast />}
          <section className={card}>
            <Publish published={page.is_published} moderated={page.moderated} />
          </section>
          {page.is_published && (
            <section className={card}>
              <h2 className="font-bold">Your page address</h2>
              <PageShare url={url} />
              <Link
                className="inline-flex min-h-11 items-center text-blue-800 underline"
                href={"/o/" + page.slug}
              >
                View as customer
              </Link>
            </section>
          )}
          <h2 className="text-lg font-semibold">What customers see</h2>
          <PageProfileCard page={page} />
          <section className={card}>
            <p>
              Shows your {page.vehicles} active vehicles.{" "}
              <Link href="/owner/cars" className="text-blue-800 underline">
                Manage vehicles
              </Link>
            </p>
            <p>Your contact details are never shown.</p>
          </section>
          <Link className={cta} href="/owner/public-page/edit">
            Edit my page
          </Link>
        </>
      )}
    </div>
  );
}
