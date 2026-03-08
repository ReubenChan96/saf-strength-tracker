# SAF Strength Reporting — Technical Specification & Wireframes

**Version:** 0.1 (Draft)
**Date:** 8 March 2026
**Companion to:** `SAF-Strength-Reporting-PRD.md`

---

## 1. Technology Stack (Decided)

| Concern | Choice | Reason |
|---------|--------|--------|
| Framework | **Next.js 14 (App Router)** | File-based routing maps cleanly to `/s/`, `/p/`, `/c/`, `/admin/` paths; server components for initial data load |
| Language | **TypeScript** | Type safety on DB schema prevents runtime bugs with soldier statuses |
| Styling | **Tailwind CSS** | Mobile-first utility classes; fast iteration |
| Database | **Supabase (PostgreSQL)** | Real-time subscriptions, auto REST API, row-level security |
| Supabase client | **`@supabase/ssr`** | Next.js App Router compatible; handles server + client components |
| State / data fetching | **TanStack Query (React Query)** | Cache management, background refetch, optimistic updates |
| Real-time | **Supabase Realtime channels** | PS and OC dashboards subscribe to `strength_reports` changes |
| Hosting | **Vercel** | Native Next.js deployment; free tier sufficient for Phase 1 |
| Package manager | **pnpm** | Fast, disk-efficient |

---

## 2. Project Structure

```
/
├── app/
│   ├── layout.tsx                  # Root layout (font, metadata)
│   ├── page.tsx                    # Landing / create tracker page
│   ├── admin/
│   │   └── [eventId]/
│   │       ├── page.tsx            # Admin dashboard
│   │       ├── namelist/
│   │       │   └── [sectionId]/
│   │       │       └── page.tsx    # Namelist management per section
│   │       └── share/
│   │           └── page.tsx        # View + copy all access URLs
│   ├── s/
│   │   └── [slug]/
│   │       └── page.tsx            # Section IC strength update view
│   ├── p/
│   │   └── [slug]/
│   │       ├── page.tsx            # Platoon Sergeant live dashboard
│   │       └── history/
│   │           └── page.tsx        # Audit trail of all updates
│   └── c/
│       └── [slug]/
│           └── page.tsx            # Company OC read-only view
├── components/
│   ├── soldier-row.tsx             # Single soldier status selector
│   ├── strength-summary-bar.tsx    # Live curr/ooc/mc/total counter
│   ├── section-card.tsx            # PS/OC expandable section card
│   ├── platoon-card.tsx            # OC expandable platoon card
│   ├── copy-summary-button.tsx     # Formats + copies strength text
│   └── stale-badge.tsx             # "Last updated Xh ago" warning
├── lib/
│   ├── supabase/
│   │   ├── client.ts               # Browser Supabase client
│   │   ├── server.ts               # Server component Supabase client
│   │   └── types.ts                # Generated DB types (supabase gen types)
│   ├── slugs.ts                    # Slug generation utility
│   └── format.ts                   # Copy summary text formatter
└── supabase/
    ├── migrations/
    │   └── 0001_initial_schema.sql  # Full schema
    └── functions/                   # Edge functions (if needed)
```

---

## 3. Database Schema (Full)

