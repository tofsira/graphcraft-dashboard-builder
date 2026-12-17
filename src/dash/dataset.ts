// Reads pasted or uploaded tables and says what is in them. Pure functions, no UI, no imports,
// so the same file runs in the browser and in scripts/check-data.ts.

export type ColType = "date" | "number" | "category" | "boolean" | "id" | "text" | "mixed" | "empty"
export type Role = "time" | "dimension" | "metric" | "target" | "id" | "ignore"
export type Grain = "day" | "week" | "month" | "quarter" | "year"

export type Column = {
  name: string; type: ColType; role: Role
  missing: number; distinct: number; sample: string[]
  grain?: Grain; dateOrder?: "dmy" | "mdy" | "ambiguous"; unit?: "currency" | "percent"
}
export type Skipped = { row: number; reason: string }
export type Profile = {
  delimiter: string; headerRow: number; headers: string[]; rows: string[][]; columns: Column[]
  skipped: Skipped[]; shape: "tidy" | "wide"; wideColumns: string[]; warnings: string[]
  /** things we guessed or repaired that the owner should look at before we build */
  doubts: string[]
}

const MISSING = new Set(["", "na", "n.a.", "..", "...", "- -", "n/a", "null", "none", "nan", "-", "—", "–", "#n/a", "#value!", "ไม่มี"])
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
export const isMissing = (s: string) => MISSING.has(s.trim().toLowerCase())

/* ---------- delimited text ---------- */
export function detectDelimiter(text: string): string {
  const lines = text.split("\n").filter((l) => l.trim()).slice(0, 25)
  let best = ",", bestScore = -1
  for (const d of [",", ";", "\t", "|"]) {
    const counts = lines.map((l) => splitLine(l, d).length - 1)
    const min = Math.min(...counts)
    if (min < 1) continue
    const mean = counts.reduce((a, b) => a + b, 0) / counts.length
    const spread = counts.reduce((a, b) => a + Math.abs(b - mean), 0) / counts.length
    const score = min * 10 - spread * 5 + (d === "," ? 0.5 : 0)
    if (score > bestScore) { bestScore = score; best = d }
  }
  return best
}
function splitLine(line: string, d: string): string[] {
  const out: string[] = []; let cur = "", q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === d) { out.push(cur); cur = "" }
    else cur += c
  }
  out.push(cur); return out
}
/** Quote-aware: a quoted cell may hold the delimiter and line breaks. */
export function parseDelimited(text: string, d: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cur = "", q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === d) { row.push(cur); cur = "" }
    else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = "" }
    else cur += c
  }
  row.push(cur); if (row.length > 1 || row[0] !== "") rows.push(row)
  return rows
}

/* ---------- numbers ---------- */
export function parseNumber(raw: string): { value: number; unit?: "currency" | "percent" } | null {
  let s = raw.trim()
  if (!s || isMissing(s)) return null
  let neg = false, unit: "currency" | "percent" | undefined
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1) }
  if (/-$/.test(s)) { neg = true; s = s.slice(0, -1) }
  if (/^[-−]/.test(s)) { neg = !neg; s = s.slice(1) }
  if (/[$€£¥฿]/.test(s)) { unit = "currency"; s = s.replace(/[$€£¥฿]/g, "") }
  if (/^(usd|eur|gbp|thb)\s/i.test(s)) { unit = "currency"; s = s.replace(/^[a-z]{3}\s/i, "") }
  if (/%$/.test(s)) { unit = "percent"; s = s.slice(0, -1) }
  s = s.replace(/\s/g, "")
  let mult = 1
  const suf = /([kmb])$/i.exec(s)
  if (suf) { mult = { k: 1e3, m: 1e6, b: 1e9 }[suf[1].toLowerCase() as "k" | "m" | "b"]; s = s.slice(0, -1) }
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "")
  else if (s.includes(",")) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : /,\d{1,2}$/.test(s) ? s.replace(",", ".") : s
  if (!/^\d*\.?\d+(e[+-]?\d+)?$/i.test(s)) return null
  const v = Number(s) * mult
  return Number.isFinite(v) ? { value: neg ? -v : v, unit } : null
}

