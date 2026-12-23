# CHANGELOG

Шинэ боломж, засвар, тохиргоо, deploy-ийн бүртгэл. Хамгийн шинэ нь дээр. Дүрэм: `AGENTS.md`.

## Загвар

```
### YYYY-MM-DD — <богино гарчиг>
- Хэн: <нэр эсвэл AI хэрэгсэл>
- Commit / PR: <hash>, <PR холбоос>
- Юу өөрчлөгдсөн: <service, файл, тохиргоо>
- Яагаад: <шалтгаан>
- Шалгасан: <ямар тест ажилласан, үр дүн>
- Rollback хийх арга: <яаж буцаах>
```

---

### 2026-12-23 — Санал: ижил ангиллаар ойрхныг асуусан бол "Хамгийн ойрхон" дахин гаргахгүй

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p` (энэ commit), өмнөх 44e4344-ийн нэмэлт
- Юу өөрчлөгдсөн: `followUpChips` ижил ангиллын өмнөх асуулт үнэлгээгүй (ойрхон жагсаалт өгсөн) бол "Хамгийн ойрхон <ангилал>", үнэлгээтэй бол "Үнэлгээ сайтай <ангилал>"-ыг санал болгохгүй.
- Яагаад: PC дээр шалгахад "Үдийн хоол хаана идэх вэ?"-д бот "Танд хамгийн ойрхон хоолны газар" гэж хариулсны дараа "Хамгийн ойрхон хоолны газар" санал гарч, ижил хариу өгөх байсан.
- Шалгасан: format, lint, typecheck, unit (`suggest-followup.test.ts`).
- Rollback хийх арга: commit-ийг revert.

### 2026-12-23 — Chat-ын санал яриан дээр тулгуурлана; review-гүй үед "үнэлгээ сайтай" гэж хэлэхгүй

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p` (энэ commit)
- Юу өөрчлөгдсөн: `apps/web/lib/suggest.ts` `followUpChips` нь энэ ярианы бүх асуултыг авч, аль хэдийн асуусныг дахин санал болгохгүй; ижил ангиллын өөр хувилбар (пицца, бууз, цагт тохирсон), асуугаагүй "ойрхон"/"үнэлгээ сайтай", холбоотой ангилал (хоол → кофе шоп, шатахуун → авто үйлчилгээ) гаргана. `chat/page.tsx` бүх асуултыг дамжуулна. `chat/rules.ts`: үнэлгээгээр хайхад харуулсан газрын аль нь ч review-гүй бол `noRated` ("Ойролцоо review-тэй ... одоогоор алга. Хамгийн ойрхныг нь харууллаа"), таван хэлээр; Claude-ийн prompt-д ижил дүрэм.
- Яагаад: эзэмшигч "Үнэлгээ сайтай хоолны газар" асуугаад хариу авсны дараа эхний санал нь мөн л тэр асуулт, дараа нь хамаагүй "Хуурай арьсанд ямар тос" гарч байсныг хэлсэн ("өмнөх chat-аас нь хамаарч suggest хийдэг болго"). Мөн 5 газар бүгд "Review алга" байхад бот "үнэлгээ сайтай" гэж хэлж байсан; эзэмшигч шударга хэлэхийг зөвшөөрсөн ("tiim ter n zuv").
- Шалгасан: format, lint, typecheck, unit (`suggest-followup.test.ts`), E2E `suggest-followup.spec.ts` + suggest-emergency, chat-ui, chat-location (43 passed, cloud-д local stack).
- Rollback хийх арга: commit-ийг revert.

### 2026-12-23 — ATM-ийг брэндийн жагсаалтад байхгүй гэдгээр нуухгүй

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p` → `main` PR (энэ commit)
- Юу өөрчлөгдсөн: `status-service.ts`: `missingFromBrandList` (тусдаа, тестлэгдэх функц) ATM-ийг шалгахгүй, кирилл "АТМ"-ийг танина; тест санд `brand:test-*` эх сурвалжийг брэнд гэж тооцно. Unit test, E2E `brand-list-atm.spec.ts`. Decision 0030.
- Яагаад: PC дээр брэндийн 611 салбарыг баталгаатай болгох `check-status` урьдчилан харахад Төрийн банкны 3 ажиллаж буй ATM нуугдах гэж байсан (банкны ATM-ийн жагсаалт бүрэн биш). Мөн тэр өдөр эзэмшигчийн зөвшөөрлөөр PC санд брэндийн салбар (110 нэгтгэсэн, 501 шинэ) ба Foursquare (766 нэгтгэсэн, 1605 шинэ "Шалгаагүй") оруулсан, газрын тоо 11092 → 13198; нөөц `full-before-branches-20261223-025530.dump`, `full-before-foursquare-20261223-025625.dump`.
- Шалгасан: format, lint, typecheck, unit; E2E CI-д.
- Rollback хийх арга: commit-ийг revert. PC санд status-ийг буцаах бол `check-status`-ийн өмнөх нөөцийг сэргээнэ.

### 2026-12-23 — Foursquare эх сурвалж: оруулах script (анхдагч нь туршилт)

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-bsehzp` → `claude/project-thread-huwo5p`, PR #22
- Юу өөрчлөгдсөн: `fetch-foursquare.ts` (Hugging Face → `data/foursquare-ub.csv`, 3,981 мөр), `foursquare-rules.ts`, `import-foursquare.ts` (`IMPORT=apply` өгөхгүй бол санд бичихгүй). `status.ts`: `foursquare_only`, `foursquare_closed`; Foursquare "хоёр эх сурвалж"-ийн баталгаанд орохгүй. Нүүр хуудас, газрын зургийн доорх эх сурвалжийн мөрөнд Foursquare нэмэв. Decision 0029.
- Яагаад: Overture-д байхгүй ~1,750 газар бий, гэхдээ нээлттэй эсэх нь баталгаагүй тул "Шалгаагүй" болгож доор эрэмбэлнэ (эзэмшигч хаагдсан газар санал болгохоос болгоомжилдог).
- Шалгасан: format, lint, typecheck, unit (`foursquare.test.ts`), E2E `foursquare.spec.ts` (CI). Overture-ийн 4,688 газартай түр санд: туршилтын өмнө, дараа сан ижил; apply → 614 нэгтгэсэн, 1,757 шинэ бүгд `unverified`; давтахад шинэ 0. Үндсэн санд ОРУУЛААГҮЙ.
- Rollback хийх арга: import хийгээгүй бол PR-ийг revert. Import хийсэн бол эхлээд өмнөх DB нөөцийг сэргээнэ (decision 0029).

### 2026-12-22 — Очсоны дараа "Нээлттэй байсан уу?", нээлтийн өмнө шалгах жагсаалт (decision 0028, 3-4)

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-qf8jgi` → `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: web `lib/visit-ask.ts`, `components/chat/visit-ask.tsx` (chat-аас нээсэн газрыг browser-т тэмдэглээд 2 цагийн дараа асууна, хариу нь `POST /places/:id/report`), `lib/limits.ts` хугацаа, 5 хэлний `visitAsk` текст; api `scripts/export-check-list.ts` (chat-д хамгийн олон гарах баталгаагүй 300 газрын CSV). E2E `place-status.spec.ts`.
- Яагаад: эзэмшигч хаагдсан газар санал болгох эрсдэлийг нээлтийн өмнө арилгахыг хүссэн; хэрэглэгчийн хариу баталгаатай дохиог нэмэгдүүлж, гар шалгалт хамгийн их харагдах газраас эхэлнэ.
- Шалгасан: format, lint, typecheck, unit, E2E 144 passed; script-ийг E2E сан дээр ажиллуулсан.
- Rollback хийх арга: PR-ийг revert (санд өөрчлөлтгүй).

### 2026-12-22 — Брэндийн import: нэг газарт нэг салбар, ойр нь түрүүлнэ

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-qf8jgi` → `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `import-branches` бүх (салбар, газар) хосыг зайгаар эрэмбэлж шунахайгаар ононо (`planMerges`); салбарт оноогдоогүй ч 100 м дотор байгаа ижил брэндийн хуучин мөрийг `merge_candidates`-д (шалгах дараалал) нэмнэ, DRY_RUN тоо, жишээг нь хэвлэнэ. `places.mergeOptions`, `queueMergeCandidate`, `mergeExternal({ target })`. Alias: "Худалдаа хөгжил банк", "Ази фарм", "Asiapharma".
- Яагаад: PC DRY_RUN (1643b91)-д ~23 салбар нэг газарт давхар нийлж ("Ази Тауэр", "Кристал Од" → нэг "Asia Pharma Pharmacy"), 100 м доторх 19 хуучин мөр нэгтгэгдээгүй (ихэнх нь сангийн OSM/Overture давхардал, ойрын салбарыг өөр мөр авсан).
- Шалгасан: unit 49/49 (`brand-plan.test.ts`), E2E 139 (observability.spec.ts:43 нэг удаа timeout, дахин 4/4 ногоон; энэ PR тэр хэсэгт хүрээгүй), script-ийг E2E санд DRY_RUN ба бодит ажиллуулж шалгасан.
- Rollback хийх арга: PR-ийг revert.

### 2026-12-22 — Брэндийн салбарыг одоо байгаа газартай илүү сайн тааруулах

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-qf8jgi` → `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `merge.ts` `brandNameMatch` нөхцөлтэй нэр ("Төрийн банкны", "ХХБ-ны"), нэрийн дундах брэнд ("Сансар ХХБ")-ийг таньна (үгийн төгсгөлд 3 хүртэл үсэг); `BRAND_MERGE_RADIUS_M = 300` (өмнө 100 м); оператор салбар (service) OSM утасны дэлгүүр (shop)-тэй нийлнэ. Unit тест `brand-match.test.ts`, E2E `data-cleaning.spec.ts`.
- Яагаад: PC дээрх `import-branches` DRY_RUN-д сангийн 155 брэндийн мөрөөс 80 нь л нэгтгэгдэж, ~75 давхардал үүсэх байсан (Mobicom, Skytel 0: ангилал зөрсөн).
- Шалгасан: format, lint, typecheck, unit 48/48, E2E 139 + шинэ тест.
- Rollback хийх арга: PR-ийг revert (import хийгдээгүй бол санд нөлөөгүй).

### 2026-12-22 — check-status: баталгаатай дохионы өөрчлөлтийг тоолж хэвлэнэ

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-qf8jgi` → `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `status-service` refresh `verifiedChanges` (нэр, шалтгаан) буцаана; `check-status` "Төлөв өөрчлөгдөх" ба "Баталгаатай дохио өөрчлөгдөх" тоо, шалтгаан бүрийн жишээ нэрийг тусад нь хэвлэнэ.
- Мөн: `import-branches` DRY_RUN одоо санд холбогдож (бичихгүй) брэнд бүрээр "өмнө орсон / нэгтгэгдэх / шинэ" тоо, жишээ хэвлэнэ (`places.previewMerge`). Өмнө нь санд холбогдохоосоо өмнө буцдаг байсан тул эзэмшигч бодит import-ийн үр дүнг урьдчилан харж чадахгүй байв.
- Яагаад: PC дээрх preview "Өөрчлөгдөх: 0" гэж хэвлэсэн ч apply 261 газарт verified_at бичих байсан (зөвхөн төлөвийн өөрчлөлтийг тоолж байсан). Эзэмшигч apply хийхээс өмнө бүх өөрчлөлтийг харах ёстой.
- Шалгасан: format, lint, typecheck, unit; script scratch DB дээр ажилласан.
- Rollback хийх арга: PR-ийг revert.

