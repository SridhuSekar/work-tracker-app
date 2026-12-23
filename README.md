# Work Tracker — Growth Sheet

> **Track Your Work. Measure Your Progress.**

A personal productivity, daily work log, attendance tracker, and reporting web application built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **shadcn/ui (Radix UI)**, and **Supabase**, deployable to **Firebase Hosting**.

---

## Table of Contents

1. [Features Overview](#features-overview)
2. [Tech Stack](#tech-stack)
3. [Application Pages & Routes](#application-pages--routes)
4. [Project Structure](#project-structure)
5. [Database Schema & Storage (`Supabase`)](#database-schema--storage-supabase)
6. [Environment Configuration](#environment-configuration)
7. [Local Development & Mobile Testing](#local-development--mobile-testing)
8. [Deployment (`Firebase Hosting`)](#deployment-firebase-hosting)
9. [Database Maintenance (`VACUUM FULL`)](#database-maintenance-vacuum-full)

---

## Features Overview

- **Authentication & Multi-Tenancy:** Google OAuth via Supabase Auth with protected/public route guards (`ProtectedRoute`, `PublicOnlyRoute`), automatic profile + default dropdown seeding (`handle_new_user()`), email-based tenant database routing (`tenant_configs`), and `/access-pending` for unmapped users.
- **Mobile & PWA Experience:** Native-style mobile/tablet bottom navigation bar (`BottomNav`), Android/iOS standalone PWA installability (`manifest.webmanifest`, `sw.js`, PNG home-screen icons), launcher app shortcuts (`/growth-sheet?action=add-task`, `/growth-sheet`, `/dashboard`, `/reports`), and an in-app `MobileTodayWidget` for 1-tap attendance & task logging.
- **Dashboard (`/dashboard`):**
  - **Monthly** and **Yearly** scope toggle with month/year navigation, plus an admin-only `AdminOverviewCard`.
  - 8 summary stat cards (Total Working Days, Days Worked, Leave Days, Holidays, Total Tasks, Completed, In-Progress, Pending).
  - Interactive Recharts visualizations: Daily / Weekly / Monthly Productivity stacked bar chart, Attendance distribution donut chart, Tickets by Status, Tickets by Category, Engineering Focus & PR Delivery, and Project Workload breakdown.
- **Growth Sheet (`/growth-sheet`):**
  - Day-by-day expandable cards with inline **Attendance** selector (including half-day leave support), per-day task status summary chips, **Monthly Notes** (`MonthlyNotesDialog`) with rich-text colors, and quick `+ Add` action.
  - **Multi-criteria filtering:** Full-text search with match highlighting (`HighlightText`), plus **Project**, **Task Type**, **Status**, **Stack Label** (`Frontend` / `Backend`), **Attendance**, and multi-month **Date Range Picker**.
  - **Mobile-optimized layout:** Uniform action toolbar, full-width expanded task titles with full task-type pills, right-aligned task actions, and collapsible filter drawer.
  - **Rich Task Form & Detail Modal:** Auto-extracts Ticket IDs (e.g. `EQ-3256`) from task titles, supports configurable **Project**, **Type**, and **Status** dropdowns, `Frontend`/`Backend` stack labels, Ticket & multiple PR links with one-click copy, rich-text Work Description & Comments, and screenshot attachments (`PNG`, `JPG`, `WEBP`, automatic WebP compression).
- **Reports (`/reports`):**
  - Date-range and monthly attendance summary, deduplicated ticket status & type breakdown, optional Monthly Notes section, and section visibility toggles.
  - **Excel Export (`.xlsx`)** and **PDF Export (`.pdf`)** (lazy-loaded `xlsx`, `jspdf`, `jspdf-autotable`) styled dynamically with your active **theme** and **accent color**.
- **Storage & DB Manager (`/storage`):**
  - Real-time monitoring of **File Storage (1 GB)** and **Database Size (500 MB)** against Supabase Free Tier limits via `get_user_storage_usage()` and `get_user_db_breakdown()` RPCs + debounced Supabase Realtime (`postgres_changes`).
  - **Files & Database tabs:** Search with match highlighting (`HighlightText`), sort, thumbnail/task previews, single & bulk delete.
- **Admin Console (`/admin`):**
  - Admin-only workspace (`isAdmin`) for managing `tenant_configs`, reviewing/dismissing `access_requests`, testing client Supabase connections, and following the built-in 8-step `ClientOnboardingGuide` with on-demand `001_schema.sql` copy/preview.
- **Settings (`/settings`):**
  - **Profile & Account:** Google OAuth profile details + embedded real-time **Storage & Database** usage meters with quick **Manage** link.
  - **Application Preferences:** Theme (`System (Device)`, `Light`, `Dark`), Default Landing Page (including `/admin` for admins), Date Format, Default Month, Default Task Type, Default Project, and Default Stack Labels (synced to `profiles.preferences`).
  - **Appearance & Colors:** Accent color presets + custom picker (also dynamically updates the browser tab favicon), background presets + custom solid/gradient builder, smooth View Transitions API theme switching, and atomic **Reset** to defaults.
  - **Configurable Dropdowns:** Add, rename, recolor, and delete options for **Attendance**, **Task Type**, **Task Status**, and **Project Name**.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | React 19, TypeScript, Vite 8 |
| Styling & UI | Tailwind CSS v4 (`@tailwindcss/vite`), Radix UI (`dialog`, `dropdown-menu`, `select`, `tabs`, `tooltip`, `slot`), `lucide-react` |
| Routing | `react-router-dom` v7 (`BrowserRouter` + lazy-loaded routes) |
| Backend / Auth / Storage | Supabase (`@supabase/supabase-js` — Postgres, RLS, Auth, Storage, Realtime, RPC) |
| Charts | `recharts` |
| Exports | `xlsx`, `jspdf`, `jspdf-autotable` |
| Dates | `date-fns` |
| Hosting | Firebase Hosting (`dist/` SPA) |

---

## Application Pages & Routes

| Route | Component | Description |
| --- | --- | --- |
| `/login` | `src/pages/auth/LoginPage.tsx` | Google OAuth sign-in screen (`PublicOnlyRoute`) |
| `/access-pending` | `src/pages/auth/AccessPendingPage.tsx` | Pending workspace mapping screen for unmapped users |
| `/dashboard` | `src/pages/dashboard/DashboardPage.tsx` | Monthly & Yearly analytics, summary cards, charts, and `MobileTodayWidget` |
| `/growth-sheet` | `src/pages/growth-sheet/GrowthSheetPage.tsx` | Daily attendance, task management, and Monthly Notes |
| `/reports` | `src/pages/reports/ReportsPage.tsx` | Date-range/monthly summaries and Excel / PDF export |
| `/storage` | `src/pages/storage/StoragePage.tsx` | File Storage & Database Manager |
| `/admin` | `src/pages/admin/AdminPage.tsx` | Admin-only multi-tenant DB mapping, access requests, and onboarding guide |
| `/settings` | `src/pages/settings/SettingsPage.tsx` | Profile, preferences, theme/appearance, and dropdown options |

---

## Project Structure

```text
src/
├── App.tsx                                # Root providers (ErrorBoundary, Toast, Auth, Theme, Month, TooltipProvider, BrowserRouter)
├── main.tsx                               # Entry point
├── index.css                              # Tailwind v4 theme tokens, animations, scrollbars, glassmorphism & view transitions
├── config/
│   └── supabase.ts                        # Supabase client initialization
├── contexts/
│   ├── AuthContext.tsx                    # Google OAuth session & profile preferences sync
│   ├── MonthContext.tsx                   # Active month/year state
│   ├── ThemeContext.tsx                   # System/Light/Dark theme, accent color, backgrounds, dynamic favicon
│   └── ToastContext.tsx                   # Toast notifications
├── hooks/
│   ├── useDropdownOptions.ts              # Synced dropdown options (attendance, task_status, task_type, project)
│   └── useGrowthSheet.ts                  # Monthly / date-range attendance & task CRUD + attachment uploads
├── layouts/
│   ├── AppLayout.tsx                      # Responsive shell with background & mobile bottom nav support
│   ├── BottomNav.tsx                      # Mobile/tablet native-style bottom tab bar (< lg)
│   ├── Header.tsx                         # Top bar, month/date-range picker, theme toggle, profile menu
│   ├── Sidebar.tsx                        # Collapsible desktop sidebar (lg+)
│   └── navItems.ts                        # Shared navigation route definitions
├── components/
│   ├── admin/                             # ClientOnboardingGuide (8-step setup + lazy 001_schema.sql)
│   ├── auth/                              # ProtectedRoute, PublicOnlyRoute
│   ├── common/                            # AppLogo, CopyLinkButton, ErrorBoundary, HighlightText, MainLoader, MonthYearSelector, ProjectIcon
│   ├── dashboard/                         # AdminOverviewCard, MobileTodayWidget
│   ├── growth-sheet/                      # ConfirmDialog, FormattedText, ImagePreviewModal, MonthlyNotesDialog, RichTextEditor, StatusPill, TaskAttachmentsSection, TaskDetailDialog, TaskFormDialog
│   ├── settings/                          # StorageUsageCard
│   ├── storage/                           # StorageSummaryCards, StorageFilesList, StorageTasksList
│   └── ui/                                # badge, button, card, date-range-picker, dialog, dropdown-menu, input, select, skeleton, textarea, tooltip
├── pages/
│   ├── admin/AdminPage.tsx
│   ├── auth/{AccessPendingPage,LoginPage}.tsx
│   ├── dashboard/DashboardPage.tsx
│   ├── growth-sheet/GrowthSheetPage.tsx
│   ├── reports/ReportsPage.tsx
│   ├── settings/SettingsPage.tsx
│   └── storage/StoragePage.tsx
├── routes/
│   └── AppRoutes.tsx                      # Lazy-loaded route definitions with LandingRedirect & MainLoader fallback
├── services/
│   ├── admin/tenantService.ts             # Primary DB tenant_configs & access_requests CRUD + connection test
│   ├── attachments/attachmentsService.ts  # Image compression, upload, signed URLs, delete, storage & DB usage RPCs
│   ├── attendance/attendanceService.ts    # Attendance fetch/upsert/delete
│   ├── auth/authService.ts                # Google OAuth & profile updates
│   ├── reports/exportService.ts           # Lazy Excel & theme/accent-styled PDF export
│   ├── reports/reportUtils.ts             # Monthly/yearly summary & chart data aggregations
│   ├── settings/dropdownOptionsService.ts # Configurable dropdown CRUD & default seeding
│   └── tasks/tasksService.ts              # Task CRUD & default preferences
├── types/
│   └── database.ts                        # TypeScript interfaces matching Supabase tables
└── utils/
    ├── cn.ts
    ├── preferences.ts
    ├── richText.ts
    └── themePresets.ts
public/
├── manifest.webmanifest                   # Standalone PWA manifest & Android launcher shortcuts
├── sw.js                                  # Minimal pass-through Service Worker for PWA installability
└── *.png / favicon.svg                    # App & shortcut icons (192, 512, maskable, apple-touch-icon)
supabase/
└── migrations/
    ├── 001_schema.sql                     # Per-client schema, RLS, storage, RPCs & realtime setup
    └── 002_admin_schema.sql               # Primary DB multi-tenant routing (tenant_configs, access_requests)
```

---

## Database Schema & Storage (`Supabase`)

All database setup lives in a single idempotent SQL file: `supabase/migrations/001_schema.sql`.

### Tables
- **`public.profiles`**: User profile (`full_name`, `email`, `avatar_url`) and `preferences` (`jsonb`) for cross-device sync.
- **`public.user_dropdown_options`**: Per-user customizable options (`attendance`, `task_status`, `task_type`, `project`) with color hex and sort order.
- **`public.attendance`**: Daily attendance status and optional notes (`1st Half` / `2nd Half` for half-day leaves), unique per `(user_id, attendance_date)`.
- **`public.tasks`**: Task items with `task_date`, `ticket_id`, `title`, `description`, `ticket_url`, `task_type`, `project_name`, `labels` (`text[]`), `frontend_pr_url`, `backend_pr_url`, `status`, and `comments`.
- **`public.task_attachments`**: File metadata (`file_name`, `file_path`, `file_type`, `file_size <= 1048576` bytes) linked to `tasks(id)` with cascade delete.

### Security, Storage & RPCs
- **Row Level Security (RLS):** Enabled on all 5 tables; `authenticated` users can only read/write rows where `auth.uid() = user_id` (or `id`).
- **Private Storage Bucket (`growth-sheet`):** Enforces `1 MB` max file size, allowed MIME types (`image/png`, `image/jpeg`, `image/webp`), and folder-scoped RLS (`<auth.uid()>/...`).
- **RPC Functions:**
  - `get_user_storage_usage()`: Queries `storage.objects` for the user's actual stored file bytes/count and `pg_database_size(current_database())`.
  - `get_user_db_breakdown()`: Returns per-table row counts and `pg_total_relation_size` for `tasks`, `task_attachments`, `attendance`, and `user_dropdown_options`.
- **Realtime:** `task_attachments`, `tasks`, `attendance`, and `user_dropdown_options` are added to `supabase_realtime`.

---

## Environment Configuration

Create a `.env` file in the project root (ignored by `.gitignore` — never commit `.env` to Git):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> Both values are found in **Supabase Dashboard → Project Settings → API**.

---

## Local Development & Mobile Testing

```powershell
# Install dependencies
npm install

# Start local dev server
npm run dev

# Start dev server accessible on your local Wi-Fi network (for mobile testing)
npm run dev -- --host

# Lint & production build check
npm run lint
npm run build
```

---

## Deployment (`Firebase Hosting`)

Firebase configuration is stored in `firebase.json` (serving `dist/` with SPA rewrites to `/index.html`) and `.firebaserc` (`work-tracker-growth-sheet`).

### Deploy Commands
```powershell
npm run build
firebase deploy --only hosting
```

### Supabase Auth URL Configuration
In **Supabase Dashboard → Authentication → URL Configuration**, ensure your live URLs are configured:
- **Site URL:** `https://work-tracker-growth-sheet.web.app`
- **Redirect URLs:**
  - `https://work-tracker-growth-sheet.web.app/**`
  - `https://work-tracker-growth-sheet.firebaseapp.com/**`
  - `http://localhost:5173/**` (for local development)

---

## Database Maintenance (`VACUUM FULL`)

In PostgreSQL (used by Supabase), `DELETE` marks deleted rows as reusable **dead tuples** rather than shrinking disk files immediately. New inserts reuse that space automatically, while `pg_database_size()` / `pg_total_relation_size()` continue reporting the previous peak until space is compacted.

After large bulk deletions, run each statement **individually** (one query at a time) in **Supabase Dashboard → SQL Editor** to immediately shrink the reported disk footprint:

```sql
vacuum full public.tasks
```

```sql
vacuum full public.task_attachments
```

> **Note:** Even an empty Supabase database has a **~30–45 MB** baseline from built-in `auth`, `storage`, and Postgres system schemas.