/* ---------- dates ---------- */
export type ParsedDate = { key: string; grain: Grain; order?: "dmy" | "mdy" | "ambiguous" }
const pad = (n: number | string) => String(n).padStart(2, "0")
/** 1900s and 2000s, plus the Thai Buddhist calendar */
const YEAR = /^(19|20|24|25)\d{2}$/
const YEAR_WORD = /^(พ\.ศ\.|ค\.ศ\.|ปีงบประมาณ|ปี|FY)\s*/i
const TH_MONTHS = [["มกราคม", "ม.ค."], ["กุมภาพันธ์", "ก.พ."], ["มีนาคม", "มี.ค."], ["เมษายน", "เม.ย."], ["พฤษภาคม", "พ.ค."], ["มิถุนายน", "มิ.ย."], ["กรกฎาคม", "ก.ค."], ["สิงหาคม", "ส.ค."], ["กันยายน", "ก.ย."], ["ตุลาคม", "ต.ค."], ["พฤศจิกายน", "พ.ย."], ["ธันวาคม", "ธ.ค."]]
export function parseDate(raw: string, header = ""): ParsedDate | null {
  let s = raw.trim()
  if (!s || isMissing(s)) return null
  if (/[\u0E00-\u0E7F]/.test(s)) TH_MONTHS.forEach(([full, short], i) => { s = s.replace(full, MONTHS[i]).replace(short, MONTHS[i]) })
  s = s.replace(YEAR_WORD, "")
  let m: RegExpExecArray | null
  if ((m = /^(\d{4})-(\d{2})-(\d{2})([T ].*)?$/.exec(s))) return { key: `${m[1]}-${m[2]}-${m[3]}`, grain: "day" }
  if ((m = /^(\d{4})[-/](\d{1,2})$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12) return { key: `${m[1]}-${pad(m[2])}`, grain: "month" }
  if ((m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(s))) return { key: `${m[1]}-${pad(m[2])}-${pad(m[3])}`, grain: "day" }
  if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s))) {
    const a = +m[1], b = +m[2], y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
    if (a > 12 && b <= 12) return { key: `${y}-${pad(b)}-${pad(a)}`, grain: "day", order: "dmy" }
    if (b > 12 && a <= 12) return { key: `${y}-${pad(a)}-${pad(b)}`, grain: "day", order: "mdy" }
    if (a > 12 && b > 12) return null
    return { key: `${y}-${pad(a)}-${pad(b)}`, grain: "day", order: "ambiguous" }
  }
  if ((m = /^([a-z]{3})[a-z]*\.?,?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(s)) && MONTHS.includes(m[1].toLowerCase())) return { key: `${m[3]}-${pad(MONTHS.indexOf(m[1].toLowerCase()) + 1)}-${pad(m[2])}`, grain: "day" }
  if ((m = /^(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})$/i.exec(s)) && MONTHS.includes(m[2].toLowerCase())) return { key: `${m[3]}-${pad(MONTHS.indexOf(m[2].toLowerCase()) + 1)}-${pad(m[1])}`, grain: "day" }
  if ((m = /^([a-z]{3})[a-z]*\.?[ -]'?(\d{2}|\d{4})$/i.exec(s)) && MONTHS.includes(m[1].toLowerCase())) return { key: `${m[2].length === 2 ? 2000 + +m[2] : m[2]}-${pad(MONTHS.indexOf(m[1].toLowerCase()) + 1)}`, grain: "month" }
  if ((m = /^(\d{4})[- ]?Q([1-4])$/i.exec(s)) || (m = /^Q([1-4])[- ]?(\d{4})$/i.exec(s))) { const [y, q] = s[0].toLowerCase() === "q" ? [m[2], m[1]] : [m[1], m[2]]; return { key: `${y}-Q${q}`, grain: "quarter" } }
  if ((m = /^(\d{4})-?W(\d{1,2})$/i.exec(s))) return { key: `${m[1]}-W${pad(m[2])}`, grain: "week" }
  if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?$/i.test(s)) return { key: `M${pad(MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1)}`, grain: "month" }
  if (/year|yr|ปี/i.test(header) && YEAR.test(s)) return { key: s, grain: "year" }
  if (/date|time|created|updated|at$|วัน/i.test(header)) {
    if (/^\d{10}$/.test(s)) return { key: new Date(+s * 1000).toISOString().slice(0, 10), grain: "day" }
    if (/^\d{13}$/.test(s)) return { key: new Date(+s).toISOString().slice(0, 10), grain: "day" }
    if (/^\d{5}$/.test(s) && +s > 20000 && +s < 70000) return { key: new Date(Date.UTC(1899, 11, 30) + +s * 864e5).toISOString().slice(0, 10), grain: "day" }
  }
  return null
}

/* ---------- table ---------- */
const ROW_SUM = /^(grand\s+)?(total|sum|average|avg|ytd)\b/i
const CLOCK = /^\d{1,2}:\d{2}(:\d{2})?(\s?[ap]\.?m\.?)?$/i
/** numbers that mean nothing when added together */
const NOT_ADDITIVE = /unit.?price|price.?(per|each)|^(price|msrp|age)$|unit.?cost|\beach$|per.?unit|balance|on.?hand|rating|latitude|longitude|temperature|ราคาต่อ|คงเหลือ|อายุ/i
const METRIC_RANK = [/sales|revenue|amount|total|turnover|ยอด|รายได้/i, /profit|income|earnings|กำไร/i, /qty|quantity|units|orders|volume|จำนวน/i]
/** lower is more likely the number people opened the file to see */
export const metricRank = (name: string) => { const i = METRIC_RANK.findIndex((r) => r.test(name)); return i < 0 ? METRIC_RANK.length : i }
const SPLIT_NAME = /category|product|item|department|region|branch|store|channel|segment|type|ประเภท|สาขา|หมวด|สินค้า|ภาค/i
const TOTAL = /^(grand\s+)?(total|sum|subtotal|all)\b|^(nationwide|whole kingdom)\b|^(รวม|ยอดรวม|ทั่วราชอาณาจักร|ทั่วประเทศ)/i
const BOOL = new Set(["true", "false", "yes", "no", "y", "n", "t", "f"])

