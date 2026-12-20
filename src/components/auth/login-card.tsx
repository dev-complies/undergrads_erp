"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { loginSchema } from "@/lib/validations/schemas";
import type { z } from "zod";
import { cn } from "@/lib/utils";

type LoginValues = z.infer<typeof loginSchema>;

type RolePortal = "admin" | "associate";

interface RoleThemeColors {
  accent: string;
  accentSoft: string;
  dark: string;
  gradient: string;
  border: string;
  dot: string;
  tagText: string;
  bodyText: string;
  inputBg: string;
  inputBorder: string;
  shadow: string;
}

const ROLE_THEMES: Record<RolePortal, RoleThemeColors> = {
  // Cherry Cola (Super Admin / Admin)
  admin: {
    accent: "#8F001A",
    accentSoft: "rgba(143, 0, 26, 0.08)",
    dark: "#2B010B",
    gradient:
      "radial-gradient(circle at 22% 18%, rgba(212, 25, 60, 0.34), transparent 58%), linear-gradient(160deg, #540012 0%, #2B010B 62%, #190006 100%)",
    border: "#540012",
    dot: "#FF6B7A",
    tagText: "#FF6B7A",
    bodyText: "rgba(255, 231, 234, 0.84)",
    inputBg: "#FCF8F9",
    inputBorder: "#EADFE2",
    shadow: "0 28px 56px -14px rgba(43, 1, 11, 0.50)",
  },
  // Peach Sorbet (Associate)
  associate: {
    accent: "#C24D33",
    accentSoft: "rgba(194, 77, 51, 0.09)",
    dark: "#4A1A10",
    gradient:
      "radial-gradient(circle at 22% 18%, rgba(255, 122, 89, 0.28), transparent 58%), linear-gradient(160deg, #7A2E1E 0%, #4A1A10 62%, #2E0F09 100%)",
    border: "#7A2E1E",
    dot: "#FF7A59",
    tagText: "#FFD6C2",
    bodyText: "rgba(255, 244, 239, 0.85)",
    inputBg: "#FFF9F6",
    inputBorder: "#F5DDD2",
    shadow: "0 28px 56px -14px rgba(122, 46, 30, 0.48)",
  },
};

const ROLE_TABS: {
  id: RolePortal;
  label: string;
  headline: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}[] = [
  {
    id: "admin",
    label: "Admin",
    headline: "Consider it\nsolved.",
    subtitle:
      "Lead with clarity. Every team, system, and milestone aligned under one roof.",
    icon: ShieldCheck,
  },
  {
    id: "associate",
    label: "Associate",
    headline: "Build what\nmatters.",
    subtitle:
      "Craft bold ideas, collaborate seamlessly, and make every deliverable count.",
    icon: User,
  },
];

