# SAF Reservist Strength Reporting — Product Requirements Document

**Version:** 0.1 (Draft)
**Date:** 8 March 2026
**Author:** Senior Product Manager, Ministry of Defence (Singapore)
**Scope:** Section-to-Platoon Strength Reporting (Phase 1)

---

> **POC Context:** This is a first-cut draft intended to guide prototype development and user research. It is not a production specification. Phase 1 = build and test prototype with real users to validate the problem and solution approach. Phase 2 = deploy to a live ICT to prove measurable value. Assumptions in this document are accepted for the POC and are to be validated through research and pilot observation — see Section 1.5.

---

## 1. Problem Statement

### 1.1 Context

Singapore Armed Forces (SAF) reservist battalions conduct in-camp training (ICT) that requires regular strength reporting — typically at every parade (morning, afternoon, evening). The strength state communicates how many soldiers are present, out of camp, or on medical leave at any given time.

### 1.2 Current State (As-Is)

| Step | Who | Action | Pain Point |
|------|-----|--------|------------|
| 1 | Section Commander | Physically counts men in front | Error-prone, must be done each parade |
| 2 | Section Commander | Manually counts OOC passes and MC chits | Paper-based, easy to misplace |
| 3 | Section Commander | Types strength message in WhatsApp | Free-text, inconsistent formatting |
| 4 | Platoon Sergeant | Reads each section's WhatsApp message | Has to open multiple chats, parse different formats |
| 5 | Platoon Sergeant | Manually adds up all sections | Mental arithmetic on 40+ names, 10–15 min per parade |
| 6 | Platoon Sergeant | Sends aggregated report up the chain | Still manual, still WhatsApp |

### 1.3 Problem Statement

> **Platoon Sergeants and Section Commanders spend 10–15 minutes per parade manually counting, formatting, and aggregating strength states via WhatsApp — a process that is error-prone, inconsistent, and operationally inefficient across every parade of an ICT.**

### 1.4 Root Causes

1. **No structured data entry** — strength is communicated as free-text messages with no enforced format
2. **No automated aggregation** — every level of the chain manually adds up numbers
3. **No single source of truth** — strength state lives in individual WhatsApp threads, not a shared view
4. **No namelist binding** — strength numbers are detached from the actual names of soldiers, making discrepancy-checking hard

---

### 1.5 Key Assumptions (POC Phase)

The following assumptions are accepted for the purpose of building and testing the prototype. They are unvalidated and carry risk. Each must be tested through user research interviews, prototype testing, and pilot observation. No assumption is treated as fact until evidence is gathered.

| # | Assumption | Risk if False | Validation Method | Status |
|---|-----------|--------------|------------------|--------|
| A1 | Mobile phone connectivity is available at SAF training areas during ICT parades | App is unusable in coverage dead zones; units revert to WhatsApp | Observe connectivity at target training area during pilot | Unvalidated |
| A2 | Soldier names, rank, MC status, and unit structure are not classified and may be stored on a cloud database (Supabase / AWS) | PDPA exposure or MINDEF IT policy violation; forced product shutdown | Seek data classification confirmation from unit S6 / Data Protection Officer before pilot | Unvalidated |
| A3 | Section ICs will find submitting via the app faster or easier than typing a WhatsApp message | Core adoption risk — product fails to reach activation with the primary user | Measure task completion time and compare to WhatsApp in prototype testing | Unvalidated |
| A4 | The Admin will complete namelist setup before the ICT's first parade | App is unusable for first parade; unit reverts to WhatsApp and may not return | Include setup timing in onboarding plan; stress-test admin flow in prototype | Unvalidated |
| A5 | PS and Section ICs have smartphones with modern browsers (Chrome/Safari 2020 or later) | Accessibility gap for older NSmen; requires fallback or alternative | Confirm device profile during user research | Unvalidated |
| A6 | Strength reporting currently consumes approximately 60 min of training time per day (6 parades × 10 min) | If actual overhead is lower, the value case weakens; if higher, value case strengthens | Observe and time at least 3 parades in a real ICT during pilot | Unvalidated |
| A7 | Strength reporting errors cause an additional 5–10 min training delay per incident (identifying missing soldiers, contacting them) | Section IC value proposition is over- or under-stated | Log error incidents and downstream delay during pilot observation | Unvalidated |

