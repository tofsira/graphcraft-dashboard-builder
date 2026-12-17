import { useMemo, useRef, useState } from "react"
import { AlertTriangle, CheckCircle2, FileUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { buildDataset, profileTable, type Dataset, type Grain, type Role } from "./dataset"
import { TEMPLATE_CSVS } from "./samples"

const ROLE_LABEL: Record<Role, string> = { time: "Date", dimension: "Group", metric: "Number", target: "Target", id: "ID (not charted)", ignore: "Skip" }
const TYPE_LABEL: Record<string, string> = { date: "dates", number: "numbers", category: "groups", boolean: "yes/no", id: "ids", text: "text", mixed: "mixed", empty: "empty" }
const GRAINS: Grain[] = ["day", "week", "month", "quarter", "year"]

export type Draft = { csv: string; name: string }

/** Choose a file and it builds. Pasting, or a file we are unsure about, shows what was understood first. */
export function ImportDialog({ open, onOpenChange, onUse, onFile, draft }: { open: boolean; onOpenChange: (v: boolean) => void; onUse: (d: Dataset) => void; onFile: (f: File[]) => void; draft: Draft | null }) {
  const [text, setText] = useState("")
  const [name, setName] = useState("My data")
  const [roles, setRoles] = useState<Record<string, Role>>({})
  const [grain, setGrain] = useState<Grain | "auto">("auto")
  const [order, setOrder] = useState<"dmy" | "mdy" | "">("")
  const file = useRef<HTMLInputElement>(null)

  const prof = useMemo(() => (text.trim() ? profileTable(text) : null), [text])
  const ambiguous = !!prof?.columns.some((c) => c.type === "date" && c.dateOrder === "ambiguous")
  const ds = useMemo(() => {
    if (!prof || prof.columns.length === 0) return null
    try { return buildDataset(prof, { name, roles, grain, dateOrder: order || undefined }) } catch { return null }
  }, [prof, name, roles, grain, order])

  const load = (t: string, n: string) => { setText(t); setName(n); setRoles({}); setGrain("auto"); setOrder("") }
  // a file handed over for checking: load it once, during render
  const [seen, setSeen] = useState<Draft | null>(null)
  if (open && draft && draft !== seen) { setSeen(draft); load(draft.csv, draft.name) }
  if (!open && seen) setSeen(null)
  const reset = (v: boolean) => { onOpenChange(v); if (!v) load("", "My data") }
  const roleOf = (n: string, def: Role) => roles[n] ?? def

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogContent className="max-h-[88vh] w-[calc(100vw-2rem)] grid-cols-[minmax(0,1fr)] gap-4 overflow-y-auto p-5 sm:max-w-3xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl">Use your own data</DialogTitle>
          <DialogDescription>Choose a CSV or Excel file (or a zip of them) and your dashboard is built straight away. You can also paste a table. Your data stays in this browser.</DialogDescription>
        </DialogHeader>

        {!prof && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => file.current?.click()}><FileUp className="size-4" />Choose a file</Button>
              <input ref={file} type="file" multiple accept=".csv,.tsv,.txt,.json,.xlsx,.xlsm,.xls,.zip,text/csv" className="hidden" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) onFile(f) }} />
              <span className="text-xs text-muted-foreground">or try an example:</span>
              {TEMPLATE_CSVS.map((t) => <Button key={t.id} variant="secondary" size="sm" onClick={() => load(t.csv, t.name)}>{t.name}</Button>)}
            </div>
            <Textarea aria-label="Paste your table" value={text} onChange={(e) => setText(e.target.value)} rows={9} className="font-mono text-xs"
              placeholder={"Paste rows here, with the column names on the first line.\n\ndate,region,sales\n2025-01-03,North,1200\n2025-01-04,South,950"} />
          </div>
        )}

        {prof && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">Name
                <input value={name} onChange={(e) => setName(e.target.value)} className="h-8 w-56 rounded-md border bg-background px-2 text-sm" aria-label="Dataset name" />
              </label>
              <Button variant="ghost" size="sm" onClick={() => load("", "My data")}>Choose a different file</Button>
            </div>

            {prof.doubts.length > 0 && (
              <div role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                <h3 className="mb-1 flex items-center gap-2 font-medium"><AlertTriangle className="size-4 text-amber-600" />Please check before we build</h3>
                <ul className="ml-6 grid list-disc gap-1">{prof.doubts.map((d) => <li key={d}>{d}</li>)}</ul>
                <p className="mt-1.5 text-muted-foreground">Looks right? Press Build my dashboard. If not, change a column below, or fix the file and drop it again.</p>
              </div>
            )}

            <div>
              <h3 className="mb-1.5 text-sm font-medium">What we understood</h3>
              <p className="mb-2 text-sm text-muted-foreground">
                {`We read ${prof.rows.length.toLocaleString("en-US")} rows.`}
                {ds?.hasTime ? ` Your dates run ${ds.grain === "month" ? "month by month" : `by ${ds.grain}`}, ${ds.periods.length} in all.` : " We did not find a date column, so charts over time are off."}
                {ds && ds.metrics.length > 0 ? ` Numbers to chart: ${ds.metrics.map((m) => m.label).join(", ")}.` : ""}
                {ds && ds.dims.some((d) => d.kind === "cat") ? ` Groups to split by: ${ds.dims.filter((d) => d.kind === "cat").map((d) => d.label).join(", ")}.` : ""}
                {" "}If a column is wrong, change it in the table below.
              </p>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-1.5 font-medium">Column</th><th className="px-3 py-1.5 font-medium">Looks like</th><th className="hidden px-3 py-1.5 font-medium sm:table-cell">Example</th><th className="px-3 py-1.5 font-medium">Use as</th></tr></thead>
                  <tbody>
                    {prof.columns.map((c) => (
                      <tr key={c.name} className="border-t">
                        <td className="max-w-32 truncate px-3 py-1.5 font-medium sm:max-w-40" title={c.name}>{c.name}</td>
                        <td className="px-3 py-1.5 text-muted-foreground">{TYPE_LABEL[c.type] ?? c.type}{c.missing > 0 && `, ${c.missing} empty`}</td>
                        <td className="hidden max-w-40 truncate px-3 py-1.5 text-muted-foreground sm:table-cell" title={c.sample.join(", ")}>{c.sample.slice(0, 2).join(", ")}</td>
                        <td className="px-3 py-1.5">
                          <Select value={roleOf(c.name, c.role)} onValueChange={(v) => setRoles((r) => ({ ...r, [c.name]: v as Role }))}>
                            <SelectTrigger className="h-8 w-32 sm:w-40" aria-label={`Use ${c.name} as`}><SelectValue /></SelectTrigger>
                            <SelectContent>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent>
                          </Select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {(ds?.hasTime || ambiguous) && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                {ds?.hasTime && (
                  <label className="flex items-center gap-2">Group dates by
                    <Select value={grain} onValueChange={(v) => setGrain(v as Grain | "auto")}>
                      <SelectTrigger className="h-8 w-36" aria-label="Group dates by"><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="auto">Automatic</SelectItem>{GRAINS.map((g) => <SelectItem key={g} value={g}>{g[0].toUpperCase() + g.slice(1)}</SelectItem>)}</SelectContent>
                    </Select>
                  </label>
                )}
                {ambiguous && (
                  <label className="flex items-center gap-2">Dates like 03/04/2025 mean
                    <Select value={order || "ask"} onValueChange={(v) => setOrder(v === "ask" ? "" : (v as "dmy" | "mdy"))}>
                      <SelectTrigger className="h-8 w-44" aria-label="Date order"><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="ask">Choose one…</SelectItem><SelectItem value="dmy">3 April (day first)</SelectItem><SelectItem value="mdy">March 4 (month first)</SelectItem></SelectContent>
                    </Select>
                  </label>
                )}
              </div>
            )}

            {(prof.warnings.length > 0 || prof.skipped.length > 0 || (ds && (ds.notes.length > 0 || ds.left.length > 0))) && (
              <ul className="grid gap-1 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
                {prof.warnings.map((w) => <li key={w} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />{w}</li>)}
                {prof.skipped.length > 0 && <li className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />Skipped {prof.skipped.length} row{prof.skipped.length > 1 ? "s" : ""}: {prof.skipped.slice(0, 3).map((s) => `row ${s.row} (${s.reason})`).join("; ")}{prof.skipped.length > 3 ? "…" : ""}</li>}
                {ds?.notes.map((n) => <li key={n} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />{n}</li>)}
                {ds?.left.map((l) => <li key={l.name} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />Left out “{l.name}”: {l.why}</li>)}
              </ul>
            )}

            {ds && ds.metrics.length > 0 && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-emerald-600" />
                {ds.metrics.length} number{ds.metrics.length > 1 ? "s" : ""} to chart: {ds.metrics.map((m) => (m.targetLabel ? `${m.label} (against ${m.targetLabel})` : m.label)).join(", ")}.
              </p>
            )}
            {ds && ds.metrics.length === 0 && <p className="flex items-center gap-2 text-sm text-destructive"><AlertTriangle className="size-4" />No number column found. Set at least one column to “Number”.</p>}
          </div>
        )}

        <DialogFooter className="-mx-5 -mb-5 px-5 sm:-mx-6 sm:-mb-6 sm:px-6">
          <Button variant="ghost" onClick={() => reset(false)}>Cancel</Button>
          <Button disabled={!ds || ds.metrics.length === 0 || (ambiguous && !order)} onClick={() => { if (ds) { onUse({ ...ds, source: { csv: text, opts: { name, roles, grain, dateOrder: order || undefined } } }); reset(false) } }}>Build my dashboard</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