export function profileTable(input: string): Profile {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
  const delimiter = detectDelimiter(text)
  const { rows: all, others } = oneTable(parseDelimited(text, delimiter))
  const skipped: Skipped[] = [], warnings: string[] = [], doubts: string[] = []
  if (all.length === 0) return { delimiter, headerRow: 0, headers: [], rows: [], columns: [], skipped, shape: "tidy", wideColumns: [], warnings: ["Nothing to read."], doubts }
  if (others) doubts.push("This sheet holds more than one table. We used the biggest one. For another, save it as its own file.")

  const filled = (r: string[]) => r.filter((c) => c.trim() !== "").length
  const widest = Math.max(...all.slice(0, 30).map(filled))
  const isTextRow = (r: string[]) => { const f = r.filter((c) => c.trim() !== ""); return f.length > 0 && f.filter((c) => parseNumber(c) === null || parseDate(c) || YEAR.test(c.trim())).length / f.length >= 0.6 }
  let headerRow = 0
  for (let i = 0; i < Math.min(all.length - 1, 12); i++) {
    if (filled(all[i]) >= Math.max(2, widest * 0.6) && isTextRow(all[i]) && filled(all[i + 1]) >= Math.max(2, widest * 0.6)) { headerRow = i; break }
  }
  // two header rows ("Population" over "2022, 2023"): the lower one names the columns
  const under = all[headerRow + 1]
  if (under && !(under[0] ?? "").trim() && filled(under) >= 2 && isTextRow(under)) headerRow++
  // no header at all: the first row is already data
  const first = all[headerRow].filter((c) => c.trim() !== "")
  const days = first.filter((c) => parseDate(c)?.grain === "day").length
  if (headerRow === 0 && all.length > 1 && (days === 1 || days === 2 || first.filter((c) => parseNumber(c) && !YEAR.test(c.trim())).length / first.length >= 0.5)) {
    headerRow = -1
    doubts.push("The first row looks like data, not column names. We named the columns Column 1, 2, 3. Add a row of names to your file for clearer charts.")
  }
  for (let i = 0; i < headerRow; i++) skipped.push({ row: i + 1, reason: "Above the header row (looks like a title or note)" })

  const width = Math.max(...all.slice(Math.max(headerRow, 0)).map((r) => r.length))
  const above = headerRow > 0 && filled(all[headerRow - 1]) >= 2 ? all[headerRow - 1] : []
  const seen = new Map<string, number>()
  const headers = Array.from({ length: width }, (_, i) => {
    const h = (all[headerRow]?.[i] ?? "").trim() || (above[i] ?? "").trim() || `Column ${i + 1}`
    const n = (seen.get(h) ?? 0) + 1; seen.set(h, n)
    return n > 1 ? `${h} (${n})` : h
  })

  let rows: string[][] = []
  const dup = new Set<string>(); let dupes = 0
  all.slice(headerRow + 1).forEach((r, k) => {
    const rowNo = headerRow + 2 + k
    const cells = Array.from({ length: width }, (_, i) => (r[i] ?? "").trim())
    if (filled(cells) < Math.max(1, width * 0.3) && width > 2) { skipped.push({ row: rowNo, reason: "Mostly empty" }); return }
    if (TOTAL.test(cells[0]) || (cells.length > 1 && TOTAL.test(cells[1]) && cells[0] === "")) { skipped.push({ row: rowNo, reason: "Totals row" }); return }
    const key = cells.join("\u0001"); if (dup.has(key)) dupes++; else dup.add(key)
    rows.push(cells)
  })
  if (dupes) warnings.push(`${dupes} duplicate row${dupes > 1 ? "s" : ""}. Kept. You can remove them.`)

  const parts = subtotals(headers, rows)
  if (parts.length) {
    const named = rows[parts[parts.length - 1]].find((c) => c && !parseNumber(c))
    doubts.push(`We left out ${parts.length} row${parts.length > 1 ? "s" : ""} that add up the rows under ${parts.length > 1 ? "them" : "it"}${named ? `, such as “${named}”` : ""}, so nothing is counted twice.`)
    for (const i of parts) skipped.push({ row: headerRow + 2 + i, reason: "Adds up the rows under it" })
    rows = rows.filter((_, i) => !parts.includes(i))
  }

  // wide: months (or years) run across the columns. Turn them into rows, so they chart over time.
  let wideColumns: string[] = []
  const across = headers.map((_, i) => i).filter((i) => {
    if (i === 0 || !parseDate(headers[i], "year date")) return false
    const vals = rows.map((r) => r[i]).filter((v) => !isMissing(v))
    return vals.length > 0 && vals.filter((v) => parseNumber(v)).length / vals.length >= 0.9
  })
  let names = headers
  if (across.length >= 3) {
    const keep = headers.map((_, i) => i).filter((i) => !across.includes(i) && !ROW_SUM.test(headers[i]))
    wideColumns = across.map((i) => headers[i])
    names = [...keep.map((i) => headers[i]), wideColumns.every((h) => parseDate(h, "year date")?.grain === "year") ? "Year" : "Month", "Value"]
    rows = rows.flatMap((r) => across.filter((i) => !isMissing(r[i])).map((i) => [...keep.map((k) => r[k]), headers[i], r[i]]))
  }

  const columns: Column[] = names.map((name, ci) => describe(name, rows.map((r) => r[ci])))

  // a number column named like a goal (target, budget, quota) is the target for another number column
  const nums = columns.filter((c) => c.role === "metric")
  if (nums.length >= 2) for (const c of nums) if (TARGET_NAME.test(c.name) && nums.some((o) => o !== c && !TARGET_NAME.test(o.name))) c.role = "target"

  const shape: Profile["shape"] = wideColumns.length ? "wide" : "tidy"
  if (shape === "wide") warnings.push(`Your months or years ran across ${wideColumns.length} columns, so we turned them into rows to chart over time.`)

  if (!columns.some((c) => c.role === "metric")) doubts.push("There are no numbers to add up, so the dashboard counts rows instead.")
  const title = all.slice(0, Math.max(headerRow, 0)).flat().join(" ")
  if (wideColumns.length && /ร้อยละ|อัตรา|percent|\brate\b|average|%/i.test(title)) doubts.push("These look like percentages or averages. The dashboard adds them up, which may not mean anything.")

  if (rows.length < 5) warnings.push(`Only ${rows.length} row${rows.length === 1 ? "" : "s"}: enough for a ranking or numbers, not for a trend.`)
  for (const c of columns) {
    if (c.type !== "empty" && c.missing / Math.max(rows.length, 1) > 0.2) warnings.push(`${c.name}: ${c.missing} of ${rows.length} values are empty.`)
    if (c.type === "mixed") warnings.push(`${c.name} mixes numbers or dates with text. Left out until you choose.`)
    if (c.type === "category" && c.distinct > 30) warnings.push(`${c.name} has ${c.distinct} values. Charts show the top few and group the rest as Other.`)
    if (c.role !== "ignore" && c.distinct === 1 && rows.length > 1) warnings.push(`${c.name} has the same value in every row.`)
  }
  return { delimiter, headerRow, headers: names, rows, columns, skipped, shape, wideColumns, warnings, doubts }
}

