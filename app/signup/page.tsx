import { AuthForm } from "@/components/customer/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export const metadata = { title: "Sign up", robots: { index: false, follow: false } };

export default function SignupPage() {
  return <main className="theme-public flex min-h-[calc(100vh-68px)] items-center justify-center bg-[#F5FAFF] px-4 py-8"><AuthForm mode="signup" configured={isSupabaseConfigured()} /></main>;
}