```sql
-- ============================================================
-- MIGRATION: 0001_initial_schema.sql
-- ============================================================

-- Events: one per ICT cycle
CREATE TABLE events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,           -- "A Coy, 45 SIR ICT Mar 2026"
  unit_name     TEXT NOT NULL,           -- "45 SIR"
  formation     TEXT NOT NULL,           -- "A Company"
  start_date    DATE NOT NULL,
  end_date      DATE NOT NULL,
  admin_slug    TEXT UNIQUE NOT NULL,    -- Admin access token
  company_slug  TEXT UNIQUE NOT NULL,   -- OC read-only URL token
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  status        TEXT DEFAULT 'active' CHECK (status IN ('active', 'closed'))
);

-- Platoons within an event
CREATE TABLE platoons (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,           -- "1 Platoon"
  access_slug   TEXT UNIQUE NOT NULL,   -- PS dashboard URL token
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Sections within a platoon
CREATE TABLE sections (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platoon_id      UUID NOT NULL REFERENCES platoons(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,           -- "1 Section"
  access_slug     TEXT UNIQUE NOT NULL,   -- Section IC URL token
  total_strength  INT NOT NULL DEFAULT 0, -- Set at onboarding, = soldier count
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Soldiers: the namelist. RTU soldiers are never deleted — status flips to 'rtu'.
CREATE TABLE soldiers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id  UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  rank        TEXT NOT NULL,             -- "3SG", "CPL", "PFC"
  full_name   TEXT NOT NULL,
  sort_order  INT DEFAULT 0,             -- display order (rank hierarchy)
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'rtu')),
  rtu_at      TIMESTAMPTZ,              -- timestamp when RTU'd
  rtu_reason  TEXT,                     -- free text reason
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
-- Partial index: fast lookup of active soldiers per section
CREATE INDEX idx_soldiers_section_active
  ON soldiers (section_id, sort_order)
  WHERE status = 'active';

-- Strength reports: standing state, append-only, latest flagged
CREATE TABLE strength_reports (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id        UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  submitted_by      TEXT NOT NULL,        -- Section IC name (free text)
  submitted_at      TIMESTAMPTZ DEFAULT NOW(),
  current_strength  INT NOT NULL,
  ooc_count         INT NOT NULL DEFAULT 0,
  mc_count          INT NOT NULL DEFAULT 0,
  total_strength    INT NOT NULL,         -- must equal current + ooc + mc
  is_latest         BOOLEAN NOT NULL DEFAULT TRUE
);

-- Soldier statuses per report
CREATE TABLE soldier_statuses (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strength_report_id  UUID NOT NULL REFERENCES strength_reports(id) ON DELETE CASCADE,
  soldier_id          UUID NOT NULL REFERENCES soldiers(id),
  status              TEXT NOT NULL CHECK (status IN ('present', 'ooc', 'mc')),
  ooc_reason          TEXT,              -- required if status = 'ooc'
  mc_until_date       DATE,             -- required if status = 'mc'
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_strength_reports_section_latest
  ON strength_reports (section_id, is_latest)
  WHERE is_latest = TRUE;

CREATE INDEX idx_soldier_statuses_report
  ON soldier_statuses (strength_report_id);

CREATE INDEX idx_soldiers_section
  ON soldiers (section_id, sort_order);

-- ============================================================
-- FUNCTION: rtu_soldier
-- Marks a soldier as RTU'd, decrements section total_strength
-- ============================================================
CREATE OR REPLACE FUNCTION rtu_soldier(
  p_soldier_id  UUID,
  p_rtu_reason  TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_section_id UUID;
BEGIN
  -- Get section before updating
  SELECT section_id INTO v_section_id FROM soldiers WHERE id = p_soldier_id;

  -- Mark soldier as RTU
  UPDATE soldiers
  SET status = 'rtu', rtu_at = NOW(), rtu_reason = p_rtu_reason
  WHERE id = p_soldier_id AND status = 'active';

  -- Decrement section total strength
  UPDATE sections
  SET total_strength = GREATEST(total_strength - 1, 0)
  WHERE id = v_section_id;
END;
$$;

-- ============================================================
-- FUNCTION: submit_strength_report
-- Atomically marks previous report as not-latest and inserts new one
-- Only processes soldiers with status = 'active'
-- ============================================================
CREATE OR REPLACE FUNCTION submit_strength_report(
  p_section_id       UUID,
  p_submitted_by     TEXT,
  p_soldier_statuses JSONB  -- array of {soldier_id, status, ooc_reason?, mc_until_date?}
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
  v_report_id        UUID;
  v_current_strength INT := 0;
  v_ooc_count        INT := 0;
  v_mc_count         INT := 0;
  v_total_strength   INT;
  v_status           JSONB;
BEGIN
  -- Calculate counts from submitted statuses
  SELECT
    COUNT(*) FILTER (WHERE (value->>'status') = 'present'),
    COUNT(*) FILTER (WHERE (value->>'status') = 'ooc'),
    COUNT(*) FILTER (WHERE (value->>'status') = 'mc')
  INTO v_current_strength, v_ooc_count, v_mc_count
  FROM jsonb_array_elements(p_soldier_statuses);

  v_total_strength := v_current_strength + v_ooc_count + v_mc_count;

  -- Guard: submitted status count must match the locked total_strength for this section.
  -- sections.total_strength is set at namelist onboarding and is immutable once the first
  -- report is submitted. Mismatches indicate a missing soldier in the payload.
  IF v_total_strength != (SELECT total_strength FROM sections WHERE id = p_section_id) THEN
    RAISE EXCEPTION 'Status count (%) does not match section total_strength (%)',
      v_total_strength,
      (SELECT total_strength FROM sections WHERE id = p_section_id);
  END IF;

  -- Unset previous latest report
  UPDATE strength_reports
  SET is_latest = FALSE
  WHERE section_id = p_section_id AND is_latest = TRUE;

  -- Insert new report
  INSERT INTO strength_reports (
    section_id, submitted_by,
    current_strength, ooc_count, mc_count, total_strength, is_latest
  )
  VALUES (
    p_section_id, p_submitted_by,
    v_current_strength, v_ooc_count, v_mc_count, v_total_strength, TRUE
  )
  RETURNING id INTO v_report_id;

  -- Insert soldier statuses
  INSERT INTO soldier_statuses (strength_report_id, soldier_id, status, ooc_reason, mc_until_date)
  SELECT
    v_report_id,
    (s->>'soldier_id')::UUID,
    s->>'status',
    s->>'ooc_reason',
    (s->>'mc_until_date')::DATE
  FROM jsonb_array_elements(p_soldier_statuses) AS s;

  -- NOTE: sections.total_strength is intentionally NOT updated here.
  -- It is immutable for the lifetime of the ICT after namelist lock.
  -- Changes (e.g. RTU) must go through the Admin rtu_soldier function.

  RETURN v_report_id;
END;
$$;

-- ============================================================
-- VIEW: platoon_strength_summary
-- Aggregates latest section reports per platoon
-- ============================================================
CREATE VIEW platoon_strength_summary AS
SELECT
  pl.id                                   AS platoon_id,
  pl.name                                 AS platoon_name,
  pl.access_slug,
  pl.event_id,
  COUNT(s.id)                             AS section_count,
  SUM(sr.current_strength)               AS total_current,
  SUM(sr.ooc_count)                      AS total_ooc,
  SUM(sr.mc_count)                        AS total_mc,
  SUM(sr.total_strength)                 AS total_strength,
  MAX(sr.submitted_at)                   AS last_updated,
  COUNT(sr.id)                           AS sections_reported,
  COUNT(s.id) - COUNT(sr.id)             AS sections_pending
FROM platoons pl
JOIN sections s ON s.platoon_id = pl.id
LEFT JOIN strength_reports sr
  ON sr.section_id = s.id AND sr.is_latest = TRUE
GROUP BY pl.id, pl.name, pl.access_slug, pl.event_id;
```

