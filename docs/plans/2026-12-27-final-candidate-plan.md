# Final Candidate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Добавить в «Хэндбук» маршрут `#/final` с гибридной сборкой выбранных элементов, не меняя 20 прототипов и данные канона.

**Architecture:** Новый доменный маршрут `final` и публичный `finalHref`; общие компоненты получают необязательный построитель ссылок, чтобы работать и в `#/p/…`, и в `#/final/…`. Отдельный слой `src/final/` собирает сайдбар, hero, вкладки, поля, статью и атлас; стили — в `src/styles/final.css`. `src/app.tsx` добавляет маршрут, галерейный блок и лабораторную панель. Канон и срез данных не меняются.

**Tech Stack:** pnpm 11, TypeScript 7 (шесть строгих флагов), React 18, Vite 6, Vitest 5, jsdom, Testing Library, oxlint type-aware.

**Spec:** `docs/plans/2026-12-27-final-candidate-design.md`

## Global Constraints

- Стек и версии не менять; новых зависимостей не добавлять.
- Работать только в `F:/_Projects/_PET/02_home-empire/Apps/Хэндбук`; коммиты и push не делать.
- Не менять `src/data/canon-sample.json`, `scripts/build-data.mjs`, 20 прототипов и их CSS.
- Все поверхности ночные; новые ссылки маршрута `#/final` — только `#/final/…`; старые `#/p/…` работают как раньше.
- Проверка после изменений: `cmd /c pnpm check` в папке приложения. Для визуальной приёмки — браузер 1440×900 и 390×844.
- Обязательные зоны: `sidebar`, `content`, `breadcrumbs`, `quick-links`, `bookmarks`.
- Комментарии и видимый текст — по-русски; технические имена — как в проекте.
- Не использовать `sandbox_permissions` и не запрашивать подтверждения.

## Review Focus

- Вкладки: текущая страница не закреплена, закрытие закреплённой вкладки не должно навигировать; вкладка и кнопка закрытия — соседние интерактивные элементы, не вложенные друг в друга.
- Hero: у страниц сцены нет арта — не должно быть битого `img`; подпись арта обязана содержать «не канон».
- Ссылки: ни одна ссылка внутри `FinalCandidate` не должна вести в `#/p/…`; неизвестный `pageId` в `#/final/…` ведёт на `sec31`.
- Атлас: есть только на `overview`, содержит 16 томов-ссылок, корректно сворачивается и не исчезает из DOM-логики тестов.
- Узкий экран: сайдбар и разворот не дают горизонтальной прокрутки; интерактивные элементы остаются доступны с клавиатуры.

---

### Task 1: Маршрут `#/final` и переопределение ссылок в общих компонентах

**Files:**
- Modify: `src/domain/navigation.ts`
- Modify: `src/components/shared.tsx`
- Test: `tests/domain.test.ts`

**Interfaces:**
- Produces: `type Route` — новый вариант `{ screen: 'final'; pageId: string | null }`.
- Produces: `finalHref(pageId?: string | null): string` → `#/final` или `#/final/<pageId>`.
- Produces: `hrefForPage?: (pageId: string) => string` у `BookmarkListProps`, `QuickLinksProps`, `NavTreeProps`, `BreadcrumbsProps`; при отсутствии используется прежний `pageHref(variantId, pageId)`.
- Existing `#/p/...` parsing and all existing link outputs remain unchanged.

- [ ] **Step 1: Write failing domain tests** in `tests/domain.test.ts`: `parseRoute('#/final')` → final with `pageId: null`; `#/final/sec31` → final with `sec31`; `#/final/нет-страницы` → final with `null`; `#/final/sec31/extra` → final with `sec31`; `finalHref('sec31')`; `routeHash` for final; round-trip hashes `#/final`, `#/final/sec31`.
- [ ] **Step 2: Run `cmd /c pnpm test -- tests/domain.test.ts`; confirm failure because `final`/`finalHref` do not exist.**
- [ ] **Step 3: Implement the route and link builder.** Extend the union and `parseRoute`/`routeHash`/`variantHref` pattern; add `finalHref`. In shared components use `hrefForPage?.(id) ?? pageHref(variantId, id)` consistently for breadcrumbs, bookmark links, quick links and navigation (including children).
- [ ] **Step 4: Run `cmd /c pnpm test -- tests/domain.test.ts`; confirm all domain tests pass.**

### Task 2: `FinalCandidate`, атлас, hero-арт и CSS

**Files:**
- Create: `src/final/hero-art.ts`
- Create: `src/final/AtlasBlock.tsx`
- Create: `src/final/FinalCandidate.tsx`
- Create: `src/styles/final.css`
- Test: `tests/final-candidate.test.tsx`

**Interfaces:**
- Produces: `heroArtFor(page: Page): ArtItem | null`. Для среза: `overview`/`vol04` → `SAMPLE.art['island']`; `vol03`, его подтома по `parentId`, а также `role-house-manager`, `protocol-fire`, `protocol-guest`, `process-kitchen-prep`, `process-breakfast` → `SAMPLE.art['residence']`; остальные → `null`.
- Produces: `AtlasBlock({ currentPageId, hrefForPage })`; берёт тома из `NAV_GROUPS` (`volumes`), показывает 16 ссылок, кнопка переключения с `aria-expanded`; по умолчанию раскрыт.
- Produces: `FinalCandidate({
  page, breadcrumbs, bookmarks, bookmarkedPages, onToggleBookmark, scope
}: {
  page: Page
  breadcrumbs: Crumb[]
  bookmarks: string[]
  bookmarkedPages: Page[]
  onToggleBookmark: (pageId: string) => void
  scope: string
})`.
- Produces: `FINAL_DEFAULT_PAGE_ID = 'sec31'` (экспорт из `FinalCandidate.tsx`).
- DOM: один `.final`; `aside[data-part="sidebar"]`, `main[data-part="content"]`; общие `Breadcrumbs`/`QuickLinks`/`BookmarkList` дают свои `data-part`; один `h1` — `page.heading`; все ссылки внутри сборки — `#/final/…`; кнопки закрытия вкладок — `type="button"` с понятным `aria-label`.
- CSS: поверхности и акценты из дизайн-брифа; серифные заголовки, sans-тело, mono-метки; hero с градиентом; липкие вкладки; адаптив ≤ 1000 px и ≤ 640 px; стили галерейного блока и лабораторной панели сборки — в этом же файле.

