"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ApiError, api, errorText, safeNext } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button, Card, ErrorText, Field, PasswordField } from "../ui";

function Login() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { setSession } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    setBusy(true);
    setError(null);
    try {
      await setSession(
        await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password: f.get("password") }) }),
      );
      router.replace(next);
    } catch (err) {
      if (err instanceof ApiError && err.code === "email_not_verified") {
        await api("/auth/otp/resend", { method: "POST", body: JSON.stringify({ email }) }).catch(() => {});
        router.push(`/verify?email=${encodeURIComponent(email)}`);
        return;
      }
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Нэвтрэх" subtitle="Тавтай морил! Үргэлжлүүлэхийн тулд нэвтэрнэ үү.">
      <form onSubmit={onSubmit}>
        <ErrorText>{error}</ErrorText>
        <Field label="Email" name="email" type="email" required autoComplete="email" placeholder="name@example.com" />
        <PasswordField label="Нууц үг" name="password" required autoComplete="current-password" />
        <Button type="submit" disabled={busy}>
          {busy ? "Нэвтэрч байна…" : "Нэвтрэх"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-500">
        Бүртгэлгүй юу?{" "}
        <Link href="/register" className="font-bold text-brand">
          Бүртгүүлэх
        </Link>
      </p>
      <Link href="/" className="mt-3 block text-center text-sm text-zinc-400 hover:text-brand">
        Нэвтрэхгүйгээр community үзэх →
      </Link>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}
