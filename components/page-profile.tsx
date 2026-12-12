import Image from "next/image";
import { pageImage, type PageProfile } from "@/lib/public-page";

export function PageAvatar({ page }: { page: Pick<PageProfile, "avatar_path" | "business_name"> }) {
  const style =
    "grid size-16 shrink-0 place-items-center rounded-full bg-[#0A47B1] text-xl font-bold text-white ring-4 ring-white";
  return page.avatar_path ? (
    <Image className={style} alt="" width={64} height={64} src={pageImage(page.avatar_path)} />
  ) : (
    <span className={style}>
      {page.business_name
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}

export function PageProfileCard({ page, children }: { page: PageProfile; children?: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-3xl border border-[#D6E6F7] bg-white shadow-sm">
      <div className="relative aspect-[8/3] bg-linear-to-br from-[#0A3D91] via-[#0B63CE] to-sky-300">
        {page.cover_path && (
          <Image
            priority
            fill
            sizes="(min-width:1024px) 340px, (min-width:720px) 720px, 100vw"
            className="object-cover"
            alt=""
            src={pageImage(page.cover_path)}
          />
        )}
      </div>
      <div className="relative space-y-3 px-5 pb-5 wrap-anywhere">
        <div className="-mt-7 flex items-end justify-between gap-3">
          <PageAvatar page={page} />
          {children}
        </div>
        <h1 className="text-2xl leading-tight font-bold">{page.business_name}</h1>
        {page.tagline && <p className="text-base text-[#51657F]">{page.tagline}</p>}
        {page.about && <p className="whitespace-pre-line">{page.about}</p>}
        {!!page.pickup_areas.length && (
          <ul aria-label="Pickup areas" className="flex flex-wrap gap-2">
            {page.pickup_areas.map((area) => (
              <li className="rounded-full bg-[#EAF4FF] px-3 py-1 text-[#0A3D91]" key={area}>
                {area}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
