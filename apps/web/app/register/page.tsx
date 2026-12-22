"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorText } from "@/lib/api";
import { useLang } from "@/lib/i18n";
import { Button, Card, ErrorText, Field, PasswordField } from "../ui";

export default function RegisterPage() {
  const router = useRouter();
  const { lang, t } = useLang();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    if (f.get("password") !== f.get("password2")) {
      setError(t.auth.passwordMismatch);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          password: f.get("password"),
          displayName: f.get("displayName") || undefined,
          lang,
        }),
      });
      router.push(`/verify?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={t.auth.registerTitle} subtitle={t.auth.registerSubtitle}>
      <form onSubmit={onSubmit}>
        <ErrorText>{error}</ErrorText>
        <Field
          label={t.auth.name}
          name="displayName"
          autoComplete="nickname"
          maxLength={40}
          placeholder={t.auth.namePlaceholder}
        />
        <Field
          label={t.auth.email}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="name@example.com"
        />
        <PasswordField
          label={t.auth.newPassword}
          name="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
        />
        <PasswordField
          label={t.auth.repeatPassword}
          name="password2"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
        />
        <Button type="submit" disabled={busy}>
          {busy ? t.auth.sending : t.auth.getCode}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-500">
        {t.auth.haveAccount}{" "}
        <Link href="/login" className="font-bold text-brand">
          {t.nav.login}
        </Link>
      </p>
    </Card>
  );
}