---

## 2. Goals & Success Metrics

### 2.1 Goals

**Phase 1 (Prototype & User Research)**
- Build a working prototype and validate it with real Section Commanders and Platoon Sergeants
- Test whether the app reduces strength reporting time and eliminates manual arithmetic errors
- Identify usability blockers and adoption friction before committing to Phase 2

**Phase 2 (Proof of Value)**
- Deploy to a live ICT and measure against the North Star metric
- Confirm that time reclaimed from strength reporting is real, measurable, and meaningful
- Establish the product as a credible replacement for WhatsApp-based reporting in at least one unit

### 2.2 North Star Metric

> **Strength reporting overhead as a percentage of daily training hours**

**Rationale:** A training day is 8 hours (480 minutes). Strength reporting currently happens at approximately 6 parades per day at ~10 minutes per parade = **60 minutes per day**, or **12.5% of training time** consumed by an administrative task.
- **Baseline:** 60 min / 480 min = **12.5%** of daily training time
- **Target:** 6 parades × <2 min = <12 min / 480 min = **<2.5%** of daily training time
- **Goal:** Reduce strength reporting overhead by at least **80%**, reclaiming ~48 minutes of training time per day per platoon

This metric captures the core value of the product (time reclaimed for training) and is directly observable during a pilot ICT.

### 2.3 Diagnostic Metrics

| Metric | Baseline | Target | Phase |
|--------|----------|--------|-------|
| Time for PS to get full platoon strength state | 10–15 min per parade | < 2 min | Phase 1 prototype test |
| Section Commander submission time | ~5 min (count + type + send) | < 60 seconds | Phase 1 prototype test |
| Strength calculation errors per ICT | Unknown / untracked | 0 | Phase 2 pilot |
| % of parades with complete strength state submitted | ~60% (estimated — see A6) | > 95% | Phase 2 pilot |
| PS satisfaction with reporting clarity | Low (anecdotal) | > 4/5 (post-ICT survey) | Phase 2 pilot |
| % of units that use the app for more than one ICT | — | > 70% | Phase 2+ |

### 2.4 Non-Goals (Phase 1)

- Integration with WhatsApp, SAF intranet, or MINDEF systems
- Company-level or Battalion-level reporting (Phase 2)
- User authentication / identity verification
- Mobile push notifications
- Offline support (mobile phone connectivity assumed; offline-first deferred)

---

## 3. Users & Roles

### Phase 1 Roles

| Role | Description | Key Actions |
|------|-------------|-------------|
| **Section Commander (Sect IC)** | Commands a section of ~10–14 soldiers | Submits section strength state per parade |
| **Platoon Sergeant (PS)** | Commands a platoon of ~3 sections | Views aggregated platoon strength in real-time |
| **Admin / Parade Creator** | PS or designated person | Creates parade event, loads namelist for each section at start of ICT |

### Value Propositions

**Platoon Sergeant**
The PS currently spends 10–15 minutes per parade reading WhatsApp messages from 3 sections, parsing inconsistent free-text formats, and doing mental arithmetic on 40+ names. The product eliminates all three steps: the PS opens one URL and sees the live aggregated state the moment sections submit. Across a 6-parade training day, this reclaims up to ~48 minutes of the PS's time.

**Section Commander**
The Section IC currently has to: (1) physically count soldiers present, (2) manually count OOC passes and MC chits, (3) calculate TS/CS/OOC/MC figures, and (4) type and format a WhatsApp message. The format is error-prone — errors in the reported count cause the PS to stall, identify the discrepancy, and contact the Section IC to reconcile, adding 5–10 minutes of delay. With the app, the Section IC opens a pre-populated namelist, taps only what has *changed*, and submits. The arithmetic is automatic. A strength update should take under 30 seconds, and the Section IC gets immediate confirmation their section is accounted for.

> **Note:** There is no authentication. Access is controlled by shareable URLs tied to each section or platoon view. This is acceptable for Phase 1 given the POC context — see Assumption A2 regarding data classification.

---

## 4. Proposed Solution

### 4.1 Solution Overview

A **mobile-first native web application** where:

