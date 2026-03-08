export type SoldierStatus = 'present' | 'ooc' | 'mc'
export type SoldierLifecycleStatus = 'active' | 'rtu'
export type EventStatus = 'active' | 'closed'

export interface Event {
  id: string
  name: string
  unit_name: string
  formation: string
  start_date: string
  end_date: string
  admin_slug: string
  company_slug: string
  created_at: string
  status: EventStatus
}

export interface Platoon {
  id: string
  event_id: string
  name: string
  access_slug: string
  created_at: string
}

export interface Section {
  id: string
  platoon_id: string
  name: string
  access_slug: string
  total_strength: number
  created_at: string
}

export interface Soldier {
  id: string
  section_id: string
  rank: string
  full_name: string
  sort_order: number
  status: SoldierLifecycleStatus
  rtu_at: string | null
  rtu_reason: string | null
  created_at: string
}

export interface StrengthReport {
  id: string
  section_id: string
  submitted_by: string
  submitted_at: string
  current_strength: number
  ooc_count: number
  mc_count: number
  total_strength: number
  is_latest: boolean
}

export interface SoldierStatusRecord {
  id: string
  strength_report_id: string
  soldier_id: string
  status: SoldierStatus
  ooc_reason: string | null
  mc_until_date: string | null
  created_at: string
}

// Composed types used across pages

export interface SoldierWithStatus {
  soldier_id: string
  rank: string
  full_name: string
  status: SoldierStatus
  ooc_reason?: string
  mc_until_date?: string
}

export interface SectionWithReport {
  id: string
  name: string
  access_slug: string
  total_strength: number
  latest_report: {
    id: string
    submitted_by: string
    submitted_at: string
    current_strength: number
    ooc_count: number
    mc_count: number
    total_strength: number
    soldier_statuses: SoldierWithStatus[]
  } | null
  rtu_soldiers: {
    id: string
    rank: string
    full_name: string
    rtu_at: string
    rtu_reason: string | null
  }[]
}

export interface PlatoonWithSections {
  id: string
  name: string
  access_slug: string
  sections: SectionWithReport[]
}
