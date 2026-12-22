# 0020 — Кодын стандарт: Biome, модулийн бүтэц

- Огноо: 2026-12-22
- Төлөв: Санал (PR нэгтгэгдвэл батлагдсан)
- Хэн: Claude Code, эзэмшигчийн хүсэлтээр ("code-iig standard-iig saijruul, zambraagui haragdaj bn, code review-iig hii")

## Нөхцөл байдал

Linter, formatter байгаагүй тул мөрийн урт, import-ын дараалал файл бүрт өөр байв. `app.ts`, chat-ын route, web-ийн
chat хуудас (форматласны дараа 1169 мөр) олон үүргийг нэг файлд агуулж, ижил код (цэс, tab, зай бодох, localStorage) хэд хэдэн газар давтагдсан.

## Шийдвэр

- **Biome** нэг хэрэгслээр format + lint + import эрэмбэ (`biome.json`, мөр 120 тэмдэгт). CI-д `pnpm lint` заавал ногоон.
- Файл нэг үүрэгтэй. API: `app.ts` зөвхөн угсарна; route нь хүсэлт/хариу, логик нь тусдаа модульд
  (`modules/chat/{search,emergency,limits,answer}.ts`). Web: хуудас нь угсарна, төлөв нь `lib/chat/use-*.ts`, харагдац нь `components/chat/`.
- Олон хүснэгтийн бичилтийг `db.ts`-ийн `withTransaction`-аар хийнэ.
- Browser-ийн хадгалалтад зөвхөн `lib/storage.ts`-ээр хандана.
- API ба web-д хоёуланд нь хуулбартай дүрмүүд (яаралтай тусламж, skeleton, ангилал) `apps/api/test/shared-rules.test.ts`-ээр тулгагдана.
- Lint дүрмийг алгасах бол `biome-ignore`-д шалтгааныг бичнэ. Бүхэлд нь унтраасан: `noNonNullAssertion` (`rows[0]!` хэв маяг),
  `useSemanticElements` (товч хэлбэрийн radio, aria-тай).

## Авч үзсэн хувилбарууд

- ESLint + Prettier: хоёр хэрэгсэл, олон plugin; TypeScript 7-той plugin-уудын нийцлээс хамаарна. Biome TypeScript-ийн хувилбараас хамаардаггүй.
- Хуваалцсан package (`packages/shared`): API/web-ийн давхардлыг бүрэн арилгана, гэхдээ Docker build-ийг өөрчилнө. Одоогоор тест тулгана; дүрэм олшровол package болгоно.

## Үр дагавар

- Format-ын commit (`9e42792`) бараг бүх файлд хүрсэн. `git blame`-д алгасах: `git config blame.ignoreRevsFile .git-blame-ignore-revs`.
- Нээлттэй branch-ууд форматаас болж зөрчилдөнө. PR #4 дээр туршсан арга (зөрчил 5 файлд, жижиг болсон):

  ```bash
  git merge 416f135                                    # format-ын өмнөх төлөв хүртэл
  git merge -s ours --no-commit 9e42792                # форматыг өөрийн код дээр ажиллуулах тул агуулгыг нь авахгүй
  git checkout 9e42792 -- biome.json package.json pnpm-lock.yaml && pnpm install
  pnpm exec biome check --write --linter-enabled=false . && git add -A && git commit
  git merge claude/project-thread-bxpsiv               # эсвэл энэ PR нэгтгэгдсэн branch
  ```
