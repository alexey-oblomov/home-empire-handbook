# Full Canon Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Наполнить `#/final` всем каноном (234 страницы) и дорисовать обложки 11 томов, сохранив срезовый режим 20 прототипов и все прежние проверки.

**Architecture:** Отдельный генератор `scripts/build-full-data.mjs` пишет `src/data/canon-full.json`; отдельный модуль `src/domain/full-model.ts` даёт типизированный доступ. Старый срез и его генератор не трогаются. `parseRoute` проверяет `#/final/...` по полному набору id. UI‑часть (навигация по подгруппам, hero-арт, рендер кода) подключается после готовности данных. Иллюстрации генерируются в вольт и затем копируются в `public/art`.

**Tech Stack:** pnpm 11, TypeScript 7 (шесть строгих флагов), React 18, Vite 6, Vitest 5, jsdom, Testing Library, oxlint type-aware, Node ESM.

**Spec:** `docs/plans/2026-12-27-full-canon-design.md`

## Global Constraints

- Не менять `src/data/canon-sample.json`, `scripts/build-data.mjs`, 20 прототипов и их CSS/тесты.
- Не менять канон в вольте; читать только. Коммиты и push не делать.
- Новых runtime-зависимостей нет. Строгий TypeScript, type-aware oxlint, без suppression-директив.
- Все id прежних страниц сохраняются; полный канон — ровно 234 страницы по составу из спеки.
- `pnpm check` и `pnpm build` должны оставаться зелёными; все прежние 89 тестов — проходить.
- Видимый текст — по‑русски; технические имена — как в проекте.

## Review Focus

- Полнота: ни один из 234 источников не потерян и не продублирован; 39 протоколов и 52 процесса получены из правильных секций, `00_Базовые_протоколы.md` расщеплён на 10 карточек.
- Совместимость: старые id из среза (`sec31`, `role-house-manager`, `protocol-fire`, `process-kitchen-prep`) разрешаются в полном каноне; закладки не ломаются.
- Содержимое: нет `truncated`, нет обрезки секций/таблиц/списков; код-блоки сохранены; повторного H1 нет.
- Маршрут: `#/final/<новый id>` валиден, неизвестный id даёт null, битый процент не роняет приложение; `#/p/...` не изменился.
- Навигация будущего UI: данные дают достаточные `group`/`subgroup`/`parentId`/`tome` для томов, подгрупп справочников и доменов процессов.

---

### Task 1: Генератор полного канона и типы

**Files:**
- Create: `scripts/build-full-data.mjs`
- Create: `src/domain/full-model.ts`
- Modify: `src/domain/model.ts`
- Modify: `src/domain/navigation.ts`
- Modify: `src/components/shared.tsx`
- Modify: `package.json`
- Test: `tests/full-data.test.ts`, `tests/domain.test.ts`

**Interfaces:**
- Produces: `src/data/canon-full.json` (234 страницы; поля `pages`, `sample`/сводные счётчики, `art` можно оставить пустым или с текущим артом).
- Produces: `FULL`, `FULL_PAGES`, `FULL_PAGE_BY_ID`, `FULL_ALL_PAGE_IDS`, `getFullPage(id)`, `mustGetFullPage(id)` в `src/domain/full-model.ts`.
- Produces: `PageKind` + `'succession' | 'reference' | 'process-model'`; `PageKinds`/`KIND_LABELS` для них; `CodeBlock` в `ContentBlock`; `Page.tome?: number | null`.
- Produces: `parseRoute('#/final/<id>')` валидирует id по `FULL_PAGE_BY_ID`; `#/final/...` с неизвестным id → `pageId: null`.
- `package.json`: `build:full` (запись данных), `check:full` (сверка без записи); `check` включает `check:full`. `check:full` не должен требовать новых изображений.
- `DocBody`/`BlockView` рендерят `code` как `<pre className="doc-code"><code>…</code></pre>`; подпись «фрагмент для прототипа» — только если `page.excerpt`.

