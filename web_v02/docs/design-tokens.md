# Дизайн-токени кольорів

Джерело правди — [`src/assets/tokens.css`](../src/assets/tokens.css).
Цей документ описує токени та містить **таблицю відповідності для майбутньої темної (або іншої) теми**.

> **Темна тема не реалізована.** У збірці немає перемикача тем і немає CSS-правил темної теми.
> Колонка «Dark» нижче — це пропозиція значень, щоб тему можна було швидко підключити пізніше.

---

## 1. Як влаштовано

| Рівень | Що це | Хто використовує |
|---|---|---|
| **Палітра** | «Сирі» кольори: стандартна палітра Tailwind (`gray-500`, `teal-600`…) + власні (`ios-label`, `glass-border`…) | Лише сам `tokens.css` |
| **Семантика** | Роль кольору: `surface`, `text-muted`, `border`, `danger`… | Компоненти |
| **Акцент розділу** | `accent*` — підміняється атрибутом `data-section` | Компоненти |

Кожна змінна `--color-<name>` стає класом Tailwind 4: `bg-<name>`, `text-<name>`, `border-<name>`, `ring-<name>`, з модифікатором прозорості `bg-<name>/10`.

```html
<!-- ❌ було -->
<button class="bg-teal-600 hover:bg-teal-700 text-white">
<!-- ✅ стало -->
<button class="bg-accent hover:bg-accent-hover text-on-solid">
```

### Правила

1. У компонентах — **лише семантичні та акцентні токени**. Класи палітри (`bg-teal-600`) і hex (`bg-[#1C1C1E]`) у сторінках не використовуємо.
2. Компонент **не знає кольору свого розділу** — лише `accent`. Колір обирає `data-section`, який ставить `InfoView`.
3. Стан (редагування, вибраний рядок, активна вкладка) показуємо відтінком свого акценту (`accent-soft`, `accent-border`), а не новим кольором.
4. Небезпечні дії — завжди `danger`, незалежно від розділу.
5. **Похідні змінні обчислюються там, де оголошені.** `--x: var(--color-accent)` у `@theme` зафіксує teal з `:root`. Тому для кожного розділу (і в майбутньому — для кожної теми) перевизначаємо весь набір змінних, а не одну.

---

## 2. Акценти розділів

| Розділ | `data-section` | Акцент | Де видно |
|---|---|---|---|
| Зупинки | `stops` | teal | CTA, активна вкладка навігації |
| Користувачі | `users` | teal | CTA, рамка форми редагування, вибраний рядок |
| Маршрути | `routes` | slate | CTA «Створити маршрут» |
| Режими роботи | `wmode` | amber | CTA «Додати режим» |

| Токен | Призначення |
|---|---|
| `accent` | CTA-кнопка, активний елемент |
| `accent-hover` | hover CTA |
| `accent-soft` | фон вибраного рядка, плитка іконки, активна вкладка |
| `accent-border` | рамка форми редагування |
| `accent-strong` | рамка активної вкладки навігації, фокус поля |
| `accent-text` | текст, іконки й посилання в кольорі акценту на світлому фоні |

---

## 3. Таблиця відповідності Light → Dark

Значення — класи палітри Tailwind 4, якщо не вказано інше.

### 3.1. Поверхні

| Токен | Light | Dark (пропозиція) | Примітка |
|---|---|---|---|
| `page` | `gray-50` | `gray-950` | фон сторінки |
| `surface` | `white` | `gray-900` | картки, форми, модалки; `bg-surface/55` — «скло» |
| `surface-subtle` | `gray-50` | `gray-900` (+ `white / 3%`) | шапка картки, підкладка списку |
| `surface-muted` | `slate-50` | `gray-800` | поля вводу |
| `surface-hover` | `gray-100` | `gray-800` | hover рядка / кнопки-іконки |
| `surface-pressed` | `gray-200` | `gray-700` | hover на «склі», активна підкладка |
| `overlay` | `black / 40%` | `black / 60%` | затемнення під модалкою |

### 3.2. Текст

