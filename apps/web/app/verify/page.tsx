"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button, Card, ErrorText, Field } from "../ui";

function Verify() {
  const router = useRouter();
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
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(null);
    try {
      await api("/auth/otp/resend", { method: "POST", body: JSON.stringify({ email }) });
      setInfo("Шинэ код илгээлээ.");
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <Card title="Код оруулах" subtitle={`${email} хаяг руу 6 оронтой код илгээлээ. 5 минут хүчинтэй.`}>
      <form onSubmit={onSubmit}>
        <ErrorText>{error}</ErrorText>
        {info && <p className="mb-4 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800">{info}</p>}
        <Field
          label="Баталгаажуулах код"
          name="code"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          required
          autoComplete="one-time-code"
          className="text-center font-display text-2xl font-bold tracking-[0.5em]"
        />
        <Button type="submit" disabled={busy}>
          {busy ? "Шалгаж байна…" : "Баталгаажуулах"}
        </Button>
      </form>
      <button type="button" onClick={resend} className="mt-4 w-full text-sm font-medium text-brand">
        Код дахин авах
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
