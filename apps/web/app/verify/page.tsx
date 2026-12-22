"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLang } from "@/lib/i18n";
import { Button, Card, ErrorText, Field } from "../ui";

function Verify() {
  const router = useRouter();
  const { lang, t } = useLang();
  const email = useSearchParams().get("email") ?? "";
  const { setSession } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code")).trim();
    setBusy(true);
    setError(null);
    try {
      await setSession(await api("/auth/verify", { method: "POST", body: JSON.stringify({ email, code }) }));
      router.replace("/");
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(null);
    try {
      await api("/auth/otp/resend", { method: "POST", body: JSON.stringify({ email, lang }) });
      setInfo(t.auth.codeSent);
    } catch (err) {
      setError(errorText(err, t));
    }
  }

  return (
    <Card title={t.auth.verifyTitle} subtitle={t.auth.verifySubtitle(email)}>
      <form onSubmit={onSubmit}>
        <ErrorText>{error}</ErrorText>
        {info && <p className="mb-4 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800">{info}</p>}
        <Field
          label={t.auth.code}
          name="code"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          required
          autoComplete="one-time-code"
          className="text-center font-display text-2xl font-bold tracking-[0.5em]"
        />
        <Button type="submit" disabled={busy}>
          {busy ? t.auth.verifying : t.auth.verify}
        </Button>
      </form>
      <button type="button" onClick={resend} className="mt-4 w-full text-sm font-medium text-brand">
        {t.auth.resend}
      </button>
    </Card>
  );
}

export default function VerifyPage() {
  return (
    <Suspense>
      <Verify />
    </Suspense>
  );
}
