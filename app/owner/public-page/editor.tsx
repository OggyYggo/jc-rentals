"use client";
import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { containsContactDetails, pageCopy, pageImage, type MyPage } from "@/lib/public-page";
import { checkSlug, togglePage } from "./actions";

export function Publish({ published, moderated }: { published: boolean; moderated: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">
          {published ? "Your page is live" : moderated ? "Hidden by an administrator" : "Your page is hidden"}
        </h2>
        <button
          role="switch"
          aria-checked={published}
          disabled={pending || moderated}
          onClick={() =>
            start(async () => {
              try {
                setError(await togglePage(!published));
              } catch {
                setError("Check your connection and try again.");
              }
            })
          }
          className="flex min-h-11 items-center gap-3"
        >
          Published
          <span
            className="w-12 rounded-full bg-slate-300 p-1 transition-colors data-[on=true]:bg-[#0A47B1]"
            data-on={published}
            aria-hidden
          >
            <span className={"block size-5 rounded-full bg-white " + (published ? "ml-auto" : "")} />
          </span>
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

const field =
  "mt-1 block min-h-12 w-full rounded-xl border border-blue-200 bg-white p-3 text-base focus-visible:outline-2 focus-visible:outline-[#0A47B1]";
const basic = ["Tagbilaran", "Panglao", "Airport", "Tubigon port", "Jagna", "Anda", "Carmen"];

export function Editor({ page }: { page: MyPage }) {
  const [tagline, setTagline] = useState(page.tagline ?? "");
  const [about, setAbout] = useState(page.about ?? "");
  const [areas, setAreas] = useState(page.pickup_areas);
  const [place, setPlace] = useState("");
  const [slug, setSlug] = useState(page.slug);
  const [result, setResult] = useState({ slug: page.slug, status: "Available" });
  const [images, setImages] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const dirty =
    tagline !== (page.tagline ?? "") ||
    about !== (page.about ?? "") ||
    slug !== page.slug ||
    areas.join("\n") !== page.pickup_areas.join("\n") ||
    Object.values(images).some(Boolean);
  const privacy = [tagline, about, place, ...areas].some(containsContactDetails);
  const status = slug === page.slug ? "Available" : result.slug === slug ? result.status : "Checking…";
  useEffect(() => {
    if (slug === page.slug) return;
    let current = true;
    const timer = setTimeout(async () => {
      const status = await checkSlug(slug).catch(() => "Check your connection and try again.");
      if (current) setResult({ slug, status });
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [slug, page.slug]);
  useEffect(() => {
    if (!dirty && !place) return;
    function leave(event: BeforeUnloadEvent) {
      if (!submitting.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    }
    function click(event: MouseEvent) {
      if (
        event.target instanceof Element &&
        event.target.closest("a[href]") &&
        !confirm("Discard your unsaved changes?")
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", click, true);
    };
  }, [dirty, place]);

  return (
    <form
      className="mx-auto max-w-xl space-y-5 rounded-2xl bg-white p-4 pb-28 text-sm leading-6 text-[#0F2342] sm:p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (submitting.current || !dirty || privacy || place || status !== "Available") return;
        submitting.current = true;
        setSaving(true);
        setError("");
        try {
          const response = await fetch("/owner/public-page/save", {
            method: "POST",
            headers: { "x-owner-page": "save" },
            body: new FormData(e.currentTarget),
          });
          const data = await response.json();
          if (response.ok && data.ok) {
            location.replace("/owner/public-page?saved=1");
            return;
          }
          setError(data.message || "Couldn’t save. Try again.");
        } catch {
          setError("Check your connection and try again. Your changes are still here.");
        }
        submitting.current = false;
        setSaving(false);
      }}
    >
      <h1 className="text-2xl font-bold">Edit my page</h1>
      <input type="hidden" name="version" value={page.updated_at} />
      {(["avatar", "cover"] as const).map((key) => {
        const path = key === "avatar" ? page.avatar_path : page.cover_path;
        return (
          <label className="block" key={key}>
            {key === "avatar" ? "Logo or photo" : "Cover photo"}
            {path && (
              <Image
                alt=""
                src={pageImage(path)}
                width={key === "avatar" ? 72 : 240}
                height={key === "avatar" ? 72 : 90}
                className="rounded-xl"
              />
            )}
            <input
              className={field}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              name={key}
              onChange={(e) => setImages({ ...images, [key]: !!e.target.files?.[0] })}
            />
          </label>
        );
      })}
      <p>JPEG, PNG or WebP up to 3 MB each. Keep contact details out of photos.</p>
      <label className="block">
        Short line · {tagline.length}/60
        <input
          name="tagline"
          className={field}
          maxLength={60}
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
        />
      </label>
      <label className="block">
        About you · {about.length}/300
        <textarea
          name="about"
          className={field}
          rows={5}
          maxLength={300}
          value={about}
          onChange={(e) => setAbout(e.target.value)}
        />
      </label>
      <fieldset>
        <legend>Pickup areas · {areas.length}/8</legend>
        <div className="flex flex-wrap gap-2">
          {[...new Set([...basic, ...areas])].map((a) => (
            <button
              type="button"
              className="min-h-11 max-w-full rounded-full bg-blue-50 px-3 wrap-anywhere aria-pressed:bg-[#0A47B1] aria-pressed:text-white disabled:opacity-50"
              disabled={!areas.includes(a) && areas.length >= 8}
              key={a}
              aria-pressed={areas.includes(a)}
              onClick={() => setAreas(areas.includes(a) ? areas.filter((x) => x !== a) : [...areas, a])}
            >
              {a}
            </button>
          ))}
        </div>
        {areas.map((a) => (
          <input type="hidden" name="area" value={a} key={a} />
        ))}
        <input
          aria-label="Custom pickup area"
          placeholder="Other pickup area"
          maxLength={30}
          value={place}
          className={field}
          onChange={(e) => setPlace(e.target.value)}
        />
        <button
          type="button"
          className="min-h-11 text-blue-800 disabled:text-slate-500"
          disabled={place.trim().length < 2 || areas.length >= 8 || privacy}
          onClick={() => {
            setAreas([...new Set([...areas, place.trim()])]);
            setPlace("");
          }}
        >
          + Add place
        </button>
        {place && <p>Add or clear this place before saving.</p>}
      </fieldset>
      <label className="block">
        Page address · kuyogbohol.app/o/
        <input
          className={field}
          required
          name="slug"
          maxLength={30}
          autoCapitalize="none"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
        />
        <span role="status">{status}</span>
      </label>
      <p>
        Use 3–30 lowercase letters, digits or single hyphens. If you change it, links you already shared stop
        working.
      </p>
      <label className="block">
        <LockKeyhole className="inline" size={16} /> Business name
        <input className={field} readOnly value={page.business_name} />
        To change it, message us and we will update it.
      </label>
      <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] rounded-2xl bg-white py-2 lg:bottom-3">
        {(privacy || error) && (
          <p role="alert" className="p-2 text-red-800">
            {privacy ? pageCopy.en.privacy : error}
          </p>
        )}
        <button
          disabled={!dirty || saving || privacy || !!place || status !== "Available"}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0A47B1] font-semibold text-white disabled:bg-slate-500"
        >
          {saving && <LoaderCircle className="animate-spin" />}Save changes
        </button>
      </div>
    </form>
  );
}

export function SavedToast() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    history.replaceState(history.state, "", "/owner/public-page");
    const timer = setTimeout(() => setVisible(false), 3000);
    return () => clearTimeout(timer);
  }, []);
  return visible ? (
    <p
      role="status"
      className="fixed inset-x-0 top-20 z-50 mx-auto w-fit rounded-full bg-[#E3F7EA] px-6 py-3 text-[#12703A] shadow-md"
    >
      Saved
    </p>
  ) : null;
}