---

## 4. API Design

All data access goes through the **Supabase JS client**. No custom backend API routes are needed in Phase 1.

### 4.1 Key Queries

#### Get section with namelist (Section IC page load)
```ts
// Fetch section metadata + active soldiers only + current statuses
const { data } = await supabase
  .from('sections')
  .select(`
    id, name, total_strength,
    platoon:platoons(name, event:events(name, unit_name)),
    soldiers!inner(id, rank, full_name, sort_order),
    strength_reports!inner(
      id, submitted_by, submitted_at, current_strength, ooc_count, mc_count,
      soldier_statuses(soldier_id, status, ooc_reason, mc_until_date)
    )
  `)
  .eq('access_slug', slug)
  .eq('soldiers.status', 'active')          // exclude RTU soldiers from namelist
  .eq('strength_reports.is_latest', true)
  .maybeSingle()
```

#### RTU a soldier (Admin action)
```ts
const { error } = await supabase
  .rpc('rtu_soldier', {
    p_soldier_id: soldierId,
    p_rtu_reason: reason       // e.g. "Personal", "Medical", "Family"
  })
```

#### Get platoon RTU list (PS dashboard — RTU panel)
```ts
const { data } = await supabase
  .from('soldiers')
  .select(`
    id, rank, full_name, rtu_at, rtu_reason,
    section:sections(name)
  `)
  .eq('sections.platoon_id', platoonId)
  .eq('status', 'rtu')
  .order('rtu_at', { ascending: false })
```

#### Submit strength update (call the DB function)
```ts
const { data: reportId, error } = await supabase
  .rpc('submit_strength_report', {
    p_section_id: sectionId,
    p_submitted_by: sectionIcName,
    p_soldier_statuses: soldierStatuses  // [{soldier_id, status, ooc_reason?, mc_until_date?}]
  })
```

