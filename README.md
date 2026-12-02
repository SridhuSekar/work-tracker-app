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

- **Authentication:** Google OAuth via Supabase Auth with protected/public route guards (`ProtectedRoute`, `PublicOnlyRoute`) and automatic user profile + default dropdown seeding (`handle_new_user()`).
- **Dashboard (`/dashboard`):**
  - **Monthly** and **Yearly** scope toggle with month/year navigation.
  - 8 summary stat cards (Total Working Days, Days Worked, Leave Days, Holidays, Total Tasks, Completed, In-Progress, Pending).
  - Interactive Recharts visualizations: Daily / Weekly / Monthly (Jan–Dec) task completion trends, Attendance distribution donut chart, Task Status distribution bar chart, and Productivity stacked bar chart.
- **Growth Sheet (`/growth-sheet`):**
  - Day-by-day expandable cards with inline **Attendance** selector (including half-day leave support: `Full Day`, `1st Half`, `2nd Half`), per-day task status summary chips, and quick `+ Add` action.
  - **Multi-criteria filtering:** Full-text search (title, ticket ID, project, description, comments, labels) with match highlighting, plus **Project**, **Task Type**, **Status**, **Stack Label** (`Frontend` / `Backend`), **Attendance**, and multi-month **Date Range Picker** (`Pick date range`).
  - **Mobile-optimized layout:** Collapsible filter drawer, single-line day headers, type color dots with tooltips, and collapsed task rows showing title + status until expanded.
  - **Rich Task Form & Detail Modal:** Auto-extracts Ticket IDs (e.g. `EQ-3256`) from task titles, supports configurable **Project** & **Type** & **Status** dropdowns, `Frontend`/`Backend` stack labels, Ticket & PR links with one-click copy, rich-text Work Description & Comments (`Bold`, `Italic`, `Bulleted List`, `Numbered List`), and screenshot attachments (`PNG`, `JPG`, `WEBP`, max `1 MB`, automatic WebP compression).
- **Reports (`/reports`):**
  - Monthly attendance summary, task status breakdown, and per-ticket breakdown.
  - **Excel Export (`.xlsx`)** via `xlsx` (Summary sheet + Tasks sheet with Date, Attendance, Project, Ticket ID, Type, Labels, Action Item, Status, Ticket/PR links, Description, Comments).
  - **PDF Export (`.pdf`)** via `jspdf` + `jspdf-autotable` styled dynamically with your active **theme** (`light` / `dark`) and **accent color** (with automatic luminance contrast).
- **Storage & DB Manager (`/storage`):**
  - Real-time monitoring of **File Storage (1 GB)** and **Database Size (500 MB)** against Supabase Free Tier limits via `get_user_storage_usage()` and `get_user_db_breakdown()` RPCs + Supabase Realtime (`postgres_changes`).
  - **Files tab:** Search, sort (`Largest First`, `Smallest First`, `Newest First`, `Oldest First`), thumbnail previews, single delete, and bulk **Select All / Delete** showing total space to be freed.
  - **Database tab:** Per-table row count & size breakdown (`tasks`, `task_attachments`, `attendance`, `user_dropdown_options`), task record search/sort, read-only task detail preview, and bulk delete (automatically cleaning up attached storage objects).
- **Settings (`/settings`):**
  - **Profile & Account:** Google OAuth profile details + embedded real-time **Storage & Database** usage meters with quick **Manage** link.
  - **Application Preferences:** Theme (`System (Device)` live-synced with OS/browser `prefers-color-scheme`, `Light`, `Dark`), Default Landing Page, Date Format, Default Month, Default Task Type, Default Project, and Default Stack Labels (synced to `profiles.preferences`).
  - **Appearance & Colors:** Accent color presets + custom picker (also dynamically updates the browser tab favicon and tooltips), background presets + custom solid/gradient builder with flow direction, smooth View Transitions API light/dark switching, glassmorphism UI when custom backgrounds are active, and atomic **Reset** to defaults.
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
| `/dashboard` | `src/pages/dashboard/DashboardPage.tsx` | Monthly & Yearly analytics, summary cards, and charts |
| `/growth-sheet` | `src/pages/growth-sheet/GrowthSheetPage.tsx` | Daily attendance and task management sheet |
| `/reports` | `src/pages/reports/ReportsPage.tsx` | Monthly summaries and Excel / PDF export |
| `/storage` | `src/pages/storage/StoragePage.tsx` | File Storage & Database Manager |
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
│   ├── AppLayout.tsx                      # Responsive shell with background support
│   ├── Header.tsx                         # Top bar, mobile AppLogo drawer trigger, month picker, theme toggle, profile menu
│   └── Sidebar.tsx                        # Collapsible desktop sidebar & mobile drawer
├── components/
│   ├── auth/                              # ProtectedRoute, PublicOnlyRoute
│   ├── common/                            # AppLogo, CopyLinkButton, ErrorBoundary, HighlightText, MainLoader, MonthYearSelector, ProjectIcon
│   ├── growth-sheet/                      # ConfirmDialog, FormattedText, ImagePreviewModal, RichTextEditor, StatusPill, TaskAttachmentsSection, TaskDetailDialog, TaskFormDialog
│   ├── settings/                          # StorageUsageCard
│   └── ui/                                # badge, button, card, date-range-picker, dialog, dropdown-menu, input, select, skeleton, textarea, tooltip
├── pages/
│   ├── auth/LoginPage.tsx
│   ├── dashboard/DashboardPage.tsx
│   ├── growth-sheet/GrowthSheetPage.tsx
│   ├── reports/ReportsPage.tsx
│   ├── settings/SettingsPage.tsx
│   └── storage/StoragePage.tsx
├── routes/
│   └── AppRoutes.tsx                      # Lazy-loaded route definitions with MainLoader Suspense fallback
├── services/
│   ├── attachments/attachmentsService.ts  # Image compression, upload, signed URLs, delete, storage & DB usage RPCs
│   ├── attendance/attendanceService.ts    # Attendance fetch/upsert/delete
│   ├── auth/authService.ts                # Google OAuth & profile updates
│   ├── reports/exportService.ts           # Excel & theme/accent-styled PDF export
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
supabase/
└── migrations/
    └── 001_schema.sql                     # Consolidated, idempotent schema, RLS, storage, RPCs & realtime setup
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