**Генератор — решения:**
- 234 страницы: обзор 1; тома 57 (16 корней + 41 подтом); роли 56; протоколы 39 (10 из базового файла + 29 файлов); сценарии 8; преемственность 12; справка 4; модель процессов 5; карточки процессов 52.
- Для протоколов использовать `Helpers/Протоколы/_index.json`; для каждого entry — его файл, H1/заголовок секции; для `00_Базовые_протоколы.md` делить по `## <title>` из индекса. Сохранять все остальные разделы.
- Для процессов использовать `Процессы/_index.json`; 52 карточки — секции `## <title>` в указанном файле; 5 документов модели — файлы `00_Модель.md`…`04_Находки.md`. Секции процессов не должны включать заголовок `##` в тело.
- Полный текст без лимитов; код-блоки сохранять; frontmatter/H1/комментарии убирать; Obsidian-вставки оставлять видимым текстом. Парсер не должен считать строки внутри ``` за заголовки/таблицы.
- Идентификаторы: сохранить прежние; новые — по правилам спеки. Для двух процессов-образцов использовать `process-kitchen-prep`/`process-breakfast`; остальные — `process-<id-с-дефисами>`. Сценарий атаки — `scenario-attack`; остальные — читаемые `scenario-*`.
- `tome`: заполнять из индекса/фронтматтера для ролей/протоколов, для томов/подтомов — номер тома; иначе `null`.
- `excerpt: false` у всех полных страниц. `order` — стабильный: обзор 0, тома 1–16, подтома по коду, справка по подгруппам и файлам, процессы по доменам/файлам.
- `build-full-data.mjs` не копирует изображения и не требует их наличия. Он читает только вольт и пишет JSON в приложение.

- [ ] **Step 1: Write failing tests** in `tests/full-data.test.ts` и добавь маршрутные тесты в `tests/domain.test.ts`: ровно 234 страницы и счётчики по группам/видам; 16 томов; 41 подтом; 56 ролей; 39 протоколов; 8 сценариев; 12 преемственностей; 4 справки; 5 моделей процессов; 52 карточки процессов; все id образцов есть; все названия из индексов процессов/протоколов представлены; нет `excerpt: true`, нет `truncated: true`; есть `code`-блоки; примеры (`vol03`, `sec31`, `role-house-manager`, `protocol-fire`, `process-kitchen-prep`) имеют ожидаемые group/kind; `parseRoute('#/final/<новый id>')` даёт страницу; `#/final/нет-страницы` → null.
- [ ] **Step 2: Run failing tests** (`cmd /c pnpm test -- tests/full-data.test.ts tests/domain.test.ts`); убедиться, что новых данных/типов ещё нет.
- [ ] **Step 3: Implement generator + `full-model.ts` + type/renderer changes + route validation + scripts.** Сгенерировать `canon-full.json`; проверить `pnpm check:full`.
- [ ] **Step 4: Run checks** `cmd /c pnpm check` и `cmd /c pnpm build`; все 89 прежних + новые тесты зелёные. Если меняется число тестов — зафиксировать в отчёте.

### Task 2: UI итоговой сборки на полном каноне

**Files:**
- Modify: `src/final/FinalCandidate.tsx`, `src/final/AtlasBlock.tsx`, `src/final/hero-art.ts` (или заменить на `full-hero-art.ts`)
- Create: `src/final/FullNavTree.tsx`
- Modify: `src/app.tsx`, `src/styles/final.css`
- Test: `tests/final-candidate.test.tsx`, `tests/app.test.tsx`, новые тесты навигации.

**Interfaces:**
- `FinalLab`/`FinalCandidate` получают страницы и закладки полного канона; сохранённые страницы из среза разрешаются в полном каноне.
- `App`: `#/final` использует `FULL`, `#/p/...` и галерея — `SAMPLE`; `useBookmarks` валидирует объединённый набор id.
- Sidebar: полное дерево с подгруппами справочников и процессов, активные ветки открыты, остальные сворачиваемы.
- Hero-арт: карта том/подгруппа → asset; новые V-02…V-16, существующие H/T/R; фолбэк сохраняется.
- `DocBody`/стили: код-блоки читаемы, `excerpt`-пометка скрыта у полного канона.
- `AtlasBlock` использует 16 томов полного канона.
- Все ссылки внутренних компонентов — `#/final/...`.

- [ ] **Step 1: Write failing UI tests** for full page loading, new nav subgroups, code block rendering, hero art mapping, sample-ID bookmark compatibility.
- [ ] **Step 2: Run failing tests.**
- [ ] **Step 3: Implement UI integration.**
- [ ] **Step 4: Run `pnpm check` and `pnpm build`.**

### Task 3: Иллюстрации Nano Banana и встраивание ассетов

**Files:** `assets/Концепт-арты/V-*.png`, `assets/Концепт-арты/_generation.json`, `docs/ВИЗУАЛ_ПРОМПТЫ.md`, README проекта, `public/art/*`, UI art map.

- [ ] **Step 1: Read brief and canon; prepare 11 English prompts** in the existing style, 16:9, no text/labels/logos/watermarks/faces.
- [ ] **Step 2: Generate each scene with Nano Banana**, inspect every result, fix local defects with a reference edit; keep all versions.
- [ ] **Step 3: Record selected frames** in the manifest, visual doc, and README image catalog.
- [ ] **Step 4: Copy needed assets to `public/art`** and update UI art mapping; rerun generator/check.

### Task 4: Финальная приёмка

- [ ] **Step 1: Run** `pnpm check`, `pnpm build`, `node tools/check-all.mjs`, `node tools/check.mjs --verbose`.
- [ ] **Step 2: Browser QA** 1440×900 and 390×844: `#/final/overview`, `#/final/sec31`, full volume/subdoc, role, protocol, process, new image headers, tabs, atlas, code blocks; no horizontal overflow/console errors.
- [ ] **Step 3: Update** app README/technical/CHANGELOG, project docs, screenshots; record entry in `docs/СДЕЛАНО.md`.