/** A table lifted out of a printed report: row names (after their group, if any), then figures. Nothing to guess. */
export function profileReport(text: string): Profile {
  const [headers = [], ...rows] = parseDelimited(text, ",")
  const names = headers[0] === "Group" ? 2 : 1
  const columns = headers.map((h, i): Column => {
    const c = describe(h, rows.map((r) => r[i] ?? ""))
    return i < names ? { ...c, type: "category", role: "dimension" } : { ...c, type: "number", role: "metric", unit: undefined }
  })
  return { delimiter: ",", headerRow: 0, headers, rows, columns, skipped: [], shape: "tidy", wideColumns: [], warnings: [], doubts: [] }
}
/** the profile for stored text, however it was read the first time */
export const readProfile = (csv: string, o: BuildOptions) => (o.published ? profileReport(csv) : profileTable(csv))

/** A sheet can hold two tables with a gap between them. Reading both as one mixes them up, so keep the biggest. */
function oneTable(raw: string[][]) {
  const filled = (r: string[]) => r.filter((c) => c.trim() !== "").length
  const words = (r: string[]) => filled(r) >= 2 && r.every((c) => !c.trim() || (!parseNumber(c) && !parseDate(c)))
  const figures = (r: string[]) => r.some((c) => parseNumber(c))
  const tables: string[][][] = [[]]
  let gap = false
  raw.forEach((r, i) => {
    if (!filled(r)) { gap = true; return }
    // after a gap, a row of words with figures under it is a new header
    if (gap && tables[tables.length - 1].some(figures)) {
      let j = i
      while (j < raw.length && filled(raw[j]) <= 1) j++
      if (raw[j] && words(raw[j]) && raw.slice(j + 1, j + 3).some(figures)) tables.push([])
    }
    gap = false
    tables[tables.length - 1].push(r)
  })
  const size = (t: string[][]) => t.reduce((s, r) => s + filled(r), 0)
  return { rows: [...tables].sort((a, b) => size(b) - size(a))[0], others: tables.length - 1 }
}

/** Official tables stack a total above its parts (country, region, province). Adding every row counts people twice or more.
 *  shortcut: needs two number columns to agree and no dates, and stops at 2,000 rows, so a sales list is never touched. */
function subtotals(headers: string[], rows: string[][]): number[] {
  if (rows.length < 3 || rows.length > 2000) return []
  const share = (i: number, ok: (v: string) => unknown) => { const vals = rows.map((r) => r[i]).filter((v) => !isMissing(v)); return vals.length ? vals.filter(ok).length / vals.length : 0 }
  const all = headers.map((_, i) => i)
  if (all.some((i) => share(i, (v) => parseDate(v, headers[i])?.grain === "day") >= 0.8)) return []
  const nums = all.filter((i) => share(i, parseNumber) >= 0.9 && !/year|date|code|\bid\b|^ปี|วัน|รหัส|ลำดับ/i.test(headers[i]))
  if (nums.length < 2 || nums.length === headers.length) return []
  const v = rows.map((r) => nums.map((i) => parseNumber(r[i])?.value ?? 0))
  const kept: number[] = [], found: number[] = []
  for (let i = rows.length - 1; i >= 0; i--) {
    const sum = nums.map(() => 0)
    let total = false
    for (let j = 0; j < kept.length && !total; j++) {
      v[kept[j]].forEach((x, c) => (sum[c] += x))
      total = j > 0 && v[i].some((x) => x !== 0) && v[i].every((x, c) => Math.abs(x - sum[c]) <= Math.max(Math.abs(x) * 0.001, 0.011))
    }
    if (total) found.push(i)
    else kept.unshift(i)
  }
  return found
}