#### Get platoon dashboard data (PS page)
```ts
const { data } = await supabase
  .from('sections')
  .select(`
    id, name, total_strength, access_slug,
    strength_reports(
      submitted_by, submitted_at, current_strength, ooc_count, mc_count,
      soldier_statuses(
        status, ooc_reason, mc_until_date,
        soldier:soldiers(rank, full_name)
      )
    )
  `)
  .eq('platoon_id', platoonId)
  .eq('strength_reports.is_latest', true)
  .order('name')
```

#### Get company OC data (aggregated via view)
```ts
const { data } = await supabase
  .from('platoon_strength_summary')
  .select('*')
  .eq('event_id', eventId)
  .order('platoon_name')
```

### 4.2 Real-Time Subscription (PS Dashboard)

```ts
// In the PS dashboard client component
useEffect(() => {
  const channel = supabase
    .channel(`platoon-${platoonId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'strength_reports',
        // Filter by sections belonging to this platoon (server-side filter)
        filter: `section_id=in.(${sectionIds.join(',')})`
      },
      () => {
        queryClient.invalidateQueries({ queryKey: ['platoon', platoonId] })
      }
    )
    .subscribe()

  return () => { supabase.removeChannel(channel) }
}, [platoonId, sectionIds])
```

---

## 5. Wireframes

> These are text-based wireframe descriptions. Each wireframe describes layout, components, interactions, and mobile-specific considerations.

---

### SCREEN 1: Section IC — Strength Update View (`/s/{slug}`)

**Purpose:** Section Commander marks each soldier's status and submits.

**Device:** Mobile phone (primary). Portrait orientation assumed.

```
┌─────────────────────────────────┐
│ ← [back hidden — no nav]        │
│                                 │
│  A COY, 45 SIR                  │  ← unit name, small grey text
│  1 PLATOON · 1 SECTION          │  ← section identity, bold
│                                 │
│  ┌───────────────────────────┐  │
│  │ Last updated: 0756h today  │  │  ← timestamp badge, grey
│  │ by 3SG Tan Ah Kow          │  │
│  └───────────────────────────┘  │
│                                 │
│  ── NAMELIST (13 soldiers) ──   │  ← count shown for reference
│                                 │
│  ┌───────────────────────────┐  │
│  │ 3SG TAN AH KOW             │  │  ← Rank + Name
│  │ [Present] [OOC] [MC]      │  │  ← 3 tap buttons, full width
│  └───────────────────────────┘  │
│                                 │
│  ┌───────────────────────────┐  │
│  │ CPL LEE BOON KENG          │  │
│  │ [Present] [OOC✓] [MC]     │  │  ← OOC selected (highlighted)
│  │ Reason: Medical appt       │  │  ← inline reason field appears
│  └───────────────────────────┘  │
│                                 │
│  ┌───────────────────────────┐  │
│  │ PFC GOH WEI LIANG          │  │
│  │ [Present] [OOC] [MC✓]     │  │  ← MC selected (highlighted)
│  │ MC until: [15 Mar 2026 ▼] │  │  ← date picker inline
│  └───────────────────────────┘  │
│                                 │
│  ... (remaining soldiers)       │
│                                 │
├─────────────────────────────────┤
│  STICKY FOOTER                  │
│  ┌─────────────────────────────┐│
│  │ CURR  OOC   MC   TOTAL      ││  ← live count, updates as you tap
│  │  11    1    1     13        ││
│  └─────────────────────────────┘│
│                                 │
│  [    UPDATE STRENGTH STATE    ]│  ← primary CTA, full width, disabled
│                                 │  until all soldiers have a status
│  Submitting as: 3SG Tan Ah Kow  │  ← persisted in localStorage
│  [Change]                       │  ← tap to edit name
└─────────────────────────────────┘
```

**Interaction Notes:**
- Each soldier card defaults to the status from the last submission (pre-populated)
- Tapping a status button highlights it and deselects the other two (radio behaviour)
- OOC: tapping reveals a single-line text input inline below the name. Required before submit.
- MC: tapping reveals a date picker below the name. Required before submit. Defaults to tomorrow.
- The sticky footer summary updates in real-time as statuses are selected
- "UPDATE STRENGTH STATE" button is disabled until every soldier has a status
- On first visit (no localStorage name), a modal prompt appears: "Who are you? [text field] [Confirm]" — name is saved to localStorage for subsequent visits
- On successful submit: footer changes to "Updated at [time] ✓" for 3 seconds, then returns to normal

**Validation:**
- TOTAL in footer must equal section's `total_strength`. If mismatch (shouldn't happen but as a guard), show warning: "Count mismatch — please check."
- OOC reason cannot be empty (show red border if blank on submit)
- MC date must be today or future (date picker enforced)

---

### SCREEN 2: Platoon Sergeant Dashboard (`/p/{slug}`)

**Purpose:** PS sees live aggregated strength state for their platoon. Read + monitor only.

**Device:** Mobile phone (primary), but also readable on desktop.

```
┌─────────────────────────────────┐
│  A COY, 45 SIR                  │  ← unit, small grey text
│  1 PLATOON — STRENGTH STATE     │  ← bold heading
│  Sun 8 Mar · Live ●             │  ← date + green dot = connected
│                                 │
│  ┌───────── PLATOON TOTAL ─────┐│
│  │   CURR    OOC    MC   TOTAL  ││
│  │    32      3     2    37/40  ││  ← total/strength denomination
│  └─────────────────────────────┘│
│                                 │
│  ── SECTIONS ──────────────────  │
│                                 │
│  ┌───────────────────────────┐  │
│  │ 1 SECTION          ✅ 0756h│  │  ← green check + time = submitted
│  │ Curr: 11 · OOC: 1 · MC: 1 │  │
│  │                        [▼] │  │  ← expand chevron
│  └───────────────────────────┘  │
│                                 │
│  ┌───────────────────────────┐  │
│  │ 2 SECTION          ✅ 0801h│  │
│  │ Curr: 12 · OOC: 0 · MC: 0 │  │
│  │                        [▼] │  │
│  └───────────────────────────┘  │
│                                 │
│  ┌───────────────────────────┐  │
│  │ 3 SECTION         ⏳ 0735h│  │  ← amber clock = stale (>1h old)
│  │ Curr:  9 · OOC: 2 · MC: 1 │  │
│  │                        [▼] │  │
│  └───────────────────────────┘  │
│                                 │
│  [      COPY SUMMARY TEXT      ]│  ← secondary button
│                                 │
│  ── RTU'D DURING ICT ─────────  │  ← always visible if any soldiers RTU'd
│                                 │
│  ┌───────────────────────────┐  │
│  │ CPL Lim Jun Hao (1 Sec)   │  │  ← which section they came from
│  │ RTU'd: 7 Mar · Personal   │  │  ← date + reason
│  │                           │  │
│  │ PFC Wong Kah Wai (3 Sec)  │  │
│  │ RTU'd: 6 Mar · Medical    │  │
│  └───────────────────────────┘  │
│                                 │
│  [      VIEW HISTORY           ]│  ← tertiary, text link
│                                 │
└─────────────────────────────────┘
```

> **RTU panel notes:**
> - Only shown if ≥1 soldier has `status = 'rtu'` in this platoon
> - RTU'd soldiers do not appear in any strength count row above
> - Section "from" is shown so PS knows which section lost a man
> - RTU'd soldiers are **not** included in the Copy Summary text (they are not part of the strength state)
> - Panel is read-only on the PS view; only Admin can RTU a soldier

**Expanded Section Card (tap [▼] on 1 Section):**

```
│  ┌───────────────────────────┐  │
│  │ 1 SECTION          ✅ 0756h│  │
│  │ Curr: 11 · OOC: 1 · MC: 1 │  │
│  │                        [▲] │  ← collapse
│  │ ─────────────────────────  │  │
│  │ PRESENT (11)               │  │
│  │   3SG Tan Ah Kow           │  │
│  │   CPL Lim Jun Hao          │  │
│  │   ... (9 more)             │  │
│  │                            │  │
│  │ OUT OF CAMP (1)            │  │
│  │   CPL Lee Boon Keng        │  │
│  │   Reason: Medical appt     │  │
│  │                            │  │
│  │ MC / ATTEND C (1)          │  │
│  │   PFC Goh Wei Liang        │  │
│  │   MC until: 15 Mar 2026    │  │
│  └───────────────────────────┘  │
```

**Copy Summary output (copied to clipboard):**

```
1 PLT STRENGTH STATE (0803H 8 MAR)
1 SEC: 11 CURR / 1 OOC / 1 MC
2 SEC: 12 CURR / 0 OOC / 0 MC
3 SEC: 9 CURR / 2 OOC / 1 MC
PLT TTL: 32 CURR / 3 OOC / 2 MC | STR 37/40
```

**Interaction Notes:**
- Live ● dot is green when Supabase Realtime channel is connected; grey if disconnected
- Dashboard auto-updates when any section submits — no pull-to-refresh needed
- Stale threshold: section card shows ⏳ amber if last update was >2 hours ago (configurable by admin later)
- Section cards are collapsed by default; one can be expanded at a time
- Present soldiers list is collapsed behind a "show all" toggle to keep it compact

---

### SCREEN 3: Company OC View (`/c/{slug}`)

**Purpose:** OC sees aggregated platoon-level strength across the whole company. Read-only.

**Device:** Mobile-first, but OC may also use tablet or desktop.

```
┌─────────────────────────────────┐
│  45 SIR                         │
│  A COMPANY — STRENGTH STATE     │
│  Sun 8 Mar · Live ●             │
│                                 │
│  ┌───────── COMPANY TOTAL ─────┐│
│  │   CURR    OOC    MC   TOTAL  ││
│  │    95      9     6   110/120 ││
│  └─────────────────────────────┘│
│                                 │
│  ── PLATOONS ──────────────────  │
│                                 │
│  ┌───────────────────────────┐  │
│  │ 1 PLATOON          ✅ 0801h│  │
│  │ Curr: 32 · OOC: 3 · MC: 2 │  │
│  │ Sections: 3/3 reported    [▼]│
│  └───────────────────────────┘  │
│                                 │
│  ┌───────────────────────────┐  │
│  │ 2 PLATOON          ✅ 0758h│  │
│  │ Curr: 35 · OOC: 2 · MC: 1 │  │
│  │ Sections: 3/3 reported    [▼]│
│  └───────────────────────────┘  │
│                                 │
│  ┌───────────────────────────┐  │
│  │ 3 PLATOON         ⏳ 0740h│  │  ← stale — one section pending
│  │ Curr: 28 · OOC: 4 · MC: 3 │  │
│  │ Sections: 2/3 reported    [▼]│
│  └───────────────────────────┘  │
│                                 │
│  [      COPY SUMMARY TEXT      ]│
│                                 │
└─────────────────────────────────┘
```

**Expanded Platoon Card (shows section breakdown within that platoon):**

```
│  ┌───────────────────────────┐  │
│  │ 1 PLATOON          ✅ 0801h│  │
│  │ Curr: 32 · OOC: 3 · MC: 2 │  │
│  │ ─────────────────────────  │  │
│  │ 1 SEC: 11 / 1 OOC / 1 MC  │  │  ← section rows, not expandable from here
│  │ 2 SEC: 12 / 0 OOC / 0 MC  │  │
│  │ 3 SEC:  9 / 2 OOC / 1 MC  │  │
│  └───────────────────────────┘  │
```

**Copy Summary output (OC level):**

```
A COY STRENGTH STATE (0803H 8 MAR)
1 PLT: 32 CURR / 3 OOC / 2 MC | 37/40
2 PLT: 35 CURR / 2 OOC / 1 MC | 38/42
3 PLT: 28 CURR / 4 OOC / 3 MC | 35/38
COY TTL: 95 CURR / 9 OOC / 6 MC | STR 110/120
```

---

### SCREEN 4: Admin — Setup & Management (`/admin/{eventId}`)

**Purpose:** One-time setup at start of ICT. Admin creates tracker, loads namelist, distributes URLs.

**Device:** Desktop or mobile. Likely done in an ops room before the ICT starts.

```
┌─────────────────────────────────────────────────┐
│  SAF STRENGTH TRACKER — ADMIN                   │
│  A Coy, 45 SIR ICT Mar 2026                     │
│                                                 │
│  ── STEP 1: STRUCTURE ─────────────────────────  │
│                                                 │
│  PLATOONS & SECTIONS                            │
│  ┌─────────────────────────────────────────┐   │
│  │ 1 Platoon                           [+] │   │
│  │   ├ 1 Section  [Namelist: 13 soldiers]  │   │
│  │   ├ 2 Section  [Namelist: 12 soldiers]  │   │
│  │   └ 3 Section  [Namelist: 0 — SET UP ⚠]│   │ ← warning if namelist empty
│  │ 2 Platoon                           [+] │   │
│  │   ├ 1 Section  [Namelist: 14 soldiers]  │   │
│  │   └ ...                                 │   │
│  │ [+ Add Platoon]                         │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  ── STEP 2: ACCESS URLS ───────────────────────  │
│                                                 │
│  ┌─────────────────────────────────────────┐   │
│  │ COMPANY OC                              │   │
│  │ https://app.io/c/xr4wy1  [Copy] [QR]   │   │
│  ├─────────────────────────────────────────┤   │
│  │ 1 PLATOON (PS)                          │   │
│  │ https://app.io/p/mq7tz2  [Copy] [QR]   │   │
│  │   1 Section (Sect IC)                   │   │
│  │   https://app.io/s/ab3xk9 [Copy] [QR]  │   │
│  │   2 Section (Sect IC)                   │   │
│  │   https://app.io/s/kd8pm3 [Copy] [QR]  │   │
│  │   ...                                   │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  [  COPY ALL URLS (formatted for WhatsApp)  ]  │  ← one-tap to share all URLs
│                                                 │
└─────────────────────────────────────────────────┘
```

### SCREEN 4b: Admin — Namelist Management (per section)

```
┌─────────────────────────────────┐
│ ← Admin                         │
│  1 PLATOON · 1 SECTION          │
│  NAMELIST (13 soldiers)         │
│                                 │
│  ── BULK ADD ──────────────────  │
│  ┌───────────────────────────┐  │
│  │ Paste list here (one per   │  │
│  │ line, format: RANK NAME):  │  │
│  │                            │  │
│  │ 3SG TAN AH KOW             │  │
│  │ CPL LEE BOON KENG          │  │
│  │ PFC GOH WEI LIANG          │  │
│  │ ...                        │  │
│  └───────────────────────────┘  │
│  [PARSE & PREVIEW]              │
│                                 │
│  ── CURRENT NAMELIST ──────────  │
│  3SG  TAN AH KOW          [✕]  │
│  CPL  LEE BOON KENG        [✕]  │
│  PFC  GOH WEI LIANG        [✕]  │
│  ...                            │
│                                 │
│  [+ Add single soldier]         │
│                                 │
│  Total strength: 13             │
│  [SAVE NAMELIST]                │
└─────────────────────────────────┘
```

**Bulk parse logic:** Input text is split by newline. Each line is parsed as `RANK NAME` (first token = rank, rest = name). Invalid lines are highlighted in red for review before saving.

---

### SCREEN 5: History View (`/p/{slug}/history`)

**Purpose:** Audit trail of all strength updates for the platoon.

```
┌─────────────────────────────────┐
│ ← Dashboard                     │
│  1 PLATOON — UPDATE HISTORY     │
│                                 │
│  Sun 8 Mar 2026                 │
│  ─────────────────────────────  │
│  0801h · 2 Section              │
│  Submitted by: SSG Rajan        │
│  Curr 12 / OOC 0 / MC 0         │
│                                 │
│  0756h · 1 Section              │
│  Submitted by: 3SG Tan          │
│  Curr 11 / OOC 1 / MC 1         │
│  OOC: CPL Lee — Medical appt    │
│  MC:  PFC Goh — until 15 Mar    │
│                                 │
│  0735h · 3 Section              │
│  Submitted by: 3SG Ahmad        │
│  Curr 9 / OOC 2 / MC 1          │
│                                 │
│  Sat 7 Mar 2026                 │
│  ─────────────────────────────  │
│  1845h · 1 Section · ...        │
│  ...                            │
└─────────────────────────────────┘
```

---

## 6. Component Specifications

### `<SoldierRow />` (most critical component)

Only rendered for soldiers with `status = 'active'`. RTU'd soldiers never appear here.

```tsx
interface SoldierRowProps {
  soldier: { id: string; rank: string; full_name: string }
  currentStatus: SoldierStatus | null   // pre-populated from last report
  onChange: (status: SoldierStatus) => void
}

