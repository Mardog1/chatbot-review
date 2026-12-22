"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";

/** Өөрийн бичвэрийг устгах: хоёр алхамтай, буцаах боломжгүй тул. */
export function DeleteButton({ path, onDeleted }: { path: string; onDeleted: () => void }) {
  const { token } = useAuth();
  const t = useT();
  const [step, setStep] = useState<"idle" | "confirm" | "busy" | "failed">("idle");
  const cls = "rounded-full px-3 py-2 text-xs font-bold transition";

  async function remove() {
    setStep("busy");
    try {
      await api(path, { method: "DELETE", token });
      onDeleted();
    } catch {
      setStep("failed");
    }
  }
  if (step === "idle" || step === "failed") {
    return (
      <button
        type="button"
        onClick={() => setStep("confirm")}
        className={`${cls} text-zinc-500 hover:bg-zinc-100 hover:text-red-600`}
      >
        {step === "failed" ? t.community.deleteFailed : t.community.delete}
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={step === "busy"}
        onClick={remove}
        className={`${cls} bg-red-50 text-red-700 disabled:opacity-50`}
      >
        {t.community.confirmDelete}
      </button>
      <button type="button" onClick={() => setStep("idle")} className={`${cls} text-zinc-500 hover:bg-zinc-100`}>
        {t.common.cancel}
      </button>
    </span>
  );
}
