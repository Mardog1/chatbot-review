"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { StarBot, Wordmark } from "@/components/brand";
import { EyeIcon, EyeOffIcon } from "@/components/icons";
import { LanguageSelect } from "@/components/language-select";
import { useT } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";

export function Logo({ light = false }: { light?: boolean }) {
  const t = useT();
  return (
    <Link href="/" className="flex items-center gap-2" aria-label={t.common.brand} data-testid="logo">
      <StarBot className="star-glow size-10 shrink-0" />
      <Wordmark className={`h-6 w-auto ${light ? "text-white" : "logo-word"}`} />
    </Link>
  );
}

/** Нэвтрэх, бүртгүүлэх, код оруулах хуудасны хүрээ: chat-тай ижил цэвэрхэн загвар (decision 0016). */
export function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const t = useT();
  return (
    <main className="app-bg grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <LanguageSelect compact />
            <ThemeToggle />
          </div>
        </div>
        <div className="app-side animate-pop rounded-2xl p-6 shadow-[0_8px_28px_-16px_rgba(11,31,29,0.25)] sm:p-8">
          <StarBot className="star-glow mb-4 block size-11" />
          <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-4 text-center text-xs text-zinc-500">{t.common.tagline}</p>
      </div>
    </main>
  );
}

const inputCls =
  "w-full rounded-xl border border-zinc-200 bg-zinc-50/60 px-4 py-3 text-base outline-none transition placeholder:text-zinc-400 focus:border-brand-light focus:bg-white focus:ring-4 focus:ring-teal-500/15";

export function Field(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, className, ...rest } = props;
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 block text-sm font-semibold text-zinc-700">{label}</span>
      <input {...rest} className={`${inputCls} ${className ?? ""}`} />
    </label>
  );
}

/** Нууц үгийн талбар: нүдэн товчоор харуулах/нуух. */
export function PasswordField(props: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { label: string }) {
  const { label, ...rest } = props;
  const t = useT();
  const [show, setShow] = useState(false);
  const id = useId();
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-zinc-700">
        {label}
      </label>
      <div className="relative">
        <input id={id} {...rest} type={show ? "text" : "password"} className={`${inputCls} pr-12`} />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          title={show ? t.auth.hidePassword : t.auth.showPassword}
          aria-label={show ? t.auth.hidePassword : t.auth.showPassword}
          className="absolute inset-y-0 right-1.5 my-auto grid size-10 place-items-center rounded-xl text-zinc-500 transition hover:bg-zinc-100 hover:text-brand"
        >
          {show ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
    </div>
  );
}

export function Button({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`w-full rounded-xl bg-ink px-4 py-3 font-semibold text-white transition hover:bg-brand active:scale-[0.99] disabled:opacity-50 disabled:shadow-none ${className ?? ""}`}
    />
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="animate-fade-up mb-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-700"
    >
      {children}
    </p>
  );
}