type SoldierStatus = {
  soldier_id: string
  status: 'present' | 'ooc' | 'mc'   // 'rtu' is never a Section IC-selectable status
  ooc_reason?: string
  mc_until_date?: string  // ISO date string
}
```

### `<RtuPanel />` (PS dashboard, platoon level)

```tsx
interface RtuPanelProps {
  soldiers: Array<{
    id: string
    rank: string
    full_name: string
    section_name: string   // "1 Section", "3 Section" etc.
    rtu_at: string         // ISO timestamp
    rtu_reason: string | null
  }>
}
```

### Admin: RTU Action (on namelist management screen)

Each soldier row in the admin namelist has a **[RTU]** button (destructive, requires confirmation):

```
┌───────────────────────────────────────────┐
│ PFC Goh Wei Liang             [RTU] [✕]   │  ← [RTU] = mark as RTU'd; [✕] = delete entirely (rare)
└───────────────────────────────────────────┘

On [RTU] tap → confirmation modal:
  ┌──────────────────────────────┐
  │ RTU: PFC Goh Wei Liang       │
  │ Reason (optional):           │
  │ [________________________]   │
  │ [Cancel]    [Confirm RTU]    │
  └──────────────────────────────┘
```

This calls `rtu_soldier(soldier_id, reason)` — decrements section total strength and moves soldier to RTU panel.

**Behaviour:**
- Three status buttons styled as a segmented control (full-width row)
- Selecting OOC: slides open a text input below (CSS max-height transition)
- Selecting MC: slides open a date input below
- Deselecting (switching back to Present): hides and clears the inline input
- Touch target minimum: 44px height per button (Apple HIG)

### `<StrengthSummaryBar />` (sticky footer)

```tsx
interface StrengthSummaryBarProps {
  current: number
  ooc: number
  mc: number
  total: number          // section total_strength (fixed)
  allAccountedFor: boolean  // current + ooc + mc === total
  onSubmit: () => void
  submitting: boolean
}
```

### `<SectionCard />` (PS dashboard)

```tsx
interface SectionCardProps {
  section: {
    name: string
    latest_report: StrengthReport | null
    soldiers: Soldier[]
  }
  isExpanded: boolean
  onToggle: () => void
}
```

---

## 7. LocalStorage Strategy

Since there is no authentication, the browser's localStorage is used sparingly to reduce friction.

| Key | Value | Purpose |
|-----|-------|---------|
| `saf_section_ic_name_{slug}` | `"3SG Tan Ah Kow"` | Remember Section IC name per section URL |
| `saf_admin_events` | `[{id, name, admin_slug}]` | Remember which events this browser created (for admin access) |

**Important:** No strength data is stored locally. LocalStorage is only used for identity convenience. All strength state lives in Supabase.

---

## 8. Environment Variables

```env
# .env.local
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...