function describe(name: string, vals: string[]): Column {
  const present = vals.filter((v) => !isMissing(v))
  const missing = vals.length - present.length
  const distinctSet = new Set(present), distinct = distinctSet.size
  const base = { name, missing, distinct, sample: [...distinctSet].slice(0, 4) }
  if (present.length === 0) return { ...base, type: "empty", role: "ignore" }
  if (present.every((v) => CLOCK.test(v))) return { ...base, type: "text", role: "ignore" }
  const n = present.map((v) => parseNumber(v)), d = present.map((v) => parseDate(v, name))
  const fNum = n.filter(Boolean).length / present.length, fDate = d.filter(Boolean).length / present.length
  const fBool = present.filter((v) => BOOL.has(v.toLowerCase())).length / present.length
  const nameId = /(^|[\s_-])(id|uuid|guid|sku|code|zip|zipcode|postcode|phone|number|no\.?)$/i.test(name) || /^(รหัส|ลำดับ|เลขที่|เลขประจำ)/.test(name)

  if (fDate >= 0.9 && !(fNum >= 0.9 && !/year|date|time|ปี|วัน/i.test(name) && d[0]?.grain !== "day" && d[0]?.grain !== "month")) {
    const ds = d.filter(Boolean) as ParsedDate[]
    const orders = new Set(ds.map((x) => x.order).filter(Boolean))
    const order = orders.has("dmy") ? "dmy" : orders.has("mdy") ? "mdy" : orders.has("ambiguous") ? "ambiguous" : undefined
    return { ...base, type: "date", role: "time", grain: coarsest(ds.map((x) => x.grain)), dateOrder: order }
  }
  if (fNum >= 0.9) {
    if (nameId && n.every((x) => !x || Number.isInteger(x.value))) return { ...base, type: "id", role: "id" }
    const units = n.filter(Boolean).map((x) => x!.unit).filter(Boolean)
    // "Discount" written as 0.2 is a share, not an amount
    const share = /discount/i.test(name) && n.every((x) => !x || Math.abs(x.value) <= 1)
    return { ...base, type: "number", role: "metric", unit: share ? "percent" : units.length / present.length > 0.5 ? units[0] : undefined }
  }
  if (fBool >= 0.9 && distinct <= 3) return { ...base, type: "boolean", role: "dimension" }
  if (Math.max(fNum, fDate) >= 0.3) return { ...base, type: "mixed", role: "ignore" }
  const avgLen = present.reduce((s, v) => s + v.length, 0) / present.length
  const codeLike = present.filter((v) => /^[\w-]{6,}$/.test(v) && /\d/.test(v)).length / present.length > 0.9
  if (nameId || (present.length > 20 && distinct / present.length > 0.9 && codeLike)) return { ...base, type: "id", role: "id" }
  if (avgLen > 40) return { ...base, type: "text", role: "ignore" }
  return { ...base, type: "category", role: "dimension" }
}
const ORDER: Grain[] = ["day", "week", "month", "quarter", "year"]
const coarsest = (g: Grain[]) => g.reduce((a, b) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a), g[0] ?? "day")

/* ================= build a dataset the dashboard can chart ================= */
export type Unit = "currency" | "percent" | "count"
export type DimInfo = { id: string; label: string; kind: "time" | "cat" }
/** target: the row field holding this number's goal, when the data has one */
export type MetricInfo = { id: string; label: string; unit: Unit; target?: string; targetLabel?: string; /** averaged, never added */ mean?: boolean }
/** The dashboard reads fixed slots: month = time, channel = first category, plan = second category, d3.. = more categories. */
export type DRow = { month: string; mi: number; channel: string; plan: string } & Record<string, any>
export type Dataset = {
  name: string; rows: DRow[]; periods: string[]; hasTime: boolean; grain?: Grain
  cat1: string[]; cat2: string[]; dims: DimInfo[]; metrics: MetricInfo[]
  sample?: boolean; notes: string[]; left: { name: string; why: string }[]
  /** figures printed by someone else (averages, shares): averaged when combined, and kept in their order */
  published?: boolean; shares?: boolean
  /** set on the page that shows several tables together: one chart to start with for each */
  overview?: { metric: string; title: string; ordered: boolean }[]
  /** the text and choices it was built from, so it can be rebuilt on the next visit */
  source?: Source
}
export type BuildOptions = { name?: string; grain?: Grain | "auto"; dateOrder?: "dmy" | "mdy"; roles?: Record<string, Role>; maxCats?: number; published?: boolean; shares?: boolean; rename?: Record<string, string> }
/** one of several tables that arrived together */
export type Table = { name: string; csv: string; published?: boolean; shares?: boolean; rename?: Record<string, string> }
export type Source = { csv: string; opts: BuildOptions; tables?: Table[]; at?: number; /** the name of the page of all tables */ all?: string }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const RESERVED = new Set(["month", "mi", "channel", "plan", "key", "value", "total"])
const slug = (s: string, used: Set<string>) => {
  let b = s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "metric"
  if (RESERVED.has(b) || /^d\d+$/.test(b)) b = "m_" + b
  let id = b, n = 2
  while (used.has(id)) id = `${b}_${n++}`
  used.add(id); return id
}
const RATE_NAME = /(rate|ratio|percent|pct|average|avg|share|margin|ร้อยละ|อัตรา|เฉลี่ย)/i
export const TARGET_NAME = /(target|goal|budget|quota|planned|objective)/i
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !TARGET_NAME.test(w))