| Токен | Light | Dark (пропозиція) | Примітка |
|---|---|---|---|
| `text` | `gray-900` | `gray-50` | заголовки, основний |
| `text-strong` | `gray-800` | `gray-100` | імена, значення |
| `text-body` | `gray-700` | `gray-200` | звичайний текст, кнопки |
| `text-secondary` | `gray-600` | `gray-300` | |
| `text-muted` | `gray-500` | `gray-400` | підзаголовки, підказки |
| `text-subtle` | `gray-400` | `gray-500` | плейсхолдери, неактивні іконки |
| `text-disabled` | `gray-300` | `gray-600` | |
| `on-solid` | `white` | `white` | текст на заливці (акцент, danger, success). ⚠️ для amber у темній темі — `gray-950` (див. 3.6) |

### 3.3. Рамки та фокус

| Токен | Light | Dark (пропозиція) | Примітка |
|---|---|---|---|
| `border` | `gray-200` | `gray-800` | картки, лінія під шапкою |
| `border-strong` | `gray-300` | `gray-700` | поля вводу, вторинні кнопки |
| `border-subtle` | `gray-100` | `white / 5%` | розділювачі всередині картки |
| `focus-ring` | `teal-600` | `teal-400` | `:focus-visible` |

### 3.4. Стани

| Токен | Light | Dark (пропозиція) |
|---|---|---|
| `danger` | `red-600` | `red-500` |
| `danger-hover` | `red-700` | `red-400` |
| `danger-soft` | `red-50` | `red-950` |
| `danger-border` | `red-200` | `red-900` |
| `danger-strong` | `red-400` | `red-500` |
| `danger-text` | `red-700` | `red-300` |
| `success` | `green-600` | `green-500` |
| `success-soft` | `green-50` | `green-950` |
| `success-border` | `green-200` | `green-900` |
| `success-strong` | `green-400` | `green-500` |
| `success-text` | `green-700` | `green-300` |
| `warning` | `amber-500` | `amber-400` |
| `warning-soft` | `amber-50` | `amber-950` |
| `warning-border` | `amber-200` | `amber-900` |
| `warning-text` | `amber-800` | `amber-300` |
| `info` | `blue-600` | `blue-500` |
| `info-soft` | `blue-50` | `blue-950` |
| `info-border` | `blue-200` | `blue-900` |
| `info-strong` | `blue-400` | `blue-500` |
| `info-text` | `blue-700` | `blue-300` |

### 3.5. Бейджі ролей

| Токен | Light | Dark (пропозиція) |
|---|---|---|
| `role-admin-bg` | `slate-100` | `slate-800` |
| `role-admin-text` | `slate-700` | `slate-200` |
| `role-admin-border` | `slate-300` | `slate-600` |
| `role-dispatcher-bg` | `teal-50` | `teal-950` |
| `role-dispatcher-text` | `teal-800` | `teal-200` |
| `role-dispatcher-border` | `teal-200` | `teal-800` |
| `role-other-bg` | `gray-50` | `gray-800` |
| `role-other-text` | `gray-700` | `gray-200` |
| `role-other-border` | `gray-200` | `gray-700` |

### 3.6. Акценти розділів

| Розділ | Токен | Light | Dark (пропозиція) |
|---|---|---|---|
| **teal** (stops, users) | `accent` | `teal-600` | `teal-500` |
| | `accent-hover` | `teal-700` | `teal-400` |
| | `accent-soft` | `teal-50` | `teal-950` |
| | `accent-border` | `teal-300` | `teal-800` |
| | `accent-strong` | `teal-400` | `teal-600` |
| | `accent-text` | `teal-700` | `teal-300` |
| **slate** (routes) | `accent` | `slate-700` | `slate-500` |
| | `accent-hover` | `slate-800` | `slate-400` |
| | `accent-soft` | `slate-50` | `slate-800` |
| | `accent-border` | `slate-300` | `slate-600` |
| | `accent-strong` | `slate-400` | `slate-500` |
| | `accent-text` | `slate-700` | `slate-300` |
| **amber** (wmode) | `accent` | `amber-600` | `amber-500` |
| | `accent-hover` | `amber-700` | `amber-400` |
| | `accent-soft` | `amber-50` | `amber-950` |
| | `accent-border` | `amber-300` | `amber-800` |
| | `accent-strong` | `amber-400` | `amber-600` |
| | `accent-text` | `amber-700` | `amber-300` |
| | `on-solid` (лише на кнопці акценту) | `white` | `gray-950` — білий на `amber-500` нечитабельний |

