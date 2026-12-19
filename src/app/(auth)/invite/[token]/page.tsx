"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { acceptInviteSchema } from "@/lib/validations/schemas";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandMark } from "@/components/shared/brand-mark";

type InviteValues = z.infer<typeof acceptInviteSchema>;

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<InviteValues>({
    resolver: zodResolver(acceptInviteSchema),
  });

  async function onSubmit(values: InviteValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/accept-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, token: params.token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Unable to accept invitation");
        return;
      }
      toast.success("Welcome to UnderGrads OS!");
      router.push("/");
      router.refresh();
    } catch {
      setServerError("Network error while activating your account.");
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background p-6 sm:p-10">
      <BrandMark />
      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-sm space-y-5 rounded-lg border border-border bg-surface p-6">
          <div className="space-y-1">
            <h1 className="font-display text-lg font-semibold tracking-tight">
              Accept team invitation
            </h1>
            <p className="text-xs text-muted-foreground">
              Complete your onboarding to activate your UnderGrads OS account.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {serverError && (
              <div className="rounded-md border border-danger/30 bg-danger-subtle px-3 py-2 text-xs text-danger">
                {serverError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="full_name">Full name</Label>
              <Input
                id="full_name"
                placeholder="Your full name"
                {...register("full_name")}
              />
              {errors.full_name && (
                <p className="text-[11px] text-danger">{errors.full_name.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Create password</Label>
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
              {isSubmitting ? "Activating account..." : "Activate account"}
            </Button>
            <div className="text-center">
              <Link
                href="/login"
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Already activated? Sign in
              </Link>
            </div>
          </form>
        </div>
      </div>
      <div className="text-center text-[11px] text-subtle-foreground">
        UnderGrads OS · Onboarding
      </div>
    </div>
  );
}
