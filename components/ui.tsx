import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-semibold transition disabled:opacity-50 disabled:pointer-events-none";
const variants = {
  primary: "bg-brand-700 text-white hover:bg-brand-800 shadow-sm",
  gold: "bg-gold-400 text-ink hover:bg-gold-500 shadow-sm",
  secondary: "bg-white text-brand-800 border border-brand-200 hover:bg-brand-50",
  danger: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  whatsapp: "bg-[#25D366] text-white hover:bg-[#1ebe5b] shadow-sm",
  ghost: "text-brand-800 hover:bg-brand-50",
} as const;
type Variant = keyof typeof variants;

export function Button({ variant = "primary", className = "", ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function LinkButton({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function ExternalButton({ variant = "primary", className = "", ...props }: ComponentProps<"a"> & { variant?: Variant }) {
  return <a target="_blank" rel="noopener noreferrer" className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function Card({ className = "", ...props }: ComponentProps<"section">) {
  // A caller's own background replaces the white one (two bg- utilities would fight over CSS order).
  const background = /(^|\s)bg-/.test(className) ? "" : "bg-white";
  return <section className={`rounded-2xl ${background} border border-ink/5 shadow-sm p-5 sm:p-6 ${className}`} {...props} />;
}

export function PageTitle({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-900">{title}</h1>
        {subtitle && <p className="mt-1 text-ink/60">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block mb-1.5 font-medium">{label}</span>
      {children}
      {hint && <span className="block mt-1 text-sm text-ink/50">{hint}</span>}
    </label>
  );
}

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return (
    <input
      className={`w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 ${className}`}
      {...props}
    />
  );
}

export function Alert({ tone = "error", children }: { tone?: "error" | "info" | "success"; children: ReactNode }) {
  const tones = {
    error: "bg-red-50 text-red-800 border-red-200",
    info: "bg-gold-100 text-ink border-gold-400/40",
    success: "bg-brand-50 text-brand-900 border-brand-200",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 ${tones[tone]}`}>
      {children}
    </div>
  );
}

export function Badge({ tone, children }: { tone: "pending" | "claimed" | "confirmed" | "neutral"; children: ReactNode }) {
  const tones = {
    pending: "bg-ink/5 text-ink/70",
    claimed: "bg-gold-100 text-gold-500",
    confirmed: "bg-brand-100 text-brand-800",
    neutral: "bg-brand-50 text-brand-700",
  };
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Spinner({ label = "جاري التحميل…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-ink/60" role="status">
      <span className="size-5 rounded-full border-2 border-brand-200 border-t-brand-700 animate-spin" aria-hidden />
      {label}
    </div>
  );
}
