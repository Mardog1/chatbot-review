import { request } from "@playwright/test";

// Suite бүрийн өмнө өмнөх ажиллуулалтаас үлдсэн туршилтын газрыг (source='test') цэвэрлэнэ.
// Зөвхөн E2E stack (E2E_SEED=true) дээр байдаг endpoint; үндсэн 8080 stack-д хүрэхгүй.
export default async function globalSetup() {
  const ctx = await request.newContext({ baseURL: process.env.BASE_URL ?? "http://localhost:8081" });
  const res = await ctx.post("/api/dev/reset-test-places");
  if (!res.ok())
    throw new Error(`E2E reset failed: ${res.status()} (E2E_SEED=true stack ажиллаж байгаа эсэхийг шалгана уу)`);
  await ctx.dispose();
}
