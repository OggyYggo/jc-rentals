import { AuthForm } from "@/components/customer/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/shared";
export const metadata = { title: "Log in", robots: { index: false, follow: false } };

export const instant = false;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string; method?: string }> }) {
  const { next, error, method } = await searchParams;
  return <main className="theme-public flex min-h-[calc(100vh-68px)] items-center justify-center bg-[#F5FAFF] px-4 py-8"><AuthForm mode="login" configured={isSupabaseConfigured()} next={typeof next === "string" ? next : undefined} authNotice={error} initialMethod={method === "code" ? "code" : "choose"} /></main>;
}