type Ymd = { y: number; m: number; d: number }
function ymd(key: string): Ymd | null {
  let m: RegExpExecArray | null
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key))) return { y: +m[1], m: +m[2], d: +m[3] }
  if ((m = /^(\d{4})-(\d{2})$/.exec(key))) return { y: +m[1], m: +m[2], d: 1 }
  if ((m = /^M(\d{2})$/.exec(key))) return { y: 0, m: +m[1], d: 1 }
  if ((m = /^(\d{4})-Q([1-4])$/.exec(key))) return { y: +m[1], m: (+m[2] - 1) * 3 + 1, d: 1 }
  if ((m = /^(\d{4})$/.exec(key))) return { y: +m[1], m: 1, d: 1 }
  return null
}
function isoWeek(y: number, m: number, d: number): { y: number; w: number } {
  const t = new Date(Date.UTC(y, m - 1, d)); const dn = (t.getUTCDay() + 6) % 7
  t.setUTCDate(t.getUTCDate() - dn + 3)
  const fy = t.getUTCFullYear(), f = new Date(Date.UTC(fy, 0, 4))
  return { y: fy, w: 1 + Math.round(((t.getTime() - f.getTime()) / 864e5 - 3 + ((f.getUTCDay() + 6) % 7)) / 7) }
}
function bucket(key: string, g: Grain): { sort: string; y: number; part: number } | null {
  if (/^\d{4}-W\d{2}$/.test(key)) return g === "week" ? { sort: key, y: +key.slice(0, 4), part: +key.slice(6) } : null
  const t = ymd(key); if (!t) return null
  if (g === "day") return { sort: `${String(t.y).padStart(4, "0")}-${pad(t.m)}-${pad(t.d)}`, y: t.y, part: t.d + t.m * 100 }
  if (g === "week") { const w = isoWeek(t.y, t.m, t.d); return { sort: `${w.y}-W${pad(w.w)}`, y: w.y, part: w.w } }
  if (g === "month") return { sort: `${String(t.y).padStart(4, "0")}-${pad(t.m)}`, y: t.y, part: t.m }
  if (g === "quarter") { const q = Math.ceil(t.m / 3); return { sort: `${String(t.y).padStart(4, "0")}-Q${q}`, y: t.y, part: q } }
  return { sort: String(t.y).padStart(4, "0"), y: t.y, part: 1 }
}
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
function labelOf(g: Grain, b: { y: number; part: number }, multiYear: boolean): string {
  const yy = multiYear && b.y ? ` ${String(b.y).slice(2)}` : ""
  if (g === "day") return `${MON[Math.floor(b.part / 100) - 1]} ${b.part % 100}${yy}`
  if (g === "week") return `W${b.part}${yy}`
  if (g === "month") return `${MON[b.part - 1]}${yy}`
  if (g === "quarter") return `Q${b.part}${yy}`
  return String(b.y)
}
const GRAINS: Grain[] = ["day", "week", "month", "quarter", "year"]