export function LoginCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/";

  const [activeRole, setActiveRole] = React.useState<RolePortal>("admin");
  const [authMode, setAuthMode] = React.useState<"signin" | "signup">("signin");
  const [direction, setDirection] = React.useState<1 | -1>(1);
  const [switchCount, setSwitchCount] = React.useState(0);
  const [showPassword, setShowPassword] = React.useState(false);
  const [keepSignedIn, setKeepSignedIn] = React.useState(true);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [signupSuccess, setSignupSuccess] = React.useState<string | null>(null);
  const [signupFullName, setSignupFullName] = React.useState("");
  const [signupEmail, setSignupEmail] = React.useState("");
  const [signupDesignation, setSignupDesignation] = React.useState("");
  const [signupPassword, setSignupPassword] = React.useState("");
  const [signingUp, setSigningUp] = React.useState(false);
  const [isMorphing, setIsMorphing] = React.useState(false);
  const morphTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const navRef = React.useRef<HTMLElement | null>(null);
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = React.useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    ready: boolean;
  }>({ top: 0, left: 0, width: 0, height: 0, ready: false });

  const selectedTab =
    ROLE_TABS.find((t) => t.id === activeRole) ?? ROLE_TABS[0];
  const palette = ROLE_THEMES[activeRole];

  const updateIndicator = React.useCallback(() => {
    const el = tabRefs.current[activeRole];
    if (!el || !navRef.current) return;
    const next = {
      top: el.offsetTop,
      left: el.offsetLeft,
      width: el.offsetWidth,
      height: el.offsetHeight,
      ready: true,
    };
    setIndicator((prev) => {
      if (
        prev.ready &&
        prev.top === next.top &&
        prev.left === next.left &&
        prev.width === next.width &&
        prev.height === next.height
      ) {
        return prev;
      }
      return next;
    });
  }, [activeRole]);

  React.useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator]);

  React.useEffect(() => {
    window.addEventListener("resize", updateIndicator);
    return () => {
      window.removeEventListener("resize", updateIndicator);
      if (morphTimerRef.current) clearTimeout(morphTimerRef.current);
    };
  }, [updateIndicator]);

  function handleSelectRole(role: RolePortal) {
    if (role === activeRole) return;
    const prevIndex = ROLE_TABS.findIndex((t) => t.id === activeRole);
    const nextIndex = ROLE_TABS.findIndex((t) => t.id === role);
    setDirection(nextIndex >= prevIndex ? 1 : -1);
    setSwitchCount((c) => c + 1);
    setActiveRole(role);
    if (role !== "associate") {
      setAuthMode("signin");
    }
    setServerError(null);
    setSignupSuccess(null);
    setIsMorphing(true);
    if (morphTimerRef.current) clearTimeout(morphTimerRef.current);
    morphTimerRef.current = setTimeout(() => setIsMorphing(false), 380);
  }

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginValues) {
    setServerError(null);
    setSignupSuccess(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, portal: activeRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Invalid email or password");
        return;
      }
      toast.success("Signed in to UnderGrads OS");
      router.push(redirectTo);
      router.refresh();
    } catch {
      setServerError("Network error while signing in. Please try again.");
    }
  }

  async function onSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    setSignupSuccess(null);
    setSigningUp(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: signupFullName,
          email: signupEmail,
          designation: signupDesignation,
          password: signupPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Unable to complete sign up");
        return;
      }
      setSignupSuccess(
        data.message ||
          "Account created! Waiting for Admin approval before you can sign in."
      );
      setSignupFullName("");
      setSignupEmail("");
      setSignupDesignation("");
      setSignupPassword("");
      setAuthMode("signin");
      toast.success("Signup request sent to Admin");
    } catch {
      setServerError("Network error while creating account. Please try again.");
    } finally {
      setSigningUp(false);
    }
  }

  return (
    <div className="w-full max-w-[860px] md:min-h-[480px] flex flex-col md:flex-row items-stretch rounded-[22px] bg-white border border-black/[0.07] shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)]">
      {/* 1. Left Role Navigation Rail with Elastic Sliding Pill */}
      <aside className="md:w-[92px] shrink-0 flex md:flex-col items-center justify-between gap-2 border-b md:border-b-0 border-black/[0.06] px-3 py-4 md:py-8 bg-white rounded-t-[22px] md:rounded-tr-none md:rounded-l-[22px]">
        <Image
          src="/brand/ug-monogram.png"
          alt="UnderGrads Media"
          width={76}
          height={96}
          className="h-20 w-auto shrink-0 object-contain scale-125"
          priority
        />

        <nav
          ref={navRef}
          aria-label="Workspace role selector"
          className="relative flex md:flex-col items-center gap-1.5 md:gap-2 overflow-x-auto md:overflow-visible md:w-full"
        >
          {/* Sliding Liquid Role Highlight */}
          {indicator.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 rounded-xl transition-[transform,width,height,background-color] duration-350 ease-[cubic-bezier(0.34,1.45,0.64,1)]"
              style={{
                transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
                width: `${indicator.width}px`,
                height: `${indicator.height}px`,
                backgroundColor: palette.accentSoft,
              }}
            >
              <span
                className="hidden md:block absolute left-0 top-2 bottom-2 w-[3px] rounded-full transition-colors duration-300"
                style={{ backgroundColor: palette.accent }}
              />
              <span
                className="md:hidden absolute left-2 right-2 bottom-0 h-[2.5px] rounded-full transition-colors duration-300"
                style={{ backgroundColor: palette.accent }}
              />
            </span>
          )}

          {ROLE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === activeRole;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                onClick={() => handleSelectRole(tab.id)}
                className={cn(
                  "relative z-10 flex flex-row md:flex-col items-center justify-center gap-1.5 md:gap-1 rounded-xl px-2.5 py-2 md:py-2.5 md:w-full text-[11px] font-medium transition-colors duration-200 focus:outline-none cursor-pointer",
                  active
                    ? "text-[#0F172A]"
                    : "text-[#64748B] hover:text-[#0F172A]"
                )}
              >
                <Icon
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-300"
                  style={{
                    color: active ? palette.accent : "#94A3B8",
                    transform: active ? "scale(1.1)" : "scale(1)",
                  }}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <span className="hidden md:block text-[10px] font-medium tracking-widest uppercase text-[#94A3B8]">
          OS
        </span>
      </aside>

      {/* 2. Middle Elevated Role-Themed Card with 3D Spring Lift & Sheen */}
      <section
        className="relative overflow-hidden md:w-[280px] shrink-0 md:-my-8 z-10 flex flex-col justify-between p-7 md:p-9 md:rounded-[20px] text-white transition-[background,border-color,box-shadow,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          background: palette.gradient,
          border: `1px solid ${palette.border}`,
          boxShadow: palette.shadow,
          transform: isMorphing
            ? `perspective(900px) rotateX(${direction * 2.5}deg) scale(1.018)`
            : "perspective(900px) rotateX(0deg) scale(1)",
        }}
      >
        {switchCount > 0 && (
          <span
            key={`sheen-${switchCount}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-card-sheen"
          />
        )}

        <div className="relative z-10 flex items-center justify-between">
          <span
            className="font-mono text-[10px] tracking-[0.16em] uppercase transition-colors duration-300"
            style={{ color: palette.tagText }}
          >
            UNDERGRADS ACCESS
          </span>
          <span
            className="h-2 w-2 rounded-full transition-all duration-300"
            style={{
              backgroundColor: palette.dot,
              boxShadow: `0 0 12px ${palette.dot}`,
              transform: isMorphing ? "scale(1.5)" : "scale(1)",
            }}
          />
        </div>

        <div
          key={activeRole}
          className={cn(
            "relative z-10 my-8 md:my-auto space-y-3",
            direction === 1 ? "animate-role-up" : "animate-role-down"
          )}
        >
          <h1 className="font-serif text-[34px] leading-[1.06] tracking-tight font-semibold text-white whitespace-pre-line">
            {selectedTab.headline}
          </h1>
          <p
            className="text-[12.5px] leading-relaxed"
            style={{ color: palette.bodyText }}
          >
            {selectedTab.subtitle}
          </p>
        </div>

        <div
          className="relative z-10 flex items-center justify-between text-[11px] pt-3 border-t border-white/12 transition-colors duration-300"
          style={{ color: palette.tagText }}
        >
          <span>undergradsmedia.com</span>
          <span
            key={`tag-${activeRole}`}
            className={direction === 1 ? "animate-role-up" : "animate-role-down"}
          >
            {selectedTab.label}
          </span>
        </div>
      </section>

      {/* 3. Right Sign-In Form Panel */}
      <section className="flex-1 flex flex-col justify-center p-7 md:px-11 md:py-12 bg-white rounded-b-[22px] md:rounded-bl-none md:rounded-r-[22px]">
        <div className="w-full space-y-5">
          <div
            key={`header-${activeRole}-${authMode}`}
            className={direction === 1 ? "animate-role-up" : "animate-role-down"}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-[#0F172A]">
                {authMode === "signup" && activeRole === "associate"
                  ? "Request workspace access"
                  : "Sign in to workspace"}
              </h2>
              {activeRole === "associate" && (
                <div className="inline-flex rounded-lg border border-black/[0.08] bg-[#F8FAFC] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("signin");
                      setServerError(null);
                    }}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer",
                      authMode === "signin"
                        ? "bg-white text-[#0F172A] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    )}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("signup");
                      setServerError(null);
                      setSignupSuccess(null);
                    }}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer",
                      authMode === "signup"
                        ? "bg-white text-[#0F172A] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    )}
                  >
                    Sign Up
                  </button>
                </div>
              )}
            </div>
            <p className="text-xs text-[#475569] mt-0.5 flex items-center gap-1.5">
              <span>Portal:</span>
              <span
                className="inline-flex items-center gap-1.5 font-medium"
                style={{ color: palette.accent }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: palette.accent }}
                />
                {selectedTab.label} Only
              </span>
            </p>
          </div>

          {signupSuccess && (
            <div
              role="status"
              className="rounded-lg border border-emerald-500/30 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
            >
              {signupSuccess}
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/25 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {serverError}
            </div>
          )}

          {authMode === "signup" && activeRole === "associate" ? (
            <form onSubmit={(e) => void onSignupSubmit(e)} className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="signup-name"
                  className="text-xs font-medium text-[#475569]"
                >
                  Full Name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  required
                  value={signupFullName}
                  onChange={(e) => setSignupFullName(e.target.value)}
                  placeholder="Riya Sharma"
                  style={{
                    backgroundColor: palette.inputBg,
                    borderColor: palette.inputBorder,
                  }}
                  className="w-full h-9 rounded-[10px] border px-3 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="signup-email"
                  className="text-xs font-medium text-[#475569]"
                >
                  Personal or Work Email
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  style={{
                    backgroundColor: palette.inputBg,
                    borderColor: palette.inputBorder,
                  }}
                  className="w-full h-9 rounded-[10px] border px-3 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="signup-designation"
                  className="text-xs font-medium text-[#475569]"
                >
                  Role / Designation
                </label>
                <input
                  id="signup-designation"
                  type="text"
                  required
                  value={signupDesignation}
                  onChange={(e) => setSignupDesignation(e.target.value)}
                  placeholder="Video Editor, Social Media Manager..."
                  style={{
                    backgroundColor: palette.inputBg,
                    borderColor: palette.inputBorder,
                  }}
                  className="w-full h-9 rounded-[10px] border px-3 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="signup-password"
                  className="text-xs font-medium text-[#475569]"
                >
                  Create Password
                </label>
                <input
                  id="signup-password"
                  type="password"
                  required
                  minLength={8}
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  style={{
                    backgroundColor: palette.inputBg,
                    borderColor: palette.inputBorder,
                  }}
                  className="w-full h-9 rounded-[10px] border px-3 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={signingUp}
                style={{ backgroundColor: palette.dark }}
                className="w-full h-10 rounded-[10px] text-white text-[13px] font-medium transition-all duration-300 hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {signingUp ? "Submitting..." : "Sign Up (Requires Admin Approval)"}
              </button>
            </form>
          ) : (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="email"
                  className="text-xs font-medium text-[#475569]"
                >
                  Email
                </label>
                {errors.email && (
                  <span className="text-[11px] font-medium text-red-600">
                    {errors.email.message}
                  </span>
                )}
              </div>
              <div className="relative flex items-center">
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@undergradsmedia.com"
                  style={{
                    backgroundColor: palette.inputBg,
                    borderColor: palette.inputBorder,
                  }}
                  className="w-full h-10 rounded-[10px] border pl-3.5 pr-9 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors duration-300 focus:bg-white focus:outline-none"
                  {...register("email")}
                />
                <Mail className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-[#94A3B8]" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-xs font-medium text-[#475569]"
                >
                  Password
                </label>
                {errors.password && (
                  <span className="text-[11px] font-medium text-red-600">
                    {errors.password.message}
                  </span>
                )}
              </div>
              <div className="relative flex items-center">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  style={{
                    backgroundColor: palette.inputBg,
                    borderColor: palette.inputBorder,
                  }}
                  className="w-full h-10 rounded-[10px] border pl-3.5 pr-9 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors duration-300 focus:bg-white focus:outline-none"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-0.5">
              <label className="inline-flex items-center gap-2 text-[#475569] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  style={{ accentColor: palette.accent }}
                  className="h-3.5 w-3.5 rounded cursor-pointer"
                />
                <span>Keep me signed in</span>
              </label>

              <Link
                href="/forgot-password"
                className="font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              style={{ backgroundColor: palette.dark }}
              className="w-full h-10 rounded-[10px] text-white text-[13px] font-medium transition-all duration-300 hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? "Signing in..." : `Sign In as ${selectedTab.label}`}
            </button>
          </form>
          )}
        </div>
      </section>
    </div>
  );
}
