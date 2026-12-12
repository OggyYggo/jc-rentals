import Link from "next/link";
export default function MissingPage() {
  return (
    <main className="mx-auto px-6 py-32 text-center">
      <h1 className="mb-4 text-2xl font-bold">This page is not available.</h1>
      <Link className="text-[#0A47B1] underline" href="/cars">
        See all vehicles on Kuyog Bohol
      </Link>
    </main>
  );
}
