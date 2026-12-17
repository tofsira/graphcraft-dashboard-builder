import { useRef, useState } from "react"
import { Download, FolderOpen, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { copyFile, deleteCopy, listCopies, saveCopy, type Copy, type Saved } from "./persist"

type Props = { open: boolean; onOpenChange: (v: boolean) => void; onPick: (d: Saved) => void; current: Saved }

const when = (t: number) => new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

/** Saved copies of whole dashboards: keep several, open one, delete, or carry one as a file. */
export function CopiesDialog({ open, onOpenChange, onPick, current }: Props) {
  const [list, setList] = useState<Copy[]>(() => listCopies())
  const [name, setName] = useState(current.title)
  const [err, setErr] = useState("")
  const file = useRef<HTMLInputElement>(null)
  const refresh = () => setList(listCopies())

  const save = () => {
    if (!saveCopy(name, current)) { setErr("This table is too big to keep in the browser. Export it as a file instead."); return }
    setErr(""); refresh()
  }
  const exportFile = () => {
    const blob = new Blob([copyFile(current)], { type: "application/json" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `${(name || current.title).replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 60) || "dashboard"}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const importFile = (f: File) => {
    f.text().then((t) => {
      const d = JSON.parse(t) as Saved
      if (d?.v !== 1 || !Array.isArray(d.widgets) || !Array.isArray(d.layout)) throw new Error("not a dashboard")
      onPick(d); onOpenChange(false)
    }).catch(() => setErr("That file is not a Graph Craft dashboard."))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Saved dashboards</DialogTitle>
          <DialogDescription>Copies stay in this browser. A file you export can be opened on another machine.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Copy name" placeholder="Name this dashboard" className="h-9" />
          <Button size="sm" onClick={save}>Save this one</Button>
        </div>

        <div className="max-h-64 space-y-1.5 overflow-auto">
          {list.length === 0 && <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">No copies yet.</p>}
          {list.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded-lg border px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{c.name}</div>
                <div className="text-xs text-muted-foreground">{when(c.at)} · {c.data.widgets.length} widgets</div>
              </div>
              <Button size="sm" variant="outline" onClick={() => { onPick(c.data); onOpenChange(false) }}><FolderOpen className="size-3.5" />Open</Button>
              <Button size="icon-sm" variant="ghost" aria-label={`Delete ${c.name}`} onClick={() => { deleteCopy(c.id); refresh() }}><Trash2 className="size-3.5" /></Button>
            </div>
          ))}
        </div>

        {err && <p className="text-xs text-destructive">{err}</p>}

        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <Button size="sm" variant="outline" onClick={exportFile}><Download className="size-3.5" />Export this dashboard</Button>
          <Button size="sm" variant="outline" onClick={() => file.current?.click()}><Upload className="size-3.5" />Import a file</Button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = "" }} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