export function buildDataset(p: Profile, o: BuildOptions = {}): Dataset {
  const notes: string[] = [], left: Dataset["left"] = []
  const roleOf = (c: Column): Role => o.roles?.[c.name] ?? c.role
  const idx = (c: Column) => p.headers.indexOf(c.name)
  const timeCol = p.columns.find((c) => roleOf(c) === "time" && c.type === "date")
  const metricCols: Column[] = [], dimCols: Column[] = [], targetCols: Column[] = []
  for (const c of p.columns) {
    const r = roleOf(c)
    if (r === "metric") {
      if (c.type !== "number") { left.push({ name: c.name, why: "Not a number" }); continue }
      if (o.roles?.[c.name] !== "metric" && (c.unit === "percent" || RATE_NAME.test(c.name))) { left.push({ name: c.name, why: "Rates and ratios can't be added up. Pick it as the number under Check columns to show rows as printed" }); continue }
      metricCols.push(c)
    } else if (r === "target") {
      if (c.type !== "number") { left.push({ name: c.name, why: "A target must be a number" }); continue }
      targetCols.push(c)
    } else if (r === "dimension") dimCols.push(c)
    else if (r === "time" && c !== timeCol) left.push({ name: c.name, why: "Only one date column is used" })
    else if (r === "id") left.push({ name: c.name, why: "Looks like an identifier" })
    else if (r === "ignore" && c.type !== "empty") left.push({ name: c.name, why: c.type === "mixed" ? "Mixes numbers or dates with text" : c.type === "text" ? (CLOCK.test(c.sample[0] ?? "") ? "Time of day is not used yet" : "Free text") : "Left out" })
  }

  const has = (w: string) => metricCols.some((c) => new RegExp(`(^|[\\s._-])${w}$`, "i").test(c.name))
  const stock = ["open", "high", "low", "close"].every(has)
  const flat = metricCols.filter((c) => o.roles?.[c.name] !== "metric" && (stock ? !/volume/i.test(c.name) : NOT_ADDITIVE.test(c.name)))
  if (flat.length && flat.length < metricCols.length) for (const c of flat) {
    metricCols.splice(metricCols.indexOf(c), 1)
    left.push({ name: c.name, why: "Adding these up would not mean anything, so they are left out" })
  }
  // the best group to split by first: a handful of values, with a name people recognise
  const say = (s: string) => o.rename?.[s]?.trim() || s
  const size = (c: Column) => (c.distinct < 2 || c.distinct > 50 ? 2 : c.distinct > 12 ? 1 : 0)
  if (o.published) dimCols.reverse() // row names lead, their group second
  else dimCols.sort((a, b) => size(a) - size(b) || +!SPLIT_NAME.test(a.name) - +!SPLIT_NAME.test(b.name))
  // two columns that always move together (branch and city) say the same thing: keep one up front
  if (dimCols.length > 2 && dimCols[0].distinct === dimCols[1].distinct) {
    const [a, b] = [idx(dimCols[0]), idx(dimCols[1])]
    if (new Set(p.rows.map((r) => `${r[a]}\u0001${r[b]}`)).size === dimCols[0].distinct) dimCols.push(...dimCols.splice(1, 1))
  }

  // time
  let periods = ["All"], hasTime = false, grain: Grain | undefined
  const keyAt: (string | null)[] = []
  const order = o.dateOrder
  if (timeCol) {
    const ti = idx(timeCol)
    const parsed = p.rows.map((r) => {
      const raw = r[ti] ?? ""; const d = parseDate(raw, timeCol.name)
      if (!d) return null
      if (d.order === "ambiguous" && (order ?? "mdy") === "dmy") {
        const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(raw.trim())
        if (m) { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return `${y}-${pad(m[2])}-${pad(m[1])}` }
      }
      return d.key
    })
    // dates logged once a week or once a month count as weekly or monthly, even when they are written as days
    let dataGrain: Grain = timeCol.grain ?? "day"
    if (dataGrain === "day") {
      const days = [...new Set(parsed.filter((k): k is string => !!k && /^\d{4}-\d{2}-\d{2}$/.test(k)))].sort().map((k) => Date.parse(k) / 864e5)
      const gaps = days.slice(1).map((d, i) => d - days[i]).sort((a, b) => a - b)
      const med = gaps[Math.floor(gaps.length / 2)] ?? 1
      if (gaps.length >= 3) dataGrain = med >= 28 ? "month" : med >= 6 ? "week" : "day"
    }
    const allowed = GRAINS.filter((g) => GRAINS.indexOf(g) >= GRAINS.indexOf(dataGrain))
    const count = (g: Grain) => new Set(parsed.map((k) => (k ? bucket(k, g)?.sort : null)).filter(Boolean)).size
    grain = o.grain && o.grain !== "auto" && allowed.includes(o.grain) ? o.grain : allowed.find((g) => count(g) <= 40) ?? "year"
    const bs = parsed.map((k) => (k ? bucket(k, grain!) : null))
    const uniq = [...new Map(bs.filter(Boolean).map((b) => [b!.sort, b!])).values()].sort((a, b) => (a.sort < b.sort ? -1 : 1))
    const multiYear = new Set(uniq.map((b) => b.y).filter(Boolean)).size > 1
    const labels = new Map(uniq.map((b) => [b.sort, labelOf(grain!, b, multiYear)]))
    periods = uniq.map((b) => labels.get(b.sort)!)
    hasTime = uniq.length > 0
    bs.forEach((b) => keyAt.push(b ? labels.get(b.sort)! : null))
    const bad = keyAt.filter((k) => k === null).length
    if (bad) notes.push(`${bad} row${bad > 1 ? "s" : ""} with a date we could not read were left out.`)
    if (!hasTime) { periods = ["All"]; notes.push("No dates could be read, so there is no time axis.") }
  }

  // categories: keep the biggest values, group the rest
  const maxCats = o.maxCats ?? (o.published ? Infinity : 12)
  const main = [...metricCols].sort((a, b) => metricRank(a.name) - metricRank(b.name))[0]
  const m0 = main ? p.headers.indexOf(main.name) : -1
  const catMaps = dimCols.map((c) => {
    const ci = idx(c), tot = new Map<string, number>()
    p.rows.forEach((r) => { const v = (r[ci] ?? "").trim() || "(blank)"; tot.set(v, (tot.get(v) ?? 0) + (m0 >= 0 ? parseNumber(r[m0] ?? "")?.value ?? 0 : 1)) })
    const ranked = (o.published ? [...tot.entries()] : [...tot.entries()].sort((a, b) => b[1] - a[1])).map(([k]) => k)
    const keep = ranked.length > maxCats ? ranked.slice(0, maxCats - 1) : ranked
    if (ranked.length > maxCats) notes.push(`${c.name}: showing the top ${maxCats - 1} of ${ranked.length} values, the rest are grouped as Other.`)
    return { c, keep, set: new Set(keep), ci }
  })

  // metrics
  const used = new Set<string>()
  const metrics: MetricInfo[] = metricCols.map((c) => ({ id: slug(c.name, used), label: cap(say(c.name)), mean: o.published, unit: c.unit === "currency" ? "currency" : "count" }))
  if (!metrics.length) metrics.push({ id: slug("Count", used), label: "Count", unit: "count" })
  // pair each target with the number it measures: a shared word ("Sales target" and "Sales"), else the first number without a target
  const tgt: { c: Column; key: string }[] = []
  for (const c of targetCols) {
    const w = words(c.name)
    const i = metricCols.findIndex((m, k) => !metrics[k].target && words(m.name).some((x) => w.includes(x)))
    const k = i >= 0 ? i : metrics.findIndex((m) => !m.target)
    if (k < 0) { left.push({ name: c.name, why: "No number column left for this target to measure" }); continue }
    metrics[k].target = slug(c.name + " target", used)
    tgt.push({ c, key: metrics[k].target! })
    metrics[k].targetLabel = cap(c.name)
  }
  let blanks = 0
  const rows: DRow[] = []
  p.rows.forEach((r, ri) => {
    if (timeCol && hasTime && keyAt[ri] === null) return
    const label = timeCol && hasTime ? keyAt[ri]! : "All"
    const row: DRow = { month: label, mi: Math.max(periods.indexOf(label), 0), channel: "All", plan: "All" }
    catMaps.forEach((cm, i) => {
      const raw = (r[cm.ci] ?? "").trim() || "(blank)"
      const v = cm.set.has(raw) ? say(raw) : "Other"
      if (i === 0) row.channel = v; else if (i === 1) row.plan = v; else row[`d${i + 1}`] = v
    })
    metricCols.forEach((c, i) => {
      const n = parseNumber(r[idx(c)] ?? ""); if (!n) blanks++
      // a printed "n.a." is not a zero: the row simply has no figure there
      if (n || !o.published) row[metrics[i].id] = n ? n.value : 0
    })
    if (!metricCols.length) row[metrics[0].id] = 1
    tgt.forEach((t) => { row[t.key] = parseNumber(r[idx(t.c)] ?? "")?.value ?? 0 })
    rows.push(row)
  })
  if (blanks) notes.push(`${blanks} empty or unreadable number${blanks > 1 ? "s" : ""} ${o.published ? "left blank" : "counted as 0"}.`)

  const order1 = (slot: "channel" | "plan" | `d${number}`, cm?: { keep: string[] }) => {
    if (!cm) return ["All"]
    const has = new Set(rows.map((r) => r[slot])), base = [...new Set(cm.keep.map(say))].filter((k) => has.has(k))
    return has.has("Other") ? [...base, "Other"] : base
  }
  const dims: DimInfo[] = []
  if (hasTime) dims.push({ id: "month", label: cap(timeCol!.name), kind: "time" })
  catMaps.forEach((cm, i) => dims.push({ id: i === 0 ? "channel" : i === 1 ? "plan" : `d${i + 1}`, label: cap(say(cm.c.name)), kind: "cat" }))
  return {
    name: o.name ?? "Your data", rows, periods, hasTime, grain,
    cat1: order1("channel", catMaps[0]), cat2: order1("plan", catMaps[1]), dims, metrics, notes, left, published: o.published, shares: o.shares,
  }
}