1. At the **start of ICT**, an Admin creates a Parade Event and loads the namelist for each section (rank + name of every in-processed soldier)
2. At **each parade**, the Section Commander opens their section's URL, sees their namelist, and marks each soldier's status in under a minute
3. The system **automatically calculates** current strength, OOC count, and MC count per section and aggregates them for the PS
4. The **Platoon Sergeant's dashboard** shows a live, consolidated strength state the moment each section submits

### 4.2 Strength State Definition

| Status | Label | Description | Additional Fields |
|--------|-------|-------------|-------------------|
| ✅ Present | Current Strength | Soldier is physically present at parade | — |
| 🚪 Out of Camp | OOC | Soldier has received an off pass | Reason (text, e.g. "Medical appointment", "Personal") |
| 🏥 Medical Leave | Attend C / MC | Soldier has a medical chit | MC until date |

**Strength Formula (enforced by system):**

```
Total Strength = Current Strength + OOC + MC
```

Total Strength is set at the start of ICT (the number of soldiers who in-processed) and should not change unless a soldier is formally removed from strength.

---

## 5. Feature Requirements (PRD)

### 5.1 Feature: Standing Strength Tracker Setup

**User Story:** As an Admin, I want to create a standing strength tracker for my unit's ICT so that all sections report into one persistent, always-on view — not a series of one-off events.

**Design Principle:** This is a **standing tracker**, not an event-by-event system. The strength state is always live. The OC (or PS) opens the app at any time and sees the current state of their formation. Section ICs update their section whenever a status changes (a man goes OOC, a man returns, a man gets MC). The strength state is always "now".

**Acceptance Criteria:**
- Admin creates a unit tracker with: Unit Name, Formation Name (e.g., "A Coy, 45 SIR ICT Mar 2026")
- Admin defines the hierarchy: Platoon(s) → Section(s) within each platoon
- System generates a unique, shareable URL for each section (Section IC) and each platoon (PS)
- A separate read-only Company Commander (OC) URL is generated that shows the full company view (platoon aggregates) — this is the Phase 2 consumer but the URL structure should be built in Phase 1
- Admin can set the total in-processed strength per section (fixed at onboarding)

---

### 5.2 Feature: Namelist Onboarding

**User Story:** As an Admin, I want to load the namelist for each section so that Section Commanders can mark attendance against actual names rather than counting heads.

**Acceptance Criteria:**
- Admin can add soldiers to each section: Rank + Full Name (minimum fields)
- Admin can bulk-add via a simple text input (one soldier per line, format: `3SG TAN AH KOW`)
- Admin can edit or remove soldiers from a section before the ICT begins
- Total Strength for the section is automatically set to the count of soldiers on the namelist
- Namelist is locked once the first strength report is submitted (to prevent post-hoc changes)

---

### 5.3 Feature: Section Strength Submission

**User Story:** As a Section Commander, I want to quickly mark each soldier's status on my phone so that my Platoon Sergeant gets an accurate strength state without me typing anything.

**Acceptance Criteria:**
- Section IC opens their section URL and sees the full namelist for their section
- Each soldier shows three status buttons: **Present** | **OOC** | **MC**
- Selecting **OOC** prompts for a short reason (free text, max 100 chars)
- Selecting **MC** prompts for "MC until" date (date picker)
- Strength summary (Current / OOC / MC / Total) updates live as statuses are selected
- Section IC submits with a single "Submit Strength" button
- After submission, a read-only confirmation view is shown
- Section IC can re-submit / amend a submission until the parade is closed by Admin
- System records submission timestamp

---

### 5.4 Feature: Platoon Strength Dashboard

**User Story:** As a Platoon Sergeant, I want to see my platoon's aggregated strength state in real-time so that I can report up the chain without manually adding up sections.

**Acceptance Criteria:**
- PS opens their platoon URL and sees a dashboard that refreshes automatically (polling or real-time)
- Dashboard shows per-section breakdown: Section Name | Current | OOC | MC | Total | Status (Submitted / Pending)
- Dashboard shows aggregated platoon totals in a summary row
- For OOC and MC soldiers, PS can expand each section to see names and reasons/MC dates
- PS can see what time each section last submitted
- Dashboard shows which sections have not yet submitted (highlighted)
- PS can copy a formatted summary text for any legacy reporting still needed above platoon level

---

### 5.5 Feature: Parade History

**User Story:** As an Admin or PS, I want to see historical strength states so that I can reference past parades.

