"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { EyeIcon, EyeOffIcon } from "@/components/icons";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="relative grid size-10 place-items-center rounded-2xl bg-brand-gradient text-lg font-extrabold text-white shadow-lg shadow-teal-700/30">
        О<span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-white bg-amber-400" />
      </span>
      <span className={`font-display text-xl font-extrabold ${light ? "text-white" : "text-ink"}`}>Ойрхон</span>
    </Link>
  );
}

/** Нэвтрэх, бүртгүүлэх, код оруулах хуудасны хүрээ. */
export function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="bg-mesh min-h-dvh">
      <div className="bg-brand-gradient hero-glow rounded-b-[2.5rem] px-6 pb-24 pt-8 text-white">
        <div className="mx-auto max-w-md">
          <Logo light />
          <p className="mt-8 max-w-xs text-sm text-teal-50/90">Ойрхон газар, бараа, бодит review-г нэг асуултаар.</p>
        </div>
      </div>
      <div className="mx-auto -mt-16 max-w-md px-4 pb-10">
        <div className="card animate-pop p-6">
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}

const inputCls =
  "w-full rounded-2xl border border-zinc-200 bg-zinc-50/60 px-4 py-3.5 text-base outline-none transition placeholder:text-zinc-400 focus:border-brand-light focus:bg-white focus:ring-4 focus:ring-teal-500/15";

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
          title={show ? "Нуух" : "Харуулах"}
          aria-label={show ? "Нуух" : "Харуулах"}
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
      className={`w-full rounded-2xl bg-brand-gradient px-4 py-3.5 font-bold text-white shadow-lg shadow-teal-700/25 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50 disabled:shadow-none ${className ?? ""}`}
    />
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="animate-fade-up mb-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-700">
      {children}
    </p>
  );
}
