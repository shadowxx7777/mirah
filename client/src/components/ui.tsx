import { Star } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true" className="shrink-0 drop-shadow-sm">
        <rect x="8" y="4" width="48" height="56" rx="12" fill="#0A2450" />
        <rect x="16" y="12" width="32" height="40" rx="7" fill="#EAF2FD" />
        <path d="M24 44 L35 20 L41 20 L30 44 Z" fill="#3B82C4" opacity="0.55" />
        <path d="M33 44 L42 26 L45 26 L36 44 Z" fill="#0A2450" opacity="0.25" />
      </svg>
      <span className={`text-[22px] font-black tracking-[0.18em] leading-none ${dark ? "text-navy-900" : "text-white"}`}>
        MIRAH
      </span>
    </span>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "soft" | "ghost" | "danger" | "outlineWhite";
  size?: "sm" | "md" | "lg";
};

export function Button({ variant = "primary", size = "md", className = "", ...props }: BtnProps) {
  const variants: Record<string, string> = {
    primary: "bg-navy-800 text-white hover:bg-navy-700 shadow-card",
    soft: "bg-soft-100 text-navy-800 hover:bg-soft-200",
    ghost: "text-navy-800 hover:bg-soft-100",
    danger: "bg-red-600 text-white hover:bg-red-700",
    outlineWhite: "border border-white/40 text-white hover:bg-white/10",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-sm rounded-xl",
    md: "px-4 py-2.5 text-sm rounded-2xl",
    lg: "px-6 py-3.5 text-base rounded-2xl",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 font-bold transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-3xl border border-line shadow-card ${className}`}>{children}</div>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-sm font-bold text-navy-800 mb-1.5">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-slate-500 mt-1.5 leading-relaxed">{hint}</span> : null}
    </label>
  );
}

export const inputCls =
  "w-full rounded-2xl border border-line bg-white px-4 py-3 text-[15px] text-navy-900 placeholder:text-slate-400 outline-none focus:border-soft-500 focus:ring-4 focus:ring-soft-500/15 transition";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} resize-y ${props.className ?? ""}`} />;
}

export function Badge({ tone = "soft", children }: { tone?: "soft" | "green" | "red" | "amber" | "navy"; children: ReactNode }) {
  const tones: Record<string, string> = {
    soft: "bg-soft-100 text-navy-800",
    green: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    red: "bg-red-50 text-red-700 border border-red-200",
    amber: "bg-amber-50 text-amber-700 border border-amber-200",
    navy: "bg-navy-800 text-white",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${tones[tone]}`}>{children}</span>;
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-navy-700">
      <span className="h-6 w-6 rounded-full border-[3px] border-soft-200 border-t-soft-500 animate-spin" />
      {label ? <span className="font-bold">{label}</span> : null}
    </div>
  );
}

export function Alert({ tone = "red", children }: { tone?: "red" | "green" | "soft"; children: ReactNode }) {
  const tones = {
    red: "bg-red-50 border-red-200 text-red-800",
    green: "bg-emerald-50 border-emerald-200 text-emerald-800",
    soft: "bg-soft-100 border-soft-200 text-navy-800",
  };
  return <div className={`rounded-2xl border px-4 py-3 text-sm font-semibold leading-relaxed ${tones[tone]}`}>{children}</div>;
}

export function Stars({ value, onChange, size = 30 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1" dir="ltr">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          aria-label={`${n}`}
          className={`${onChange ? "cursor-pointer hover:scale-110 transition" : "cursor-default"} leading-none`}
        >
          <Star size={size} strokeWidth={1.6} className={n <= value ? "fill-amber-400 text-amber-400" : "text-slate-300"} />
        </button>
      ))}
    </span>
  );
}

export function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2.5 w-full rounded-full bg-soft-100 overflow-hidden">
      <div className="h-full rounded-full bg-gradient-to-l from-soft-500 to-navy-800 transition-all duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ConfirmInline({
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  danger = false,
}: {
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-bold text-amber-900 leading-relaxed mb-3">{message}</p>
      <div className="flex gap-2 flex-wrap">
        <Button variant={danger ? "danger" : "primary"} size="sm" onClick={onConfirm}>{confirmLabel}</Button>
        <Button variant="soft" size="sm" onClick={onCancel}>{cancelLabel}</Button>
      </div>
    </div>
  );
}
