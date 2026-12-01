import { PasswordUpdateForm } from "@/components/auth/password-update-form";

export default function ResetPasswordPage() {
  return <main className="flex min-h-[70vh] items-center justify-center bg-[#F5FAFF] px-4 py-8"><PasswordUpdateForm mode="reset" /></main>;
}
