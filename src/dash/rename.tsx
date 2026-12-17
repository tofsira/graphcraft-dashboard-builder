// Shorten or fix any name the file came with: the table, its columns, or a name inside the rows.
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { readProfile, type Source } from "./dataset"

const byLength = (a: string, b: string) => b.length - a.length

export function RenameDialog({ only, source, name, onClose, onSave }: { only?: string; source: Source; name: string; onClose: () => void; onSave: (name: string, rename: Record<string, string>) => void }) {
  const [table, setTable] = useState(name)
  const [map, setMap] = useState<Record<string, string>>(source.opts.rename ?? {})
  // the name clicked, as it was in the file
  const [from] = useState(() => (only === undefined ? undefined : Object.keys(map).find((k) => map[k] === only) ?? only))
  const [lists] = useState(() => {
    // the page of all tables offers the names of all of them
    const texts = source.at === -1 ? source.tables!.map((t) => ({ csv: t.csv, opts: t })) : [source]
    const read = texts.map(({ csv, opts }) => {
      const p = readProfile(csv, opts)
      const used = p.columns.map((c, i) => ({ c, i })).filter(({ c }) => c.role !== "ignore" && c.role !== "id")
      return { columns: used.map(({ c }) => c.name), values: used.filter(({ c }) => c.role === "dimension").flatMap(({ i }) => p.rows.map((r) => (r[i] ?? "").trim()).filter(Boolean)) }
    })
    const values = read.flatMap((r) => r.values)
    // the long ones are the ones people come here for; 300 boxes is as much as a dialog can hold
    return [
      { title: "Column names", names: [...new Set(read.flatMap((r) => r.columns))] },
      { title: "Names in your rows, longest first", names: [...new Set(values)].sort(byLength).slice(0, 300) },
    ]
  })
  const box = "h-8 w-full min-w-0 rounded-md border bg-background px-2 text-sm"
  // two published rows under one name would be averaged into a figure nobody printed
  const names = lists[1].names.map((n) => map[n]?.trim() || n)
  const clash = !!source.opts.published && new Set(names).size < names.length
  const warn = clash && <p role="alert" className="text-sm text-destructive">Two rows would get the same name. Make each one different.</p>
  const save = () => {
    onSave(table.trim() || name, Object.fromEntries(Object.entries(map).filter(([from, to]) => to.trim() && to.trim() !== from)))
    onClose()
  }
  if (from !== undefined) return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Rename</DialogTitle>
          <DialogDescription className="break-words">In your file: {from}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (!clash) save() }}>
          <input autoFocus onFocus={(e) => e.target.select()} aria-label="New name" className={box} value={map[from] ?? from} onChange={(e) => setMap((m) => ({ ...m, [from]: e.target.value }))} />
          {warn}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={clash}>Save name</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[85vh] flex flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Rename</DialogTitle>
          <DialogDescription>Change any name that is too long or unclear. Your file is not changed.</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 content-start gap-4 overflow-y-auto pr-1">
          <label className="grid gap-1 text-sm font-medium">Table name<input className={box} value={table} onChange={(e) => setTable(e.target.value)} /></label>
          {lists.filter((l) => l.names.length).map((l) => (
            <fieldset key={l.title} className="grid gap-1.5">
              <legend className="mb-1.5 text-sm font-medium">{l.title}</legend>
              {l.names.map((from) => (
                <input key={from} aria-label={`New name for ${from}`} title={from} className={box} value={map[from] ?? from} onChange={(e) => setMap((m) => ({ ...m, [from]: e.target.value }))} />
              ))}
            </fieldset>
          ))}
        </div>
        {warn}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={clash}>Save names</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