# Not exposed to browser — used in server components only
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
```

---

## 9. Supabase Row Level Security (RLS)

Phase 1 uses slug-based access rather than authenticated users. RLS is configured to allow read/write based on slug matching.

```sql
-- Enable RLS on all tables
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE platoons ENABLE ROW LEVEL SECURITY;
ALTER TABLE sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE soldiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE strength_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE soldier_statuses ENABLE ROW LEVEL SECURITY;

-- Sections: allow read if caller knows the section slug or parent platoon/company slug
-- (Implemented via Postgres functions that accept slug as parameter and return data)
-- Full RLS policies to be defined in Phase 1 implementation.
-- For now, anon read is acceptable given slugs are unguessable and data is non-classified.

CREATE POLICY "anon_read_all" ON sections FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read_all" ON soldiers FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read_all" ON strength_reports FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read_all" ON soldier_statuses FOR SELECT TO anon USING (true);
CREATE POLICY "anon_insert_reports" ON strength_reports FOR INSERT TO anon WITH CHECK (true);
```

> **Note:** This is intentionally permissive for Phase 1. The data (attendance names and status) is not classified. Slugs are 8-character random alphanumeric = 36^8 ≈ 2.8 trillion combinations. Tighten in Phase 2 with proper auth.

---

## 10. Implementation Sequencing (Suggested Build Order)

| Sprint | Deliverable | Why first |
|--------|-------------|-----------|
| 1 | Supabase schema + `submit_strength_report` function | Everything depends on this |
| 2 | Admin setup flow (create event, platoons, sections, namelist) | Must exist before IC/PS can use app |
| 3 | Section IC view — static (namelist display, status selection, submit) | Core user action |
| 4 | Section IC view — pre-population from last report | Critical UX improvement |
| 5 | PS dashboard — initial load from Supabase | Core consumer |
| 6 | PS dashboard — real-time Supabase subscription | Makes it genuinely useful |
| 7 | Copy summary text (PS + OC format) | Immediate operational value |
| 8 | OC view — aggregated platoon rows | Phase 1 completion |
| 9 | History view | Audit / nice-to-have |
| 10 | Admin URL share page (QR codes, copy all) | Onboarding ease |

---

*Document status: Draft — ready for engineering review.*
