// Keeps the dashboard in this browser between visits: widgets, layout, title, filters, and the table it was built from.
// The table is stored as the original text plus the choices made in "What we understood", and rebuilt on load.
import type { LayoutItem } from "react-grid-layout"
import type { Filters } from "./data"
import type { Source } from "./dataset"
import type { Widget } from "./widgets"
import type { Look } from "./style"

const KEY = "gc-dash-v1"
export type Saved = { v: 1; title: string; widgets: Widget[]; layout: LayoutItem[]; filters: Filters; source?: Source; look?: Look; noFilters?: boolean }

export function loadSaved(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null")
    return s && s.v === 1 && Array.isArray(s.widgets) && Array.isArray(s.layout) ? s : null
  } catch { return null }
}

/** Returns false when the browser refuses, usually because the table is too big for local storage. */
export function saveDash(s: Saved): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true } catch { return false }
}

export function clearSaved() {
  try { localStorage.removeItem(KEY) } catch { /* private mode */ }
}

/* ---- saved copies: a short list of named dashboards in this browser ---- */
const COPIES = "gc-dash-copies"
export type Copy = { id: string; name: string; at: number; data: Saved }

export function listCopies(): Copy[] {
  try {
    const a = JSON.parse(localStorage.getItem(COPIES) ?? "[]")
    return Array.isArray(a) ? a.filter((c) => c && c.data && c.data.v === 1).sort((x, y) => y.at - x.at) : []
  } catch { return [] }
}

function writeCopies(list: Copy[]) {
  try { localStorage.setItem(COPIES, JSON.stringify(list.slice(0, 20))); return true } catch { return false }
}

/** Keeps a named copy. Returns false when the table is too big for local storage. */
export function saveCopy(name: string, data: Saved): boolean {
  const list = listCopies()
  return writeCopies([{ id: `c${Date.now().toString(36)}`, name: name.trim() || data.title, at: Date.now(), data }, ...list])
}

export function deleteCopy(id: string) {
  writeCopies(listCopies().filter((c) => c.id !== id))
}

/** A file the owner can keep, move to another machine or open again with Import. */
export function copyFile(data: Saved): string {
  return JSON.stringify({ app: "graph-craft-dashboard", ...data }, null, 0)
}
