import { useEffect, useRef, useState } from "react"
import type { Filters } from "./data"
import { LOOKS, renderBody, VARIANTS, vLabel, type WType, type Widget } from "./widgets"

// thumbnail canvas per type: the real chart is drawn at this size, then scaled down
const BASE: Partial<Record<WType, { w: number; h: number }>> = { kpi: { w: 300, h: 170 }, multikpi: { w: 420, h: 190 } }

/** Every style of the chosen chart type, drawn with the real chart and the current data. */
export function VariantGallery({ w, f, onPick }: { w: Widget; f: Filters; onPick: (id: string) => void }) {
  const vs = VARIANTS[w.type]
  const base = BASE[w.type] ?? { w: 380, h: 230 }
  const ref = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(272)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const colW = Math.max(Math.floor((W - 8) / 2), 90), k = colW / base.w
  const groups: { label?: string; items: typeof vs }[] = []
  for (const v of vs) { const g = groups.find((x) => x.label === v.group); if (g) g.items.push(v); else groups.push({ label: v.group, items: [v] }) }
  return (
    <div ref={ref} className="space-y-3">
      {groups.map((g) => (
        <div key={g.label ?? "all"}>
          {g.label && <div className="mb-1.5 text-xs text-muted-foreground">{g.label}</div>}
          <div className="grid grid-cols-2 gap-2">
            {g.items.map((v) => {
              const on = w.variant === v.id
              const demo: Widget = { ...w, variant: v.id, showTitle: false, legend: false, labels: false, callout: false, avg: false, rich: false, target: false, endLabels: false, note: undefined, shadeFrom: undefined, shadeTo: undefined }
              return (
                <button key={v.id} type="button" onClick={() => onPick(v.id)} aria-pressed={on} title={vLabel(v.label)}
                  className={`group/v min-w-0 rounded-lg border p-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring ${on ? "border-primary bg-primary/5 ring-1 ring-primary" : ""}`}>
                  <div aria-hidden className="relative overflow-hidden rounded-md border bg-card" style={{ width: "100%", height: Math.round(base.h * k) }}>
                    <div {...({ inert: true } as object)} className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width: base.w, height: base.h, transform: `scale(${k})` }}>
                      <div className="h-full w-full px-2 pb-2 pt-2">{renderBody(demo, f, { w: base.w - 16, h: base.h - 10 })}</div>
                    </div>
                  </div>
                  <div className={`mt-1.5 line-clamp-2 px-0.5 text-xs leading-tight ${on ? "font-medium" : "text-muted-foreground"}`}>{vLabel(v.label)}</div>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Finish: how the chosen style is dressed. Same chart, seven skins, shown as pictures. */
export function FinishPicker({ w, f, onPick }: { w: Widget; f: Filters; onPick: (id: string) => void }) {
  const base = BASE[w.type] ?? { w: 380, h: 230 }
  const ref = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(272)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const colW = Math.max(Math.floor((W - 8) / 2), 90), k = colW / base.w
  const cur = w.look ?? "clean"
  return (
    <div ref={ref} className="grid grid-cols-2 gap-2">
      {LOOKS.map((l) => {
        const on = cur === l.id
        const [name, what] = l.label.split(/:s*/)
        const demo: Widget = { ...w, look: l.id, showTitle: false, legend: false, labels: false, callout: false, avg: false, rich: false, target: false, endLabels: false, note: undefined, shadeFrom: undefined, shadeTo: undefined }
        return (
          <button key={l.id} type="button" onClick={() => onPick(l.id)} aria-pressed={on} title={what ?? name}
            className={`min-w-0 rounded-lg border p-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring ${on ? "border-primary bg-primary/5 ring-1 ring-primary" : ""}`}>
            <div aria-hidden className="widget-card relative overflow-hidden rounded-md border bg-card" data-chrome={l.id !== "clean" ? l.id : undefined} style={{ width: "100%", height: Math.round(base.h * k) }}>
              <div {...({ inert: true } as object)} data-look={l.id} className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width: base.w, height: base.h, transform: `scale(${k})` }}>
                <div className="h-full w-full px-2 pb-2 pt-2">{renderBody(demo, f, { w: base.w - 16, h: base.h - 10 })}</div>
              </div>
            </div>
            <div className={`mt-1.5 px-0.5 text-xs leading-tight ${on ? "font-medium" : "text-muted-foreground"}`}>{name.replace(" (default)", "")}</div>
          </button>
        )
      })}
    </div>
  )
}