### 2026-12-22 — Баталгаатай газар эхэнд, бусад нь "Шалгаагүй" тэмдэгтэй (decision 0028)

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-qf8jgi` → `claude/project-thread-huwo5p` (PR холбоосыг PR-д)
- Юу өөрчлөгдсөн: migration 019 (`places.verified_at`, `verified_reason`); `places/status.ts` `decideVerified`; `status-service` refresh баталгаатай дохиог тооцож хадгална, `check-status` тоог хэвлэнэ; `places/service.ts` эрэмбэ ×1/×1.5/×3, `verified` талбар; chat картад `verified`, `phone`, баталгаагүй газар гарвал сануулга (5 хэл); Claude prompt-ийн дүрэм; web картад "Шалгаагүй" тэмдэг, 📞 товч.
- Яагаад: эзэмшигч хаагдсан газар санал болгох нь нээлтийн өмнө бүтээгдэхүүнийг унагах эрсдэлтэй гэв. Нуугдаагүй газар нээлттэй гэсэн баталгаа биш тул баталгаатайг эхэнд гаргаж, бусдыг залгаж лавлахыг сануулна.
- Шалгасан: unit (decideVerified), E2E `place-status.spec.ts` шинэ тест, бүх E2E.
- Rollback хийх арга: PR-ийг revert; migration 019-ийн багана үлдсэн ч хор хөнөөлгүй.

### 2026-12-22 — Circle K: Монголоос гарсан сүлжээг хаагдсан гэж тооцох

- Хэн: Claude Code. Branch `claude/project-thread-qf8jgi`. Decision `0021` шинэчлэл 3.
- `status.ts` `DEFUNCT_BRANDS` → `closed:brand_defunct` (хайлт, chat-аас нуугдана). `service.ts` 24 цагийн сүлжээнээс, `intents.ts` дэд төрлөөс Circle K хасав.
- Яагаад: эзэмшигч "Circle K хаагдаад удаж байна" (2026-12-22); CU 2022 онд 12 салбарыг нь авсан (ikon.mn/n/2hni).
- Шалгасан: unit 46/46, E2E `place-status.spec.ts`.
- PC дээр: `check-status.js` урьдчилан харж, дараа нь `STATUS=apply`.
- Rollback хийх арга: `git revert`, дараа нь `check-status.js` STATUS=apply.

### 2026-12-22 — Backend: HTTP стандарт, security шалгалт ба засвар (decision 0027)

- Хэн: Claude Code. Branch `claude/project-thread-5n3swi` (`main`, b408059 дээрээс).
- Яагаад: эзэмшигч backend тест хийж, HTTP стандарт болон security-г сайн шалгахыг хүссэн. Олдсон алдаанууд: INCIDENTS 2026-12-22.
- API: олон пост зэрэг илгээхэд гацдаг алдаа, NUL тэмдэгтийн 500, email тус бүрийн нэвтрэлт/кодын хязгаар, хэрэглэгчийн бичих хязгаар,
  405/415/`Retry-After`/`WWW-Authenticate`/`no-store`, тогтмол алдааны код, CSP, нэрийн шалгалт, `/chat` бие 96 KB.
- Бараа: солонгос, япон, хятад нэрүүд тусдаа бараа болно (migration 018).
- Тохиргоо: `LOGIN_PER_ACCOUNT_15MIN`, `WRITES_PER_10MIN`. `APP_ENV` local биш үед аюултай анхдагч утгатай бол API асахгүй.
- Review засахад 201 биш 200 буцаана.
- Баримт: `docs/http-api.md`.
- Шалгасан: lint, typecheck, unit 45/45, E2E 138 давсан, 1 алгассан (monitoring), `redis-down.sh`; 400 зэрэг хүсэлт 0 алдаа.
  `pnpm audit` 0. Жинхэнэ Claude түлхүүр, PC дээр шалгаагүй.
- Rollback хийх арга: PR-ийн merge commit-ийг `git revert -m 1`; migration 018-ыг буцаах шаардлагагүй.

### 2026-12-22 — Monitoring PC дээр суусан; диск, log-ийн график засвар

- Хэн: Claude Code. Branch `claude/project-thread-y7x1hx` (`claude/project-thread-huwo5p`, e7c9756 дээрээс).
- Deploy: эзэмшигчийн PC-ийн үндсэн stack дээр `docker compose --profile monitoring up -d` (e7c9756). Log, metric Windows дээр ажиллаж байна.
- Дискний самбар, alert Docker-ийн диск ба төслийн хавтасны дискнээс илүү дүүрсэнийг нь харна (INCIDENTS 2026-12-22).
- "Log хайх"-ын дээд график зураасаас багана болсон: давхарласан зураас warn байхгүй үед ч улбар шараар харагддаг байсан.
- Rollback хийх арга: `git revert`, дараа нь `docker compose --profile monitoring restart grafana`.

### 2026-12-22 — Redis унасан үед апп ажиллана; гарсан хэрэглэгчийн Claude хариулт зогсоно (decision 0026)

- Хэн: Claude Code. Branch `claude/project-thread-y7x1hx` (`claude/project-thread-huwo5p`, 08c6a5e дээрээс).
- Яагаад: эзэмшигч INCIDENTS-д үлдсэн засах зүйлсийг бүгдийг засахыг хүссэн.
- API: `counter.ts` (Redis, унавал санах ойд), rate limit ба chat-ын хязгаар үүгээр явна. `/readyz` Redis унавал 200 `degraded`.
  Chat: холболт тасрахад Claude-ийн stream зогсоно. `chat.answered` ба LLM metric-д шинэ `outcome="cancelled"` (alert өгөхгүй).
- Log: `redis.connection_error` (оролдлого бүрт) → `redis.connection_lost`, `redis.connection_restored` (нэг удаа).
- Тест: `counter.test.ts`, `chat-cancel.test.ts` (хуурамч Claude сервертэй), CI-д `e2e/redis-down.sh`.
- Шалгасан: E2E 120/120; `redis-down.sh`: Redis унтарсан үед 200, 10 ms-ээс бага, нэвтрэх хязгаар 200 дээр 429, гацсан үед ~0.5 с.
  Жинхэнэ Claude түлхүүр, PC дээр шалгаагүй.
- Rollback хийх арга: PR-ийн merge commit-ийг `git revert -m 1` (migration байхгүй).

### 2026-12-22 — Хаагдсан газар: сүлжээг нэрийн хувилбараар таних (0021 шинэчлэл 2)

- Хэн: Claude Code. Branch `claude/project-thread-qf8jgi`.
- PC-ийн 2 дахь урьдчилсан харалтад "Khan bank", "Хаанбанк", "Синчи-Ойл" зэрэг сүлжээний салбарууд "6 жил засваргүй"-гээр доош орсон хэвээр байсан.
- `status.ts` `chainKey`; `status-service.ts` сүлжээг түлхүүрээр (ангилал дотор 3+) тоолно, банк ба шатахууныг бүхэлд нь сүлжээ гэж үзнэ.
- Шалгасан: unit 37/37 (chainKey тест), E2E.
- Rollback хийх арга: `git revert` (бааз өөрчлөгдөхгүй).

### 2026-12-22 — Бүртгэлийн нууц үг бүртгүүлсэн browser-т хамаарна (decision 0025)

- Хэн: Claude Code. Branch `claude/project-thread-bxpsiv` (`claude/project-thread-huwo5p`, d75c206 дээрээс).
- Яагаад: өөр хүн таны email-ээр бүртгүүлж өөрийн нууц үгийг үлдээх боломжийг хаасан (INCIDENTS 2026-12-22), эзэмшигч зөвшөөрсөн.
- API: migration 017 (`auth.pending_registrations`), `reg` cookie, `/auth/verify` нэмэлтээр `password`, `displayName` авна, 409 `password_required`.
- Web: код оруулах хуудас шаардлагатай үед нууц үг, нэр асууна (таван хэлээр).
- Deploy-ийн үед бүртгэлээ дуусгаагүй хүмүүсээс нууц үгийг нэг удаа дахин асууна.
- Шалгасан: lint, typecheck, unit 36/36, E2E 119 давсан, 1 алгассан (monitoring асаалттай үед л ажилладаг). 4 шинэ тест. PC дээр шалгаагүй.
- Rollback хийх арга: PR-ийн merge commit-ийг `git revert -m 1`; `auth.pending_registrations` үлдсэн ч хуучин кодод нөлөөгүй.
  Анхаар: энэ хооронд бүртгүүлээд баталгаажаагүй бүртгэлд profile байхгүй, хуучин код үүсгэхгүй. Rollback хийвэл тэдгээрийг шалгах хэрэгтэй.

### 2026-12-22 — Хаагдсан газрын дүрмийг нарийсгасан (0021 шинэчлэл)

- Хэн: Claude Code. Branch `claude/project-thread-qf8jgi` (huwo5p `c276e17` дээрээс).
- PC-ийн урьдчилсан харалт: 5,445 газар (сангийн тал) доош орох, ажиллаж буй 54 газар нуугдах байсан тул apply хийгээгүй.
- `status.ts`: татлагаас унасан → `unverified` (нуухгүй); "6 жил засваргүй", "сул итгэлцүүр" нь зөвхөн утас/вэб/цаггүй, сүлжээ биш газарт. `status-service.ts`: сүлжээ илрүүлэх (ижил нэр 3+, эхний үг 5+, брэнд).
- Шалгасан: unit 15/15; sandbox-ын Overture бааз unverified 1,376 → 151.
- Rollback хийх арга: commit-ыг `git revert` (бааз өөрчлөгдөхгүй, status-ийг `check-status.js` дахин тооцно).

### 2026-12-22 — Санал, хариулах товч нэвтрэлт сэргээгдэхийг хүлээнэ

- Хэн: Claude Code. Branch `claude/project-thread-h8mz9n` (`claude/project-thread-huwo5p`, 86bfc4c дээрээс).
- Юу өөрчлөгдсөн: `vote-buttons.tsx`, `comment-item.tsx` (`disabled={loading}`), шинэ E2E тест.
- Яагаад: PR #7-гийн INCIDENTS бичлэгт үлдсэн гэж тэмдэглэсэн хэсгийг шалгасан; алдаа давтагдаагүй, урьдчилан сэргийлсэн.
- Шалгасан: lint, typecheck, unit, community E2E.
- Rollback хийх арга: PR-ийн merge commit-ийг `git revert -m 1`; бааз өөрчлөгдөөгүй.

### 2026-12-22 — Log-ийн стандарт, monitoring, restart-гүй тохиргоо

- Хэн: Claude Code. Branch `claude/project-thread-y7x1hx` (`claude/project-thread-huwo5p`, 93c4856 дээрээс). Шийдвэр `docs/decisions/0024-observability-runtime-config.md`.
- Яагаад: эзэмшигч log, monitoring-ийг дэлгэрэнгүй, нээлттэй эхээр, service бүр нэг стандартаар, тохиргоог динамик болгохыг хүссэн.
- Log: api, web нэг JSON хэлбэр, `x-request-id`; browser-ийн алдаа `POST /client-errors`-оор ирнэ; Docker log файл 30 MB-аар хязгаартай; удаан query (>500 мс) PostgreSQL-ийн log-д. Заавар `docs/logging.md`.
- Monitoring: Grafana, Loki, Prometheus, Alloy (`--profile monitoring`), 2 dashboard, 6 alert. Заавар `docs/monitoring.md`.
- Тохиргоо: migration 016 (`config.settings`, `config.settings_history`), `dist/scripts/config.js`. Compose-ийн хаяг, порт, хязгаарууд env-ээс солигдоно. Заавар `docs/configuration.md`.
- PR #6 (Community) нэгдсэн `huwo5p`-тэй нийлүүлсэн. Decision 0023 хэлний branch-д зориулагдсан тул алгассан.
- Шалгасан: lint, typecheck, unit, E2E бүгд ногоон (PR #6, #8 нэгдсэн кодтой; 5 шинэ, monitoring-той хамт). Web-ийг зориуд унтрааж alert email ирснийг шалгасан. Жинхэнэ Claude-ийн token metric, Windows Docker Desktop дээр шалгаагүй.
- Rollback хийх арга: PR-ийн merge commit-ийг `git revert -m 1`; `config` schema үлдсэн ч хуучин кодод нөлөөгүй. Зөвхөн monitoring-ийг унтраах: `docker compose --profile monitoring stop grafana loki prometheus alloy`.

### 2026-12-22 — Таван хэл: монгол, англи, япон, хятад, солонгос (decision 0023)

- Хэн: Claude Code. Branch `claude/project-thread-gthcja` (`claude/project-thread-h8mz9n`, PR #6 дээрээс).
- Яагаад: эзэмшигч (2026-12-22) хэлний сонголтыг сайжруулж таван хэлтэй болгохыг хүссэн.
- Web: `lib/i18n/*`, `components/language-select.tsx` (цэс, утасны толгой, нэвтрэх хуудас, профайл), бүх хуудас, Community, газрын төлөвийн анхааруулга. Cookie `lang`.
- API: `/chat`, `/auth/register`, `/auth/otp/resend` нь `lang` (анхдагч `mn`) авна; `i18n/chat/*`, `lexicon/foreign.ts`, `lexicon/emergency-foreign.ts`. Migration байхгүй.
- "bowling" гэж латинаар бичихэд танигддаггүй байсныг зассан (INCIDENTS).
- Шалгасан: lint, typecheck, unit 30/30, E2E 110/110 (docker-гүй; шинэ `languages.spec.ts` 10 тест). 360 ба 1280 px дэлгэц хэл бүрээр: хэвтээ гулгалт, орчуулагдаагүй текст алга. Жинхэнэ Claude-аар, эзэмшигчийн PC дээр шалгаагүй.
- Rollback хийх арга: PR-ийн merge commit-ийг `git revert -m 1`. Бааз өөрчлөгдөөгүй; cookie `lang` нь хор хөнөөлгүй.
### 2026-12-22 — Reddit шиг Community хэсэг; хуучин Community → Home

- Хэн: Claude Code. Branch `claude/project-thread-h8mz9n` (`claude/project-thread-bxpsiv`, 6a6876f дээрээс, PR #5). Шийдвэр `docs/decisions/0022-community-posts.md`.
- Яагаад: эзэмшигч (2026-12-22): нүүр хуудсыг "Home" гэж нэрлэх, газрыг магтах, шүүмжлэх, юу нь болж, юу нь болохгүй байсныг харуулах, амархан орж бичдэг Reddit шиг тусдаа хэсэг.
- API: migration `015_community.sql` (schema `community`; 013, 014 нь PR #4-ийнх), модуль `modules/community` (`GET/POST /posts`, `GET/DELETE /posts/:id`, `POST /posts/:id/vote`, `POST /posts/:id/comments`, `DELETE /comments/:id`, `POST /comments/:id/vote`, `GET /me/community`). Газрыг нэрээр хайх `GET /places/search` (`places/name-search.ts`, кирилл/латин).
- Web: `/community`, `/community/[id]`, `components/community/*`, `lib/community.ts`; цэс Home, Chat, Community, Профайл; газрын хуудсанд "Ярилцах".
- `/community/feed` API нь Home-ийн review урсгал хэвээр (нэрийг солиогүй).
- Шалгасан: lint, typecheck, unit 8/8. E2E 96/96 (docker-гүй, api/web-ийг шууд ажиллуулсан). Эзэмшигчийн PC дээр ажиллуулаагүй.
- Rollback хийх арга: PR-ийн merge commit-ийг `git revert -m 1`; `DROP SCHEMA community CASCADE` ба `schema_migrations`-аас `015_community.sql`-ийг хасна (бичсэн пост, сэтгэгдэл устна, эхлээд backup).
- PR #4, #5 нэгдсэн `claude/project-thread-huwo5p`-тэй нийлүүлсэн: migration 014 → 015, шийдвэр 0021 → 0022 (дугаар давхцсан). Газрын нэрийн хайлт хаагдсан газрыг гаргахгүй. Нэгтгэсний дараа unit 15/15, E2E 100/100.

### 2026-12-22 — Хаагдсан газрыг илрүүлж нуух (decision 0021) + PR #5-тай нэгтгэсэн

- Хэн: Claude Code. Branch `claude/project-thread-qf8jgi` (PR #4). Base `416f135`, дараа нь PR #5 (`claude/project-thread-bxpsiv`)-ийг 0020-ийн аргаар нэгтгэсэн.
- Migration `014_place_status.sql`: `places.status` (open/unverified/likely_closed/closed), `status_reason`, `status_at`; `places.place_reports`.
- `modules/places/status.ts` (дүрэм, цэвэр функц), `status-service.ts` (дахин тооцох, мэдэгдэл), `reviews.lastReviewAt`.
- `nearby`, `list` нь likely_closed/closed-ыг нууж, unverified-ыг доош эрэмбэлнэ. `POST /places/:id/report` (нэвтэрсэн), газрын хуудсанд анхааруулга ба "Ажиллаж байна / Хаагдсан" товч.
- `import-osm`: `out center meta`, `raw = { tags, ts }`. Скрипт `check-status.js` (`STATUS=apply`).
- Яагаад: эзэмшигч "хаагдсан газруудын мэдээлэл их байна" (2026-12-21). Устгахгүй, буцаах боломжтой status.
- Шалгасан: unit 13/13 (`test/place-status.test.ts`), E2E шинэ `place-status.spec.ts` 2 тест. Sandbox-ын туршилтын бааз (Overture + брэнд, 5,287 газар): open 3,911, unverified:weak_confidence 1,376, нуугдах 0. OSM-ийн дохиог PC дээр хэмжинэ.
- Rollback хийх арга: commit-ыг `git revert`; status-ийг `UPDATE places.places SET status='open'` (migration 014 нь багана/хүснэгт нэмдэг).

### 2026-12-22 — Code review: нэг стандарт, том файлуудыг хуваах, алдааны засвар

- Хэн: Claude Code. Branch `claude/project-thread-bxpsiv` (`claude/project-thread-huwo5p`, 416f135 дээрээс). Шийдвэр `docs/decisions/0020-code-standard-biome.md`.
- Яагаад: эзэмшигч код замбараагүй харагдаж байна, стандартыг сайжруулж code review хий гэсэн.
- Biome (format + lint), `pnpm lint`, `pnpm format`, `pnpm test`; CI-д lint ба unit тест нэмсэн (`typecheck` job нэр нь `check` болсон).
- API: `app.ts` → `errors.ts`, `geo.ts`, `modules/auth/guards.ts`, `modules/system/routes.ts`; chat route → `search`, `emergency`, `limits`, `answer`; `withTransaction`; ангиллын жагсаалт нэг эх сурвалжтай.
- Web: chat хуудас 1169 → 218 мөр (`lib/chat/*`, `components/chat/*`); нийтлэг `nav`, `tabs`, `overlay`, `lib/storage.ts`; review цонх → `product-fields`, `my-review-card`.
- Засварууд: `docs/log/INCIDENTS.md` 2026-12-22. Харагдах жижиг өөрчлөлт: chat-ын эхний асуултаар GPS авсан бол газрын жагсаалтад "хотын төв" биш "таны байршил" гэж бичнэ.
- Migration, тохиргооны өөрчлөлт байхгүй.
- Шалгасан: lint, typecheck, unit 6/6, E2E 91/91 (өмнө нь 89, 2 шинэ). Жинхэнэ Claude-тай урсгалыг PC дээр шалгаагүй.
- Rollback хийх арга: PR-ийн merge commit-ийг `git revert -m 1`; бааз өөрчлөгдөөгүй.

### 2026-12-21 — Өгөгдөл цэвэрлэх pipeline (1-р шат) + сүлжээний салбарууд

- Хэн: Claude Code. Branch `claude/project-thread-qf8jgi` (PR #1-ийн branch дээрээс). Decision `0018`.
- Migration `013_source_fields_merge_queue.sql`: `place_sources`-д хаяг/утас/вэб/facebook/цаг/raw/лиценз; `places.facebook`; `places.merge_candidates` (шалгах дараалал).
- `modules/places/normalize.ts` (утас, цаг, хаяг, FB), `branches.ts` (брэнд, CSV мөр → газар), `merge.ts` (`matchScore`, `brandNameMatch`), `service.ts` (`recompute` талбарын эрэмбэ, ATM/брэнд нэгтгэл, дараалал, `resolveCandidate`).
- Скрипт: `import-branches.js` (`data/brand-branches.csv`, 611 УБ салбар), `review-merges.js`. Overture import Facebook холбоос, лиценз хадгална; OSM import утсыг стандартчилна. Dockerfile `data/`-г хуулна.
- Web: газрын хуудсанд Facebook холбоос, "tdbm.mn (компанийн сайт)" эх сурвалж.
- Яагаад: эзэмшигч "raw датаг цэвэрлэх" (2026-12-21), "Эхний шат (1-5)" сонгосон; өөрийн санг бусдад API-аар өгөх зорилго.
- Шалгасан: `tsc` OK; E2E шинэ `data-cleaning.spec.ts` 2 тест; бүтэн suite 81/82 (gym.spec нэг удаа санамсаргүй байршлын давхцлаас унаж, дахин ажиллуулахад 7/7). Scratch DB: Overture 4 688 → салбар 12 нэгтгэл, 599 шинэ, дараалалд 1; дахин ажиллуулахад тоо тогтвортой.
- Rollback хийх арга: commit-ыг `git revert`; migration 013 нь зөвхөн багана/хүснэгт нэмдэг (буцаахгүй байж болно). Салбарыг хасах: `DELETE FROM places.places WHERE source LIKE 'brand:%'` (нөөц авсны дараа).
### 2026-12-21 — Яаралтай AI шалгалт: алдааг log-д, татгалзвал хямрал гэж үзнэ

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1. Шийдвэр 0019-ийн нэмэлт.
- Яагаад: PC дээр жинхэнэ Claude-аар хэмжихэд (9092869) medical 24/26, fire 6/8, crisis 11/11, none 24/25, дунджаар +0.56 сек. Гэвч `triage.ts` бүх алдааг чимээгүй null болгодог тул түлхүүр дуусвал шалгалт мэдэгдэлгүй унтарна; "ойрхон гал сөнөөгч анги" гал гэж, "орц утаагаар дүүрсэн", "хөдөлгүүр ноцсон" танигдаагүй.
- Алдааны төрөл, HTTP статусыг л log-д (мессежийн текстгүй, AGENTS дүрэм). Claude татгалзвал (refusal) "crisis" гэж үзэж дэмжих хариу өгнө.
- Prompt: утаа, машины хөдөлгүүр ноцох = fire; эмнэлэг, гал сөнөөгч анги хаана байгааг асуух = none.
- E2E: suggest-emergency, chat-ui 20/20 (жинхэнэ Claude-ийн замыг E2E шалгадаггүй, PC дээр гараар).

### 2026-12-21 — Яаралтай тусламжийн AI давхар шалгалт

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1. Шийдвэр `docs/decisions/0019-emergency-triage.md`.
- Яагаад: эзэмшигч "Тийм, AI-аар давхар шалга" сонгосон. 5f75257-ийн дараа PC дээр шинэ 27 өгүүлбэрээс 10-ыг л таньсан; хямралын 3 өгүүлбэрт ерөнхий "зөвхөн газрын талаар" хариу очсон.
- `modules/chat/triage.ts`: үгийн жагсаалтад таараагүй мессежийг Claude нэг үгээр (medical/fire/crisis/none) ангилна, gate-ээс өмнө. Алдаа/3 сек хэтэрвэл энгийн урсгал.
- Үгийн жагсаалтад: цус харвах, хутгалуулах, угаартах, тасрах, усанд/цонхоор унах, амьсгалахаа болих, хоолой хавдах, "амьдрахаас залхаж", "үхсэн нь дээр", "байр шатаад".
- Эмнэлгийн гарчиг "Ойрхон томоохон эмнэлэг (яаралтай тасагтай эсэхийг 103-аас лавлаарай)" болгосон (баталгаажаагүй тул). `ER_HOSPITAL_NAMES` + Цэргийн төв, Төмөр замын төв, Монгол-Япон, Grandmed; `NOT_ER_PLACE` + хавдар, сэтгэц, уламжлалт, эрэгтэй/эмэгтэйчүүдийн.
- 1800-2000-ийг "үнэгүй" гэж бичихээ больсон (нэг эх сурвалж энгийн тариф гэсэн; эзэмшигч шалгана).
- Web: яаралтай/хямралын chat-ын гарчиг "Яаралтай тусламж" (хэрэглэгчийн текстийг давтахгүй; өмнө нь "Байршил тохируулсан" гэж гарч байсан).
- E2E: AI урсгалын тест (`fakeTriage`), хүснэгтэд шинэ өгүүлбэрүүд, гарчгийн шалгалт. 89/89.

### 2026-12-21 — Яаралтай тусламж: гал, сэтгэл зүйн хямрал, үргэлж харагдах 103, томоохон эмнэлэг

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1. ea5f304-ийн үргэлжлэл.
- Яагаад: PC дээр урьд шалгаагүй 17 яаралтай өгүүлбэрээс 3-ыг л таньсан ("аав минь унаад босохгүй байна", "хүүхэд юм залгичихлаа", "би амиа хорлохыг хүсэж байна", "гал гарчихлаа" ...), "гар утас хугарсан засвар", "хордлого тайлах цай" буруу таарсан; эмнэлгийн жагсаалтад нүдний төв, гоо сайхны мэс засал, kind=hospital гэж буруу тэмдэглэгдсэн солонгос ресторан гарсан.
- `lexicon/emergency.ts`: `emergencyKind()` → medical | fire | crisis; дүрэмд `unless` (утас, засвар ...), "=" яг үг. Шинэ: унаад босохгүй, залгичихсан, эм хэтрүүлсэн, цахилгаанд цохиулсан, нохойд хазуулсан, төрөх гэж байна, живж байна, толгой хагалсан, халуураад татах.
- Гал → 101 (+103). Амиа хорлох бодол → газрын жагсаалтгүй, тайван хариу, 1800-2000 (сэтгэцийн эрүүл мэндийн утас, 24 цаг, үнэгүй) ба 103. Дугаар шалгасан: crc.gov.mn (101/102/103/105), findahelpline.com/countries/mn (1800-2000), 2026-12-21. Хариуны текстийг хүн (мэргэжилтэн) хянах нь зүйтэй.
- Эмнэлэг: эхлээд томоохон эмнэлгийн нэрээр (`ER_HOSPITAL_NAMES`: төв эмнэлгүүд, Шастин, Гэмтэл согог, Эх хүүхэд, нэгдсэн эмнэлэг, Интермед, Гранд Мед, Сонгдо), олдохгүй бол kind=hospital/нэрэнд "эмнэлэг" + "103-аас лавлаарай". `NOT_ER_PLACE`: нүд, гоо сайхны (хувилгаан), пластик, сувилал, ресторан, өрхийн эмнэлэг г.м. Нэрийн жагсаалтыг PC-ийн бааз дээр гараар шалгах шаардлагатай.
- Web: chat-ын дээд талд үргэлж "🚑 103" (testid call-103); залгах chip-үүд (🚑/🔥/📞) `chipCall`.
- Үгийн жагсаалт бүх өгүүлбэрийг танихгүй хэвээр. AI-аар давхар шалгах нь эзэмшигчийн зардалд нөлөөлөх тул зөвшөөрөл хүлээж байна.
- E2E: хүснэгт тест (26 түргэн, 2 гал, 3 хямрал, 11 үгүй), хямралын UI тест. 88/88.

### 2026-12-21 — Яаралтай тусламжийн танилт найдвартай болсон

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1. 1eaa62a-ийн засвар.
- Яагаад: PC дээрх 32 өгүүлбэрийн шалгалтаар "амьсгалж чадахгүй байна", "ухаан алдчихлаа", "хордчихлоо", "машин мөргөчихлөө", "103", "түргэн дуудах" танигдаагүй; "утас засвар яаралтай", "103-р сургууль", "осолгүй жолоодлого" буруу таарсан; ойрхон эмнэлэгт шүдний, гоо сайхны клиник гарч байсан. Шалтгаан: зөвхөн хэдэн бүтэн үг (amisgal гэж бичсэн, skeleton нь amsgal), NOT жагсаалт ("daralt") жинхэнэ яаралтайг дарж байсан, "103"-ыг gate өмнө нь хааж байсан.
- `lexicon/emergency.ts`: үгийн эхлэлийн (stem) дүрэм, олон утгатай үгэнд (цус, амьсгал, яаралтай, осол, татах) хоёр дахь үг шаардана. "103" дангаараа эсвэл "103 руу" (103-р биш). Яаралтай мессежийг gate хаахгүй.
- Ойрхон эмнэлэг: hospital/clinic/doctors төрөл эсвэл нэрэндээ "эмнэлэг"-тэй, `NOT_ER_PLACE` (шүд, гоо сайхан, арьс, лазер, спа ...) хасна.
- Web: `lib/emergency.ts` api-ийн хуулбар; яаралтай асуултын дараах саналд хоол, гоо сайхан гаргахгүй, 103 / яаралтай эмнэлэг / эмийн сан.
- E2E: хүснэгт тест (14 тийм, 7 үгүй), шүд/гоо сайхны газар хасагдсаныг шалгана. 87/87.

### 2026-12-21 — Бичих үеийн санал утгаар; яаралтай үед 103; өөрийн review давхардахгүй

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1.
- Яагаад: хэрэглэгч "suggest-iiig saijruulah" гэж, "bi tsus aldaad baina haana" бичихэд үдийн хоол, хими цэвэрлэгээ санал болгосныг харуулсан. Санал зөвхөн сүүлийн үгээр, "haana" мэт ерөнхий үгээр таарч байсан.
- `apps/web/lib/suggest.ts`: ерөнхий үгсийг (bi, haana, baina, oirhon ...) хасна, бүх утгатай үгээр оноо өгнө (≥3), нэг ангиллаас 2-оос илүүгүй. Яаралтай үг (цус алдах, осол, хордох, ухаан алдах ...) бол "🚑 103 руу залгах", ойрхон эмнэлэг, эмийн сан.
- API: `apps/api/src/lexicon/emergency.ts` (`isEmergency`); chat яаралтай бол эхлээд 103 руу залгахыг хэлж, `{t:"emergency"}` илгээн, хамгийн ойрын 3 эмнэлэг харуулна. "Цусны шинжилгээ/даралт", донор бол яаралтай гэж үзэхгүй. Web дээр `tel:103` товч.
- RC-ийн санал: газар/барааны хуудсанд өөрийн review "Таны review" хэсэг болон жагсаалтад давхар гарч байсан → жагсаалтаас хасав. Засах үед нэртэй/нэргүй сонголтыг солиход зөвшөөрлийг дахин тэмдэглүүлнэ.
- E2E: `suggest-emergency.spec.ts` (2), `review-inline`, `chat-ui` шинэчилсэн. 86/86.

### 2026-12-21 — Өөрийн review-г засах; review-ийн од тод

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1.
- `GET /places/:id`, `GET /products/:id` нь нэвтэрсэн хэрэглэгчийн `myReview`-г буцаана. Review бичсэн бол хуудсан дээр хоосон од биш "Таны review" (од, сэтгэгдэл, ✏️ Засах) гарна; засахад хуучин утга бөглөгдөнө, "Хадгалах" нь одоо байгаа `ON CONFLICT (place_id, account_id)` upsert-ээр шинэчилнэ (давхар review үүсэхгүй).
- Сонгоогүй од `bg-zinc-50 text-zinc-300` хэт бүдэг байсан (ялангуяа dark) → хүрээтэй, `text-zinc-400`.
- Яагаад: эзэмшигч 2026-12-21 "review хийсэн бол засах боломжтой, дахин comment бичихээс зайлсхийх"; PC шалгалтаар од бүдэг. E2E 84/84.

### 2026-12-21 — Chat-ын эхний дэлгэц: сонирхол ба жишээ картууд нэг сүлжээнд

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1.
- Сонгосон сонирхол карт болж эхэнд, анзаарсан санал "Танд" тэмдэгтэй тасархай карт, үлдсэнийг ерөнхий жишээгээр нөхнө (давхардахгүй, нийт ≥6). 6-аас олон бол "Бүгдийг харах". Тусдаа чипийн мөрүүд хасагдсан.
- Яагаад: эзэмшигч 2026-12-21 "сонирхсон зүйлс chat дээр гарахгүй, 2 хоорондоо sync". Чипүүд гарч байсан ч доорх ерөнхий карт (24 цагийн эмийн сан, фитнесс) өөрчлөгддөггүй, давхардсан тул sync-гүй мэт харагдсан. E2E 84/84.

### 2026-12-21 — Хадгалсан chat сэдвээрээ нэрлэгдэнэ

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1.
- `chatTitle` нь "Тийм/Үгүй", "📍 ...", "...д байна", "байршил буруу" зэрэг байршлын хариуг алгасаж, эхний жинхэнэ асуултыг (эхний үсгийг томоор, "Би"-г хасч) гарчиг болгоно; олдохгүй бол "Байршил тохируулсан". Хуучин хадгалсан chat-ын гарчгийг ачаалахдаа дахин гаргана. JS `\b` кирилл үсэгт ажилладаггүй тул зайгаар хязгаарласан.
- Яагаад: эзэмшигч 2026-12-21 "Үгүй" гэсэн гарчигтай chat гарсан. E2E 83/83.
- Тэмдэглэл: эзэмшигчид илгээсэн газрын хуудасны зурагт доод цэс одыг дарсан мэт харагдсан нь Playwright `fullPage` зургийн алдаа байсан (fixed цэс зургийн дундуур буусан); бодит 390px дэлгэцэнд доош гүйлгэхэд од 600px, цэс 763px-ээс эхэлж давхцахгүй. Цаашид утасны зургийг fullPage-гүй авна.

### 2026-12-21 — Өнгө: цайвар горим зөөлөн, ботын хариу mint бөмбөлөг, газрын картанд ангиллын зурвас, dark лого

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1.
- Цайвар горим: дэвсгэр/самбар ногоовтор саарал (#e3eae7 / #eef3f1), цагаан картууд сүүдэртэй тул ялгарна.
- Ботын хариу `.bot-bubble` (mint градиент, dark-д бараан teal). Газрын карт `.place-accent` ангиллын өнгөөр зүүн зурвас, Review товч жижиг pill.
- Dark горимын лого: хурц neon teal бичиг улбар шар одтой зөрчилдөж байсан тул бүдэг sage-teal (#9ed3c8) бичиг, од `.star-glow` зөөлөн гэрэлтэлт (эзэмшигчийн дүрэм: dark-д цагаан бичиг + улбар шар од хослуулахгүй).
- Яагаад: эзэмшигч 2026-12-21 "ботын хүрээний өнгө онцгүй, цагаан горим хэт цагаан, dark дээр лого онцгүй өнгөтэй". Screenshot: /mnt/project-files/screenshots/design-v2/.

### 2026-12-21 — Review-г хуудсан дээр шууд бичих; нарийн GPS-тэй бол chat байршил дахин асуухгүй

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1.
- Газар, барааны хуудасны "Review үлдээх" товчийг хасаж, Review хэсэгт шууд одны мөр (`ReviewSheet inline`) тавьсан. Од дармагц сэтгэгдэл, нэргүй, зөвшөөрөл нээгдэнэ; нэвтрээгүй бол нэвтрэх рүү. Chat-ын картын review цонх хэвээр.
- Chat нээгдэхэд GPS нарийвчлал ≤1.5 км бол "Та X орчим байна уу?" гэж асуухгүй (байршил дээд товчид харагдана); ойролцоо үед л лавлана. Ярилцаж эхэлсний дараа 1 км+ хөдлөхөд асуух нь хэвээр (0011).
- Яагаад: эзэмшигч 2026-12-21 "review бичихэд заавал товч дарах нь UX-ийн хувьд сайн биш", "location-оо заагаад chat руу ороход дахин асууж байна". E2E 82/82 (`review-inline.spec.ts`, chat-location шинэчилсэн).

### 2026-12-21 — Dark горимын сонирхлын товч засвар; PC дээр 0c035a4 суусан

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1. PC main (8080) 0c035a4 дээр, migration 012 орсон, 11092 газар. Дэлгэрэнгүй `INCIDENTS.md` (2026-12-21).

### 2026-12-21 — Chat-ын эхний дэлгэц доош гүйлгэгдэхгүй

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1. Дэлгэрэнгүй `INCIDENTS.md` (2026-12-21).

### 2026-12-21 — Хэрэглэгчийн сонирхол: өөрөө сонгох + анзаарсан санал

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1. Decision `0017`.
- Migration `012_user_interests.sql`: `users.interests`, `users.interest_signals`, `users.profiles.personalize`.
- API: `GET/PUT /me/interests`, `PUT /me/personalize`. Chat асуулт, газар хадгалах, review нь ангиллын нэрийг дохио болгоно (текстгүй).
- Web: профайлын "Сонирхол" таб (газар/бараа чип, "Хувийн санал" сонголт), chat-ын эхэнд "Таны сонирхол" ба "Танд санал болгох". Профайлын таб "Review", "Хадгалсан" болж богиноссон.
- Мөн: logo (5424d3d), саарал dark (b576565) салбарууд нэгдсэн; dark тестийн өнгө шинэчлэгдсэн (4e4f5c8).
- Яагаад: эзэмшигчийн хүсэлт (2026-12-21). E2E 80/80.

### 2026-12-21 — Dark горим: хараас саарал руу

- Хэн: Claude Code. Branch `claude/project-thread-85augu`.
- Юу өөрчлөгдсөн: `apps/web/app/globals.css` `.dark` хэсгийн өнгө: хуудасны дэвсгэр `#000`/`#0a1412` → `#1f2224`, цэс `#27292c`, самбар `#2b2e31`, карт `#2e3134`, zinc шатлал саарал болсон (ногоовтор бараан биш).
- Яагаад: эзэмшигч "dark үед хар байгааг нь болиулчих, саарал тал руу" (2026-12-21); хар + улбар шар лого өөр брэндтэй төстэй харагдаж байсан.
- Шалгасан: next dev, Community / нэвтрэх хуудас dark дэлгэцийн зураг.
- Rollback хийх арга: энэ commit-ыг `git revert`.

### 2026-12-21 — Шинэ лого: робот-од (бүх газар)

- Хэн: Claude Code. Branch `claude/project-thread-85augu` (PR → `claude/project-thread-huwo5p`).
- Юу өөрчлөгдсөн: `apps/web/components/brand.tsx` (`StarBot` тэмдэг, `Wordmark` "ойрхон" path, Nunito ExtraBold SIL OFL-оос). `Logo` (цэс, утасны дээд мөр, нэвтрэх хуудас) = од + wordmark. Хуучин `.chat-orb` бөмбөлгийг (chat-ын бот avatar, мэндчилгээ, Community, нэвтрэх карт) робот-одоор сольсон. Favicon `app/icon.svg`, `app/apple-icon.png` (180), `app/manifest.ts` + `public/brand/icon-192/512.png` — дөрвөлжин icon-ы ард газрын зураг. Эх файлууд `docs/brand/`.
- Dark горимд wordmark цагаан биш цайвар teal `#5eead4` (`.logo-word`): хар дэвсгэр + цагаан + улбар шар хослол өөр брэндтэй төстэй харагдана гэж эзэмшигч хэлсэн.
- Яагаад: эзэмшигч review + бот санаатай лого сонгож (2026-12-21), "бүх зүйл дээр update хий" гэсэн.
- Шалгасан: `tsc --noEmit` OK; next dev дээр /login light/dark дэлгэцийн зураг, `/icon.svg`, `/manifest.webmanifest` 200. E2E энэ sandbox-д ажиллуулаагүй (зөвхөн дүрс солигдсон, testid өөрчлөөгүй).
- Rollback хийх арга: энэ commit-ыг `git revert`.

### 2026-12-20 — UI өнгөлгөө: нэвтрэх хуудас, товч, гарчиг, review цонх

- Хэн: Claude Code. Branch `claude/project-thread-huwo5p`, PR #1.
- Нэвтрэх, бүртгүүлэх, код оруулах хуудас app-тай ижил саарал дэвсгэр, төвд дугуй карт, лого + өнгөний горимын товчтой болсон.
- Үндсэн товчнууд gradient-ийн оронд хар (`bg-ink`, hover дээр brand), `rounded-xl`; гарчиг `font-semibold`; input `rounded-xl`; review цонх `rounded-2xl`.
- Яагаад: хэрэглэгч "overall бүгдийг нь сайжруул" гэсэн; chat-ын шинэ загвартай бусад хуудас нийцэхгүй, хэт тод gradient байсан. E2E 78/78.

### 2026-12-20 — Бүх хуудас chat-тай ижил цэвэрхэн загвар, HTML cache-гүй

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `Shell` (Community, газар, профайл, бараа): саарал хуудас, md+ зүүн цэс (лого, Chat-аар асуух, цэс, профайл/нэвтрэх), бөөрөнхий самбар; утсанд энгийн дээд мөр + доод навигаци (decision 0016). `.card` нимгэн хүрээтэй, бага сүүдэртэй; Community-ийн градиент hero-г бөмбөлөг + мэндчилгээ болгосон. Traefik: HTML хуудсанд `Cache-Control: no-cache` (`/_next/static` хэвээр урт хугацаагаар). E2E: theme-toggle харагдах товчоор. 78 тест.
- Яагаад: эзэмшигч "ui saijruulalt oroogui bn" (2026-12-20). 0014 зөвхөн /chat-ыг өөрчилсөн тул localhost:8080 (Community) хуучнаараа харагдсан; мөн browser хуучин HTML-ийг дахин ашиглаж болох байсан.
- Rollback хийх арга: 801b51f руу буцаах.

### 2026-12-20 — OSM: "Цэцээ гүн" үзэх цэг hiking-д үлдэнэ

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `import-osm.ts` `MOUNTAIN_NAME`-д " гүн"-ээр төгсөх нэр.
- Яагаад: PC дээрх CLEANUP preview Богд хан уулын "Цэцээ Гүн"-ийг устгах жагсаалтад оруулсан (tourism=viewpoint, нэрэнд "уул" байхгүй).
- Rollback хийх арга: өмнөх commit руу буцаах.

### 2026-12-20 — Засвар: refresh тасрахад гарах, hiking-д байгууллага, OSM CLEANUP

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - `auth/service.ts`: саяхан (30 сек) солигдсон refresh token дахин ирэхэд, орлуулсан token ашиглагдаагүй бол шинэ token өгнө (гэр бүлийг хаахгүй). Орлуулсан token ашиглагдсан бол хуучнаараа хулгай гэж үзэж бүгдийг хаана.
  - `import-osm.ts`: tourism=viewpoint зөвхөн уул/хад/оргил/хайрхан/толгой нэртэй; playground зөвхөн тоглоомын төв/playground нэртэй; PC/e-sport нэртэй нь `game`; kind нь нэр, leisure/sport tag-аас (amenity=bench биш). `CLEANUP=preview|apply`: шүүлтэд орохгүй болсон OSM газрыг жагсаах/устгах (review-тэй, хадгалсан, өөр эх сурвалжтайг хэзээ ч устгахгүй; `pruneStale`-д ч нэмсэн).
  - `lexicon/intents.ts` `categoryHits`: "тоглоомын төв" доторх "тоглоом"-ыг PC тоглоом гэж хоёр дахь ангилал тоолохгүй.
  - Хадгалсан газраас буцахад `/me?tab=saved`. Зүүн цэсийн саарал текстийн contrast (zinc-400 → 500).
  - E2E: refresh тасрах тест, rotation тест шинэчлэгдсэн, хадгалсан tab руу буцах. 78 тест.
- Яагаад: INCIDENTS 2026-12-20 (PC шалгалт).
- Rollback хийх арга: f77c9bd руу буцаах (migration байхгүй).

### 2026-12-20 — "Зугаа цэнгэл" ангилал, газар хадгалах, миний review-ууд

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - Шинэ ангилал `leisure` "Зугаа цэнгэл" 🎳 (decision 0015): боулинг, биллиард, батут, escape/квест, тоглоомын төв, теннис (ширээний ч), авиралт, картинг, гольф, усан парк, hiking (OSM оргил, үзэх цэг; Overture recreational_trail). PC/интернет кафе "PC тоглоом" (`game`) хэвээр. Migration 010 одоо байгаа боулинг/биллиард/escape/аркадыг `game`-ээс шилжүүлнэ. Нүүр хуудсанд гол ангилалд орж, "Дэлгүүр" "Бусад" руу.
  - Chat: lexicon (`zugaa`, `batut`, `tenis`, `hiking`, `kvest` г.м.), дэд төрөл (боулинг, биллиард, батут, теннис, escape, авиралт, hiking, картинг, гольф, тоглоомын төв), "тоглоомын төв" нь PC биш зугаа цэнгэл.
  - Import: `import-osm.ts` нэмэлт tag (trampoline_park, water_park, theme_park, sport=tennis/climbing/karting/..., natural=peak, tourism=viewpoint), `kindOf`; `overture-rules.ts` нэрээр зугаа цэнгэл таних (`LEISURE_NAME`, `leisureKind`), e-sport/PC нэр `game`, аялал/ХХК хасна. `import-overture.ts`-д `LIST=1`, `DRY_RUN_CATEGORY=<ангилал>` (дүрэм шалгах). Sandbox dry run: Overture-оос 50 зугаа цэнгэлийн газар.
  - Газар хадгалах: migration 011 `places.saved`; `PUT/DELETE /places/:id/save`, `GET /me/saved-places`, `GET /places/:id` дээр `saved`. Газрын хуудсанд "🔖 Хадгалах".
  - Миний review: `GET /me/reviews` (нэргүй үлдээснийг ч эзэн нь харна). Профайлд "Миний review", "Хадгалсан газрууд" tab; газрын хуудаснаас "Профайл" руу буцна (`?from=me`).
  - E2E: `leisure-saved.spec.ts` (2 тест), ангиллын тоо 16, "Дэлгүүр" "Бусад"-аас. 77 тест.
- Яагаад: эзэмшигч 2026-12-20 "uldeesen review-iig harah bolomjtoi bolgoh save hiij boldog bolgoh togloomiin tuv gazruudiig nemeh zugaa tsengel -> maybe trampling, hiking bowling, billiard, tennis etc".
- Rollback хийх арга: өмнөх commit руу буцаах; migration 010-ийг буцаахдаа `UPDATE places.places SET category='game' WHERE category='leisure' AND kind IN ('bowling_alley','escape_game','amusement_arcade','billiards')`, бусад leisure газрыг дахин import-оор; 011 хүснэгт үлдсэн ч хор хөнөөлгүй.

### 2026-12-20 — Chat-ын цэвэрхэн дизайн, хэсэгчилсэн хариу хадгалах, Community-ийн сонголт хадгалах

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - Chat-ын шинэ дизайн (эзэмшигчийн жишээ зургийн дагуу, decision 0014): саарал хуудас, md+ дээр бөөрөнхий зүүн цэс (лого, Шинэ chat, цэс, сүүлийн chat-ууд, профайл карт), үндсэн самбар; утсанд ☰ цэс, доод навигаци ба дээд толгой chat дээр харагдахгүй. Эхлэлд "Сайн байна уу, {нэр}" + 6 санал карт; бичих талбар карт хэлбэрээр (Байршил, Зураг товч); баруун талын газрын зургийн самбар хасагдаж, "Зураг дээр харах" бүх дэлгэцэнд. `globals.css`-д `.app-bg/.app-side/.app-panel/.app-card/.chat-orb` (light/dark).
  - `chat/page.tsx`: хадгалах тэмдэгт (`sig`) сүүлийн мессежийн текстийн урт, хэсгийн тоо нэмэгдсэн; хариу бичигдэж байхад гарвал (unmount, pagehide) хүсэлтийг зогсоож, хариуг `cut` гэж хадгална, буцахад "↻ Дахин асуух".
  - `app/page.tsx` (Community): tab, ангилал, "Бусад", жагсаалт/зураг, гүйлгэсэн байрлалыг sessionStorage-д (`community:view`) хадгална.
  - E2E: хэсэг хэсгээр ирэх хариу (fetch-ийг ReadableStream-ээр орлуулж), тасарсан хариу + дахин асуух, ☰ цэс, Community буцах; гарчиг/санал тооны шалгалт шинэчлэгдсэн. 75 тест.
- Яагаад: эзэмшигч "iimerhu tseverhen design-tai bolie", "haichaad gargaj irheer n orchood butssan chat hadgalagdaagui bn", "gazriin zurgaas butsah ued nuurluu usreed baigaag" (2026-12-20). INCIDENTS 2026-12-20.
- Rollback хийх арга: cf6629e руу буцаах (migration байхгүй).

### 2026-12-20 — Chat: "зоог", "хавьд" таних, ерөнхий нэртэй газар байршил болохгүй, давхар нэр хасах

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `lexicon/intents.ts`, `lexicon/location.ts` (`isGenericPlaceName`), `places/areas.ts`, `chat/location.ts`, `chat/assistant.ts`, `places/service.ts` (nearby dedupe). E2E 71.
- Яагаад: INCIDENTS 2026-12-20.
- Rollback хийх арга: 917d999 руу буцаах.

### 2026-12-20 — Deploy: Overture CLEANUP apply эзэмшигчийн PC-ийн үндсэн санд

- Хэн: Claude Code (эзэмшигчийн зөвшөөрлөөр, 2026-12-20 10:05)
- Commit / PR: fa603ef, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: OVERTURE_RELEASE=2026-12-16.0, CLEANUP=apply: 11 газар устгасан (5 Overture дотоод давхардал, 6 буруу ангилал), 5 давхардлыг OSM газарт нэгтгэсэн, 5 банк + 1 ресторан нэмэгдсэн, 11 газрын ангилал засагдсан. Нийт 10990 газар.
- Яагаад: chat-д "Өргөө II" 3 нэрээр гарч, барилга/лаборатори кафе, эмнэлэг гэж гарч байсан.
- Шалгасан: preview жагсаалт батлагдсантай ижил; E2E 70/70; "ойрхон кино", "ойрхон кафе", "ойрхон эмнэлэг".
- Rollback хийх арга: `C:\Users\MarGod\Desktop\ChatBOT\backups\places-before-cleanup-20261220-100747.dump`-аас places schema сэргээх.
- Үлдсэн: OSM дотоод давхардал (Өргөө II 2 бичлэг, "хуучнаар Ялалт" / Тэнгис кино театр); нэрээр нь ("Өргөө кино театр") хайхад яг тэр газрыг биш ойрын кино театруудыг харуулна.

### 2026-12-19 — Overture: мэдээний сайт, сошиал хаягийг газрын вэб болгохгүй

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `overture-rules.ts` `safeWebsite` — facebook, instagram, caak.mn, ikon.mn гэх мэт домэйныг хасна.
- Яагаад: CLEANUP preview-д "Эх хүүхдийн эрүүл мэндийн үндэсний төв"-д caak.mn вэб болж орох байсан.
- Rollback хийх арга: a4da226 руу буцаах.

### 2026-12-19 — Overture дотоод давхардлыг хасахдаа утас, вэб, хаягийг үлдэх бичлэгт нөхнө

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `overture-rules.ts` `dedupeOverture`.
- Яагаад: PC дээрх CLEANUP preview-д "Altan Tugrug", "Таны Төлөө Бид"-ийн утас хасагдах бичлэгтэй хамт алдагдах байсан.
- Rollback хийх арга: 43d427d руу буцаах.

### 2026-12-19 — Overture CLEANUP: жинхэнэ газар устгах байсан дүрмийг сулруулав, бүтэн жагсаалт хэвлэнэ

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `overture-rules.ts` — барилга зөвхөн "X Цамхаг/Tower" 2 үгтэй нэр (Tom N Toms MN Tower, Blue Sky Tower доторх баар хэвээр); ХХК/LLC-ээр хоол/кафе хасахгүй, эмнэлгийн LLC дүрэм зөвхөн ерөнхий health_care-д; эмнэлгийн лаборатори эмнэлэг хэвээр, зөвхөн "dental lab" хасна; бүжгийн студи фитнесст үлдэнэ; `\bpet\b` (Petrovis). `import-overture.ts` CLEANUP нэгтгэх, устгах бүтэн жагсаалтыг хэвлэнэ.
- Яагаад: PC main дээр CLEANUP=preview (юу ч өөрчлөөгүй, checksum ижил) 71 устгалын дотор Tom N Toms 3 салбар, шүдний эмнэлэг, лаборатори, 21 бүжгийн студи орсон. apply хийгээгүй.
- Rollback хийх арга: 04b148e руу буцаах (санд өөрчлөлт ороогүй).

### 2026-12-19 — Overture: үндсэн санд import хийгдсэн; үлдсэн давхардал, ангиллын засвар, CLEANUP горим

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Deploy: 58d1f34-ийг эзэмшигчийн PC-ийн үндсэн санд import хийсэн (2026-12-19): 341 нэгтгэсэн, 4322 шинэ, нийт 11000 газар, 3866 утастай. OSM мөрийн id/нэр/ангилал/байршил өөрчлөгдөөгүй (checksum). Нөөц: `C:\Users\MarGod\Desktop\ChatBOT\backups\places-before-import-*.dump`.
- Юу өөрчлөгдсөн:
  - `merge.ts`: латин u/o ("Urguu"/"Urgoo"/"Өргөө") нэг, ром тоо II→2, "entertainment" ерөнхий үг; салбарын дугаар зөрвөл ("Өргөө 2"/"Өргөө 3") нэгтгэхгүй.
  - `overture-rules.ts`: оффис/цамхаг (хоолны үггүй), лаборатори, эрүүл мэндийн аялал, бүжгийн студи хасна; оптик → үйлчилгээ; шүдний → эмнэлэг; нохой/муур → үйлчилгээ; банкнаас зөвхөн Asian Development/World Bank, ^Bank of Mongolia (ХХБ, Тээвэр хөгжлийн банк буцаж орно).
  - `import-overture.ts` `CLEANUP=preview|apply`: өмнөх import-оор тусдаа орсон давхардлыг OSM газарт нэгтгэж, шүүлтэд орохгүй болсон Overture газрыг устгана (review-тэйг устгахгүй). preview нь transaction дотор ажиллаад ROLLBACK.
- Яагаад: PC дээрх шалгалтад chat-д "Өргөө II", "Urguu Cinema 2", "Urgoo 2" гурав гарсан, "Хангарьд Цамхаг" хамгийн ойр кафе болсон. Дахин import нь өөрийн мөрийг upsert хийдэг тул тусгай цэвэрлэх алхам хэрэгтэй.
- Шалгасан: sandbox chatbot_tmp3: 3 давхардал нэгтгэгдэж, 1 хуучирсан газар хасагдсан (preview, apply ижил тоо); E2E 70/70.
- Rollback хийх арга: CLEANUP apply хийсэн бол backups-аас places schema сэргээх.

### 2026-12-19 — Overture ангиллын 3 дахь засвар (салон/мал эмнэлэг, банк/кино театрын байгууллага)

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `overture-rules.ts` ангиллын дүрэм. DRY_RUN: 4663 газар (банк 31, кино 16).
- Яагаад: PC дээрх 3 дахь шалгалт (INCIDENTS 2026-12-19).
- Rollback хийх арга: 9b517f6 руу буцаах.

### 2026-12-19 — Overture ангилал/нэгтгэлийн 2 дахь засвар

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `overture-rules.ts` (store дүрэм хумих, эмнэлгийн нэр), `merge.ts` (агуулсан нэрийг weak-ээр нэгтгэхгүй, "tuts" үл хамаарах үг биш).
- Яагаад: PC дээрх 2 дахь шалгалт (INCIDENTS 2026-12-19). Үндсэн баазад import хийгээгүй хэвээр.
- Rollback хийх арга: 66b18a8 руу буцаах.

### 2026-12-19 — Overture нэгтгэлийн дүрмийг чангатгав, татахад давталт

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `merge.ts` `nameMatch`/`shouldMerge` (ангилал + зай + нэрийн хүч); `overture-rules.ts` нэрээр ангилал засах; `import-overture.ts` retry; `places.upsert` хаяг/цагийг coalesce. E2E 70.
- Яагаад: PC дээрх шалгалтад буруу нэгтгэл, давхардал, "fetch failed" гарсан (INCIDENTS 2026-12-19).
- Rollback хийх арга: өмнөх commit e5874a1 руу буцаах (тэр үед үндсэн баазад import хийгээгүй).

### 2026-12-19 — Өөрийн газрын сан: Overture Places-ийг OSM-тэй нэгтгэх import

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - Migration `009_place_sources.sql`: `places.place_sources` (эх сурвалж бүрийн бичлэг), `places.places.phone`, `website`; одоогийн газрыг backfill.
  - API: `places.mergeExternal()` (150 м дотор нэр тохирвол нэгтгэж хоосон талбарыг нөхнө), `upsert` эх сурвалжийг бүртгэнэ; `GET /places/:id` → `sources`, `phone`, `website`. `POST /dev/places-merge` (зөвхөн E2E_SEED).
  - `scripts/import-overture.ts` (+ `overture-rules.ts`, `name-rules.ts`): Overture S3 GeoParquet-аас УБ-ын хэсгийг уншина; confidence ≥ 0.5, онлайн дэлгүүр, нэг цэгт овоорсон байршил, манай ангилалд ороогүйг хасна. Шинэ dependency: `hyparquet`, `hyparquet-compressors`.
  - OSM import утас/вэб tag-ийг хадгална.
  - Web: газрын хуудсанд утас (tel:), вэб, эх сурвалж бүрийн лицензийн холбоос; нүүр, зураг, chat самбарт Overture дурдлага.
  - E2E: `place-sources.spec.ts`. Нийт 70.
- Яагаад: Эзэмшигч бүх газрын мэдээлэлтэй өөрийн сан хүссэн, "OSM + Overture" сонгосон (decision 0013).
- Шалгасан: sandbox-д 2026-12-16.0 release-ээс 22 083 → 4 711 газар хоосон DB-д импортлогдсон (3 906 утастай), дахин ажиллуулахад тоо өөрчлөгдөөгүй; E2E 69 + шинэ тест ногоон.
- Rollback хийх арга: `DELETE FROM places.places WHERE source='overture'` (review-тэй газрыг эхлээд шалга); код буцаахад migration 009 үлдэж болно (нэмэлт хүснэгт, багана л).

### 2026-12-19 — Chat толгой бүтэн өргөнтэй; баруун самбарын газрууд холбоостой; E2E эхэнд туршилтын газрыг цэвэрлэнэ

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - Web: өргөн дэлгэцэд chat-ын толгой төв баганыг бүтэн хамарна (`--chat-pad`); баруун самбарын газрын нэр газрын хуудас руу холбоостой; xl-д chat доторх "Зураг дээр харах" нуугдана (баруун талд байнга бий).
  - API: `POST /dev/reset-test-places` (зөвхөн E2E_SEED) — source='test' газрыг устгана. `e2e/global-setup.ts` suite эхлэхэд дуудна.
- Яагаад: Компьютер дээрх шалгалтаар толгой хоёр талдаа зайтай харагдсан; E2E баазад 806 үлдсэн туршилтын газар хуримтлагдаж, `gym.spec:54` үе үе унаж байсан.

### 2026-12-19 — Chat: компьютерт дизайны дагуу 3 баганатай; "Шинэ chat" үргэлж харагдана

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - `components/shell.tsx`: `sidebar`, `aside` prop — xl (≥1280px) дээр зүүн цэс 260px, баруун самбар 340px; дээд толгой, доод навигаци нуугдана.
  - `components/chat-history.tsx`: `ChatSidebar` (лого, "+ Шинэ chat", Chat/Community/Профайл цэс, "Сүүлийн chat-ууд", хадгалалтын тайлбар) ба `ChatHistoryDrawer` (утас). Mockup v0.1-ийн "чат (desktop)" artboard-ийн бүтцийг дагасан.
  - `app/chat/page.tsx`: chat-ын толгой (гарчиг = эхний асуулт) гүйлгэсэн ч дээр нь наалттай; утсанд "🕘 N" ба "+ Шинэ chat" товч тэнд үргэлж. Компьютерт баруун талд сүүлд санал болгосон газрууд зураг дээр.
  - E2E: компьютерийн байрлалын тест. Нийт 69.
- Яагаад: Хэрэглэгч "шинэ chat-ын хэсэг ойлгомжгүй, компьютерээс browser-оор орход дизайнаас өөр байна" гэсэн. Өмнө нь товч chat-ын дээд талд байж, гүйлгэхэд алга болдог байсан.

### 2026-12-19 — Өмнөх chat солилтод алдагдах алдаа засвар; 24 цаг сүүлийн мессежээс; contrast

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `app/chat/page.tsx` — chat солих/шинээр эхлэхэд идэвхтэй chat-ыг шууд бичнэ (`writeActive`), хадгалах эсэхийг мессежийн тоогоор биш "тоо + сүүлийн id"-аар шалгана; архивлахдаа идэвхтэй chat-ын хадгалсан цагийг (сүүлийн мессеж) ашиглана. `chat-history.tsx` — × товч xl-ээс доош харагдана, саарал бичиг zinc-500. "Review алга", байршлын тэмдэг zinc-500. E2E: ижил урттай хоёр chat + reload. Нийт 68.
- Яагаад: Компьютер дээрх шалгалтаар хадгалсан chat-аа нээгээд reload хийхэд (ижил урттай үед) chat бүрмөсөн алга болж байсан.

### 2026-12-19 — Шинэ chat: устгах/хадгалах асуулт, "Өмнөх chat" хажуугийн жагсаалт

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - `lib/chat-archive.ts` (шинэ): хадгалсан chat-ууд `chat:<userId>:archive` localStorage-д, хамгийн ихдээ 20, тус бүр сүүлийн мессежээс хойш 24 цаг (CHAT_TTL_MS) — серверт хадгалахгүй (0007, 0011).
  - `components/chat-history.tsx` (шинэ): том дэлгэцэнд (xl) зүүн талд байнга, утсанд "🕘 Өмнөх chat (N)" товчоор хажуугаас гарна. Дарж нээхэд одоогийн chat хадгалагдаж, сонгосон нь идэвхтэй болно. Устгах нь 2 алхамтай (✕ → "Устгах").
  - `app/chat/page.tsx`: "✨ Шинэ chat" дарахад "Хадгалаад шинээр эхлэх / Устгаад шинээр эхлэх / Болих" цонх.
  - E2E: хадгалах, устгах, дахин ачаалсны дараа нээх, жагсаалтаас устгах. Нийт 67.
- Яагаад: Хэрэглэгч "шинэ chat эхлүүлэхэд устгах уу гэж асуух, хуучин chat-ыг хажуу талд үлдээх" гэж хүссэн; хадгалсан chat ч 24 цагийн дараа устах дүрмийг хэвээр барихыг баталсан.

### 2026-12-19 — "Шөнө ажилладаг газар"-ыг ч байршил хэлсний дараа дахин хайна

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `chat/location.ts` `pendingQuestion` нь ангилалгүй 24 цагийн асуултыг (`wants24h`) ч хүлээгдэж буй хайлт гэж үзнэ. E2E өргөтгөсөн (66).
- Яагаад: Компьютер дээрх шалгалтаар "Шөнө ажилладаг газар" → "1-р хороололд байна" үед "Юу хайж байна?" гэж асуусаар байсан.

### 2026-12-19 — Байршил засахад өмнөх хайлтаа санана; "24н цагийн"; буруу ангилалтай үсчин; dark popup

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - `lexicon/intents.ts` `wants24h`: "24н цагийн", "24 н цаг" ("24n tsagiin")-ийг таньдаг болсон.
  - `chat/location.ts` `pendingQuestion`: өмнөх хэрэглэгчийн мессеж зөвхөн байршлын мэдэгдэл ("Би Соёмбо орчим байна") бол алгасаад түүнээс өмнөх хайлтыг авна. "Юу хайж байна?" өмнө мөр шилжүүлэг ("хайя.Юу" наалдсан байсан).
  - `import-osm.ts`: нэрэндээ үсчин/маникюр/салон/hair/nail/barber гэсэн боловч OSM-д pharmacy/shop/food tag-тай газрыг beauty болгоно (PC дээр дахин import).
  - Web: газрын зургийн popup-ийн inline өнгийг класс (`.map-pop-name`, `.map-pop-link`) болгож dark-д цайвар; attribution-ийн dark дүрмийн specificity-г өсгөсөн.
  - E2E: "24n tsagiin emiin san" → "Би X орчим байна" → 24/7 эмийн санг шинэ байршлаас; дахин байршил хэлэхэд ч санана. Нийт 66.
- Яагаад: Хэрэглэгч 24 цагийн эмийн сан хайгаад байршлаа хэлэхэд chat "Юу хайж байна?" гэж дахин эхэлсэн; жагсаалтад "Шүүдэр үсчин маникюр" эмийн сан болж гарсан. Dark popup-д газрын нэр уншигдахгүй байсныг компьютер дээрх шалгалт илрүүлсэн.

### 2026-12-19 — Supplement/спорт хоолны дэлгүүр; олон ангиллын асуулт Claude-ээр; dark газрын зургийн товч

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - `lexicon/intents.ts`: supplement, protein, nutrition, спорт хоол, нэмэлт тэжээл, bcaa, kreatin, gainer → `shop` (PRIORITY_PHRASES) + дэд төрөл (OSM `shop=nutrition_supplements`). `categoryHits()` нэмсэн.
  - `chat/routes.ts`: Claude бэлэн үед хоёр өөр ангиллын үгтэй асуултыг бэлэн дүрмээр биш Claude-ээр шийднэ.
  - `app.ts`: Claude-ийн `search_places` query нь дэд төрлийн үг ("supplement", "шүдний") бол нэрээр биш OSM kind-аар хайна. `assistant.ts` prompt-д supplement заавар.
  - `import-osm.ts`: `shop=nutrition_supplements` импортлоно (PC дээр дахин import хэрэгтэй).
  - Web: tile-ийн доод илүү зайг хассан (контент голлуулсан), "Хураах" 11px; dark-д MapLibre-ийн +/− товч, popup, attribution бараан.
  - E2E: supplement тест. Нийт 65.
- Яагаад: "gym-nii nemelt supplement zardag gazar sanal bolgo" гэхэд бэлэн дүрэм "gym" үгийг бариад фитнесс заал гаргасан. Асуудал model-д биш, дүрмийн чиглүүлэлтэд байсан.

### 2026-12-19 — Харанхуй горимын өнгөний зохицол, contrast

- Хэн: Claude Code
- Commit / PR: (энэ commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн:
  - `lib/categories.ts`: ангилал бүрт `accent` өнгө, `accentStyle()`, `visibleTiles()`. Авто/Электрон/Бусад-ын градиентаас zinc-ийг хассан (dark-д zinc хувьсагч эргэдэг тул цагаанаас хар руу шилжиж байсан).
  - `globals.css`: пастел tile-ийг `filter: brightness` -ээр бүдгэрүүлдэг дүрмийг хасаж, `.cat-tint` нь dark-д нэг ижил бараан дэвсгэр + ангиллын өнгөөр 14% будалт + өнгөт хүрээ + цайвар текст болгосон. Газрын зургийг dark-д харанхуй (canvas filter). Үнэлгээний тоо (`.rating-count`) dark-д тод.
  - Нүүр хуудасны tile-ийн нэр `truncate`-ийн оронд 2 мөр хүртэл, desktop-д 11px; "Гоо сайхан", "Эмийн сан", "Үйлчилгээ", "PC тоглоом" тасрахгүй.
  - Хураасан үед "Бусад"-аас сонгосон ангилал сүүлчийн гол ангиллын байрыг эзэлнэ (9 дэх ганц tile үлдэхгүй).
  - Chat-ын барааны review товчны текст dark-д ч бараан (`text-[#1f1300]`).
  - E2E: dark tile-уудын дэвсгэр/текстийн гэрэлтэлт, нэр тасрахгүй; хураахад 8 tile. Нийт 64.
- Яагаад: Хэрэглэгч "өнгөний зохицол муу байна" гэж dark горимын screenshot явуулсан: бүдэг пастел, Авто саарал градиент, Кофе шар дээр шар, нэрс тасарсан.

### 2026-12-19 — Ангилал "Бусад" товчоор дэлгэх; нэг ангилалд нэг төрөл (PC тоглоом, Караоке тусдаа)

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: migration `008_split_fun.sql` (fun → game / karaoke, kind-аар); CATEGORIES `game`, `karaoke`; import, lexicon, chat санал шинэчилсэн; web `PRIMARY_CATEGORIES` (Хоол, Кофе, Шатахуун, Дэлгүүр, Эмийн сан, Гоо сайхан, Кино) + "Бусад +N" товч, утсан дээр 4 баганат grid (хажуу тийш гүйлгэхгүй), сонгосон ангилал хураасан ч харагдана; "Банк, ATM" → "Банк". E2E helper: санамсаргүй нэр 6 үе (тестийн бааз хуримтлагдахад давхцахгүй).
- Яагаад: эзэмшигч "бусад гэж дараад extend хийж болдог болгох, 1 category-д 2 юм байж болохгүй" (2026-12-19).
- Шалгасан: E2E 63/63.
- Rollback хийх арга: commit-ийг `git revert`; migration 008-г буцаах бол `UPDATE places.places SET category='fun' WHERE category IN ('game','karaoke')` + fun-г код руу буцаах.

### 2026-12-19 — "24 цагийн PC" дэд төрөл, караокэ, бильярд, дотоод ангиллын нэр

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `rules.ts` answer24h дэд төрлийг хүндэтгэнэ; import "караокэ" бичлэгийг таних; "bilyard" (бильярд) түлхүүр; prompt: "fun" гэх мэт дотоод нэрийг хэрэглэгчид бичихгүй.
- Яагаад: эзэмшигчийн компьютер дээрх шалгалт (b06cf9e): "24 цагийн PC" караоке холилдсон, 2 "караокэ" баарт үлдсэн, "Бильярд" Claude руу орж "fun" гэж бичсэн.
- Шалгасан: E2E 63/63 (PC тестэд 24 цагийн шалгалт нэмсэн).
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — Харанхуй горим, chat-д "доош очих" товч

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `lib/theme.tsx` (ThemeToggle, THEME_SCRIPT: localStorage "theme" эсвэл системийн тохиргоо, зурагдахаас өмнө `<html class="dark">`); header-т 🌙/☀️ товч; `globals.css` `.dark` дор zinc хуваарь эргүүлэх, цагаан дэвсгэр/карт/glass/mesh, өнгөт badge-уудыг бараан болгох (компонент бүрт dark: класс бичихгүй, нэг газар). Chat: 240px-ээс дээш гүйлгэвэл "↓" товч.
- Яагаад: эзэмшигч "dark mode нэм", "chat-ын хамгийн доошоо очдог button нэм" (2026-12-19).
- Анхаар: шинэ компонентод цайвар өнгө (bg-*-50 г.м.) нэмбэл `globals.css`-ийн харанхуй хэсэгт мөн нэмнэ. Газрын зургийн tile цайвар хэвээр.
- Шалгасан: E2E 63/63 (харанхуй горим хадгалагдах, доош очих товч).
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — Шинэ ангилал: PC тоглоом, караоке (fun)

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: CATEGORIES-д `fun`; import-osm amenity internet_cafe/karaoke_box, leisure amusement_arcade/bowling_alley/escape_game/adult_gaming_centre, sport billiards/bowling, нэрэндээ "karaoke/караоке" агуулсан бүх газар (OSM-д ихэвчлэн bar гэж бүртгэгддэг) → fun; дэд төрөл: караоке, PC, боулинг, биллиард; "pc", "pk" бүтэн үгээр; web tile "🎮 PC, караоке", chat санал.
- Яагаад: эзэмшигч "pc karaoke байхгүй байна" (2026-12-19).
- Анхаар: компьютер дээр `ONLY=places import-osm.js` дахин ажиллуулна; нэрээр нь караоке болсон газар bar-аас fun руу шилжинэ.
- Шалгасан: E2E 61/61.
- Rollback хийх арга: commit-ийг `git revert`; дахин импортлоход ангилал буцна.

### 2026-12-19 — "Ухаалаг цаг", "бугуйн цаг" барааны түлхүүр

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `lexicon/products.ts` электрон бараанд "uhaalag tsag", "buguin tsag".
- Яагаад: e0e940a-д "tsag"-ийг хассанаар "Ухаалаг цаг ямар нь сайн бэ" барааны intent-ээ алдаж, review товч гарахгүй болсон.
- Шалгасан: lexicon шалгалт; E2E-д нөлөөгүй.
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — "24 цагийн шатахуун" бараа гэж андуурагдахгүй

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `lexicon/products.ts` электрон барааны "tsag" түлхүүрийг "gar tsag", "smart tsag" болгосон ("24 цаг" нь бугуйн цаг биш); wants24h бол барааны intent биш.
- Яагаад: эзэмшигчийн компьютер дээрх шалгалт: "24 цагийн шатахуун" Claude руу орж, барааны товч гарсан.
- Шалгасан: E2E 60/60 (24 цагийн тестэд нэмсэн).
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — "24 цагийн ..." байршил солихгүй, GS ба CU ялгах, сүлжээний 24 цагийг "ихэвчлэн" гэж тэмдэглэх

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `location.ts` wants24h ба байршлын тэмдэггүй бол байршил тогтоохгүй; `intents.ts` GS25, CU, Circle K тус тусдаа дэд төрөл; Place `open24Assumed` (цаг бүртгэлгүй, сүлжээний нэрээр), карт "🌙 ихэвчлэн 24 цаг"; prompt: "кино" = кино (театр гэвэл театр).
- Яагаад: INCIDENTS 2026-12-19 "24 цаг нэртэй дэлгүүр".
- Шалгасан: E2E 60/60 (24 цагийн тестэд "24 цаг" нэртэй газар, CU/GS шалгалт нэмсэн).
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — 24 цаг ажилладаг газар (opening_hours, GS25/CU)

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: migration `007_opening_hours.sql`; import-osm OSM `opening_hours` хадгална; `places.nearby` `open24` шүүлт (opening_hours 24/7 эсвэл GS25, CU, Circle K нэртэй); Place-д `open24`; `intents.ts` wants24h ("24 цагийн", "шөнө", "24/7"), "GS", "CU" → дэлгүүр; `rules.ts` answer24h (олдохгүй бол шударгаар хэлж, ойрын энгийнийг "цагийг шалгаарай" гэж санал болгоно); карт дээр "🌙 24/7"; chat санал.
- Яагаад: эзэмшигч "24 цагийн үйлчилгээний газруудыг гаргаж ирдэг байх, жишээ нь эмийн сан, GS, хоолны газар" (2026-12-19).
- Анхаар: UB-д OSM opening_hours цөөн бөглөгдсөн; GS25/CU-г сүлжээний нэрээр 24 цаг гэж үзсэн (зарим салбар өөр байж болно). Компьютер дээр `ONLY=places import-osm.js` дахин ажиллуулж opening_hours бөглөнө.
- Шалгасан: E2E 60/60.
- Rollback хийх арга: commit-ийг `git revert`; багана үлдэж болно.

### 2026-12-19 — E2E тусдаа stack (8081), газрын давхардал, chat-ын үргэлжлэл, chat талбарын ард нуугдах

- Хэн: Claude Code
- Commit / PR: энэ commit (мөн 0d050d3-ийн дараах chat scroll commit), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `docker-compose.e2e.yml` `name: chatbot-e2e`, gateway 8081, mailpit 8026, traefik constraint; `docker-compose.yml` traefik зөвхөн өөрийн project; playwright baseURL 8081, MAILPIT 8026. `places.nearby` ижил нэртэй ~200 м доторх давхардлыг хасна (community жагсаалт, зураг, chat бүгд). "gim" зөвхөн бүтэн үгээр; `uniqueAreaWord` "Зу"-гаар эхэлнэ. `refersToContext` ("тэр", "тэнд", "тухай") бол дүрэм биш Claude; клиент түүхэнд "[Харуулсан газрууд: ...]" нэмнэ; prompt: шинэ сэдэв өмнөх ангиллыг орлоно. Chat: хуудсыг scrollHeight хүртэл гүйлгэнэ.
- Яагаад: INCIDENTS 2026-12-19 "E2E газрууд апп-д харагдсан", "chat хариу талбарын ард".
- Шалгасан: E2E 59/59 (8081 дээр, үндсэн stack 8080 зэрэг ажиллаж байхад; 8080 дээр /api/dev/places 404).
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — Chat-ын үргэлжлэл: "Соёмбод гарч байгаа юу" байршил биш

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `lexicon/location.ts` QUESTION-д "yumu/yum/yuu", ABOUT_PLACE_VERBS ("гарч", "ажилладаг", "зардаг"...); `chat/location.ts` газрын тухай асуулт байршил тогтоохгүй, pendingQuestion зөвхөн яг өмнөх асуултыг авна ("байршил буруу", сонголтыг алгасна); `assistant.ts` өмнөх яриаг үргэлжлүүлэх, кино хуваарь манайд байхгүй гэж хэлэх заавар, шинэ ангиллууд.
- Яагаад: INCIDENTS 2026-12-19 "Соёмбо".
- Шалгасан: E2E 57/57 (шинэ үргэлжлэлийн тест).
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — Мал эмнэлэг, гутал засвар, түлхүүр, фото; компьютер ба утас тусдаа; "засвар" гэвэл асууна

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `intents.ts` PRIORITY_PHRASES ("мал эмнэлэг", "гутал", "түлхүүр" → service ерөнхий ангиллаас өмнө), veterinary дэд төрлийг service-д шилжүүлсэн (импорт service гэж хадгалдаг), гутал/түлхүүр/фото дэд төрөл, компьютер ба утас тусдаа дэд төрөл; `rules.ts` зөвхөн "засвар" гэвэл юуг засуулахыг асууна.
- Яагаад: эзэмшигчийн компьютер дээрх шалгалт: "Мал эмнэлэг" хүний эмнэлэг, "Гутал засвар" шуудан гаргасан.
- Шалгасан: E2E 56/56 (дэд төрлийн тестэд нэмсэн).
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — "Компьютер засвар" дэлгүүр рүү, дэд төрөл олдохгүй бол шударгаар хэлнэ

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `intents.ts` shop-д компьютер/гар утас/"утас засвар" үгс (service-ээс хассан); `rules.ts` дэд төрлөөр олдохгүй бол ангиллаар хайж "Яг тохирох газар ойролцоо олдсонгүй" гэж хэлнэ; `app.ts` search дэд төрлөөр чимээгүй fallback хийхээ больсон.
- Яагаад: эзэмшигчийн компьютер дээрх шалгалт: "Компьютер засвар" шуудан, хими цэвэрлэгээ гаргасан.
- Шалгасан: E2E 56/56.
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — Дэд төрөл: дугуй (tyres), хүнсний дэлгүүр, утас/электрон

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `intents.ts` SUBTYPES: "дугуй/шиномонтаж" → tyres (засвараас өмнө), "хүнсний/маркет" → supermarket/convenience, "утас/компьютер/электрон" → mobile_phone/computer/electronics.
- Яагаад: эзэмшигчийн компьютер дээрх шалгалт: "Хүнсний дэлгүүр" Unitel, гэр ахуйн бараа холилдсон; "Дугуй засвар" ердийн засвар гаргасан.
- Шалгасан: E2E 56/56 (дэд төрлийн тестэд 2 асуулт нэмсэн).
- Rollback хийх арга: commit-ийг `git revert`.

### 2026-12-19 — Газрын дэд төрөл, ангиллын нэртэй газар байршил солихгүй, үсчин → гоо сайхан

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: migration `006_place_kind.sql` (places.kind = OSM tag утга); import-osm kind бөглөнө; `intents.ts` SUBTYPES + detectSubtype (шүд, мал эмнэлэг, угаалга, засвар, үсчин, массаж, ATM, валют, хими цэвэрлэгээ, оёдол, шуудан, оптик, бассейн, клуб), "uschin/us zasal/massaj/saun" beauty руу, "hims/tseverleg" service-д; `rules.ts` дэд төрөлтэй газрыг эхэнд (олдохгүй бол бүх ангилал); `app.ts` ижил нэртэй ~200 м доторх давхардлыг хасна; `location.ts` байршлын тэмдэггүй, зөвхөн ангиллын үгтэй текст байршил тогтоохгүй; нүүр хуудасны tile утсан дээр 2 мөр.
- Яагаад: эзэмшигчийн компьютер дээрх шалгалт (INCIDENTS 2026-12-19 "Машин угаалга").
- Шалгасан: E2E 56/56 (шинэ: дэд төрөл, "Машин угаалга" байршил солихгүй).
- Анхаар: дэд төрөл ажиллахын тулд компьютер дээр `ONLY=places import-osm.js`-ийг дахин ажиллуулж kind бөглөнө.
- Rollback хийх арга: commit-ийг `git revert`; kind багана үлдэж болно (хоосон, хор хөнөөлгүй).

### 2026-12-19 — Шинэ ангилал: фитнесс, баар, эмнэлэг, авто, банк/ATM, үйлчилгээ

- Хэн: Claude Code
- Commit / PR: энэ commit, PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `places/service.ts` CATEGORIES-д gym, bar, health, auto, bank, service; `import-osm.ts` OSM-оос leisure fitness_centre/sports_centre/sports_hall/swimming_pool/ice_rink/sauna, amenity gym/bar/pub/nightclub/clinic/hospital/dentist/doctors/car_wash/bank/atm/bureau_de_change/post_office/veterinary, shop hairdresser/massage/car_repair/car_parts/tyres/laundry/dry_cleaning/tailor/shoe_repair/copyshop/photo/optician (+ mobile_phone/computer/electronics → shop), craft татна; нэргүй ATM-д brand/operator + " ATM"; үсчин, массаж, саун → beauty. `lexicon/intents.ts` түлхүүр үгс, богино үгийг ("бар", "pub", "ATM", "эм", "jim") бүтэн үгээр таних EXACT_WORDS. Web: ангиллын tile, chat-ын санал.
- Яагаад: эзэмшигч "gym, бар, үйлчилгээний газруудыг бүгдийг нь оруулж өг" гэсэн (2026-12-19). Migration хэрэггүй (category багананд CHECK байхгүй).
- Анхаар: "bar"-ыг prefix-ээр таних нь "бараа"-тай давхцана, тиймээс бүтэн үгээр л танина; web `suggest.ts`-д ч "baar" түлхүүр. "jim" prefix "жимс"-тэй давхцана. OSM-д бүртгэгдээгүй газар орохгүй.
- Шалгасан: E2E 55/55 (шинэ `gym.spec.ts` 2 тест).
- Rollback хийх арга: commit-ийг `git revert`; импортолсон газрыг `DELETE FROM places.places WHERE source='osm' AND category IN ('gym','bar','health','auto','bank','service')` (review-гүй эсэхийг эхлээд шалга, эзэмшигчийн зөвшөөрөлтэй).

### 2026-12-19 — Барааны chat: ангиллаар хайх, "хаанаас авах" газрын асуулт, review цонх утсанд багтах

- Хэн: Claude Code
- Commit / PR: энэ commit (0b0ee32-ийн дараах), PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `app.ts` searchProducts нэрээр олдохгүй бол ангиллаар (өгсөн эсвэл query-оос таньсан) дахин хайна; E2E-д зориулсан `GET /dev/search-products` (зөвхөн `E2E_SEED`); `lexicon/products.ts` "авах"-ыг хүчтэй барааны тэмдгээс салгав, газрын тэмдэгтэй ("хаанаас") бол газрын асуулт; `assistant.ts` query-д төрлийн үг бүү бич, зөвхөн асуусан төрлийн барааг дурд; `review-sheet.tsx` max-h 92dvh + гүйлгэх.
- Яагаад: эзэмшигчийн компьютер дээрх шалгалтаар (Claude-тай) 3 алдаа илэрсэн, INCIDENTS 2026-12-19 "Барааны review олдохгүй" харна уу.
- Шалгасан: E2E 53/53 (шинэ 3 тест: search_products "нүүрний тос"/"nuurnii tos", "Бензин/Эм хаанаас авах вэ" дүрмээр ба барааны товчгүй, 360x640 дэлгэцэнд review цонх багтана).
- Rollback хийх арга: энэ commit-ийг `git revert`; migration байхгүй.

### 2026-12-19 — Бараа бүтээгдэхүүн: каталог, review, chat-д санал ба заавар

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн:
  - Migration `005_catalog.sql`: `catalog.products`, `reviews.reviews.target_type`. Модуль `apps/api/src/modules/catalog` (`GET/POST /products`, `GET /products/:id`). `POST /reviews` нь `placeId` эсвэл `productId`. Community урсгалд барааны review.
  - Chat: `lexicon/products.ts`, `chat/products.ts`, Claude-д `search_products` хэрэгсэл, `products` / `product_review` event. Барааны асуулт байршил, газрын дүрмийг алгасна.
  - Байршлын алдаа: бот "хаана байна" гэж асуусны дараа танихгүй бүх текстийг "газар олдсонгүй" гэдэг байсныг засав (зөвхөн газрын нэр шиг богино хариулт).
  - Web: барааны review цонх (нэр, брэнд, ангилал, өмнө нэмэгдсэнийг санал болгох), барааны карт, `/products/[id]`, барааны санал chip-үүд.
  - Lexicon: "review" skeleton нь "reviev" (w→v) тул түлхүүр үгийг "revi" болгов.
- Яагаад: эзэмшигч 2026-12-19 15:54 (screenshot: "goo saihnii baraanii suggest ug" → "газрыг олсонгүй"). Шийдвэр `docs/decisions/0012`.
- Шалгасан: Playwright 50/50 (2 удаа), шинэ `e2e/tests/products.spec.ts` 4 тест.
- Rollback хийх арга: commit-ийг revert. Migration 005 хүснэгт/багана үлдэнэ (хор хөнөөлгүй), хэрэгтэй бол шинэ migration-аар.

### 2026-12-19 — Header, доод цэс бараг тод

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: `.glass` дэвсгэр 0.78 → 0.96 тунгалаг бус (header, доод навигаци).
- Яагаад: утсан дээр chat-ын текст "Community"/"Профайл", "Ойрхон" бичгийн ард нэвт харагдаж байсан (эзэмшигчийн компьютер дээрх шалгалт).
- Шалгасан: зөвхөн CSS; CI E2E.
- Rollback хийх арга: commit-ийг revert.

### 2026-12-19 — Байршил шалгагч хариултын дунд асуулт оруулахгүй

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: `apps/web/app/chat/page.tsx` busyRef, хүлээгдэж буй хариу байхад асуухгүй, саяхан (10 мин) бичсэн байршлыг GPS-ээр дахин асуухгүй.
- Яагаад: CI E2E унасан (INCIDENTS 2026-12-19).
- Шалгасан: Playwright 46/46, 2 удаа.
- Rollback хийх арга: commit-ийг revert.

### 2026-12-19 — Chat: 24 цагийг сүүлийн мессежээс тоолох, байршил tab хаахад үлдэх, бичих талбар тод

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: chat-ыг зүгээр нээхэд `savedAt` шинэчлэгддэг байсныг засав; байршлыг localStorage-д (24 цаг, logout-д устана), tab хаагаад нээхэд бичсэн байршил үлдэнэ (2 цагийн лавлагаа хэвээр); бичих талбар, саналын мөр цагаан тод дэвсгэртэй; "Таны байршлаас", "Хотын төвөөс" гэсэн тэмдэглэгээ.
- Яагаад: эзэмшигчийн компьютер дээрх шалгалт: өдөр бүр нээдэг хүний chat устахгүй, tab хаахад "Сансар" мартагдаж хотын төвөөс хайдаг, утсан дээр талбар тунгалаг тул бичиг уншигдахгүй.
- Шалгасан: Playwright 46/46 (24 цагийн тестэд нээхэд хугацаа сунгахгүй, шинэ tab-д байршил үлдэх шалгалт нэмэв).
- Rollback хийх арга: commit-ийг revert.

### 2026-12-19 — Хөдөлж буй хэрэглэгч: chat 24 цаг, байршлын хугацаа; солигддог жишээ/санал; "Хороо" андуурал

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн:
  - Chat-ын түүх sessionStorage → localStorage, сүүлийн мессежээс 24 цагийн дараа устана (нээлттэй үед ч минут тутам шалгана); logout, "Шинэ chat"-д устана. Серверт хадгалахгүй (0007 хэвээр).
  - Байршил: GPS 5 минутаас хуучин бол асуулт илгээх / tab руу буцахад шинэчилнэ (`maximumAge: 0`); бичсэн/сонгосон байршлыг 2 цагийн дараа "Та одоо ч X орчим байна уу?"; GPS 1 км+ хөдөлбөл асууна; бичсэн байршлаас GPS хол бол аль байршлаас хайхыг сонгуулна. Хугацаа нэг дор: `apps/web/lib/limits.ts`.
  - Санал болгосон газрууд дээр "📍 X орчмоос · 14:20".
  - Chat-ын жишээ: хоосон үед цагт тохирсон, 6 сек тутам солигдоно (focus, reduced-motion-д зогсоно); бичихэд таарах санал (кирилл/латин, `apps/web/lib/suggest.ts`); хариултын дараа ангиллаар дараагийн алхам. Бүгд browser дотор, Claude-гүй, бичсэн текстийг серверт илгээхгүй.
  - Нэр таних: "хороолол", "хороо", "зах" гэх мэт ерөнхий үгийг ганцаар нь, дугааргүйгээр таахгүй; тийн ялгалын төгсгөлийг зөвхөн жагсаалтаас таслана.
- Яагаад: эзэмшигч (2026-12-19 15:32, 15:33): "харилцагч байнга хөдөлж, байнга солигдож байх тул chat-ыг 1 хоноод устгадаг", "chat бичихдээ жишээ, suggest-ийг солигддог байлга". Эзэмшигчийн компьютер дээрх шалгалт: "11-р хороололд байна" → "Хороо" (10 км хол).
- Шалгасан: Playwright 46/46 (2 удаа).
- Rollback хийх арга: commit-ийг revert.

### 2026-12-19 — import-landmarks: Цирк lookup засвар, устгалыг нэрээр

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: "Улсын цирк"-ийн lookup-оос ерөнхий "Цирк"-ийг хасав, нэр харьцуулахад "Улсын/Монгол улсын" эхлэлийг үл тооно. `PRUNE=1`-ийн оронд `PRUNE_LABELS="11-р хороолол;15-р хороолол"` гэж зөвхөн нэрлэсэн curated мөрийг устгана.
- Яагаад: өмнөх засварын дараа "Цирк" ерөнхий хайлтаар 2.9 км зөрүүтэй газарт буусан; PRUNE=1 нь олдоогүй бүх нэрийг (3, 4-р хороолол ч) устгах байсан, эзэмшигчийн зөвшөөрөл зөвхөн нэрлэсэн мөрийг хамарна.
- Шалгасан: tsc.
- Rollback хийх арга: commit-ийг revert.

### 2026-12-19 — Түгээмэл нэрсийн координатын шалгалт (Nominatim)

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: `import-landmarks.js` Nominatim-ийн хариуг нэр ба дугаар таарвал л авна; ижил нэртэй хол газрууд байвал алгасна; нэг цэгт буусан нэрсийг "Анхаар" гэж хэвлэнэ; олдоогүй нэрийн хуучин curated мөрийг `PRUNE=1` үед л устгана. "Драгон" lookup-ыг "Драгон зах/төв"-өөр эхлүүлэв.
- Яагаад: эзэмшигчийн компьютер дээр "11-р", "15-р хороолол" Nominatim-аас "1-р хороолол"-ын цэгийг авсан, "Драгон" зүүн талын өөр газарт буусан.
- Шалгасан: tsc. E2E өөрчлөгдөөгүй (import script E2E-д ажилладаггүй).
- Rollback хийх арга: commit-ийг revert.

### 2026-12-19 — Байршлын нэр таних: түгээмэл нэрсийн жагсаалт, дүүрэг, цэвэр нэр

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн:
  - `apps/api/src/data/ub-landmarks.ts`: 32 түгээмэл нэр (3,4-р, 13-р хороолол, Сансар, Толгойт, Шангри-Ла, Цирк, Их дэлгүүр...) + бичлэгийн хувилбарууд. `import-landmarks.js` координатыг OSM нэрсээс, олдохгүй бол Nominatim-аас олж `places.areas`-д source='curated' хадгална. Migration `004_area_label.sql` (харуулах нэр).
  - Жин: дүүрэг > curated > OSM хороолол/буудал > энгийн газар. Дүүрэг бичвэл "том байна, нарийн бичнэ үү" гэж асууна.
  - Нэрийн түлхүүр: "Улсын/Монгол улсын" эхлэл, "/тунель/", "-1", хаалтыг хасна. Сонголт/асуултад кирилл, алдаагүй нэрийг харуулна.
  - `import-osm.js`: Overpass 502/504-д query бүрийг тусад нь 4 хүртэл давтана; `ONLY=places|areas`.
  - Санах ойн race засав (generation тоолуур).
- Яагаад: эзэмшигчийн компьютер дээрх шалгалтаар 24 өгүүлбэрээс 7 нь танигдаагүй (INCIDENTS 2026-12-19).
- Шалгасан: Playwright 40/40.
- Rollback хийх арга: commit-ийг revert; curated мөрүүдийг `DELETE FROM places.areas WHERE source='curated'` (эзэмшигчийн зөвшөөрлөөр).

### 2026-12-19 — Chat: түүх хадгалах, chat руу буцах, байршлыг chat-аар асууж/бичгээр тогтоох

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн:
  - Chat-ын түүх sessionStorage-д (`chat:<accountId>`), гарахад устгана, "✨ Шинэ chat" товч. Серверт хадгалахгүй (0007).
  - Газрын карт/зургаас `?from=chat` → газрын хуудасны буцах товч "Chat руу буцах".
  - Migration `003_areas.sql` (`places.areas`), `import-osm.js` хороолол/буудал/захын нэрсийг хамт татна, `GET /places/where`, `POST /dev/areas` (зөвхөн E2E_SEED).
  - Chat: "...-д байна" → `location_set` (өмнөх асуултыг дахин хайна), олон таарвал `location_choices`, "байршил буруу" / олдоогүй → `location_ask`. Бүгд дүрмээр, Claude-гүй (`lexicon/location.ts`, `places/areas.ts`, `chat/location.ts`).
  - Web анх ороход байршил асууна; chat нээгдэхэд "Та X орчим байна уу?" (Тийм/Үгүй) эсвэл "байршил унтраалттай, хаана байгаагаа бичнэ үү". Claude-д илгээх түүх хэрэглэгчийн мессежээр эхэлнэ.
  - Ангиллын tile: 640px+ дэлгэцэд 7 багана grid (760px дээр "Эмийн сан" тасарч байсан).
- Яагаад: эзэмшигчийн хүсэлт 2026-12-19 (түүх алдагддаг, буцахад community руу очдог, газрын зураг дээр сонгохгүйгээр бичиж хэлэх, chat-д байршлаа асуух). Шийдвэр `docs/decisions/0010`.
- Шалгасан: Playwright 36/36 (шинэ `chat-location.spec.ts` 8 тест).
- Rollback хийх арга: commit-ийг revert. `places.areas` хүснэгт үлдсэн ч хор хөнөөлгүй (migration-ийг засахгүй, хэрэгтэй бол шинэ migration-аар DROP).

### 2026-12-19 — Ангиллын tile: сонгосон хүрээ тасардаг байсныг засав

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: `apps/web/app/page.tsx` ангиллын мөрд дээд/доод зай (py-2), ring-ийн оронд border-2 + ✓ тэмдэг, бүх tile ижил өргөн.
- Яагаад: эзэмшигч screenshot-оор мэдэгдсэн (2026-12-19): `overflow-x-auto` нь overflow-y-г ч таслах тул ring-offset-ийн дээд хэсэг тасарч байсан.
- Шалгасан: screenshot (760px), Playwright 28/28.
- Rollback хийх арга: энэ commit-ийг revert.

### 2026-12-19 — Байршлын 3 жижиг алдааны засвар

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: (1) Байршил сонгох цонхны "Хотын төв" товч дарахад тэмдэг шилждэг болсон (`open-map.tsx` pin ref). (2) Хуудас дахин ачаалахад хадгалсан GPS байршлыг зөвшөөрөлтэй бол шинэчилнэ; гараар сонгосныг хэвээр үлдээнэ (`lib/location.tsx`). (3) Улаанбаатараас гадуур байвал community хотын төвөөс харуулж тайлбарлана (`searchAt`, `outside`). E2E +2 тест.
- Яагаад: 3d5c37c-ийг эзэмшигчийн компьютер дээр browser-оор шалгахад олдсон.
- Шалгасан: sandbox дээр Playwright 28/28.
- Rollback хийх арга: энэ commit-ийг revert.

### 2026-12-19 — "Ойрхон" хайлтын засвар: байршлыг нэг газраас удирдах

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: `lib/location.tsx` (LocationProvider: GPS enableHighAccuracy, нарийвчлал, sessionStorage, 12 сек watchdog, татгалзсан/алдааны тайлбар), `components/location-chip.tsx` ("📍 Миний ойролцоо", "🗺️ Зураг дээр сонгох" + зураг дээр дарж/чирж сонгох цонх). Community газрууд үргэлж зайгаар эрэмбэлэгдэнэ (байршилгүй бол хотын төвөөс, тэгж бичнэ). Chat анхны асуултын өмнө байршил асууна. API chat: Улаанбаатараас гадуурх байршилд 400 биш, хотын төвөөр хайж тайлбарлана. `docker-compose.e2e.yml`: RATE_LIMIT_GLOBAL_PER_MIN=2000. E2E: `location.spec.ts` (4 тест).
- Яагаад: эзэмшигч "near by сайн ажиллахгүй байна" гэсэн (2026-12-19). Шалтгаан `docs/log/INCIDENTS.md`-д.
- Шалгасан: sandbox дээр Playwright 26/26 (хоёр удаа).
- Rollback хийх арга: энэ commit-ийг revert.

### 2026-12-19 — Газрын зураг: нээлттэй зураг анхдагч болсон (MapLibre + OpenFreeMap)

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: `components/open-map.tsx` (MapLibre GL, emoji marker, popup-д газрын хуудас ба Google Maps чиглэл); `MAP_PROVIDER` env (анхдагч osm); `/config/public`-д `mapProvider`; web build нь MapLibre worker-ийг `public/maplibre/`-д хуулна, Dockerfile `public/`-г хуулна; E2E maps тест osm горимыг шалгана.
- Яагаад: Google key-ээр туршихад `BillingNotEnabledMapError`; эзэмшигч карт холбохгүйгээр "нээлттэй байдлаар" ашиглахыг хүссэн. Шийдвэр: `docs/decisions/0009-open-map-default.md`.
- Шалгасан: sandbox дээр Playwright 22/22 (tile host sandbox-д хаалттай тул зургийн дэвсгэрийг эзэмшигчийн компьютер дээр шалгана; marker-ууд гарсан, JS алдаа байхгүй).
- Rollback хийх арга: энэ commit-ийг revert, эсвэл `MAP_PROVIDER=google` (billing-тэй key хэрэгтэй).

### 2026-12-19 — E2E тестийг тусдаа баазад ажиллуулах (docker-compose.e2e.yml)

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: `docker-compose.e2e.yml` override (chatbot_e2e бааз автоматаар үүсгэнэ, Redis db 1, E2E_SEED, хязгаар сулруулсан, ANTHROPIC_API_KEY хоосон). CI болон README үүнийг ашиглана.
- Яагаад: эзэмшигчийн компьютер дээр E2E ажиллуулахад тестийн газар, review үндсэн баазад үлдэж, гараар устгах шаардлага гарсан (2026-12-19). Мөн тест Claude API-д төлбөр үүсгэхгүй байх.
- Шалгасан: sandbox дээр override-оор асааж Playwright 22/22.
- Rollback хийх арга: энэ commit-ийг revert (CI нь өмнөх env хувьсагчтай горимд буцна).

### 2026-12-19 — Газрын зураг: Google Maps

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн:
  - API: `GET /config/public` (`mapsKey`, `mapsMapId`); env `GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_MAP_ID`; chat-ын санал болон газрын хариултад `lat`, `lng`.
  - Web: `components/place-map.tsx` (Google Maps, emoji marker, InfoWindow, таны байршил), `map-links.tsx` (Google Maps-д нээх, чиглэл). Газрын хуудас, chat ("Зураг дээр харах"), community "Газрууд"-д Жагсаалт/Зураг; байршлын зөвшөөрөлтэй бол газруудыг ойроос эрэмбэлнэ.
  - E2E: `maps.spec.ts` (3 тест).
- Яагаад: эзэмшигчийн хүсэлт "газрын зурагтай холбох, эхний ээлжинд Google Maps" (2026-12-19). Шийдвэр: `docs/decisions/0008-google-maps-display.md`.
- Шалгасан: sandbox дээр Playwright 22/22 (key-гүй горим). Жинхэнэ зургийг key тавьсны дараа эзэмшигчийн компьютер дээр шалгана.
- Rollback хийх арга: энэ commit-ийг revert; migration байхгүй.

### 2026-12-19 — Claude-ийн system prompt: байхгүй мэдээлэл рүү заахгүй

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн: `apps/api/src/modules/chat/assistant.ts` SYSTEM-д дүрэм нэмсэн: ажиллах цаг, утас, цэс, үнэ манай өгөгдөлд байхгүй, хаяг null бол дурдахгүй.
- Яагаад: эзэмшигчийн компьютер дээр Claude холбож шалгахад (2026-12-19) кофе шопын хариултад "картаас хаяг, цагийн мэдээллийг хараарай" гэсэн боловч OSM газруудын хаяг хоосон, цагийн мэдээлэл огт хадгалдаггүй.
- Шалгасан: typecheck; Claude-ийн хариултыг E2E-д шалгадаггүй (CI-д API түлхүүргүй).
- Rollback хийх арга: энэ commit-ийг revert.

### 2026-12-19 — 2-р шат: community, chat, review, шинэ дизайн

- Хэн: Claude Code
- Commit / PR: branch `claude/project-thread-huwo5p`, PR #1
- Юу өөрчлөгдсөн:
  - Бүртгэл: нууц үгийг 2 удаа оруулна (таарахгүй бол илгээхгүй), нууц үгийн талбарт харуулах/нуух товч.
  - API: migration `002_places_reviews.sql` (schema `places`, `reviews`; consent_log), `GET /places`, `GET /places/:id`, `GET /community/feed` (нэвтрэлтгүй), `POST /reviews` (нэвтрэлт + `consent: true` заавал, хараал шүүнэ, нэг газарт нэг review), `POST /reviews/:id/vote`, `POST /chat` (NDJSON урсгал).
  - Chat: Gate (урт, хараал, мэндчилгээ/баярлалаа/тусламж, утгагүй текст) → дүрэм (ангиллын түлхүүр үг + ойрын газрын хайлт) → Claude (`ANTHROPIC_API_KEY` байвал, `CLAUDE_MODEL` анхдагч `claude-haiku-5-5`, effort low, `search_places` tool). Хэрэглэгч тус бүр минутад 20, Claude өдөрт 100 хязгаар.
  - `apps/api/src/lexicon/`: кирилл/латиныг нэг skeleton болгож таних.
  - `scripts/import-osm.ts`: Overpass-аас УБ-ын газруудыг татна.
  - Web: шинэ дизайн (градиент hero, ангиллын tile, доод навигаци, карт), community нүүр (нэвтрэлтгүй), `/chat`, `/places/[id]`, `/me`, review цонх (од, сэтгэгдэл, нэргүй, хадгалах анхааруулга + зөвшөөрөл). Фонт `@fontsource-variable` (self-host).
  - `E2E_SEED` env (зөвхөн тест), CI-д асаасан. `*.tsbuildinfo`-г git-ээс хассан.
- Яагаад: эзэмшигчийн хүсэлт (2026-12-19): нууц үг 2 удаа + харуулах, chat ажилладаг болгох, нэвтрэхгүйгээр community үзэх, дизайныг илүү өвөрмөц болгох. Шийдвэрүүд: `docs/decisions/0007-chat-module-ndjson.md`.
- Шалгасан: sandbox дээр docker compose 6 service healthy, Playwright 19/19 тэнцсэн.
- Rollback хийх арга: энэ commit-ийг revert. Migration 002 нь шинэ schema л нэмдэг; буцаах бол `DROP SCHEMA places CASCADE; DROP SCHEMA reviews CASCADE; DELETE FROM public.schema_migrations WHERE name LIKE '002%';` (ROLLBACKS.md-д бичнэ).

### 2026-12-19 — Local портуудыг зөвхөн 127.0.0.1-д нээх

- Хэн: Claude Code
- Commit / PR: PR #1
- Юу өөрчлөгдсөн: `docker-compose.yml` 8080, 8025 портыг `127.0.0.1`-д холбосон.
- Яагаад: Эзэмшигчийн Windows дээр ажиллуулахад портууд бүх сүлжээнд нээлттэй байсан, firewall зөвшөөрвөл нэг сүлжээний бусад төхөөрөмжөөс апп болон Mailpit (OTP код) нээгдэх эрсдэлтэй.
- Шалгасан: эзэмшигчийн компьютер дээр (commit b382e79) 6 service healthy, E2E 12/12; CI ногоон.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — 1-р шат: бүртгэл, email OTP, нэвтрэлт, token, E2E

- Хэн: Claude Code (margad orhon-ий хүсэлтээр)
- Commit / PR: PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: pnpm monorepo (`apps/api`, `apps/web`, `e2e`), `docker-compose.yml` (Traefik, PostgreSQL 17, Redis 7, Mailpit), GitHub Actions CI (typecheck + E2E).
- Яагаад: Эзэмшигч эхний шатыг хийж local дээр ажиллуулж үзүүлэхийг хүссэн. 0001–0006-ийн дагуу auth/users модулийг `api` deployable дотор хийсэн.
- Шалгасан: `pnpm typecheck` амжилттай; `docker compose up --build -d --wait` бүх 6 container healthy; Playwright 12/12 test амжилттай (UI урсгал, refresh rotation, дахин ашиглалт илрүүлэх, CSRF, OTP түгжээ, validation, logout, JWKS, security header).
- Мэдэгдэж буй хязгаар: SMS OTP хараахан байхгүй (үйлчилгээ сонгоогүй). Local дээр JWT түлхүүр API эхлэх бүрт шинээр үүснэ (production-д `JWT_PRIVATE_KEY` заавал). Тестэд `RATE_LIMIT_AUTH_PER_MIN=200` хэрэгтэй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ; өгөгдлийн сан шинэ тул migration буцаах шаардлагагүй (`docker compose down -v`).

### 2026-12-19 — Хурд, cache, хамгаалалтын давхарга (0006)

- Хэн: Claude Code (margad orhon-ий шаардлагаар)
- Commit / PR: PR #1
- Юу өөрчлөгдсөн: `docs/decisions/0006-performance-cache-security.md` шинэ, `README.md`.
- Яагаад: Эзэмшигч хэт их өгөгдлөөр удаашрахаас зайлсхийх, cache, хурд, хамгаалалтыг сайжруулахыг хүссэн.
- Шалгасан: Код байхгүй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — Battle ба зүйлсийн ерөнхий загвар (0005)

- Хэн: Claude Code (margad orhon-ий санаагаар)
- Commit / PR: PR #1
- Юу өөрчлөгдсөн: `docs/decisions/0005-battle-and-generic-items.md` шинэ, `README.md`.
- Яагаад: Эзэмшигч хэрэглэгчээс өгөгдөл цуглуулахад хоёрын аль нь тэмцээн хэрэгтэй гэсэн. Кино зэрэг шинэ төрөл нэмэгдэх тул review-ийн зорилтыг ерөнхий `item` болгосон.
- Шалгасан: Код байхгүй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — Бүтээгдэхүүний review, газрын шууд мэдээлэл, "амар байх" дүрэм (0004)

- Хэн: Claude Code (margad orhon-ий шаардлагаар)
- Commit / PR: PR #1
- Юу өөрчлөгдсөн: `docs/decisions/0004-daily-use-products-live-status.md` шинэ, `README.md`.
- Яагаад: Эзэмшигч өдөр тутмын хэрэглээ болгох зорилготой, эхний дүрэм нь хэрэглэгчид маш амар байх. Бензин хаанаас авах, очер их эсэх, гоо сайхны барааны review гэх мэт асуултад хариулах.
- Шалгасан: Код байхгүй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — Нэрээ нууцалж review үлдээх сонголт

- Хэн: Claude Code (margad orhon-ий шаардлагаар)
- Commit / PR: PR #1
- Юу өөрчлөгдсөн: `docs/decisions/0003-microfrontend-chat-gate-otp.md`, `README.md`
- Яагаад: Эзэмшигч хэрэглэгч review-гээ нэртэй эсвэл нууцлалтайгаар үлдээж болдог байхыг хүссэн.
- Шалгасан: Код байхгүй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — Micro front-end, chat Gate, OTP, өгөгдөл хадгалалт (0003)

- Хэн: Claude Code (margad orhon-ий шаардлагаар)
- Commit / PR: PR #1
- Юу өөрчлөгдсөн: `docs/decisions/0003-microfrontend-chat-gate-otp.md` шинэ, `README.md`.
- Яагаад: Эзэмшигч dynamic FE, micro front-end, хараалын үг блоклох, утгагүй chat-д token зарцуулахгүй хариулах, үгийн сан, OTP баталгаажуулалт, өгөгдлөө өөрсдөө хадгалахыг шаардсан. Figma mockup-ыг тусдаа ажлаар хийнэ.
- Шалгасан: Код байхгүй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — Эзэмшигчийн шийдвэрүүдийг бүртгэсэн (0002)

- Хэн: Claude Code (margad orhon-ий хариултаар)
- Commit / PR: PR #1
- Юу өөрчлөгдсөн: `docs/decisions/0002-team-and-stack-decisions.md` шинэ, `0001`, `README.md` шинэчилсэн.
- Яагаад: 2 хүний баг, TypeScript, Claude API, OSM + Google, УБ, зөвхөн web гэж шийдсэн. 2 хүнд 7 service ажиллуулах хэт хүнд тул 3 deployable болгосон. Хуулийн судалгааны дагуу chat-ыг 90 биш 7 хоног хадгална.
- Шалгасан: Код байхгүй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — Үндсэн урсгал, чанар, нууцлалын шаардлага нэмсэн

- Хэн: Claude Code (margad orhon-ий шаардлагаар)
- Commit / PR: PR #1
- Юу өөрчлөгдсөн: `README.md`, `AGENTS.md`, `docs/decisions/0001-architecture-v0.1.md`
- Яагаад: Эзэмшигч login → chat → санал болголт → review асуух → хадгалах урсгал, login/chat-ын нууцлал, review хадгалахыг анхааруулах, bot хурдан, mobile-friendly web, 300 зэрэг хэрэглэгч, орчин үеийн FE-г шаардсан. Хуулийн судалгаа, maps өгөгдөл авах аргыг тусдаа судална.
- Шалгасан: Код байхгүй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — Chatbot-ын байршилд суурилсан санал болголт нэмсэн

- Хэн: Claude Code (margad orhon-ий жишээгээр)
- Commit / PR: PR #1
- Юу өөрчлөгдсөн: `README.md`, `docs/decisions/0001-architecture-v0.1.md`
- Яагаад: Эзэмшигчийн жишээ: "надад ойр өндөр review-тэй хоолны газар өг" гэхэд chatbot санал болгоно. Үүнд LLM + Place service-ийн байршлын хайлт хэрэгтэй.
- Шалгасан: Код байхгүй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — Гол санааг Reddit шиг community болгож тодруулсан

- Хэн: Claude Code (margad orhon-ий тодруулгаар)
- Commit / PR: PR #1, branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `README.md`, `docs/decisions/0001-architecture-v0.1.md`
- Яагаад: Эзэмшигч төслийн гол санаа нь Монголчуудад зориулсан Reddit шиг, газруудын мэдээллийг амар, хурдан авах платформ гэж тодруулсан. Upvote, сэтгэгдэл, feed нэмэгдсэн.
- Шалгасан: Код байхгүй.
- Rollback хийх арга: энэ commit-ийг revert хийнэ.

### 2026-12-19 — Repo-ийн бүртгэлийн бүтэц ба README

- Хэн: Claude Code (margad orhon-ий хүсэлтээр)
- Commit / PR: branch `claude/project-thread-huwo5p`
- Юу өөрчлөгдсөн: `README.md`, `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`, `docs/log/*`, `docs/decisions/*` нэмсэн.
- Яагаад: Ямар ч AI эсвэл хүн repo-д орж ирээд update, rollback, алдааны шалтгааныг ойлгож, үргэлжлүүлэн бичдэг байх шаардлагатай. Хөгжүүлэлт эхлэхээс өмнө тогтоосон.
- Шалгасан: Код байхгүй, тест шаардлагагүй.
- Rollback хийх арга: PR-ийг revert хийнэ.