> `slate-700` у темній темі зливається з фоном `gray-900`, тому акцент Маршрутів світлішає до `slate-500` (білий текст на ньому — контраст ≈ 4.8:1).

### 3.7. «Скло» навігації

| Токен | Light | Dark (пропозиція) |
|---|---|---|
| `glass-border` | `rgb(222 222 227)` | `white / 10%` |
| `glass-shadow` | `rgb(31 38 135 / 4%)` | `black / 40%` |
| `glass-highlight` | `white / 60%` | `white / 5%` |

Тіні «скла» — токени `--shadow-glass-sm`, `--shadow-glass`, `--shadow-glass-lg` (класи `shadow-glass*`), побудовані на `glass-shadow` / `glass-highlight`, тож у темній темі перевизначати треба лише кольори. Фон скла — `bg-surface/55`.

### 3.8. Категорії та карта (однакові на всіх сторінках)

| Токен | Light | Dark (пропозиція) | Де |
|---|---|---|---|
| `stop-normal` | `teal-500` | `teal-400` | тип зупинки: звичайна |
| `stop-end` | `amber-500` | `amber-400` | кінцева |
| `stop-depot` | `slate-500` | `slate-400` | депо |
| `route-status-active` | `green-500` | `green-400` | статус маршруту |
| `route-status-inactive` | `gray-400` | `gray-500` | |
| `route-status-draft` | `amber-500` | `amber-400` | «В розробці» |
| `transport-trolleybus` | `teal-500` | `teal-400` | вид транспорту |
| `transport-bus` | `orange-500` | `orange-400` | |
| `map-marker` | `black` | `white` | обвідка маркера зупинки на карті |

### 3.9. Що НЕ змінюється в темі

| Токени | Чому |
|---|---|
| `route-1` … `route-8`, `route-default` | Це **дані**: колір маршруту обирає користувач, він має бути однаковим у будь-якій темі |
| `ios-*`, `neutral-*`, `slate-ink`, `table-bg` | Палітра конструктора маршрутів. Перед темною темою конструктор треба перевести на семантичні токени (окрема задача) |

---

## 4. Як підключити темну тему пізніше

1. Створити `src/assets/tokens-dark.css` і підключити після `tokens.css`.
2. Перевизначити **всі** семантичні токени з таблиці 3 під селектором теми, а акценти — під комбінованим селектором (через правило 5 з розділу 1):

```css
[data-theme="dark"] {
  --color-page: var(--color-gray-950);
  --color-surface: var(--color-gray-900);
  /* … усі токени з 3.1–3.5, 3.7 … */
  --color-accent: var(--color-teal-500);      /* teal за замовчуванням */
  /* … */
}
[data-theme="dark"] [data-section="routes"] {
  --color-accent: var(--color-slate-500);
  /* … весь набір accent-* … */
}
```

3. Додати перемикач, що ставить `data-theme="dark"` на `<html>` (і, за бажанням, враховує `prefers-color-scheme`).
4. Перевірити контраст (WCAG AA ≥ 4.5:1 для тексту) на всіх сторінках.

## 5. Стан міграції

| Що | Стан |
|---|---|
| `tokens.css` створено | ✅ |
| `tokens.css` підключено в `main.css` | ✅ |
| Оболонка: InfoView (навігація, дії, «скло», аватар), PageHeader, PrimaryButton | ✅ |
| Сторінки: Користувачі, Маршрути, Режими роботи, Зупинки (карта) | ✅ |
| StopDetail, StopFormModal, *Stats, Welcome, Login | ⏳ окрема задача |
| Транспорт, Водії | ⏳ окрема задача |
| Конструктор маршрутів | ⏳ окрема задача |
| SymbolsView (каталог іконок), RouteDetailView (не підключений у роутері) | — не мігрується |

Колір маршруту за замовчуванням у `api/adapters/routeAdapter.js` (`#1D43EF`) — це значення даних, що зберігається в БД, тому лишається літералом (дублює `--color-route-default`).
