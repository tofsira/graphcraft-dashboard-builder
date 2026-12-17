// Blocks that carry no data: a heading or paragraph of text, and a picture. They sit on the grid like any chart.
import { useRef } from "react"
import { CircleCheck, ImagePlus, Info, TriangleAlert } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import type { Widget } from "./widgets"

type Size = { w: number; h: number }

export const isBlock = (t: string) => ["text", "image", "callout", "divider", "button"].includes(t)

export function TextBody({ w, size, edit }: { w: Widget; size: Size; edit: boolean }) {
  const text = (w.text ?? "").trim()
  if (!text) {
    return <div className="grid h-full place-items-center p-3 text-center text-sm text-muted-foreground">{edit ? "Select this block, then type in the Text box on the right." : ""}</div>
  }
  if (w.variant === "heading") {
    // one idea per line: grow with the box, but never past what the width can hold
    const px = w.fs ?? Math.round(Math.max(16, Math.min(44, size.h * 0.42, (size.w - 24) / Math.max(6, text.length * 0.55))))
    return <div className="dash-heading flex h-full items-center px-3 font-semibold leading-tight tracking-tight" style={{ fontSize: px }}>{text}</div>
  }
  return <div className="h-full overflow-auto px-3 py-2 leading-relaxed whitespace-pre-wrap" style={{ fontSize: w.fs ?? 14 }}>{text}</div>
}

const TONES: Record<string, { icon: typeof Info; cls: string }> = {
  info: { icon: Info, cls: "border-chart-2/50 [&>svg]:text-chart-2" },
  success: { icon: CircleCheck, cls: "border-chart-3/50 [&>svg]:text-chart-3" },
  warning: { icon: TriangleAlert, cls: "border-chart-5/60 [&>svg]:text-chart-5" },
}

export function CalloutBody({ w, edit }: { w: Widget; edit: boolean }) {
  const tone = TONES[w.variant] ?? TONES.info, Icon = tone.icon
  if (!w.title.trim() && !(w.text ?? "").trim()) return <div className="grid h-full place-items-center p-3 text-center text-sm text-muted-foreground">{edit ? "Select this note, then write it on the right." : ""}</div>
  return (
    <Alert className={"h-full overflow-auto " + tone.cls} style={{ fontSize: w.fs }}>
      <Icon />
      {w.title.trim() && <AlertTitle className="line-clamp-none">{w.title}</AlertTitle>}
      {(w.text ?? "").trim() && <AlertDescription className="whitespace-pre-wrap">{w.text}</AlertDescription>}
    </Alert>
  )
}

export function DividerBody({ w }: { w: Widget }) {
  const text = (w.text ?? "").trim()
  return (
    <div className="flex h-full items-center gap-3 px-1">
      {text && <span className="dash-heading shrink-0 font-semibold tracking-tight" style={{ fontSize: w.fs ?? 18 }}>{text}</span>}
      <Separator className="flex-1" />
    </div>
  )
}

export function ButtonBody({ w, edit }: { w: Widget; edit: boolean }) {
  const label = (w.text ?? "").trim() || "Open link"
  const href = w.src && /^https?:\/\//i.test(w.src) ? w.src : undefined
  return (
    <div className="flex h-full items-center justify-center px-1">
      <Button variant={w.variant === "outline" ? "outline" : "default"} className="max-w-full" disabled={!href && !edit} onClick={() => { if (href && !edit) window.open(href, "_blank", "noopener,noreferrer") }}>
        <span className="truncate">{label}</span>
      </Button>
    </div>
  )
}

export function ImageBody({ w, edit }: { w: Widget; edit: boolean }) {
  if (!w.src) {
    return <div className="grid h-full place-items-center rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground">{edit ? "Select this block, then add a picture on the right." : ""}</div>
  }
  return <img src={w.src} alt={w.title} draggable={false} className={`h-full w-full rounded-md ${w.variant === "fill" ? "object-cover" : "object-contain"}`} />
}

/** Shrink a chosen picture so it stays small enough to keep in the browser with the dashboard. */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, 1400 / Math.max(img.width, img.height))
      const c = document.createElement("canvas")
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k))
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.85))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read this picture")) }
    img.src = url
  })
}

