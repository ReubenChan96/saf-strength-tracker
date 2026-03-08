-- ============================================================
-- SAF Strength Tracker — Initial Schema
-- Migration: 0001_initial_schema.sql
-- ============================================================

-- Events: one per ICT cycle
CREATE TABLE events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  unit_name     TEXT NOT NULL,
  formation     TEXT NOT NULL,
  start_date    DATE NOT NULL,
  end_date      DATE NOT NULL,
  admin_slug    TEXT UNIQUE NOT NULL,
  company_slug  TEXT UNIQUE NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  status        TEXT DEFAULT 'active' CHECK (status IN ('active', 'closed'))
);

-- Platoons within an event
CREATE TABLE platoons (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  access_slug   TEXT UNIQUE NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Sections within a platoon
CREATE TABLE sections (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platoon_id      UUID NOT NULL REFERENCES platoons(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  access_slug     TEXT UNIQUE NOT NULL,
  total_strength  INT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Soldiers: the namelist. Never deleted — RTU flips status.
CREATE TABLE soldiers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id  UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  rank        TEXT NOT NULL,
  full_name   TEXT NOT NULL,
  sort_order  INT DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'rtu')),
  rtu_at      TIMESTAMPTZ,
  rtu_reason  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Strength reports: append-only, latest flagged
CREATE TABLE strength_reports (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id        UUID NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  submitted_by      TEXT NOT NULL,
  submitted_at      TIMESTAMPTZ DEFAULT NOW(),
  current_strength  INT NOT NULL,
  ooc_count         INT NOT NULL DEFAULT 0,
  mc_count          INT NOT NULL DEFAULT 0,
  total_strength    INT NOT NULL,
  is_latest         BOOLEAN NOT NULL DEFAULT TRUE
);

-- Soldier statuses per report
CREATE TABLE soldier_statuses (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strength_report_id  UUID NOT NULL REFERENCES strength_reports(id) ON DELETE CASCADE,
  soldier_id          UUID NOT NULL REFERENCES soldiers(id),
  status              TEXT NOT NULL CHECK (status IN ('present', 'ooc', 'mc')),
  ooc_reason          TEXT,
  mc_until_date       DATE,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_strength_reports_section_latest
  ON strength_reports (section_id, is_latest)
  WHERE is_latest = TRUE;

CREATE INDEX idx_soldiers_section_active
  ON soldiers (section_id, sort_order)
  WHERE status = 'active';

CREATE INDEX idx_soldier_statuses_report
  ON soldier_statuses (strength_report_id);

-- ============================================================
-- FUNCTION: rtu_soldier
-- Marks a soldier as RTU'd and decrements section total_strength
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
  SELECT section_id INTO v_section_id
  FROM soldiers
  WHERE id = p_soldier_id AND status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Soldier % not found or already RTU', p_soldier_id;
  END IF;

  UPDATE soldiers
  SET status = 'rtu', rtu_at = NOW(), rtu_reason = p_rtu_reason
  WHERE id = p_soldier_id;

  UPDATE sections
  SET total_strength = GREATEST(total_strength - 1, 0)
  WHERE id = v_section_id;
END;
$$;

-- ============================================================
-- FUNCTION: submit_strength_report
-- Atomically replaces the latest report for a section.
-- Guard: submitted count must match section total_strength.
-- ============================================================
CREATE OR REPLACE FUNCTION submit_strength_report(
  p_section_id       UUID,
  p_submitted_by     TEXT,
  p_soldier_statuses JSONB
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
  v_section_total    INT;
BEGIN
  -- Count statuses from submitted payload
  SELECT
    COUNT(*) FILTER (WHERE (value->>'status') = 'present'),
    COUNT(*) FILTER (WHERE (value->>'status') = 'ooc'),
    COUNT(*) FILTER (WHERE (value->>'status') = 'mc')
  INTO v_current_strength, v_ooc_count, v_mc_count
  FROM jsonb_array_elements(p_soldier_statuses);

  v_total_strength := v_current_strength + v_ooc_count + v_mc_count;

  -- Guard: count must match section's locked total_strength
  SELECT total_strength INTO v_section_total
  FROM sections WHERE id = p_section_id;

  IF v_total_strength != v_section_total THEN
    RAISE EXCEPTION 'Status count (%) does not match section total_strength (%)',
      v_total_strength, v_section_total;
  END IF;

  -- Unset previous latest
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

  -- Insert individual soldier statuses
  INSERT INTO soldier_statuses (strength_report_id, soldier_id, status, ooc_reason, mc_until_date)
  SELECT
    v_report_id,
    (s->>'soldier_id')::UUID,
    s->>'status',
    s->>'ooc_reason',
    (s->>'mc_until_date')::DATE
  FROM jsonb_array_elements(p_soldier_statuses) AS s;

  RETURN v_report_id;
END;
$$;

-- ============================================================
-- VIEW: platoon_strength_summary
-- ============================================================
CREATE VIEW platoon_strength_summary AS
SELECT
  pl.id                                       AS platoon_id,
  pl.name                                     AS platoon_name,
  pl.access_slug,
  pl.event_id,
  COUNT(s.id)                                 AS section_count,
  COALESCE(SUM(sr.current_strength), 0)       AS total_current,
  COALESCE(SUM(sr.ooc_count), 0)              AS total_ooc,
  COALESCE(SUM(sr.mc_count), 0)               AS total_mc,
  COALESCE(SUM(s.total_strength), 0)          AS total_strength,
  MAX(sr.submitted_at)                        AS last_updated,
  COUNT(sr.id)                                AS sections_reported,
  COUNT(s.id) - COUNT(sr.id)                  AS sections_pending
FROM platoons pl
JOIN sections s ON s.platoon_id = pl.id
LEFT JOIN strength_reports sr
  ON sr.section_id = s.id AND sr.is_latest = TRUE
GROUP BY pl.id, pl.name, pl.access_slug, pl.event_id;

-- ============================================================
-- ROW LEVEL SECURITY
-- Phase 1: permissive anon access (slugs are unguessable)
-- Tighten in Phase 2 with proper auth.
-- ============================================================
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE platoons ENABLE ROW LEVEL SECURITY;
ALTER TABLE sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE soldiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE strength_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE soldier_statuses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anon_read" ON events FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read" ON platoons FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read" ON sections FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read" ON soldiers FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read" ON strength_reports FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read" ON soldier_statuses FOR SELECT TO anon USING (true);

-- Only allow inserts for strength reports (submissions); all other writes via service role
CREATE POLICY "anon_insert_reports" ON strength_reports FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "anon_insert_statuses" ON soldier_statuses FOR INSERT TO anon WITH CHECK (true);
