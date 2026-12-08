# Project structure

How the LendLoop code is organised and where new code goes. The backend (`convex/`) and the
automation (`n8n/`) are described in the README; this page is about the Next.js frontend in
`src/`.

## Overview

```
src/
  app/                      Next.js routes. Thin: each page renders one feature.
  features/                 One folder per screen, plus components shared between screens.
  layouts/                  Page chrome: site header, footer, dashboard shell.
  components/               Generic, reusable UI with no LendLoop data logic.
  guards/                   Components that decide whether children may render.
  providers/                App-wide React providers and the theme script.
  hooks/                    Shared hooks (use-*.ts).
  lib/                      Plain helpers (formatting, class names).
  constants/                Routes and other constants.
  interfaces/               Shared types, inferred from the Convex API.
  proxy.ts                  Clerk route protection for /dashboard.
```

Import with the aliases `@/...` (for `src/`) and `@convex/...` (for `convex/`).

## Routes (`src/app`)

Pages contain no logic. They import a feature and render it:

```tsx
import BrowseTools from "@/features/browse-tools";

const BrowsePage = () => <BrowseTools />;

export default BrowsePage;
```

| Route                 | Feature                      |
| --------------------- | ---------------------------- |
| `/`                   | `features/home`              |
| `/dashboard`          | `features/browse-tools`      |
| `/dashboard/listings` | `features/my-listings`       |
| `/dashboard/requests` | `features/my-requests`       |
| `/dashboard/incoming` | `features/incoming-requests` |
| `/dashboard/admin`    | `features/admin`             |

`app/layout.tsx` sets up Clerk, Convex, the theme script, header and footer.
`app/dashboard/layout.tsx` wraps every dashboard page in `DashboardShell`. Paths live in
`constants/routes.ts` (`ROUTES.MY_LISTINGS`, ...), never as string literals in components.

## Features (`src/features`)

A feature is everything one screen needs:

```
features/my-listings/
  index.tsx                 the screen (default export, "use client")
  use-my-listings.ts        state, Convex queries/mutations, event handlers
  my-listings.interface.ts  props and types used inside the feature
  my-listings.data.ts       static data (defaults, option lists)
  components/
    index.ts                barrel: export { default as ListingCard } from "./listing-card";
    listing-card/index.tsx
    tool-form-dialog/
      index.tsx
      use-tool-form.ts      a component may have its own hook
```

Rules of thumb:

- `index.tsx` renders, the `use-*.ts` hook thinks. Keeping Convex calls and handlers in the
  hook keeps the JSX readable.
- Optional files appear only when needed: `*.interface.ts`, `*.data.ts`, `*.utils.ts`.
- A component used by only one feature lives in that feature's `components/`.
- A component used by several features lives in `features/components/` (`LoanCard`,
  `LoanSections`, `AvailabilityBadge`).
- A component with no LendLoop data logic belongs in `src/components/`.

## Generic components (`src/components`)

One folder per component, `index.tsx` plus `<name>.interface.ts` when it has props:

```
components/badge/
  index.tsx
  badge.interface.ts        export interface IBadgeProps { tone?: TBadgeTone; children: ReactNode }
```

Available: `custom-button` (also exports `buttonClass` for links styled as buttons),
`badge`, `card`, `empty-state`, `error-text`, `loading`, `logo`, `modal` (native
`<dialog>`), `page-heading`, `theme-toggle`.

## Layouts, guards, providers

- `layouts/site-header`: logo, theme toggle, sign-in or user menu. Clerk's `<Show>` reads
  the request, so it sits inside `<Suspense>` (required with Next.js Cache Components).
- `layouts/dashboard-shell`: `ConvexAuthGuard`, then `UserSync` (creates the Convex user row
  once per session) and `DashboardNav` (tabs; Admin only for admins). Links are in
  `dashboard-shell.data.ts`.
- `guards/convex-auth-guard`: renders children only after Convex has accepted the Clerk
  token. A UX guard only: every Convex function checks access itself.
- `providers/convex-client-provider`: Convex client authenticated with Clerk.
- `providers/theme-script`: inline script that applies the saved or system theme before
  first paint, so there is no flash.

## Shared code

- `hooks/use-async-action.ts`: `{ busy, error, run }` for any mutation. `run` returns
  `true` on success and turns errors into user-safe messages.
- `hooks/use-theme.ts`: reads and toggles the `dark` class on `<html>` and saves the choice.
- `lib/format.ts`: dates, ranges, relative time, error messages.
- `lib/utils.ts`: `cn(...)` and the shared `inputClass`.
- `interfaces/index.ts`: types inferred from Convex (`IBrowseTool`, `IMyListing`,
  `LoanView`, `Availability`) so the UI can never drift from the API.

## Theming

Colours are CSS variables in `app/globals.css` (`--paper`, `--card`, `--ink`, `--muted`,
`--line`, `--brand`, `--clay`, ...), mapped to Tailwind tokens (`bg-paper`, `text-ink`,
`border-line`, ...). The `.dark` class swaps the values, so components use the tokens and
never need `dark:` variants. Use `bg-card` instead of `bg-white`.

## Naming

| Thing             | Convention                                            |
| ----------------- | ----------------------------------------------------- |
| Files and folders | kebab-case (`tool-form-dialog`, `use-my-listings.ts`) |
| Components        | PascalCase arrow functions, default export            |
| Props             | `I<Name>Props` interface, destructured from `props`   |
| Other types       | `I<Name>` for objects, `T<Name>` for unions           |
| Hooks             | `use-<name>.ts`, default export                       |
| Barrels           | `index.ts` re-exporting defaults as named exports     |

## Tooling

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run format` / `format:check`.
- Prettier uses its defaults. `.prettierignore` skips generated code and the n8n exports.
- Husky pre-commit: lint-staged (Prettier and `eslint --fix` on staged files), then the
  typecheck and unit tests.
