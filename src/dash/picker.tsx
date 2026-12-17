import { useMemo, useState, type ComponentType } from "react"
import { ChevronDown, Search } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { ADVICE } from "./advice"
import { GROUPS, TYPE_LABEL, type WType } from "./widgets"
import { getDataset } from "./data"
import { unmet } from "./needs"

const GOAL: Record<string, string> = {
  "Numbers and tables": "Show exact values",
  "Over time": "See how it changes",
  "Compare": "Rank or contrast items",
  "Goals and progress": "Show how close to a target",
  "Part of a whole": "Show shares and structure",
  "Distribution": "Show how values spread",
  "Relationship": "Show how two numbers move together",
  "Flow and pattern": "Show movement and repeating patterns",
  "Place and text": "Show where, or which words",
}

type Icons = Record<WType, ComponentType<{ className?: string }>>

/** Goal-first widget list: grouped by what you want to show, searchable, each with a one-line "best for". */
export function WidgetPicker({ icons, onAdd, disabled, autoFocus, openAll }: { icons: Icons; onAdd: (t: WType) => void; disabled?: boolean; autoFocus?: boolean; openAll?: boolean }) {
  const [q, setQ] = useState("")
  const [open, setOpen] = useState<Record<string, boolean>>(() => (openAll ? Object.fromEntries(GROUPS.map((g) => [g.label, true])) : { "Numbers and tables": true, "Over time": true }))
  const query = q.trim().toLowerCase()
  const groups = useMemo(() => GROUPS.map((g) => ({ ...g, types: g.types.filter((t) => !query || TYPE_LABEL[t].toLowerCase().includes(query) || ADVICE[t].when.toLowerCase().includes(query) || g.label.toLowerCase().includes(query)) })).filter((g) => g.types.length), [query])
  return (
    <div>
      <div className="relative mb-2">
        <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, or say what you want to show" aria-label="Search widgets" className="h-8 pl-8 text-xs" />
      </div>
      {groups.length === 0 && <p className="py-3 text-xs text-muted-foreground">Nothing matches “{q}”. Try “trend”, “share” or “rank”.</p>}
      <div className="space-y-1.5">
        {groups.map((g) => {
          const isOpen = !!query || open[g.label]
          return (
            <div key={g.label} className="rounded-lg border">
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [g.label]: !isOpen }))}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-ring">
                <div className="min-w-0 flex-1"><div className="text-xs font-medium">{g.label}</div><div className="truncate text-[11px] text-muted-foreground">{GOAL[g.label]}</div></div>
                <span className="text-[11px] tabular-nums text-muted-foreground">{g.types.length}</span>
                <ChevronDown aria-hidden className={`size-3.5 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <ul className="border-t p-1">
                  {g.types.map((t) => { const I = icons[t], why = unmet(t, getDataset()); return (
                    <li key={t}>
                      <button type="button" disabled={disabled || !!why} onClick={() => onAdd(t)} title={`${TYPE_LABEL[t]}. ${why ?? ADVICE[t].when}`}
                        className="flex w-full items-start gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">
                        <I className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0"><span className="block text-xs">{TYPE_LABEL[t]}</span><span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{why ?? ADVICE[t].when}</span></span>
                      </button>
                    </li>) })}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function AddDialog({ open, onOpenChange, icons, onAdd }: { open: boolean; onOpenChange: (v: boolean) => void; icons: Icons; onAdd: (t: WType) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] gap-3 p-0 sm:max-w-lg">
        <DialogHeader className="px-5 pt-5">
          <DialogTitle>Add a widget</DialogTitle>
          <DialogDescription>Start from what you want to show. Each choice says what it is best for.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[62vh]"><div className="px-5 pb-5"><WidgetPicker icons={icons} openAll autoFocus onAdd={(t) => { onAdd(t); onOpenChange(false) }} /></div></ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
