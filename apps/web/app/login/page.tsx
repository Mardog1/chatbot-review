"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError, errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button, Card, ErrorText, Field } from "../ui";

export default function LoginPage() {
  const router = useRouter();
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
      await setSession(await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password: f.get("password") }) }));
      router.replace("/");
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
    <Card title="Нэвтрэх" subtitle="Ойр байгаа газар, бараа, review-г нэг асуултаар.">
      <form onSubmit={onSubmit}>
        <ErrorText>{error}</ErrorText>
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field label="Нууц үг" name="password" type="password" required autoComplete="current-password" />
        <Button type="submit" disabled={busy}>
          {busy ? "Нэвтэрч байна…" : "Нэвтрэх"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-500">
        Бүртгэлгүй юу?{" "}
        <Link href="/register" className="font-medium text-brand">
          Бүртгүүлэх
        </Link>
      </p>
    </Card>
  );
}
