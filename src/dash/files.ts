// Turns whatever file someone drops in into the plain table text the rest of the app reads.

const cell = (v: unknown) => {
  const s = v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v)
  return /[",\t\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

import { detectDelimiter, parseDelimited, profileTable, type Table } from "./dataset.ts"
import { readReport } from "./report.ts"

/** Comma text from a sheet of cells. */
export const sheetToText = (rows: unknown[][]) => rows.map((r) => r.map(cell).join(",")).join("\n")

/** Data portals often offer JSON: a list of records is a table too. */
export function jsonToText(text: string): string | null {
  try {
    const j = JSON.parse(text)
    const list: unknown = Array.isArray(j) ? j : Object.values(j).find(Array.isArray)
    if (!Array.isArray(list) || !list.length || typeof list[0] !== "object") return null
    if (Array.isArray(list[0])) return sheetToText(list as unknown[][])
    const keys = [...new Set(list.flatMap((o) => Object.keys(o as object)))]
    return sheetToText([keys, ...list.map((o) => keys.map((k) => (o as Record<string, unknown>)[k]))])
  } catch { return null }
}

/** Old spreadsheet exports are often not UTF-8, so fall back rather than show broken letters. */
export function decodeText(bytes: Uint8Array): string {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe
  try { return new TextDecoder(utf16 ? "utf-16le" : "utf-8", { fatal: true }).decode(bytes) }
  catch {
    // Thai exports are often windows-874: Thai letters come in runs, accented Latin letters stand alone
    const thai = (i: number) => bytes[i] >= 0xa1 && bytes[i] <= 0xfb
    let high = 0, runs = 0
    bytes.forEach((b, i) => { if (b >= 0x80) { high++; if (thai(i) && (thai(i - 1) || thai(i + 1))) runs++ } })
    return new TextDecoder(runs > high / 2 ? "windows-874" : "windows-1252").decode(bytes)
  }
}

const TABLE_FILE = /\.(csv|tsv|txt|json|xlsx|xlsm)$/i
const CANNOT = "We can only read tables: a CSV or an Excel (.xlsx) file."

async function readOne(path: string, bytes: Uint8Array<ArrayBuffer>): Promise<Table> {
  const name = path.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "")
  let grid: unknown[][], text = ""
  if (/\.(xlsx|xlsm)$/i.test(path)) {
    const { default: readXlsx } = await import("read-excel-file/browser")
    const sheets = await readXlsx(new Blob([bytes])).catch(() => { throw new Error("We could not open this Excel file. Is it password protected? Save a copy as .xlsx or CSV and try again.") })
    // workbooks often start with a cover or notes sheet: take the one with the most in it
    const size = (s: { data: unknown[][] }) => s.data.length * (s.data[0]?.length ?? 0)
    grid = [...sheets].sort((a, b) => size(b) - size(a))[0]?.data ?? []
  } else {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) throw new Error("This is a zipped file. Open it first, then drop the CSV or Excel file inside.")
    text = decodeText(bytes)
    if (text.slice(0, 2000).includes("\u0000") || text.startsWith("%PDF")) throw new Error(CANNOT)
    if (/^\s*[[{]/.test(text)) text = jsonToText(text) ?? text
    grid = parseDelimited(text, detectDelimiter(text))
  }
  const report = readReport(grid)
  if (report) return { name: report.title || name, csv: sheetToText(report.rows), published: true, shares: report.shares }
  return { name, csv: text || sheetToText(grid) }
}

/** One file can bring several tables: a zip of the parts of one report, for example. */
export async function readTables(f: File): Promise<Table[]> {
  if (/\.xls$/i.test(f.name)) throw new Error("This is the old Excel format. In Excel choose Save As, then .xlsx or CSV.")
  const bytes = new Uint8Array(await f.arrayBuffer())
  if (!/\.zip$/i.test(f.name)) return [await readOne(f.name, bytes)]
  const { unzipSync } = await import("fflate")
  let room = 50e6 // unpacked size: a small zip can hide an enormous file
  const inside = Object.entries(unzipSync(bytes, { filter: (x) => TABLE_FILE.test(x.name) && !/(^|\/)(__MACOSX|\.)/.test(x.name) && (room -= x.originalSize) >= 0 }))
    .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
  if (!inside.length) throw new Error("There is no CSV or Excel file inside this zip.")
  const tables: Table[] = []
  for (const [path, data] of inside) tables.push(await readOne(path, data as Uint8Array<ArrayBuffer>))
  return joinParts(tables, f.name.replace(/\.zip$/i, ""))
}

/** Parts of one table cut into files (one per month, say) share their column names: put them back together. */
export function joinParts(tables: Table[], name: string): Table[] {
  if (tables.length < 2 || tables.some((t) => t.published)) return tables
  const read = tables.map((t) => profileTable(t.csv))
  const keys = read[0].columns.filter((c) => c.role === "time" || c.role === "dimension").map((c) => c.name)
  const same = read.every((p) => p.headers.join("\u0001") === read[0].headers.join("\u0001"))
  // every part needs the same key columns to line up on; without them they stay separate tables
  if (!same && !(keys.length && read.every((p) => keys.every((k) => p.headers.includes(k))))) return tables
  const headers = [...new Set(read.flatMap((p) => p.headers))]
  return [{ name, csv: sheetToText([headers, ...read.flatMap((p) => p.rows.map((r) => headers.map((h) => r[p.headers.indexOf(h)] ?? "")))]) }]
}
