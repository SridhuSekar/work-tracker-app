# AGENTS.md

Frontend-only productivity, work log, attendance, analytics, and reporting app (**Work Tracker — Growth Sheet**), hosted on Firebase (`https://work-tracker-growth-sheet.web.app`) and backed directly by Supabase.

**Stack:** React 19, TypeScript, Vite 8 (`vite.config.ts` vendor `codeSplitting`), Tailwind CSS v4, Radix UI (`src/components/ui/`), `lucide-react`, `react-router-dom` v7, `@supabase/supabase-js`, `recharts`, `date-fns`, `xlsx`, `jspdf` + `jspdf-autotable`.

## Commands

Run after all code changes; both must exit `0`:
```powershell
npm run lint   # eslint .
npm run build  # tsc -b && vite build
```
Other scripts: `npm run dev` | `npm run prod` (port 5174) | `npm run preview`.

## Key Paths

- **Auth & multi-tenancy:** `src/contexts/AuthContext.tsx`, `src/config/supabase.ts`, `src/services/admin/tenantService.ts`
- **Routing & guards:** `src/routes/AppRoutes.tsx` (`LandingRedirect`), `src/components/auth/` (`ProtectedRoute`, `PublicOnlyRoute`)
- **Layouts & PWA:** `src/layouts/{AppLayout,BottomNav,Header,Sidebar,navItems}.ts(x)`, `public/{manifest.webmanifest,sw.js}`
- **Admin:** `src/pages/admin/AdminPage.tsx`, `src/components/admin/ClientOnboardingGuide.tsx`, `src/components/dashboard/AdminOverviewCard.tsx`
- **Core features:** `src/pages/{dashboard,growth-sheet,reports,settings,storage}/`, `src/components/dashboard/MobileTodayWidget.tsx`, `src/components/storage/`, `src/components/common/HighlightText.tsx`, `src/hooks/{useGrowthSheet,useDropdownOptions}.ts`
- **Services & utils:** `src/services/{auth,attendance,tasks,attachments,reports,admin}/`, `src/utils/{preferences,format,richText,cn}.ts`, `src/types/database.ts`
- **SQL schemas:** `supabase/migrations/001_schema.sql` (per-client DB), `002_admin_schema.sql` (primary `tenant_configs` & `access_requests`)

## Rules & Conventions

- **No separate backend or secret keys:** Use `@supabase/supabase-js` from the client only; never expose `service_role` keys.
- **Admin & tenant gating:** Gate admin UI/calls with `isAdmin` from `useAuth()`. Unmapped emails route to `/access-pending`.
- **Navigation & PWA:** Desktop (`lg+`) uses `Sidebar`; mobile/tablet (`< lg`) uses `BottomNav` sharing `getNavItems(isAdmin)`. Android home-screen quick-launch shortcuts (`manifest.webmanifest` + `public/shortcut-*.png`) support deep-linking `/growth-sheet?action=add-task` to open today's Add Task modal.
- **Imports & preferences:** Use `@/` alias for `src/`. Resolve landing routes via `getLandingPage(profile?.preferences?.landing_page, isAdmin)`. `LandingRedirect` must wait for `useAuth().loading`. `/admin` is admin-only (`getLandingPageOptions(isAdmin)`).
- **ESLint `react-hooks/set-state-in-effect`:** Never call `setState` synchronously in `useEffect` (e.g., `setLoading(true)`). Initialize loading state as `true` and update state inside async callbacks with cleanup guards.
- **Bundle size:** Dynamically `import()` heavy libraries (`xlsx`, `jspdf`, `jspdf-autotable`) and large raw assets (`001_schema.sql?raw`) on demand. Use `memo` / `useMemo` / `useCallback` for shared contexts, `reportUtils`, and isolated widgets.
- **UI & Tailwind v4 consistency:** Modal `<DialogFooter>` buttons use `size="sm"` (`h-8 min-w-[84px] px-3 text-xs`, `h-3.5 w-3.5` icons). Collapsible sections use `grid-rows-[0fr]` ↔ `grid-rows-[1fr]` with `min-h-0 overflow-hidden` and `cubic-bezier(0.4, 0, 0.2, 1)`. Prefer Tailwind v4 canonical classes (`wrap-break-word`, `supports-backdrop-filter:`, `not-dark:` + `dark:` pairs) and support light & dark themes.
