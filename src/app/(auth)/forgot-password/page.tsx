"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { forgotPasswordSchema } from "@/lib/validations/schemas";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandMark } from "@/components/shared/brand-mark";

type ForgotValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [submittedMessage, setSubmittedMessage] = React.useState<string | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  async function onSubmit(values: ForgotValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Unable to send reset email");
        return;
      }
      setSubmittedMessage(data.message);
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
              Reset your password
            </h1>
            <p className="text-xs text-muted-foreground">
              Enter your work email and we&apos;ll send you a password reset link.
            </p>
          </div>

          {submittedMessage ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-md border border-success/30 bg-success-subtle p-3 text-xs text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <p>{submittedMessage}</p>
              </div>
              <Button asChild variant="secondary" className="w-full">
                <Link href="/login">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to sign in
                </Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {serverError && (
                <div className="rounded-md border border-danger/30 bg-danger-subtle px-3 py-2 text-xs text-danger">
                  {serverError}
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@undergradsmedia.com"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-[11px] text-danger">{errors.email.message}</p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Sending link..." : "Send reset link"}
              </Button>
              <div className="text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Back to sign in
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
      <div className="text-center text-[11px] text-subtle-foreground">
        UnderGrads OS · Security
      </div>
    </div>
  );
}
