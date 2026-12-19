"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { resetPasswordSchema } from "@/lib/validations/schemas";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandMark } from "@/components/shared/brand-mark";

type ResetValues = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  async function onSubmit(values: ResetValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Unable to update password");
        return;
      }
      toast.success("Password updated. Please sign in.");
      router.push("/login");
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background p-6 sm:p-10">
      <BrandMark />
      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-sm space-y-5 rounded-lg border border-border bg-surface p-6">
          <div className="space-y-1">
            <h1 className="font-display text-lg font-semibold tracking-tight">
              Set a new password
            </h1>
            <p className="text-xs text-muted-foreground">
              Choose a strong password of at least 8 characters.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {serverError && (
              <div className="rounded-md border border-danger/30 bg-danger-subtle px-3 py-2 text-xs text-danger">
                {serverError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="password">New password</Label>
              <Input
                id="password"
                type="password"
                placeholder="At least 8 characters"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-[11px] text-danger">{errors.password.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="Re-enter password"
                {...register("confirmPassword")}
              />
              {errors.confirmPassword && (
                <p className="text-[11px] text-danger">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Updating..." : "Update password"}
            </Button>
            <div className="text-center">
              <Link
                href="/login"
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Return to sign in
              </Link>
            </div>
          </form>
        </div>
      </div>
      <div className="text-center text-[11px] text-subtle-foreground">
        UnderGrads OS · Security
      </div>
    </div>
  );
}
