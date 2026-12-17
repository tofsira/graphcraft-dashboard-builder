// Tables typed for printing (statistics offices, annual reports): titles on top, headings spread over several
// rows, empty spacer columns, row names indented across columns, totals heading their own block.
// This turns one of those into a plain table. Returns null when the sheet is not laid out like that.
import { parseNumber } from "./dataset.ts"

export type Report = { title: string; rows: (string | number)[][]; shares: boolean; totals: number }

const clean = (v: unknown) => (v == null ? "" : String(v).replace(/[.…]{2,}/g, " ").replace(/\s+/g, " ").trim())
const GAP = /^(-\s*-|-|–|n\.?a\.?|\.\.\.?)$/i
const THAI = /[฀-๿]/
const YEAR = /^(19|20|24|25)\d{2}$/
const NOTE = /^(หมายเหตุ|ที่มา|remark|note|source)/i
const GRAND = /^((grand )?total$|ทั่วราชอาณาจักร|ทั่วประเทศ|nationwide|whole kingdom)/i
const num = (v: unknown) => (typeof v === "number" ? v : parseNumber(clean(v))?.value)
const isWord = (v: unknown) => { const s = clean(v); return typeof v !== "number" && s !== "" && !GAP.test(s) && !parseNumber(s) }
/** "จังหวัด1" carries a footnote mark, not a name */
const unmarked = (s: string) => s.replace(/(?<=[฀-๿a-z)])[1-9]$/i, "")
/** bilingual headings repeat in English: keep the Thai lines, and any line with no letters ("1 - 2") */
const oneLanguage = (lines: string[]) => (lines.some((l) => THAI.test(l)) ? lines.filter((l) => THAI.test(l) || !/[a-z]/i.test(l)) : lines).map(unmarked).join(" ")

export function readReport(grid: unknown[][]): Report | null {
  const width = grid.reduce((w, r) => Math.max(w, r.length), 0)
  const cols = [...Array(width).keys()]
  const figures = grid.map((r) => r.filter((c) => num(c) !== undefined && !YEAR.test(clean(c))).length)
  const probe = grid.filter((_, i) => figures[i] >= 2)
  if (probe.length < 3) return null
  const count = (c: number, ok: (v: unknown) => boolean) => probe.filter((r) => ok(r[c])).length
  const wordy = cols.filter((c) => count(c, isWord) >= probe.length * 0.3)
  const dense = cols.filter((c) => count(c, (v) => num(v) !== undefined || GAP.test(clean(v))) >= probe.length * 0.8)
  // row names end at the last column of words that still has columns of figures to its right
  const labelEnd = [...wordy].reverse().find((c) => dense.filter((d) => d > c && !wordy.some((w) => w > c && w <= d)).length >= 2)
  if (labelEnd === undefined) return null
  const data: number[] = []
  for (let c = labelEnd + 1; c < width; c++) {
    // the first column of words after the figures repeats the row names in another language
    if (data.length && count(c, isWord) > 0) break
    if (count(c, (v) => num(v) !== undefined || GAP.test(clean(v))) >= probe.length * 0.5) data.push(c)
  }
  // spacer columns are what sets a printed layout apart from an ordinary table
  if (data.length < 2 || data[data.length - 1] - data[0] + 1 - data.length < 2) return null

  const isData = (r: unknown[]) => data.some((c) => num(r[c]) !== undefined && !YEAR.test(clean(r[c])))
  const first = grid.findIndex((r) => data.filter((c) => num(r[c]) !== undefined && !YEAR.test(clean(r[c]))).length >= 2)
  const head = grid.slice(0, first).filter((r) => data.some((c) => clean(r[c])))
  const title = clean(grid.slice(0, first).find((r) => clean(r[0]) && !data.some((c) => clean(r[c])))?.[0])
  const names = data.map((c, k) => {
    const next = data[k + 1]
    const lines = head.map((r, i) => {
      // a heading over several columns ("Region") names the group, not this column
      const spans = next !== undefined && !clean(r[next]) && head.slice(i + 1).some((x) => clean(x[next])) && head.slice(i + 1).some((x) => clean(x[c]))
      return spans ? "" : clean(r[c])
    }).filter(Boolean)
    return oneLanguage(lines) || `Column ${k + 1}`
  })
  const itemName = oneLanguage(head.map((r) => clean(r[0])).filter(Boolean).slice(0, 1)) || "Item"

  type Line = { label: string; values: (number | string)[]; context: string }
  const blocks: Line[][] = [[]]
  let gap = false, context = "", pending: { label: string; at: number; level: number } | null = null
  const headerRows = new Set(head)
  for (let i = 0; i < grid.length; i++) {
    const r = grid[i]
    if (headerRows.has(r)) continue
    const parts = r.slice(0, labelEnd + 1).map(clean)
    const level = parts.findIndex(Boolean), label = parts.filter(Boolean).join(" ")
    if (NOTE.test(label) && i > first) break
    if (!isData(r)) {
      // a page break repeats the headings in the middle of a block, so it does not end the block
      if (data.some((c) => isWord(r[c]))) gap = false
      else if (label && i >= first) { context = label; pending = { label, at: i, level } }
      else if (!label && i > first) gap = true
      continue
    }
    let name = label
    if (pending && pending.at === i - 1 && pending.level === level && /^(และ|หรือ|ฯลฯ|\()/.test(label)) name = `${pending.label} ${label}`
    pending = null
    if (gap && blocks[blocks.length - 1].length) blocks.push([])
    gap = false
    blocks[blocks.length - 1].push({ label: unmarked(name) || `Row ${i + 1}`, values: data.map((c) => num(r[c]) ?? ""), context })
  }

  let totals = 0, heads = 0, percent = 0
  const out: { group: string; label: string; values: (number | string)[] }[] = []
  for (const block of blocks) {
    const [top, ...rest] = block
    if (!top) continue
    const sums = rest.length >= 2 && data.some((_, k) => {
      const v = top.values[k], parts = rest.map((x) => x.values[k]).filter((x): x is number => typeof x === "number")
      return typeof v === "number" && v !== 0 && parts.length >= 2 && Math.abs(v - parts.reduce((s, x) => s + x, 0)) <= Math.max(Math.abs(v) * 0.003, 0.05)
    })
    if (sums) { heads++; totals++; if (top.values.every((v) => typeof v !== "number" || Math.abs(v - 100) < 0.5)) percent++ }
    for (const line of sums ? rest : block) {
      if (GRAND.test(line.label)) { totals++; continue }
      out.push({ group: sums ? top.label : line.context, label: line.label, values: line.values })
    }
  }
  if (out.length < 2) return null
  const grouped = heads > 0 && new Set(out.map((o) => o.group)).size > 1
  const seen = new Map<string, number>()
  const rows = out.map((o) => {
    const n = (seen.get(o.label) ?? 0) + 1
    seen.set(o.label, n)
    const label = n > 1 ? `${o.label} (${n})` : o.label
    return [...(grouped ? [o.group || "Overview", label] : [label]), ...o.values]
  })
  const headers = [...(grouped ? ["Group", itemName] : [itemName]), ...names.map((n, k) => (names.indexOf(n) < k ? `${n} (${k + 1})` : n))]
  return { title, rows: [headers, ...rows], shares: grouped && percent >= heads / 2, totals }
}
