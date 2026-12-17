import { type ComponentType } from "react"
import { FileSpreadsheet, LayoutTemplate, Rocket, ScatterChart, PieChart, TrendingUp, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TEMPLATES } from "./templates"

const ICON: Record<string, ComponentType<{ className?: string }>> = { growth: TrendingUp, channels: ScatterChart, mix: PieChart, exec: LayoutTemplate }

/** First screen: start from a question, not from a pile of chart types. */
export function StartDialog({ open, onOpenChange, onTemplate, onBlank, onImport, dataName }: {
  open: boolean; onOpenChange: (v: boolean) => void; onTemplate: (id: string) => void; onBlank: () => void; onImport: () => void; dataName: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto p-5 sm:max-w-2xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl">What do you want to find out?</DialogTitle>
          <DialogDescription>Pick a question and we build a first dashboard with the right charts. You can change everything after. Have your own CSV or Excel file? Just drop it anywhere.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <span className="flex min-w-0 items-center gap-2"><FileSpreadsheet aria-hidden className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">Using <span className="font-medium">{dataName}</span></span></span>
          <Button variant="outline" size="sm" onClick={onImport}>Use my own data</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {TEMPLATES.map((t) => { const I = ICON[t.id] ?? Rocket; return (
            <button key={t.id} type="button" onClick={() => onTemplate(t.id)}
              className="group flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
              <span className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-md bg-primary/10 text-primary"><I className="size-4" /></span><span className="font-medium">{t.question}</span></span>
              <span className="text-sm text-muted-foreground">{t.blurb}</span>
              <ul className="space-y-0.5 text-xs text-muted-foreground">{t.gets.map((g) => <li key={g} className="flex gap-1.5"><span aria-hidden>–</span>{g}</li>)}</ul>
            </button>) })}
        </div>
        <button type="button" onClick={onBlank} className="flex items-center justify-center gap-2 rounded-lg border border-dashed py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><Plus className="size-4" />Start with a blank canvas</button>
      </DialogContent>
    </Dialog>
  )
}
