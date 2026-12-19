import { isDisplayableEvidence } from '../utils/evidence-policy'
import { validVisualRows } from '../utils/visual-policy'
import type { Payload } from 'payload'

export async function StructuredVisuals({ payload, values }: { payload: Payload; values: unknown }) {
  if (!Array.isArray(values) || !values.length) return null
  const ids = values.map((value) => typeof value === 'object' && value !== null ? value.id : value)
  const result = await payload.find({ collection: 'structuredVisuals', where: { and: [{ id: { in: ids } }, { visualStatus: { equals: 'reviewed' } }] }, limit: ids.length, overrideAccess: true, depth: 1 })
  return <>{result.docs.map((visual) => {
    const source = visual.source
    if (!source || typeof source !== 'object' || !isDisplayableEvidence(source)) return null
    const rows = visual.rows ?? []
    if (!validVisualRows(visual.kind, rows, visual.edges ?? [])) return null
    const max = Math.max(0, ...rows.map((row) => row.originalValue ?? 0))
    const positions = new Map(rows.map((row, i) => [row.key, 35 + i * 70]))
    return <figure key={visual.id} className="structured-visual">
      <figcaption><strong>{visual.title}</strong><p>{visual.description}</p></figcaption>
      {visual.kind === 'bar_chart' && <svg viewBox={`0 0 400 ${Math.max(40, rows.length * 38)}`} role="img" aria-label={visual.description} style={{ maxWidth: '100%', width: 500 }}>
        {rows.map((row, index) => <g key={row.key}><rect x="0" y={index * 38 + 4} width={max ? (row.originalValue ?? 0) / max * 250 : 0} height="24" fill="#087e83" /><text x="260" y={index * 38 + 21} fontSize="12" fill="currentColor">{row.label}: {row.originalValue} {visual.units}</text></g>)}
      </svg>}
      {['flowchart', 'concept_map'].includes(visual.kind) && <svg viewBox={`0 0 320 ${rows.length * 70}`} role="img" aria-label={visual.description} style={{ maxWidth: '100%', width: 320 }}>
        {(visual.edges ?? []).map((edge, index) => <line key={index} x1="160" x2="160" y1={(positions.get(edge.from) ?? 0) + 18} y2={(positions.get(edge.to) ?? 0) - 18} stroke="#087e83" strokeWidth="2" />)}
        {rows.map((row, index) => <g key={row.key}><rect x="35" y={index * 70 + 15} width="250" height="40" rx="5" fill="#e2f5f4" stroke="#087e83" /><text x="160" y={index * 70 + 40} textAnchor="middle" fontSize="14" fill="#10242a">{row.label}</text></g>)}
      </svg>}
      {visual.kind === 'timeline' ? <ol>{rows.map((row) => <li key={row.key}>{row.label}{row.text ? `: ${row.text}` : ''}</li>)}</ol> :
        <table><caption>داده‌ها و توضیح جایگزین</caption><thead><tr><th scope="col">عنوان</th><th scope="col">مقدار</th></tr></thead><tbody>{rows.map((row) => <tr key={row.key}><th scope="row">{row.label}</th><td>{visual.kind === 'bar_chart' ? `${row.originalValue} ${visual.units ?? ''}` : row.text}</td></tr>)}</tbody></table>}
      {!!visual.edges?.length && <ul aria-label="روابط">{visual.edges.map((edge, index) => <li key={index}>{rows.find((row) => row.key === edge.from)?.label} ← {rows.find((row) => row.key === edge.to)?.label} {edge.label}</li>)}</ul>}
      <p>{[visual.population, visual.period, visual.limitations, visual.uncertainty, visual.transformation].filter(Boolean).join(' · ')}</p>
      <a href={source.sourceUrl} rel="noreferrer noopener" target="_blank">{source.title}</a>
    </figure>
  })}</>
}