**Acceptance Criteria:**
- All submitted strength reports are stored and viewable by parade date/time
- Admin can close a parade (locks all submissions)
- Read-only history view per section and per platoon

---

## 6. Data Architecture

### 6.1 Technology Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Frontend | React + Vite (or Next.js) | Fast, mobile-friendly SPA; no app store needed |
| Styling | Tailwind CSS | Rapid UI development, mobile-first |
| Backend / DB | Supabase | PostgreSQL + real-time subscriptions + REST API out of the box |
| Hosting | Vercel (or Netlify) | Free tier sufficient for Phase 1; CI/CD from GitHub |
| Auth | None (Phase 1) | URL-based access; revisit in Phase 2 |

### 6.2 Supabase Database Schema

#### Table: `events`
Represents one ICT cycle.

```sql
CREATE TABLE events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,                  -- e.g. "45 SIR ICT Mar 2026"
  unit_name   TEXT NOT NULL,                  -- e.g. "45 SIR"
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  status      TEXT DEFAULT 'active'           -- 'active' | 'closed'
);
```

#### Table: `platoons`
A platoon within an event.

```sql
CREATE TABLE platoons (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    UUID REFERENCES events(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,                  -- e.g. "1 Platoon"
  access_slug TEXT UNIQUE NOT NULL,           -- short URL token for PS dashboard
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

#### Table: `sections`
A section within a platoon.

```sql
CREATE TABLE sections (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platoon_id    UUID REFERENCES platoons(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,                -- e.g. "1 Section"
  access_slug   TEXT UNIQUE NOT NULL,         -- short URL token for Sect IC
  total_strength INT NOT NULL DEFAULT 0,      -- set at onboarding, = count of soldiers
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
```

#### Table: `soldiers`
The namelist — one row per soldier per section. RTU soldiers remain in the table for audit but are excluded from strength calculations.

```sql
CREATE TABLE soldiers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id  UUID REFERENCES sections(id) ON DELETE CASCADE,
  rank        TEXT NOT NULL,                  -- e.g. "3SG", "CPL", "PFC"
  full_name   TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'active'  -- 'active' | 'rtu'
              CHECK (status IN ('active', 'rtu')),
  rtu_at      TIMESTAMPTZ,                    -- set when status changed to 'rtu'
  rtu_reason  TEXT,                           -- e.g. "Personal", "Medical", "Family"
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

**RTU behaviour:**
- When a soldier RTUs, Admin sets `status = 'rtu'`, `rtu_at = NOW()`, `rtu_reason = <reason>`
- The soldier **remains in their `section_id`** for data integrity — they are not deleted
- `sections.total_strength` is decremented by 1 (trigger or admin action)
- The Section IC's namelist **filters out** RTU soldiers (`WHERE status = 'active'`)
- The PS dashboard shows an **"RTU'd during ICT"** panel at the platoon level, listing all soldiers across all sections where `status = 'rtu'`
- RTU soldiers do **not** appear in any strength count (Current / OOC / MC / Total)

#### Table: `strength_reports`
One active strength report per section at any time. Each update creates a new row and marks the previous as superseded — this gives a full audit trail of changes.

```sql
CREATE TABLE strength_reports (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id       UUID REFERENCES sections(id) ON DELETE CASCADE,
  submitted_by     TEXT NOT NULL,             -- Section IC name (free text, no auth)
  submitted_at     TIMESTAMPTZ DEFAULT NOW(),
  current_strength INT NOT NULL,              -- Auto-calculated: count of 'present'
  ooc_count        INT NOT NULL DEFAULT 0,    -- Auto-calculated: count of 'ooc'
  mc_count         INT NOT NULL DEFAULT 0,    -- Auto-calculated: count of 'mc'
  total_strength   INT NOT NULL,              -- = current + ooc + mc (must match section total_strength)
  is_latest        BOOLEAN DEFAULT TRUE       -- TRUE = active/current report for this section
);

-- Index for fast lookup of current state
CREATE INDEX idx_strength_reports_latest ON strength_reports (section_id, is_latest)
  WHERE is_latest = TRUE;
```

> **Key design decision:** Because this is a standing tracker, there are no "parades" as discrete events. Each time a Section IC updates their section, a new `strength_report` row is inserted and the previous row has `is_latest` set to `FALSE`. The PS and OC always see the latest report per section. The history of updates is fully preserved for audit purposes.

#### Table: `soldier_statuses`
Individual soldier status per strength report.

```sql
CREATE TABLE soldier_statuses (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strength_report_id UUID REFERENCES strength_reports(id) ON DELETE CASCADE,
  soldier_id         UUID REFERENCES soldiers(id),
  status             TEXT NOT NULL,           -- 'present' | 'ooc' | 'mc'
  ooc_reason         TEXT,                    -- populated if status = 'ooc'
  mc_until_date      DATE,                    -- populated if status = 'mc'
  created_at         TIMESTAMPTZ DEFAULT NOW()
);
```

### 6.3 Entity Relationship Diagram (Text)

```
events (unit ICT tracker)
  └── platoons (access_slug → PS dashboard URL)
        └── sections (access_slug → Sect IC URL)
              └── soldiers [status=active]  → active namelist for Sect IC
              └── soldiers [status=rtu]     → aggregated into platoon RTU panel (PS view)
              └── strength_reports (standing — always-current + history)
                    └── soldier_statuses (per-soldier detail per report)

event also has:
  └── company_slug → OC read-only dashboard URL (full company view, Phase 2 consumer)
```

### 6.4 Supabase Real-Time

- The **PS Dashboard** subscribes to `strength_reports` changes filtered by `parade_id`
- When any section submits, the PS dashboard updates within seconds — no page refresh needed
- Use Supabase's built-in `supabase.channel().on('postgres_changes', ...)` for this

```js
// Example: PS dashboard subscribes to strength report changes for all sections in a platoon
supabase
  .channel(`platoon-${platoonId}`)
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'strength_reports',
    filter: `section_id=in.(${sectionIds.join(',')})`
  }, (payload) => {
    refreshDashboard()
  })
  .subscribe()
```

### 6.5 URL Strategy (No Auth)

| Role | URL Pattern | Example |
|------|-------------|---------|
| Section IC | `/s/{access_slug}` | `/s/ab3xk9` |
| Platoon Sergeant | `/p/{access_slug}` | `/p/mq7tz2` |
| Company Commander (OC) | `/c/{access_slug}` | `/c/xr4wy1` (Phase 1: built, gated; Phase 2: full feature) |
| Admin | `/admin/{event_id}` | `/admin/3f8a...` (admin panel, separate page) |

Access slugs are randomly generated (8-char alphanumeric) at event creation and shared by the Admin (e.g., via WhatsApp/Signal as a one-time setup action).

---

## 7. Application Architecture

### 7.1 Page Structure

```
/                          → Landing / Create Unit Tracker (Admin entry point)
/admin/{event_id}          → Admin panel (manage platoons, sections, namelist, slugs)
/s/{access_slug}           → Section IC standing strength update view
/p/{access_slug}           → Platoon Sergeant live dashboard (real-time)
/p/{access_slug}/history   → Full update history for the platoon (audit trail)
/c/{access_slug}           → Company Commander read-only view (platoon aggregates)
```

### 7.2 Section IC Flow

```
Open section URL (bookmark on phone, or share link from PS)
      ↓
See current/last-submitted strength state of their section
(pre-populated with last submission — not blank every time)
      ↓
Update any soldier whose status has changed
  → tap [Present] [OOC] [MC]
  → (if OOC) enter reason  |  (if MC) pick "MC until" date
      ↓
Live summary auto-updates: Current: X | OOC: X | MC: X | Total: X
      ↓
Tap [Update Strength State]
      ↓
Confirmation: "Updated at 0802h, 8 Mar — by 3SG Tan"
(PS dashboard reflects change within seconds)
```

> **Key UX insight:** Because this is a standing tracker, Section ICs are not filling in a fresh form each parade. They open the app, see their last state pre-loaded, and only change what has changed. This dramatically reduces friction — a status update should take under 30 seconds.

### 7.3 Platoon Sergeant Flow

```
Open platoon URL (bookmark on phone)
      ↓
Live dashboard — always current, always-on:
  ┌────────────────────────────────────────────┐
  │ 1 PLATOON — STRENGTH STATE                 │
  │ A Coy, 45 SIR | Last updated: 0802h        │
  ├────────────┬──────┬─────┬────┬─────────────┤
  │ Section    │ Curr │ OOC │ MC │ Last Update  │
  ├────────────┼──────┼─────┼────┼─────────────┤
  │ 1 Section  │  11  │  1  │  1 │ 0756h today  │
  │ 2 Section  │  12  │  0  │  0 │ 0801h today  │
  │ 3 Section  │   9  │  2  │  1 │ 0735h today  │
  ├────────────┼──────┼─────┼────┼─────────────┤
  │ PLATOON    │  32  │  3  │  2 │ 37 / 40 str  │
  └────────────┴──────┴─────┴────┴─────────────┘
      ↓
Tap any section row → expand to see names + OOC reasons / MC dates
      ↓
Tap [Copy Summary] → formatted text block for reporting up the chain

Example copied text:
  "1 PLT STRENGTH (0802H 8 MAR)
   1 SEC: 11 / 1 OOC / 1 MC
   2 SEC: 12 / 0 OOC / 0 MC
   3 SEC: 9 / 2 OOC / 1 MC
   PLT TTL: 32 / 3 OOC / 2 MC | 37/40"
```

### 7.4 Company Commander Flow (Phase 1 — read-only view built; full aggregation Phase 2)

```
Open company URL
      ↓
See all platoons' aggregated strength state — no actions, read-only
  ┌────────────────────────────────────────────┐
  │ A COY — STRENGTH STATE                     │
  │ 45 SIR | Last updated: 0803h               │
  ├────────────┬──────┬─────┬────┬─────────────┤
  │ Platoon    │ Curr │ OOC │ MC │ Total Str    │
  ├────────────┼──────┼─────┼────┼─────────────┤
  │ 1 Platoon  │  32  │  3  │  2 │ 37 / 40      │
  │ 2 Platoon  │  35  │  2  │  1 │ 38 / 42      │
  │ 3 Platoon  │  28  │  4  │  3 │ 35 / 38      │
  ├────────────┼──────┼─────┼────┼─────────────┤
  │ COY TOTAL  │  95  │  9  │  6 │ 110 / 120    │
  └────────────┴──────┴─────┴────┴─────────────┘
```

---

## 8. MVP Scope (Phase 1)

### Must Have
- [ ] Admin: Create unit tracker, add platoons and sections
- [ ] Admin: Load namelist per section (manual entry + bulk text paste)
- [ ] Section IC: See pre-loaded current state, update soldier statuses, submit
- [ ] Section IC: Strength state is pre-populated from last submission (not blank)
- [ ] PS: Real-time aggregated platoon dashboard (auto-refreshes)
- [ ] PS: Expandable per-section detail (names + OOC reason / MC date)
- [ ] PS: Copy formatted summary text
- [ ] OC: Read-only company view showing all platoon aggregates
- [ ] URL-based access (no login); all URLs shareable via any messaging app
- [ ] Mobile-first UI (large tap targets, minimal typing)
- [ ] "Last updated" timestamp visible on all views

### Should Have
- [ ] Full update history / audit trail per section
- [ ] Visual indicator for sections not updated in >2 hours
- [ ] Admin: Ability to adjust namelist (add/remove soldier) with change notes
- [ ] Section IC: Prompted to enter their own name when submitting (for accountability without auth)

### Won't Have (Phase 1)
- [ ] User accounts / authentication
- [ ] WhatsApp / Telegram / Signal integration
- [ ] Export to PDF/Excel
- [ ] Push notifications
- [ ] Offline support

---

## 9. Open Questions

1. ~~**Soldier removed mid-ICT (RTU'd)**~~ **RESOLVED:** Soldier `status` is set to `'rtu'` in the `soldiers` table (not deleted). Section total strength decrements. Active namelist filters them out. PS dashboard shows a platoon-level RTU panel listing all RTU'd soldiers with date and reason.
2. **Total Strength vs Establishment Strength** — Confirmed that Total Strength = in-processed soldiers. Should the system also store the full unit establishment strength as a reference field?
3. **Section IC identification** — Confirmed no auth. Should the submission form ask the Section IC to type their name each time, or remember it in browser local storage?
4. ~~**Copy Summary format**~~ **RESOLVED** — See Section 9.1 below.
5. **Stale state indicator** — If a section has not updated in several hours, should the PS dashboard flag it as "possibly stale"? What time threshold is appropriate (e.g., >2 hours)?
6. **Multi-company setup** — When expanding to battalion, will each company have its own Admin, or will there be a single battalion-level Admin managing all companies?

### 9.1 Resolved: Copy Summary Format

The Copy Summary format is defined below. This is the text block generated when the PS or OC taps **[Copy Summary]**.

**Platoon-level (PS copies for upward reporting):**
```
[PLT NAME] STRENGTH STATE ([TIME] [DATE])
[SEC 1 NAME]: [CURR] CURR / [OOC] OOC / [MC] MC
[SEC 2 NAME]: [CURR] CURR / [OOC] OOC / [MC] MC
[SEC 3 NAME]: [CURR] CURR / [OOC] OOC / [MC] MC
PLT TTL: [CURR] CURR / [OOC] OOC / [MC] MC | STR [TOTAL]/[ESTABLISHED]
```

**Example:**
```
1 PLT STRENGTH STATE (0803H 8 MAR)
1 SEC: 11 CURR / 1 OOC / 1 MC
2 SEC: 12 CURR / 0 OOC / 0 MC
3 SEC: 9 CURR / 2 OOC / 1 MC
PLT TTL: 32 CURR / 3 OOC / 2 MC | STR 37/40
```

**Company-level (OC copies for upward reporting):**
```
[COY NAME] STRENGTH STATE ([TIME] [DATE])
[PLT 1 NAME]: [CURR] CURR / [OOC] OOC / [MC] MC | [TOTAL]/[ESTABLISHED]
[PLT 2 NAME]: [CURR] CURR / [OOC] OOC / [MC] MC | [TOTAL]/[ESTABLISHED]
[PLT 3 NAME]: [CURR] CURR / [OOC] OOC / [MC] MC | [TOTAL]/[ESTABLISHED]
COY TTL: [CURR] CURR / [OOC] OOC / [MC] MC | STR [TOTAL]/[ESTABLISHED]
```

> **Validate in user research:** Confirm this format with at least one PS and one OC during prototype testing. If a unit already has a standing WhatsApp template, match it exactly to reduce friction.

---

## 10. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Section ICs won't adopt (old habits) | Medium | High | Make it faster than typing a WhatsApp message; Section IC should feel it saves them time too |
| URL shared with wrong person | Low | Low | Slugs are hard to guess; data is non-classified attendance only |
| Poor mobile connectivity at training areas | Medium | Medium | Add optimistic UI updates; explore offline-first in Phase 2 |
| Namelist data entry burden at start of ICT | Medium | Medium | Bulk paste input reduces this significantly |
| Scope creep to Company/Battalion before Phase 1 is stable | High | Medium | Strictly enforce Phase 1 boundaries; Phase 2 roadmap documented separately |

---

## 11. Phase 2 — Proof of Value

### Phase 2 Entrance Criteria

Phase 2 begins only when Phase 1 (prototype testing) produces sufficient evidence that the product solves the problem for real users. Specifically:

- Prototype testing shows Section IC submission time < 60 seconds for 80%+ of test participants
- PS can retrieve full platoon strength from the dashboard in under 2 minutes
- No critical usability failures observed that would prevent adoption in a live ICT
- At least one unit PS/OC confirms willingness to trial in a real ICT
- Assumption A2 (data classification) is resolved and cleared

### Phase 2 Goal

Deploy to a live ICT. Measure the North Star metric (strength reporting overhead as % of daily training hours) against the baseline. Confirm the product reclaims ≥80% of reporting time.

### Phase 2 Feature Scope

- **Company OC view (full):** OC can drill into platoon → section → individual soldier detail
- **Upward reporting from OC:** OC can copy a battalion-ready formatted strength state
- **RTU / Admin casualty management:** Formal workflow for removing/adjusting soldiers mid-ICT
- **User identity:** Simple name-per-section stored in localStorage (soft identity, no auth)
- **Stale state alerts:** Flag sections not updated within a configurable window (default: 2 hours)
- **Export:** Strength state snapshot to PDF for formal records / parade state forms

### Not in Phase 2 (Phase 3+)

- Battalion S1 / Adjutant view across all companies
- User authentication (PIN or NRIC-based)
- Multi-unit / multi-battalion support
- WhatsApp / Signal integration

---

*Document status: Draft — POC. Phase 1 = prototype build and user research. Phase 2 = proof of value in a live ICT.*
