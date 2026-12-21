"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorText } from "@/lib/api";
import { Button, Card, ErrorText, Field, PasswordField } from "../ui";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    if (f.get("password") !== f.get("password2")) {
      setError("Нууц үг таарахгүй байна. Дахин шалгана уу.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password: f.get("password"), displayName: f.get("displayName") || undefined }),
      });
      router.push(`/verify?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Бүртгүүлэх" subtitle="Email хаягаа баталгаажуулахад 6 оронтой код илгээнэ.">
      <form onSubmit={onSubmit}>
        <ErrorText>{error}</ErrorText>
        <Field
          label="Нэр (заавал биш)"
          name="displayName"
          autoComplete="nickname"
          maxLength={40}
          placeholder="Жишээ: Болд"
        />
        <Field label="Email" name="email" type="email" required autoComplete="email" placeholder="name@example.com" />
        <PasswordField
          label="Нууц үг (8+ тэмдэгт)"
          name="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
        />
        <PasswordField
          label="Нууц үг давтах"
          name="password2"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
        />
        <Button type="submit" disabled={busy}>
          {busy ? "Илгээж байна…" : "Код авах"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-500">
        Бүртгэлтэй юу?{" "}
        <Link href="/login" className="font-bold text-brand">
          Нэвтрэх
        </Link>
      </p>
    </Card>
  );
}