- [ ] **Step 1: Write failing tests** in `tests/final-candidate.test.tsx` (JSX render via Testing Library) for:
  - five zones on `sec31` and `overview`, one `h1`, all internal links start `#/final/`;
  - hero image `sec31` → `/art/h-02-residence.png`, `overview` → `/art/h-01-island.png`, `vol14` → нет `img`, подпись содержит «не канон»;
  - tabs: bookmarks `['role-house-manager','vol14']` + current unpinned `sec31` → три вкладки, активна текущая, у закреплённых есть кнопка закрытия, у текущей незакреплённой — нет; клик закрытия вызывает `onToggleBookmark` и не меняет `window.location.hash`; пустые закладки дают одну текущую вкладку;
  - empty-state избранного в сайдбаре;
  - atlas: на `overview` 16 ссылок-томов, переключатель меняет `aria-expanded`, после сворачивания ссылки скрыты; на `sec31` блока нет;
  - клик по звезде вызывает `onToggleBookmark` с id страницы.
- [ ] **Step 2: Run `cmd /c pnpm test -- tests/final-candidate.test.tsx`; confirm failure.**
- [ ] **Step 3: Implement `hero-art.ts`, `AtlasBlock.tsx`, `FinalCandidate.tsx`, then `src/styles/final.css`.** Использовать `Breadcrumbs`, `BookmarkList`, `QuickLinks`, `NavTree` с `variantId="final"` и `hrefForPage={finalHref}`; `PageMeta`, `LocalToc` и `DocBody` — с общим `scope`. Вкладки: pinned в порядке массива, текущая в конец, если не pinned; активная получает `aria-current="page"`. Для вкладок использовать `<nav aria-label="Закреплённые страницы">` и `<button aria-label="Снять с закрепления «…»">`.
- [ ] **Step 4: Run `cmd /c pnpm test -- tests/final-candidate.test.tsx`; confirm pass.**

### Task 3: Интеграция в приложение и вход из галереи

**Files:**
- Modify: `src/app.tsx`
- Modify: `src/main.tsx`
- Test: `tests/app.test.tsx`

**Interfaces:**
- Потребляет `FinalCandidate`, `FINAL_DEFAULT_PAGE_ID`, `finalHref`, `Route` final.
- `FinalLab({ pageId, bookmarks, onToggleBookmark })` — лабораторная оболочка с `.lab`/`.labbar`; страница `getPage(pageId) ?? mustGetPage(FINAL_DEFAULT_PAGE_ID)`; title `<page.navTitle> · Итоговая сборка · Хэндбук`.
- `App` при `route.screen === 'final'` рендерит `FinalLab`; при `gallery` — галерею; при `prototype` — прежнюю логику и прежнюю обработку неизвестного варианта.
- Галерея: блок `.final-banner` до фильтров, ссылки на `#/final/overview` и `#/final/sec31`; количество `.gallery-card` остаётся 20.
- Лабораторная панель прототипов: ссылка «Сборка» на `#/final/<текущая страница или preview>`. Панель сборки: «Все варианты», бейдж, название, ссылки «Обзор и атлас»/«Чтение 3.1».
- `src/main.tsx`: импорт `./styles/final.css` после `./styles/night.css`.

- [ ] **Step 1: Write failing app tests** in `tests/app.test.tsx`: при `/#/final` рендерится сборка с `h1` «Том 3.1. Резиденция»; при `/#/final/overview` виден атлас; неизвестная страница в `/#/final/нет-страницы` даёт `sec31`; галерея показывает ссылку на сборку; панель прототипа содержит ссылку «Сборка» с `#/final/…`; количество карточек остаётся 20.
- [ ] **Step 2: Run `cmd /c pnpm test -- tests/app.test.tsx`; confirm failure.**
- [ ] **Step 3: Implement app integration, gallery banner, labbar links and CSS import.** В `FinalLab` не добавлять в DOM лишний `h1`; использовать существующие классы `.lab`, `.labbar`, `.lab__stage`. Добавить галерейный блок так, чтобы существующие тесты по `.gallery-card` и фильтрам не менялись.
- [ ] **Step 4: Run `cmd /c pnpm test -- tests/app.test.tsx`; confirm pass. Then run `cmd /c pnpm check` and confirm lint, types, all tests and build pass.**

### Task 4: Визуальная приёмка, документация и полный прогон

Выполняет ведущий агент после Task 1–3. Проверить 1440×900: `#/final/sec31`, `#/final/overview`, галерея; 390×844 — сборка и галерея. Убедиться: нет светлых поверхностей, горизонтальной прокрутки и ошибок консоли; вкладки липкие, закрытие снимает закрепление, атлас сворачивается. Обновить `README.md` приложения, `docs/technical.md`, `CHANGELOG.md`, документацию проекта (`docs/СДЕЛАНО.md`, `docs/АГЕНТ.md`, корневой `README.md`, `Apps/README.md`) и скриншоты. Полный прогон: `node tools/check-all.mjs`.
