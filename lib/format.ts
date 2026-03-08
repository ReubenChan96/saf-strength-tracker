import { SectionWithReport } from './supabase/types'

function formatTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('en-SG', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('en-SG', { day: 'numeric', month: 'short' }).toUpperCase()
}

export function formatPlatoonSummary(
  platoonName: string,
  sections: SectionWithReport[]
): string {
  const now = new Date()
  const timeStr = formatTime(now.toISOString())
  const dateStr = formatDate(now.toISOString())

  const sectionLines = sections.map((s) => {
    const r = s.latest_report
    if (!r) return `${s.name.toUpperCase()}: NO REPORT`
    return `${s.name.toUpperCase()}: ${r.current_strength} CURR / ${r.ooc_count} OOC / ${r.mc_count} MC`
  })

  const totalCurr = sections.reduce((acc, s) => acc + (s.latest_report?.current_strength ?? 0), 0)
  const totalOoc = sections.reduce((acc, s) => acc + (s.latest_report?.ooc_count ?? 0), 0)
  const totalMc = sections.reduce((acc, s) => acc + (s.latest_report?.mc_count ?? 0), 0)
  const totalStr = sections.reduce((acc, s) => acc + s.total_strength, 0)
  const totalPresent = totalCurr + totalOoc + totalMc

  return [
    `${platoonName.toUpperCase()} STRENGTH STATE (${timeStr}H ${dateStr})`,
    ...sectionLines,
    `PLT TTL: ${totalCurr} CURR / ${totalOoc} OOC / ${totalMc} MC | STR ${totalPresent}/${totalStr}`,
  ].join('\n')
}

export function formatCompanySummary(
  companyName: string,
  platoons: { name: string; sections: SectionWithReport[] }[]
): string {
  const now = new Date()
  const timeStr = formatTime(now.toISOString())
  const dateStr = formatDate(now.toISOString())

  const platoonLines = platoons.map((pl) => {
    const curr = pl.sections.reduce((a, s) => a + (s.latest_report?.current_strength ?? 0), 0)
    const ooc = pl.sections.reduce((a, s) => a + (s.latest_report?.ooc_count ?? 0), 0)
    const mc = pl.sections.reduce((a, s) => a + (s.latest_report?.mc_count ?? 0), 0)
    const str = pl.sections.reduce((a, s) => a + s.total_strength, 0)
    return `${pl.name.toUpperCase()}: ${curr} CURR / ${ooc} OOC / ${mc} MC | ${curr + ooc + mc}/${str}`
  })

  const totalCurr = platoons.flatMap(p => p.sections).reduce((a, s) => a + (s.latest_report?.current_strength ?? 0), 0)
  const totalOoc = platoons.flatMap(p => p.sections).reduce((a, s) => a + (s.latest_report?.ooc_count ?? 0), 0)
  const totalMc = platoons.flatMap(p => p.sections).reduce((a, s) => a + (s.latest_report?.mc_count ?? 0), 0)
  const totalStr = platoons.flatMap(p => p.sections).reduce((a, s) => a + s.total_strength, 0)

  return [
    `${companyName.toUpperCase()} STRENGTH STATE (${timeStr}H ${dateStr})`,
    ...platoonLines,
    `COY TTL: ${totalCurr} CURR / ${totalOoc} OOC / ${totalMc} MC | STR ${totalCurr + totalOoc + totalMc}/${totalStr}`,
  ].join('\n')
}

export { formatTime, formatDate }
