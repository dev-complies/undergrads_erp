import { Suspense } from "react";
import { LoginCard } from "@/components/auth/login-card";

export default function LoginPage() {
  return (
    <div
      className="min-h-screen grid place-items-center px-4 py-12 text-[#0F172A]"
      style={{
        background:
          "radial-gradient(circle at 50% 45%, #FFFFFF, #F5F6F8 65%, #EAECEF)",
      }}
    >
      <Suspense
        fallback={<div className="text-xs text-[#6f6d67]">Loading...</div>}
      >
        <LoginCard />
      </Suspense>
    </div>
  );
}