/** "ตาราง ค.1 ค่าใช้จ่าย..." is known by "ตาราง ค.1" */
export const shortName = (s: string) => /^(ตาราง|table)\s*\S+/i.exec(s)?.[0] ?? (s.length > 20 ? s.slice(0, 19) + "…" : s)

/** Several tables on one page. Each keeps its own rows, so a number is only ever read from the table it came from. */
export function combine(name: string, parts: Dataset[]): Dataset {
  const own = (k: number, id: string) => `t${k}_${id}`
  const metrics = parts.flatMap((d, k) => d.metrics.map((m): MetricInfo => ({ id: own(k, m.id), label: `${shortName(d.name)} · ${m.label}`, unit: m.unit, mean: m.mean })))
  // shares only make sense inside one group, so such a table brings its first
  const rows = parts.flatMap((d, k) => (d.shares ? d.rows.filter((r) => r.plan === d.cat2[0]) : d.rows).map((r): DRow => ({
    month: "All", mi: 0, channel: r.channel, plan: "All", ...Object.fromEntries(d.metrics.map((m) => [own(k, m.id), r[m.id]])),
  })))
  const overview = parts.map((d, k) => {
    // the column that sums the table up, when it has one
    const m = d.metrics.find((x) => /total|รวม|ทั้งสิ้น|ทั่วราช/i.test(x.label) && !/count|households|จำนวน/i.test(x.label)) ?? d.metrics[0]
    const group = d.shares ? ` (${d.cat2[0]})` : ""
    return { metric: own(k, m.id), title: `${shortName(d.name)} · ${m.label} by ${d.dims.find((x) => x.id === "channel")?.label ?? "row"}${group}`, ordered: !!d.shares }
  })
  return {
    name, rows, periods: ["All"], hasTime: false, cat1: [...new Set(rows.map((r) => r.channel))], cat2: [], metrics, overview,
    dims: [{ id: "channel", label: "Name", kind: "cat" }], notes: [], left: [], published: parts.every((d) => d.published),
  }
}

/** The dashboard's data from what was stored: one table, or the page that shows them all (at = -1). */
export function fromSource(s: Source): Dataset {
  if (s.at === -1 && s.tables) return { ...combine(s.opts.name ?? "Overview", s.tables.map((t) => buildDataset(readProfile(t.csv, t), t))), source: s }
  return { ...buildDataset(readProfile(s.csv, s.opts), s.opts), source: s }
}