export function BlockSetup({ w, patch, notify }: { w: Widget; patch: (id: string, p: Partial<Widget>) => void; notify: (m: string) => void }) {
  const file = useRef<HTMLInputElement>(null)
  if (w.type === "text") {
    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="blk-kind">Kind</Label>
          <div id="blk-kind" role="radiogroup" className="grid grid-cols-2 gap-2">
            {[{ id: "heading", label: "Heading" }, { id: "paragraph", label: "Paragraph" }].map((v) => (
              <button key={v.id} type="button" role="radio" aria-checked={w.variant === v.id} onClick={() => patch(w.id, { variant: v.id })} className="rounded-md border px-3 py-2 text-sm transition-colors hover:bg-accent aria-checked:border-primary aria-checked:ring-1 aria-checked:ring-primary">{v.label}</button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="blk-text">Text</Label>
          <div className="flex items-center justify-between"><Label htmlFor="blk-fs">Text size</Label><span className="text-xs tabular-nums text-muted-foreground">{w.fs ? `${w.fs}px` : "Auto"}</span></div>
          <Slider id="blk-fs" aria-label="Text size" min={w.variant === "heading" ? 16 : 11} max={w.variant === "heading" ? 72 : 32} step={1} value={[w.fs ?? (w.variant === "heading" ? 28 : 14)]} onValueChange={(v) => patch(w.id, { fs: v[0] })} />
          {w.fs && <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => patch(w.id, { fs: undefined })}>Back to automatic</Button>}
          <textarea id="blk-text" value={w.text ?? ""} onChange={(e) => patch(w.id, { text: e.target.value })} rows={w.variant === "heading" ? 2 : 7} placeholder={w.variant === "heading" ? "A short heading" : "Write a few lines that explain the charts"} className="w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </div>
      </div>
    )
  }
  const kind = (opts: { id: string; label: string }[]) => (
    <div className="space-y-1.5">
      <Label>Style</Label>
      <div role="radiogroup" className={"grid gap-2 " + (opts.length > 2 ? "grid-cols-3" : "grid-cols-2")}>
        {opts.map((v) => <button key={v.id} type="button" role="radio" aria-checked={w.variant === v.id} onClick={() => patch(w.id, { variant: v.id })} className="rounded-md border px-2 py-2 text-sm transition-colors hover:bg-accent aria-checked:border-primary aria-checked:ring-1 aria-checked:ring-primary">{v.label}</button>)}
      </div>
    </div>
  )
  const area = (label: string, key: "text" | "src", ph: string, rows = 4) => (
    <div className="space-y-1.5">
      <Label htmlFor={"blk-" + key}>{label}</Label>
      {rows === 1 ? <Input id={"blk-" + key} value={w[key] ?? ""} placeholder={ph} onChange={(e) => patch(w.id, { [key]: e.target.value || undefined })} />
        : <textarea id={"blk-" + key} value={w[key] ?? ""} rows={rows} placeholder={ph} onChange={(e) => patch(w.id, { [key]: e.target.value })} className="w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />}
    </div>
  )
  const size = (min: number, max: number, def: number) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between"><Label htmlFor="blk-fs">Text size</Label><span className="text-xs tabular-nums text-muted-foreground">{w.fs ? w.fs + "px" : "Auto"}</span></div>
      <Slider id="blk-fs" aria-label="Text size" min={min} max={max} step={1} value={[w.fs ?? def]} onValueChange={(v) => patch(w.id, { fs: v[0] })} />
      {w.fs && <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => patch(w.id, { fs: undefined })}>Back to automatic</Button>}
    </div>
  )
  if (w.type === "callout") {
    return (
      <div className="space-y-4">
        {kind([{ id: "info", label: "Note" }, { id: "success", label: "Good" }, { id: "warning", label: "Warning" }])}
        <div className="space-y-1.5"><Label htmlFor="blk-title">Heading</Label><Input id="blk-title" value={w.title} placeholder="What to know" onChange={(e) => patch(w.id, { title: e.target.value })} /></div>
        {area("Message", "text", "One or two sentences", 4)}
        {size(11, 28, 14)}
      </div>
    )
  }
  if (w.type === "divider") {
    return <div className="space-y-4">{area("Section name", "text", "Leave empty for a plain line", 1)}{size(12, 40, 18)}</div>
  }
  if (w.type === "button") {
    return (
      <div className="space-y-4">
        {kind([{ id: "primary", label: "Solid" }, { id: "outline", label: "Outline" }])}
        {area("Button text", "text", "Open the full report", 1)}
        {area("Link", "src", "https://…", 1)}
        <p className="text-xs text-muted-foreground">Opens in a new tab when someone clicks it in View mode.</p>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Picture</Label>
        <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = ""
          if (!f) return
          try { patch(w.id, { src: await shrink(f) }) } catch { notify("Could not read this picture. Try a PNG or JPG.") }
        }} />
        <Button variant="outline" className="w-full gap-2" onClick={() => file.current?.click()}><ImagePlus className="size-4" />Upload a picture</Button>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="blk-src">Or paste a link</Label>
        <Input id="blk-src" value={w.src?.startsWith("data:") ? "" : (w.src ?? "")} placeholder="https://…" onChange={(e) => patch(w.id, { src: e.target.value.trim() || undefined })} />
      </div>
      <div className="space-y-1.5">
        <Label>Fit</Label>
        <div role="radiogroup" className="grid grid-cols-2 gap-2">
          {[{ id: "fit", label: "Whole picture" }, { id: "fill", label: "Fill the box" }].map((v) => (
            <button key={v.id} type="button" role="radio" aria-checked={w.variant === v.id} onClick={() => patch(w.id, { variant: v.id })} className="rounded-md border px-3 py-2 text-sm transition-colors hover:bg-accent aria-checked:border-primary aria-checked:ring-1 aria-checked:ring-primary">{v.label}</button>
          ))}
        </div>
      </div>
      {w.src && <Button variant="ghost" size="sm" onClick={() => patch(w.id, { src: undefined })}>Remove picture</Button>}
      <p className="text-xs text-muted-foreground">The Title in the Format tab is read aloud as the picture description.</p>
    </div>
  )
}
