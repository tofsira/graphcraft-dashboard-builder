import { useRef, useState, type ReactNode } from "react"
import {
  Area, Bar, CartesianGrid, Cell, ComposedChart, Funnel, FunnelChart, LabelList, Line, Pie, PieChart,
  ReferenceArea, ReferenceLine, Sankey, Scatter, ScatterChart, Tooltip as RTooltip, Treemap, XAxis, YAxis, ZAxis,
} from "recharts"
import { ArrowDown } from "lucide-react"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { aggregate, CHANNELS, dimLabel, filtered, firstCat, fmt, METRICS, isSample, metricAt, metricLabel, MONTHS, targetOf, periodsOf, PLANS, SAMPLE_MONTH_NAMES, total, type DimId, type Filters, type MetricId } from "./data"
import { More2Body } from "./more2"
import { anim, barR, col, planConfig, serKey, valueConfig, type Size, type Widget } from "./widgets"

type P = { w: Widget; f: Filters; size: Size }

/* ---------- shared helpers ---------- */
export const sum = (a: number[]) => a.reduce((s, v) => s + v, 0)
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export function hash(n: number) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16
  return (x >>> 0) / 4294967296
}
export const hs = (s: string) => hash([...s].reduce((a, c) => a * 31 + c.charCodeAt(0), 7))
export const heat = (c: number, t: number) => `color-mix(in oklch, var(--chart-${c}) ${Math.round(10 + clamp(t, 0, 1) * 82)}%, var(--muted))`
export const cc = (i: number) => col((i % 8) + 1)
export const room = (w: Widget, s: Size) => ({ W: Math.max(s.w - 16, 40), H: Math.max(s.h - (w.showTitle ? 58 : 22), 40) })
export const flatDim = (d: DimId): DimId => (d === "month" ? firstCat() : d)
const quant = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); const p = (s.length - 1) * q; const i = Math.floor(p); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (p - i) }

// tooltip for recharts charts: title, one row per series
export function GTip({ active, payload, label, fv, title }: { active?: boolean; payload?: any[]; label?: any; fv: (v: number, p: any) => string; title?: (l: any, p: any[]) => string }) {
  if (!active || !payload?.length) return null
  const rows = payload.filter((p) => p.value != null && p.dataKey !== "base")
  return (
    <div className="grid min-w-36 gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
      <div className="font-medium">{title ? title(label, payload) : String(label ?? payload[0]?.payload?.key ?? "")}</div>
      {rows.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="size-2 shrink-0 rounded-[2px]" style={{ background: p.color ?? p.fill ?? p.stroke }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-mono font-medium tabular-nums">{fv(Number(p.value), p)}</span>
        </div>
      ))}
    </div>
  )
}

// hover card for hand-built (SVG / div) charts; follows the pointer, survives the scaled canvas
export function useTip() {
  const ref = useRef<HTMLDivElement>(null)
  const [t, set] = useState<{ x: number; y: number; node: ReactNode } | null>(null)
  const show = (e: React.MouseEvent, node: ReactNode) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const s = r.width / (el.offsetWidth || 1) || 1
    set({ x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s, node })
  }
  const hide = () => set(null)
  const view = (W: number) => t && (
    <div className="pointer-events-none absolute z-30 grid gap-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl"
      style={{ left: t.x, top: t.y, transform: `translate(${t.x > W * 0.55 ? "calc(-100% - 12px)" : "12px"}, ${t.y > 70 ? "calc(-100% - 8px)" : "12px"})` }}>{t.node}</div>
  )
  return { ref, show, hide, view }
}
export const TRow = ({ k, v, c }: { k: string; v: string; c?: string }) => (
  <div className="flex items-center gap-2">{c && <span className="size-2 shrink-0 rounded-[2px]" style={{ background: c }} />}<span className="text-muted-foreground">{k}</span><span className="ml-auto pl-3 font-mono font-medium tabular-nums">{v}</span></div>
)
export const Scale = ({ c, lo, hi }: { c: number; lo: string; hi: string }) => (
  <div className="flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
    <span>{lo}</span>
    <div className="h-1.5 w-24 rounded-full" style={{ background: `linear-gradient(90deg, ${heat(c, 0)}, ${heat(c, 1)})` }} />
    <span>{hi}</span>
  </div>
)
const axisX = (size: Size) => <XAxis key="x" dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 330 ? 1 : 0} />
const axisY = (w: Widget, size: Size) => size.w >= 300 && <YAxis key="y" tickLine={false} axisLine={false} width="auto" tickFormatter={(v) => fmt(w.metric, v)} />

/* ---------- combo: bars or area + a line, one shared scale ---------- */
function ComboBody({ w, f, size }: P) {
  const base = aggregate(f, w.dim, w.metric)
  const data = base.map((d, i, a) => ({ key: d.key, value: d.value, avg: sum(a.slice(Math.max(0, i - 2), i + 1).map((x) => x.value)) / Math.min(i + 1, 3) }))
  const goal = (sum(base.map((b) => b.value)) / Math.max(base.length, 1)) * 1.08
  const cfg = { value: { label: metricLabel(w.metric), color: col(w.color) }, avg: { label: "3-period average", color: col(2) } } satisfies ChartConfig
  const v = w.variant
  return (
    <ChartContainer config={cfg} className="aspect-auto h-full w-full">
      <ComposedChart data={data} margin={{ left: 0, right: 8, top: 12 }}>
        {w.grid && <CartesianGrid vertical={false} />}
        {axisX(size)}{axisY(w, size)}
        <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<GTip fv={(x) => fmt(w.metric, x)} />} />
        {v === "area-avg" ? <Area {...anim} dataKey="value" type="monotone" fill="var(--color-value)" fillOpacity={0.16} stroke="var(--color-value)" strokeWidth={2} />
          : <Bar {...anim} dataKey="value" fill="var(--color-value)" radius={barR(w)}>{v === "bars-goal" && data.map((d) => <Cell key={d.key} fillOpacity={d.value >= goal ? 1 : 0.4} />)}</Bar>}
        {v === "bars-goal"
          ? <ReferenceLine y={goal} stroke="var(--foreground)" strokeDasharray="5 4" label={{ value: `Goal ${fmt(w.metric, goal)}`, position: "insideTopLeft", fontSize: 11, fill: "var(--muted-foreground)" }} />
          : <Line {...anim} dataKey="avg" type="monotone" stroke="var(--color-avg)" strokeWidth={2.25} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)" }} />}
        {w.legend && size.h >= 210 && v !== "bars-goal" && <ChartLegend content={<ChartLegendContent />} />}
      </ComposedChart>
    </ChartContainer>
  )
}

/* ---------- scatter, bubble, trend, quadrants ---------- */
function ScatterBody({ w, f, size }: P) {
  const xm = metricAt(1), zm = metricAt(0)
  const ym: MetricId = w.metric === xm ? metricAt(2) : w.metric
  const m = new Map<string, { month: string; plan: string; x: number; y: number; z: number }>()
  for (const r of filtered(f, w.metric)) {
    const k = r.month + r.plan
    const o = m.get(k) ?? { month: r.month, plan: r.plan, x: 0, y: 0, z: 0 }
    o.x += r[xm]; o.y += r[ym]; o.z += r[zm]; m.set(k, o)
  }
  const pts = [...m.values()]
  const n = pts.length || 1
  const mx = sum(pts.map((p) => p.x)) / n, my = sum(pts.map((p) => p.y)) / n
  const sxy = sum(pts.map((p) => (p.x - mx) * (p.y - my))), sxx = sum(pts.map((p) => (p.x - mx) ** 2)) || 1
  const k = sxy / sxx, b = my - k * mx
  const x0 = Math.min(...pts.map((p) => p.x)), x1 = Math.max(...pts.map((p) => p.x))
  const y1 = Math.max(...pts.map((p) => p.y))
  const medX = quant(pts.map((p) => p.x), 0.5), medY = quant(pts.map((p) => p.y), 0.5)
  const v = w.variant
  return (
    <ChartContainer config={planConfig()} className="aspect-auto h-full w-full">
      <ScatterChart margin={{ left: 0, right: 12, top: 12, bottom: 4 }}>
        {w.grid && <CartesianGrid />}
        <XAxis type="number" dataKey="x" name={metricLabel(xm)} tickLine={false} axisLine={false} tickMargin={6} tickFormatter={(x) => fmt(xm, x)} domain={["dataMin", "dataMax"]} />
        {size.w >= 280 && <YAxis type="number" dataKey="y" name={metricLabel(ym)} tickLine={false} axisLine={false} width="auto" tickFormatter={(x) => fmt(ym, x)} />}
        <ZAxis type="number" dataKey="z" range={v === "bubble" ? [50, 480] : v === "small" ? [24, 24] : [64, 64]} name={metricLabel(zm)} />
        <ChartTooltip cursor={{ strokeDasharray: "3 3" }} content={({ active, payload }: any) => active && payload?.length ? (
          <div className="grid min-w-40 gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
            <div className="font-medium">{payload[0].payload.plan}, {payload[0].payload.month}</div>
            <TRow k={metricLabel(xm)} v={fmt(xm, payload[0].payload.x)} /><TRow k={metricLabel(ym)} v={fmt(ym, payload[0].payload.y)} /><TRow k={metricLabel(zm)} v={fmt(zm, payload[0].payload.z)} />
          </div>) : null} />
        {(v === "quadrant" || v === "trendquad") && <>
          <ReferenceArea x1={medX} x2={x1} y1={medY} y2={y1} fill="var(--chart-3)" fillOpacity={0.07} label={{ value: "High on both", position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }} />
          <ReferenceLine x={medX} stroke="var(--muted-foreground)" strokeDasharray="4 4" /><ReferenceLine y={medY} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
        </>}
        {(v === "trend" || v === "trendquad") && <ReferenceLine segment={[{ x: x0, y: k * x0 + b }, { x: x1, y: k * x1 + b }]} stroke="var(--foreground)" strokeDasharray="6 4" strokeWidth={1.5} />}
        {PLANS.map((p, i) => <Scatter {...anim} key={p} name={serKey(i)} data={pts.filter((d) => d.plan === p)} fill={v === "hollow" ? "transparent" : col(i + 1)} fillOpacity={v === "hollow" ? 0 : v === "small" ? 0.6 : 0.78}
          stroke={v === "hollow" ? col(i + 1) : "var(--card)"} strokeWidth={v === "hollow" ? 1.8 : 1.5} />)}
        {w.legend && size.h >= 210 && <ChartLegend content={<ChartLegendContent />} />}
      </ScatterChart>
    </ChartContainer>
  )
}

/* ---------- histogram ---------- */
function HistBody({ w, f, size }: P) {
  const vals = filtered(f, w.metric).map((r) => r[w.metric])
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const n = clamp(Math.round(size.w / 42), 6, 16)
  const step = (hi - lo) / n || 1
  const bins = Array.from({ length: n }, (_, i) => ({ key: fmt(w.metric, lo + step * i), lo: lo + step * i, hi: lo + step * (i + 1), value: 0 }))
  for (const x of vals) bins[Math.min(n - 1, Math.floor((x - lo) / step))].value++
  const mean = sum(vals) / Math.max(vals.length, 1)
  const meanKey = bins[Math.min(n - 1, Math.floor((mean - lo) / step))].key
  const cfg = { value: { label: "Rows", color: col(w.color) } } satisfies ChartConfig
  return (
    <ChartContainer config={cfg} className="aspect-auto h-full w-full">
      <ComposedChart data={bins} margin={{ left: 0, right: 8, top: 12 }} barCategoryGap={w.variant === "area" ? 0 : 3}>
        {w.grid && <CartesianGrid vertical={false} />}
        <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 420 ? 1 : 0} />
        {size.w >= 300 && <YAxis tickLine={false} axisLine={false} width="auto" />}
        <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<GTip fv={(x) => String(x)} title={(_l, p) => `${fmt(w.metric, p[0].payload.lo)} to ${fmt(w.metric, p[0].payload.hi)}`} />} />
        {w.variant === "area"
          ? <Area {...anim} dataKey="value" name="Rows" type="monotone" fill="var(--color-value)" fillOpacity={0.2} stroke="var(--color-value)" strokeWidth={2} />
          : <Bar {...anim} dataKey="value" name="Rows" fill="var(--color-value)" radius={barR(w)} />}
        {w.avg && <ReferenceLine x={meanKey} stroke="var(--foreground)" strokeDasharray="5 4" label={{ value: `Mean ${fmt(w.metric, mean)}`, position: "top", fontSize: 11, fill: "var(--muted-foreground)" }} />}
      </ComposedChart>
    </ChartContainer>
  )
}

/* ---------- matrix heatmap (month x channel, calendar, hour x weekday, cohort) ---------- */
function Matrix({ w, size, rows, cols, val, show, tipTitle, fv, every = 1, labelW = 56, tone }: {
  w: Widget; size: Size; rows: string[]; cols: string[]; val: (r: number, c: number) => number | null
  show: boolean; tipTitle: (r: number, c: number) => string; fv: (v: number) => string; every?: number; labelW?: number; tone?: (v: number) => string
}) {
  const { ref, show: tip, hide, view } = useTip()
  const all = rows.flatMap((_, r) => cols.map((_, c) => val(r, c))).filter((v): v is number => v != null)
  const lo = Math.min(...all), hi = Math.max(...all)
  const { W, H } = room(w, size)
  const cw = (W - labelW) / cols.length, ch = (H - 44) / rows.length
  return (
    <div ref={ref} className="relative flex h-full flex-col gap-1.5 px-2 pt-1" onMouseLeave={hide}>
      <div className="grid text-[11px] text-muted-foreground" style={{ gridTemplateColumns: `${labelW}px repeat(${cols.length}, minmax(0,1fr))` }}>
        <span />{cols.map((c, i) => <span key={i} className="truncate text-center">{i % every === 0 ? c : ""}</span>)}
      </div>
      <div className="grid min-h-0 flex-1 gap-[3px]" style={{ gridTemplateColumns: `${labelW}px repeat(${cols.length}, minmax(0,1fr))`, gridTemplateRows: `repeat(${rows.length}, minmax(0,1fr))` }}>
        {rows.map((r, ri) => (
          <div key={ri} className="contents">
            <span className={`flex items-center truncate text-muted-foreground ${ch < 17 ? "text-[11px] leading-none" : "text-xs"}`} style={{ overflowY: "visible", overflowX: "clip" }}>{r}</span>
            {cols.map((_, ci) => {
              const v = val(ri, ci)
              return v == null ? <span key={ci} /> : (
                <div key={ci} className="flex items-center justify-center rounded-[4px] text-[10px] tabular-nums transition-transform hover:scale-110 hover:ring-1 hover:ring-foreground/40"
                  style={{ background: tone ? tone(v) : heat(w.color, (v - lo) / (hi - lo || 1)), color: (v - lo) / (hi - lo || 1) > 0.55 ? "var(--background)" : "var(--foreground)" }}
                  onMouseMove={(e) => tip(e, <><div className="font-medium">{tipTitle(ri, ci)}</div><TRow k={metricLabel(w.metric)} v={fv(v)} /></>)}>
                  {show && cw > 44 && ch > 22 ? fv(v) : ""}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <Scale c={w.color} lo={fv(lo)} hi={fv(hi)} />
      {view(W)}
    </div>
  )
}

function HeatBody({ w, f, size }: P) {
  const fv = (v: number) => fmt(w.metric, v)
  if (w.variant === "calendar" || w.variant === "hours") {
    const t = Math.max(total(f, w.metric), 1)
    const days = w.variant === "calendar" ? ["", "Mon", "", "Wed", "", "Fri", ""] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    if (w.variant === "hours") {
      const hrs = Array.from({ length: 24 }, (_, i) => String(i))
      const val = (r: number, c: number) => Math.round((t / 24 / 7 / (f.months * 4.3)) * (0.25 + 1.6 * Math.exp(-((c - 14) ** 2) / 30)) * (r > 4 ? 0.45 : 1) * (0.85 + hash(r * 24 + c) * 0.3))
      return <Matrix w={w} size={size} rows={days} cols={hrs} val={val} show={false} every={3} labelW={36} fv={fv} tipTitle={(r, c) => `${days[r]}, ${String(c).padStart(2, "0")}:00`} />
    }
    const { W } = room(w, size)
    const weeks = clamp(Math.floor((W - 40) / 15), 8, 53)
    const start = new Date(2026, 11, 6 - weeks * 7 + 1)
    const dateOf = (wk: number, d: number) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + wk * 7 + d)
    const val = (wk: number, d: number) => { const dt = dateOf(wk, d); return Math.round((t / (f.months * 30)) * (d > 4 ? 0.5 : 1.1) * (0.8 + 0.6 * Math.sin((dt.getMonth() / 12) * Math.PI * 2 + 1)) * (0.7 + hash(wk * 7 + d) * 0.6)) }
    return <CalendarGrid w={w} size={size} weeks={weeks} dateOf={dateOf} val={val} fv={fv} />
  }
  const months = periodsOf(f)
  const rows = CHANNELS.filter((c) => f.channels.length === 0 || f.channels.includes(c))
  const m = new Map<string, number>()
  for (const r of filtered(f, w.metric)) m.set(r.channel + r.month, (m.get(r.channel + r.month) ?? 0) + r[w.metric])
  const raw = (r: number, c: number) => m.get(rows[r] + months[c]) ?? 0
  const share = w.variant === "share"
  const all = rows.flatMap((_, r) => months.map((_, c) => raw(r, c)))
  const mean = all.reduce((s, v) => s + v, 0) / Math.max(all.length, 1)
  const span = Math.max(1, ...all.map((v) => Math.abs(v - mean)))
  const tone = w.variant === "diverging"
    ? (v: number) => {
        const t = (v - mean) / span
        const c = t >= 0 ? `var(--chart-${w.color})` : "var(--chart-4)"
        return `color-mix(in oklch, ${c} ${Math.round(10 + Math.min(1, Math.abs(t)) * 82)}%, var(--muted))`
      }
    : undefined
  const rowTotal = (r: number) => months.reduce((s, _c, c) => s + raw(r, c), 0) || 1
  return <Matrix w={w} size={size} rows={rows} cols={months} show={!share}
    val={(r, c) => (share ? Math.round((raw(r, c) / rowTotal(r)) * 1000) / 10 : raw(r, c))}
    tone={tone}
    fv={(v) => (share ? `${v}%` : fv(v))} every={size.w < 420 ? 2 : 1}
    tipTitle={(r, c) => `${rows[r]}, ${months[c]}`} />
}

function CalendarGrid({ w, size, weeks, dateOf, val, fv }: { w: Widget; size: Size; weeks: number; dateOf: (wk: number, d: number) => Date; val: (wk: number, d: number) => number; fv: (v: number) => string }) {
  const { ref, show, hide, view } = useTip()
  const vals: number[] = []
  for (let wk = 0; wk < weeks; wk++) for (let d = 0; d < 7; d++) vals.push(val(wk, d))
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const fmtD = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })
  const { W } = room(w, size)
  const dayLabels = ["", "Mon", "", "Wed", "", "Fri", ""]
  return (
    <div ref={ref} className="relative flex h-full flex-col justify-center gap-2 px-2" onMouseLeave={hide}>
      <div className="flex gap-2">
        <div className="grid pt-[18px] text-[10px] text-muted-foreground" style={{ gridTemplateRows: "repeat(7, 1fr)", rowGap: 3 }}>{dayLabels.map((d, i) => <span key={i} className="flex items-center">{d}</span>)}</div>
        <div className="min-w-0 flex-1">
          <div className="grid h-[18px] text-[10px] text-muted-foreground" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0,1fr))` }}>
            {Array.from({ length: weeks }, (_, wk) => { const m = dateOf(wk, 0).getMonth(); const prev = wk > 0 ? dateOf(wk - 1, 0).getMonth() : -1; return <span key={wk} className="overflow-visible whitespace-nowrap">{m !== prev ? MONTHS[m] : ""}</span> })}
          </div>
          <div className="grid gap-[3px]" style={{ gridTemplateRows: "repeat(7, minmax(0,1fr))", gridTemplateColumns: `repeat(${weeks}, minmax(0,1fr))`, gridAutoFlow: "column", aspectRatio: `${weeks} / 7` }}>
            {Array.from({ length: weeks * 7 }, (_, i) => { const wk = Math.floor(i / 7), d = i % 7, v = val(wk, d); return (
              <div key={i} className="rounded-[3px] transition-transform hover:scale-125 hover:ring-1 hover:ring-foreground/40" style={{ background: heat(w.color, (v - lo) / (hi - lo || 1)) }}
                onMouseMove={(e) => show(e, <><div className="font-medium">{fmtD.format(dateOf(wk, d))}</div><TRow k={metricLabel(w.metric)} v={fv(v)} /></>)} />) })}
          </div>
        </div>
      </div>
      <Scale c={w.color} lo={fv(lo)} hi={fv(hi)} />
      {view(W)}
    </div>
  )
}

/* ---------- cohort retention ---------- */
function CohortBody({ w, f, size }: P) {
  const n = Math.min(f.months, size.h > 360 ? 12 : 8)
  const months = periodsOf({ ...f, months: n })
  const sign = aggregate(f, "month", "signups")
  const k = (ci: number) => 0.1 + hash(ci + 3) * 0.05
  const pct = (r: number, c: number) => Math.round(100 * Math.exp(-c * k(r)) * (c === 0 ? 1 : 0.94 + hash(r * 13 + c) * 0.1))
  const size0 = (r: number) => sign.find((s) => s.key === months[r])?.value ?? 0
  const cols = Array.from({ length: n }, (_, i) => (i === 0 ? "Start" : `+${i}`))
  const users = w.variant === "users"
  const fv = (v: number) => (users ? fmt("signups", v) : `${v}%`)
  return <Matrix w={w} size={size} rows={months} cols={cols} show every={size.w < 420 ? 2 : 1} labelW={44} fv={fv}
    val={(r, c) => (c > n - 1 - r ? null : users ? Math.round((size0(r) * pct(r, c)) / 100) : pct(r, c))}
    tipTitle={(r, c) => `${months[r]} cohort, ${c === 0 ? "at signup" : `month ${c}`}`} />
}

/* ---------- funnel ---------- */
function FunnelBody({ w, f, size }: P) {
  const S = total(f, "sessions"), U = total(f, "users"), G = total(f, "signups")
  const stages = [{ name: "Sessions", v: S }, { name: "Active users", v: U }, { name: "Signups", v: G }, { name: "Paid, estimated", v: Math.round(G * 0.38) }]
  if (w.variant === "percent") {
    return (
      <div className="flex h-full flex-col justify-center gap-2 px-3">
        {stages.map((s, i) => {
          const pct = (s.v / S) * 100
          return (
            <div key={s.name} className="flex items-center gap-3">
              <span className="w-24 shrink-0 truncate text-xs text-muted-foreground">{s.name}</span>
              <div className="h-6 flex-1 overflow-hidden rounded-md bg-muted"><div className="h-full rounded-md" style={{ width: `${Math.max(3, pct)}%`, background: cc(i), transition: "width .5s cubic-bezier(.16,1,.3,1)" }} /></div>
              <span className="w-16 shrink-0 text-right text-sm font-medium tabular-nums">{pct.toFixed(1)}%</span>
            </div>
          )
        })}
      </div>
    )
  }
  if (w.variant === "classic" || w.variant === "labels") {
    const conv = w.variant === "labels"
    const data = stages.map((s, i) => ({ name: s.name, value: s.v, fill: cc(i), pct: `${((s.v / S) * 100).toFixed(1)}%` }))
    return (
      <ChartContainer config={{ value: { label: "Count" } }} className="aspect-auto h-full w-full">
        <FunnelChart margin={{ top: 4, bottom: 4, left: 4, right: conv ? 8 : 4 }}>
          <ChartTooltip content={<GTip fv={(x) => fmt("users", x)} title={(_l, p) => p[0].payload.name} />} />
          <Funnel {...anim} dataKey="value" data={data} isAnimationActive={anim.isAnimationActive}>
            <LabelList position="right" dataKey="name" className="fill-foreground text-xs" stroke="none" />
            <LabelList position="center" dataKey="value" className="text-xs font-medium" fill="var(--background)" stroke="none" formatter={(x: unknown) => fmt("users", Number(x))} />
            {conv && <LabelList position="left" dataKey="pct" className="fill-muted-foreground text-[11px] tabular-nums" stroke="none" />}
          </Funnel>
        </FunnelChart>
      </ChartContainer>
    )
  }
  const tight = size.h < 230
  return (
    <div className="flex h-full flex-col justify-center gap-1 px-3">
      {stages.map((s, i) => (
        <div key={s.name}>
          {i > 0 && !tight && <div className="flex items-center gap-1 py-0.5 pl-1 text-[11px] text-muted-foreground"><ArrowDown className="size-3" /><span className="tabular-nums">{((s.v / stages[i - 1].v) * 100).toFixed(1)}%</span><span>continue</span></div>}
          <div className="flex items-center gap-3">
            <span className="w-24 shrink-0 truncate text-xs text-muted-foreground">{s.name}</span>
            <div className="h-6 flex-1 overflow-hidden rounded-md bg-muted"><div className="h-full rounded-md" style={{ width: `${Math.max(4, (s.v / S) * 100)}%`, background: cc(i), transition: "width .5s cubic-bezier(.16,1,.3,1)" }} /></div>
            <span className="w-14 shrink-0 text-right text-sm font-medium tabular-nums">{fmt("users", s.v)}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- treemap ---------- */
function TreeCell(p: any) {
  const { x, y, width: wd, height: ht, depth, name, value } = p
  const pay = p.payload ?? p
  const ci = p.ci ?? pay.ci ?? p.index ?? 0
  const parent = p.parent ?? pay.parent
  if (depth === 0 || (p.children && p.children.length)) return <g />
  const big = wd > 64 && ht > 38
  const heat = p.mode === "heat"
  const opacity = heat ? 0.16 + 0.8 * Math.min(1, Number(value ?? 0) / (p.heatMax || 1)) : 0.5 + 0.15 * ((p.pi ?? pay.pi ?? 0) % 4)
  return (
    <g>
      <rect x={x} y={y} width={wd} height={ht} rx={6} fill={cc(ci)} fillOpacity={opacity} stroke="var(--card)" strokeWidth={3} />
      {big && <text x={x + 9} y={y + 18} className="fill-foreground text-[11px] font-semibold">{name}</text>}
      {big && parent && <text x={x + 9} y={y + 32} className="fill-foreground text-[10px]" fillOpacity={0.7}>{parent}</text>}
      {wd > 64 && ht > 56 && <text x={x + 9} y={y + ht - 10} className="fill-foreground text-[11px] font-medium tabular-nums">{value != null ? fmt("users", Number(value)) : ""}</text>}
    </g>
  )
}
function TreemapBody({ w, f, size }: P) {
  const rows = filtered(f, w.metric)
  const fm = (v: number) => fmt(w.metric, v)
  const swap = w.variant === "swap"
  const nested = w.variant === "nested" || swap
  const outer = swap ? PLANS : CHANNELS, inner = swap ? CHANNELS : PLANS
  const data = nested
    ? outer.map((ch, ci) => ({ name: ch, ci, children: inner.map((p, pi) => ({ name: p, parent: ch, ci, pi, size: sum(rows.filter((r) => (swap ? r.plan === ch && r.channel === p : r.channel === ch && r.plan === p)).map((r) => r[w.metric])) })).filter((x) => x.size > 0) })).filter((c) => c.children.length)
    : aggregate(f, flatDim(w.dim), w.metric).map((d, i) => ({ name: d.key, ci: i, pi: 0, size: d.value }))
  const maxSize = Math.max(1, ...(nested ? data.flatMap((c) => ("children" in c ? c.children.map((x) => x.size) : [c.size])) : data.map((d) => ("size" in d ? d.size : 0))))
  return (
    <ChartContainer config={valueConfig(w)} className="aspect-auto h-full w-full">
      <Treemap {...anim} data={data} dataKey="size" aspectRatio={size.w / Math.max(size.h - 60, 60)} content={(p: any) => <TreeCell {...p} mode={w.variant} heatMax={maxSize} />}>
        <RTooltip content={({ active, payload }: any) => active && payload?.length ? (
          <div className="grid min-w-36 gap-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
            <div className="font-medium">{payload[0].payload.parent ? `${payload[0].payload.parent}, ${payload[0].payload.name}` : payload[0].payload.name}</div>
            <TRow k={metricLabel(w.metric)} v={fm(Number(payload[0].value))} />
          </div>) : null} />
      </Treemap>
    </ChartContainer>
  )
}

/* ---------- sunburst: two nested rings ---------- */
function SunBody({ w, f, size }: P) {
  const rows = filtered(f, w.metric)
  const single = w.variant === "channel-only" ? CHANNELS : w.variant === "plan-only" ? PLANS : null
  if (single) {
    const dimKey = w.variant === "channel-only" ? "channel" : "plan"
    const data = single.map((n, i) => ({ name: n, value: rows.filter((r) => r[dimKey] === n).reduce((s, r) => s + r[w.metric], 0), fill: cc(i) })).filter((d) => d.value > 0)
    return (
      <ChartContainer config={valueConfig(w)} className="aspect-auto h-full w-full">
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="name" />} />
          <Pie {...anim} data={data} dataKey="value" nameKey="name" innerRadius="46%" outerRadius="86%" stroke="var(--card)" strokeWidth={2}>
            {data.map((d) => <Cell key={d.name} fill={d.fill} />)}
          </Pie>
        </PieChart>
      </ChartContainer>
    )
  }
  const planFirst = w.variant === "plan-first"
  const inner = planFirst ? PLANS : CHANNELS
  const outer = planFirst ? CHANNELS : PLANS
  const pick = (a: string, b: string) => rows.filter((r) => (planFirst ? r.plan === a && r.channel === b : r.channel === a && r.plan === b)).reduce((s, r) => s + r[w.metric], 0)
  const innerData = inner.map((n, i) => ({ name: n, value: sum(outer.map((o) => pick(n, o))), fill: cc(i) })).filter((d) => d.value > 0)
  const outerData = inner.flatMap((n, i) => outer.map((o, j) => ({ name: o, parent: n, value: pick(n, o), fill: cc(i), op: 0.42 + j * 0.16 }))).filter((d) => d.value > 0)
  const tip = ({ active, payload }: any) => active && payload?.length ? (
    <div className="grid min-w-36 gap-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
      <div className="font-medium">{payload[0].payload.parent ? `${payload[0].payload.parent}, ${payload[0].payload.name}` : payload[0].payload.name}</div>
      <TRow k={metricLabel(w.metric)} v={fmt(w.metric, Number(payload[0].value))} />
    </div>) : null
  return (
    <div className="flex h-full flex-col">
      <ChartContainer config={valueConfig(w)} className="aspect-auto min-h-0 flex-1">
        <PieChart>
          <ChartTooltip content={tip} />
          <Pie {...anim} data={innerData} dataKey="value" nameKey="name" innerRadius="22%" outerRadius="52%" strokeWidth={2} stroke="var(--card)">{innerData.map((d) => <Cell key={d.name} fill={d.fill} />)}</Pie>
          <Pie {...anim} data={outerData} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="86%" strokeWidth={2} stroke="var(--card)">{outerData.map((d, i) => <Cell key={i} fill={d.fill} fillOpacity={d.op} />)}</Pie>
        </PieChart>
      </ChartContainer>
      {w.legend && size.h >= 250 && <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 pb-1 text-[11px] text-muted-foreground">{innerData.map((d) => <span key={d.name} className="flex items-center gap-1"><i className="size-2 rounded-[2px]" style={{ background: d.fill }} />{d.name}</span>)}</div>}
    </div>
  )
}

/* ---------- sankey ---------- */
function SankeyBody({ w, f, size }: P) {
  const rows = filtered(f, w.metric)
  const rev = w.variant === "plan-to-channel"
  const vertical = w.variant === "vertical"
  const emph = w.variant === "emphasis"
  const L = rev ? PLANS : CHANNELS, R = rev ? CHANNELS : PLANS
  const nodes = [...L, ...R].map((name) => ({ name }))
  const links: { source: number; target: number; value: number }[] = []
  L.forEach((l, i) => R.forEach((r, j) => {
    const v = sum(rows.filter((x) => (rev ? x.plan === l && x.channel === r : x.channel === l && x.plan === r)).map((x) => x[w.metric]))
    if (v > 0) links.push({ source: i, target: L.length + j, value: v })
  }))
  const colorOf = (name: string) => { const i = L.indexOf(name); return i >= 0 ? cc(i) : "var(--muted-foreground)" }
  const maxLink = Math.max(1, ...links.map((l) => l.value))
  return (
    <ChartContainer config={valueConfig(w)} className="aspect-auto h-full w-full">
      <Sankey data={{ nodes, links }} nodePadding={size.h < 240 ? 6 : 14} nodeWidth={10} orientation={vertical ? "vertical" : "horizontal"} margin={{ left: 4, right: size.w < 360 ? 56 : 84, top: 8, bottom: 8 }} iterations={32}
        link={(p: any) => (
          <path d={`M${p.sourceX},${p.sourceY}C${p.sourceControlX},${p.sourceY} ${p.targetControlX},${p.targetY} ${p.targetX},${p.targetY}`} fill="none" stroke={colorOf(p.payload.source.name)} strokeOpacity={emph ? (p.payload.value < maxLink * 0.45 ? 0.1 : 0.55) : 0.3} strokeWidth={Math.max(1, p.linkWidth)} className="transition-[stroke-opacity] hover:[stroke-opacity:0.6]" />)}
        node={(p: any) => {
          const left = p.payload.depth === 0
          return (
            <g>
              <rect x={p.x} y={p.y} width={p.width} height={p.height} rx={3} fill={colorOf(p.payload.name) === "var(--muted-foreground)" ? "var(--foreground)" : colorOf(p.payload.name)} />
              {p.height > 12 && <text x={left ? p.x + p.width + 6 : p.x - 6} y={p.y + p.height / 2} dy="0.33em" textAnchor={left ? "start" : "end"} className="fill-foreground text-[11px]" transform={left ? undefined : undefined}>{p.payload.name}</text>}
            </g>)
        }}>
        <RTooltip content={({ active, payload }: any) => active && payload?.length ? (
          <div className="grid min-w-36 gap-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
            <div className="font-medium">{payload[0].payload.source ? `${payload[0].payload.source.name} to ${payload[0].payload.target.name}` : payload[0].payload.name}</div>
            <TRow k={metricLabel(w.metric)} v={fmt(w.metric, Number(payload[0].value))} />
          </div>) : null} />
      </Sankey>
    </ChartContainer>
  )
}

/* ---------- waterfall ---------- */
function WaterfallBody({ w, f, size }: P) {
  const s = aggregate(f, "month", w.metric)
  const cfg = valueConfig(w)
  if (w.variant === "diverging") {
    const data = s.slice(1).map((d, i) => ({ key: d.key, delta: d.value - s[i].value, pct: ((d.value - s[i].value) / s[i].value) * 100 }))
    return (
      <ChartContainer config={cfg} className="aspect-auto h-full w-full">
        <ComposedChart data={data} margin={{ left: 0, right: 8, top: 12 }}>
          {w.grid && <CartesianGrid vertical={false} />}
          {axisX(size)}{size.w >= 300 && <YAxis tickLine={false} axisLine={false} width="auto" tickFormatter={(v) => fmt(w.metric, v)} />}
          <ReferenceLine y={0} stroke="var(--muted-foreground)" />
          <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<GTip fv={(x, p) => `${x >= 0 ? "+" : ""}${fmt(w.metric, x)} (${p.payload.pct.toFixed(1)}%)`} />} />
          <Bar {...anim} dataKey="delta" name="Change" radius={3}>{data.map((d) => <Cell key={d.key} fill={d.delta >= 0 ? "var(--chart-3)" : "var(--chart-1)"} />)}</Bar>
        </ComposedChart>
      </ChartContainer>
    )
  }
  const data: { key: string; base: number; up?: number; down?: number; total?: number; delta?: number; level: number }[] = [{ key: "Start", base: 0, total: s[0].value, level: s[0].value }]
  s.slice(1).forEach((d, i) => { const delta = d.value - s[i].value; data.push(delta >= 0 ? { key: d.key, base: s[i].value, up: delta, delta, level: d.value } : { key: d.key, base: d.value, down: -delta, delta, level: d.value }) })
  data.push({ key: "End", base: 0, total: s[s.length - 1].value, level: s[s.length - 1].value })
  const floor = Math.floor((Math.min(...data.map((d) => d.level)) * 0.82) / 10) * 10
  return (
    <div className="flex h-full flex-col">
      <ChartContainer config={cfg} className="aspect-auto min-h-0 flex-1">
        <ComposedChart data={data} margin={{ left: 0, right: 8, top: 12 }}>
          {w.grid && <CartesianGrid vertical={false} />}
          {axisX(size)}{size.w >= 300 && <YAxis tickLine={false} axisLine={false} width="auto" domain={[floor, "auto"]} allowDataOverflow tickFormatter={(v) => fmt(w.metric, v)} />}
          <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={({ active, payload }: any) => active && payload?.length ? (
            <div className="grid min-w-36 gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
              <div className="font-medium">{payload[0].payload.key}</div>
              <TRow k={metricLabel(w.metric)} v={fmt(w.metric, payload[0].payload.level)} />
              {payload[0].payload.delta != null && <TRow k="Change" v={`${payload[0].payload.delta >= 0 ? "+" : ""}${fmt(w.metric, payload[0].payload.delta)}`} />}
            </div>) : null} />
          <Bar {...anim} dataKey="base" stackId="a" fill="transparent" isAnimationActive={false} />
          <Bar {...anim} dataKey="total" stackId="a" fill="var(--muted-foreground)" fillOpacity={0.55} radius={[4, 4, 0, 0]} />
          <Bar {...anim} dataKey="up" stackId="a" fill="var(--chart-3)" radius={3} />
          <Bar {...anim} dataKey="down" stackId="a" fill="var(--chart-1)" radius={3} />
          {w.variant === "line" && <Line {...anim} dataKey="level" type="monotone" stroke="var(--color-value)" strokeWidth={2} dot={{ r: 2.5, strokeWidth: 0, fill: "var(--color-value)" }} />}
        </ComposedChart>
      </ChartContainer>
      {size.h >= 210 && <div className="px-3 pb-1 text-[11px] text-muted-foreground">Axis starts at {fmt(w.metric, floor)}, so the steps stay readable.</div>}
    </div>
  )
}

/* ---------- bullet / progress against target ---------- */
function BulletBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const dim = flatDim(w.dim)
  // real data uses its target column; the sample keeps its made-up targets
  const tk = targetOf(w.metric), tm = tk ? new Map(aggregate(f, dim, tk).map((d) => [d.key, d.value])) : null
  const items = aggregate(f, dim, w.metric).map((d) => ({ ...d, target: tm ? tm.get(d.key) || 1 : isSample() ? d.value * (0.82 + hs(d.key) * 0.5) : d.value }))
  const max = Math.max(...items.map((d) => Math.max(d.value, d.target))) * 1.12
  const fit = Math.max(2, Math.floor((size.h - (w.showTitle ? 82 : 40)) / 30))
  const { W } = room(w, size)
  return (
    <div ref={ref} className="relative flex h-full flex-col justify-center gap-2 overflow-hidden px-3" onMouseLeave={hide}>
      {items.slice(0, fit).map((d, i) => {
        const ok = d.value >= d.target
        return (
          <div key={d.key} className="flex items-center gap-3" onMouseMove={(e) => show(e, <><div className="font-medium">{d.key}</div><TRow k="Actual" v={fmt(w.metric, d.value)} /><TRow k="Target" v={fmt(w.metric, d.target)} /><TRow k="Of target" v={`${Math.round((d.value / d.target) * 100)}%`} /></>)}>
            <span className="w-16 shrink-0 truncate text-xs text-muted-foreground">{d.key}</span>
            {w.variant === "progress" ? (
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (d.value / d.target) * 100)}%`, background: ok ? "var(--chart-3)" : col(w.color) }} /></div>
            ) : (
              <div className="relative h-5 flex-1 overflow-hidden rounded-[4px]" style={{ background: "linear-gradient(90deg, color-mix(in oklch, var(--foreground) 14%, transparent) 60%, color-mix(in oklch, var(--foreground) 9%, transparent) 60% 85%, color-mix(in oklch, var(--foreground) 5%, transparent) 85%)" }}>
                <div className="absolute inset-y-[6px] left-0 rounded-r-[3px]" style={{ width: `${(d.value / max) * 100}%`, background: cc(i === 0 ? w.color - 1 : w.color - 1) }} />
                <div className="absolute inset-y-[3px] w-[3px] rounded-full bg-foreground" style={{ left: `calc(${(d.target / max) * 100}% - 1px)` }} />
              </div>
            )}
            <span className="w-24 shrink-0 text-right text-xs tabular-nums"><span className="font-medium">{fmt(w.metric, d.value)}</span><span className="text-muted-foreground">{w.variant === "progress" ? `  ${Math.round((d.value / d.target) * 100)}%` : ` / ${fmt(w.metric, d.target)}`}</span></span>
          </div>
        )
      })}
      {view(W)}
    </div>
  )
}

/* ---------- tile-grid map ---------- */
const STATES: [string, string, number, number][] = [
  ["AK", "Alaska", 0, 0], ["ME", "Maine", 0, 10],
  ["WI", "Wisconsin", 1, 5], ["MI", "Michigan", 1, 7], ["VT", "Vermont", 1, 9], ["NH", "New Hampshire", 1, 10],
  ["WA", "Washington", 2, 1], ["ID", "Idaho", 2, 2], ["MT", "Montana", 2, 3], ["ND", "North Dakota", 2, 4], ["MN", "Minnesota", 2, 5], ["IL", "Illinois", 2, 6], ["IN", "Indiana", 2, 7], ["OH", "Ohio", 2, 8], ["NY", "New York", 2, 9], ["MA", "Massachusetts", 2, 10],
  ["OR", "Oregon", 3, 1], ["NV", "Nevada", 3, 2], ["WY", "Wyoming", 3, 3], ["SD", "South Dakota", 3, 4], ["IA", "Iowa", 3, 5], ["MO", "Missouri", 3, 6], ["KY", "Kentucky", 3, 7], ["WV", "West Virginia", 3, 8], ["PA", "Pennsylvania", 3, 9], ["CT", "Connecticut", 3, 10],
  ["CA", "California", 4, 1], ["UT", "Utah", 4, 2], ["CO", "Colorado", 4, 3], ["NE", "Nebraska", 4, 4], ["KS", "Kansas", 4, 5], ["AR", "Arkansas", 4, 6], ["TN", "Tennessee", 4, 7], ["VA", "Virginia", 4, 8], ["NJ", "New Jersey", 4, 9], ["RI", "Rhode Island", 4, 10],
  ["AZ", "Arizona", 5, 2], ["NM", "New Mexico", 5, 3], ["OK", "Oklahoma", 5, 4], ["TX", "Texas", 5, 5], ["LA", "Louisiana", 5, 6], ["MS", "Mississippi", 5, 7], ["AL", "Alabama", 5, 8], ["NC", "North Carolina", 5, 9], ["DE", "Delaware", 5, 10],
  ["HI", "Hawaii", 6, 0], ["GA", "Georgia", 6, 8], ["SC", "South Carolina", 6, 9], ["MD", "Maryland", 6, 10], ["FL", "Florida", 7, 9],
]
const BIG = new Set(["CA", "TX", "FL", "NY", "PA", "IL", "OH", "GA", "NC", "MI"])
function MapBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const t = total(f, w.metric)
  const wt = STATES.map(([c]) => (0.25 + hs(c)) ** 2 * (BIG.has(c) ? 3 : 1))
  const sw = sum(wt)
  const vals = wt.map((x) => (x / sw) * t)
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const { W, H } = room(w, size)
  const cell = clamp(Math.floor(Math.min((W - 4) / 11, (H - 30) / 8)), 14, 52)
  const bubbles = w.variant === "bubbles"
  return (
    <div ref={ref} className="relative flex h-full flex-col items-center justify-center gap-2" onMouseLeave={hide}>
      <div className="relative" style={{ width: cell * 11, height: cell * 8 }}>
        {STATES.map(([c, name, r, k], i) => {
          const v = vals[i], tt = (v - lo) / (hi - lo || 1)
          return (
            <div key={c} className="absolute flex items-center justify-center" style={{ left: k * cell, top: r * cell, width: cell, height: cell, padding: 1.5 }}
              onMouseMove={(e) => show(e, <><div className="font-medium">{name}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, v)} /><TRow k="Share" v={`${((v / t) * 100).toFixed(1)}%`} /></>)}>
              {bubbles ? (
                <div className="flex items-center justify-center rounded-full text-[9px] font-medium transition-transform hover:scale-110" style={{ width: `${30 + tt * 70}%`, height: `${30 + tt * 70}%`, background: cc(w.color - 1), opacity: 0.35 + tt * 0.6, color: "var(--background)" }}>{cell >= 30 && tt > 0.4 ? c : ""}</div>
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-[5px] text-[10px] font-medium transition-transform hover:scale-110" style={{ background: heat(w.color, tt), color: tt > 0.55 ? "var(--background)" : "var(--foreground)" }}>{cell >= 24 ? c : ""}</div>
              )}
            </div>
          )
        })}
      </div>
      <Scale c={w.color} lo={fmt(w.metric, lo)} hi={fmt(w.metric, hi)} />
      {view(W)}
    </div>
  )
}

/* ---------- boxplot ---------- */
function BoxBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const dim = flatDim(w.dim)
  const keys = aggregate(f, dim, w.metric).map((d) => d.key)
  const rows = filtered(f, w.metric)
  const stats = keys.map((k) => {
    const byM = new Map<string, number>()
    rows.filter((r) => r[dim] === k).forEach((r) => byM.set(r.month, (byM.get(r.month) ?? 0) + r[w.metric]))
    const a = [...byM.values()]
    return { k, min: Math.min(...a), q1: quant(a, 0.25), med: quant(a, 0.5), q3: quant(a, 0.75), max: Math.max(...a) }
  })
  const W = size.w - 16, H = Math.max(size.h - (w.showTitle ? 64 : 28), 80)
  const ml = size.w >= 300 ? 58 : 8, mb = 22, mt = 10, mr = 8
  const maxV = Math.max(...stats.map((s) => s.max)) * 1.08
  const y = (v: number) => mt + (1 - v / maxV) * (H - mt - mb)
  const band = (W - ml - mr) / Math.max(stats.length, 1)
  const bw = Math.min(40, band * 0.5)
  const range = w.variant === "range"
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            {w.grid && <line x1={ml} x2={W - mr} y1={y(maxV * t)} y2={y(maxV * t)} stroke="var(--border)" strokeDasharray="3 3" />}
            {ml > 8 && <text x={ml - 8} y={y(maxV * t)} dy="0.33em" textAnchor="end" className="fill-muted-foreground text-[11px]">{fmt(w.metric, maxV * t)}</text>}
          </g>
        ))}
        {stats.map((s, i) => {
          const cx = ml + band * i + band / 2
          const c = cc(i)
          return (
            <g key={s.k} className="cursor-default" onMouseMove={(e) => show(e, <><div className="font-medium">{s.k}</div><TRow k="Max" v={fmt(w.metric, s.max)} /><TRow k="Upper quartile" v={fmt(w.metric, s.q3)} /><TRow k="Median" v={fmt(w.metric, s.med)} /><TRow k="Lower quartile" v={fmt(w.metric, s.q1)} /><TRow k="Min" v={fmt(w.metric, s.min)} /></>)}>
              <rect x={cx - band / 2} y={mt} width={band} height={H - mt - mb} fill="transparent" />
              <line x1={cx} x2={cx} y1={y(s.max)} y2={y(s.min)} stroke={c} strokeWidth={range ? 8 : 1.5} strokeOpacity={range ? 0.22 : 1} strokeLinecap="round" />
              {!range && [s.max, s.min].map((v) => <line key={v} x1={cx - bw / 4} x2={cx + bw / 4} y1={y(v)} y2={y(v)} stroke={c} strokeWidth={1.5} />)}
              {range
                ? <><rect x={cx - 5} y={y(s.q3)} width={10} height={Math.max(2, y(s.q1) - y(s.q3))} rx={3} fill={c} fillOpacity={0.85} /><circle cx={cx} cy={y(s.med)} r={3.5} fill="var(--card)" /></>
                : <><rect x={cx - bw / 2} y={y(s.q3)} width={bw} height={Math.max(2, y(s.q1) - y(s.q3))} rx={4} fill={c} fillOpacity={0.3} stroke={c} strokeWidth={1.5} /><line x1={cx - bw / 2} x2={cx + bw / 2} y1={y(s.med)} y2={y(s.med)} stroke="var(--foreground)" strokeWidth={2} /></>}
              <text x={cx} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">{s.k}</text>
            </g>
          )
        })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- candlestick ---------- */
function CandleBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const s = aggregate(f, "month", w.metric)
  const cs = s.map((d, i) => { const o = i === 0 ? d.value * 0.97 : s[i - 1].value, c = d.value; return { k: d.key, o, c, h: Math.max(o, c) * (1.012 + hash(i + 1) * 0.03), l: Math.min(o, c) * (0.988 - hash(i + 9) * 0.03) } })
  const W = size.w - 16, H = Math.max(size.h - (w.showTitle ? 64 : 28), 80)
  const ml = size.w >= 300 ? 46 : 8, mb = 22, mt = 10, mr = 8
  const lo = Math.min(...cs.map((c) => c.l)) * 0.97, hi = Math.max(...cs.map((c) => c.h)) * 1.02
  const y = (v: number) => mt + (1 - (v - lo) / (hi - lo)) * (H - mt - mb)
  const band = (W - ml - mr) / cs.length, bw = Math.min(26, band * 0.56)
  const hollow = w.variant === "hollow"
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            {w.grid && <line x1={ml} x2={W - mr} y1={y(lo + (hi - lo) * t)} y2={y(lo + (hi - lo) * t)} stroke="var(--border)" strokeDasharray="3 3" />}
            {ml > 8 && <text x={ml - 8} y={y(lo + (hi - lo) * t)} dy="0.33em" textAnchor="end" className="fill-muted-foreground text-[11px]">{fmt(w.metric, lo + (hi - lo) * t)}</text>}
          </g>
        ))}
        {cs.map((c, i) => {
          const cx = ml + band * i + band / 2, up = c.c >= c.o, color = up ? "var(--chart-3)" : "var(--chart-1)"
          return (
            <g key={c.k} onMouseMove={(e) => show(e, <><div className="font-medium">{c.k}</div><TRow k="Open" v={fmt(w.metric, c.o)} /><TRow k="High" v={fmt(w.metric, c.h)} /><TRow k="Low" v={fmt(w.metric, c.l)} /><TRow k="Close" v={fmt(w.metric, c.c)} /></>)}>
              <rect x={cx - band / 2} y={mt} width={band} height={H - mt - mb} fill="transparent" />
              <line x1={cx} x2={cx} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth={1.5} />
              <rect x={cx - bw / 2} y={Math.min(y(c.o), y(c.c))} width={bw} height={Math.max(2, Math.abs(y(c.o) - y(c.c)))} rx={2} fill={hollow && up ? "var(--card)" : color} stroke={color} strokeWidth={1.5} />
              <text x={cx} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">{band > 24 ? c.k : ""}</text>
            </g>
          )
        })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- word cloud (sample terms) ---------- */
const TERMS: [string, number][] = [["dashboard", 100], ["revenue", 86], ["churn", 74], ["signups", 70], ["retention", 66], ["funnel", 58], ["cohort", 52], ["pricing", 48], ["trial", 44], ["onboarding", 40], ["referral", 36], ["forecast", 34], ["segments", 30], ["export", 28], ["alerts", 24], ["mobile", 22], ["billing", 20], ["api", 18], ["seats", 16], ["upgrade", 15]]
function WordBody({ w, size }: P) {
  const { ref, show, hide, view } = useTip()
  const { W } = room(w, size)
  if (w.variant === "tags") {
    return (
      <div className="flex h-full flex-wrap content-start gap-1.5 overflow-hidden px-3 pt-1">
        {TERMS.slice(0, Math.max(5, Math.floor((size.w * size.h) / 4200))).map(([t, v], i) => (
          <span key={t} className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs" style={{ background: heat(w.color, v / 140) }}>
            <span className="font-medium">{t}</span><span className="tabular-nums text-muted-foreground">{v * 12 - i * 3}</span>
          </span>
        ))}
      </div>
    )
  }
  const maxF = clamp(Math.sqrt(size.w * size.h) / 11, 16, 42)
  const shown = TERMS.slice(0, Math.max(6, Math.floor((size.w * size.h) / 3800)))
  const order = [...shown].sort((a, b) => hs(a[0]) - hs(b[0]))
  return (
    <div ref={ref} className="relative flex h-full flex-wrap content-center items-center justify-center gap-x-3 gap-y-0.5 overflow-hidden px-4" onMouseLeave={hide}>
      {order.map(([t, v]) => {
        const rank = TERMS.findIndex((x) => x[0] === t)
        return <span key={t} className="wc-word cursor-default font-semibold leading-tight transition-transform hover:scale-110" style={{ fontSize: 11 + (v / 100) * (maxF - 11), color: rank < 4 ? col(w.color) : rank < 10 ? cc(w.color) : "var(--muted-foreground)", opacity: rank < 10 ? 1 : 0.85 }}
          onMouseMove={(e) => show(e, <><div className="font-medium">{t}</div><TRow k="Searches" v={String(v * 12 - rank * 3)} /></>)}>{t}</span>
      })}
      {view(W)}
    </div>
  )
}

/* ---------- gantt / timeline ---------- */
const TASKS = [
  { n: "Research", s: 0, e: 2.2, lane: 0 }, { n: "Design system", s: 1.2, e: 4, lane: 1 }, { n: "Data connectors", s: 2.5, e: 6.5, lane: 2 },
  { n: "Builder beta", s: 4.5, e: 8, lane: 1 }, { n: "Sharing and roles", s: 6, e: 9.5, lane: 2 }, { n: "Public launch", s: 8.5, e: 10.2, lane: 0 }, { n: "Scale and polish", s: 9.8, e: 12, lane: 3 },
]
function GanttBody({ w, size }: P) {
  const { ref, show, hide, view } = useTip()
  const { W } = room(w, size)
  const labelW = size.w >= 460 ? 112 : 0
  const fit = Math.max(3, Math.floor((size.h - (w.showTitle ? 90 : 50)) / 30))
  const ms = w.variant === "milestones"
  const today = 7.4
  return (
    <div ref={ref} className="relative flex h-full flex-col gap-1 px-3" onMouseLeave={hide}>
      <div className="flex text-[11px] text-muted-foreground"><div style={{ width: labelW }} /><div className="grid flex-1" style={{ gridTemplateColumns: "repeat(12, minmax(0,1fr))" }}>{SAMPLE_MONTH_NAMES.map((m, i) => <span key={m} className="truncate border-l border-border/60 pl-1">{size.w < 380 && i % 2 ? "" : m}</span>)}</div></div>
      <div className="relative flex min-h-0 flex-1 flex-col gap-1">
        {TASKS.slice(0, fit).map((t) => (
          <div key={t.n} className="flex items-center" style={{ height: 24 }}>
            {labelW > 0 && <span className="truncate pr-2 text-xs text-muted-foreground" style={{ width: labelW }}>{t.n}</span>}
            <div className="relative h-full flex-1" onMouseMove={(e) => show(e, <><div className="font-medium">{t.n}</div><TRow k="Start" v={SAMPLE_MONTH_NAMES[Math.floor(t.s)]} /><TRow k="End" v={MONTHS[Math.min(11, Math.floor(t.e - 0.01))]} /></>)}>
              {ms
                ? <><div className="absolute top-1/2 h-px -translate-y-1/2 bg-border" style={{ left: `${(t.s / 12) * 100}%`, width: `${((t.e - t.s) / 12) * 100}%` }} /><div className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px]" style={{ left: `${(t.e / 12) * 100}%`, background: cc(t.lane) }} /></>
                : <div className="absolute inset-y-[3px] flex items-center overflow-hidden rounded-md px-2 text-[11px] font-medium" style={{ left: `${(t.s / 12) * 100}%`, width: `${((t.e - t.s) / 12) * 100}%`, background: cc(t.lane), color: "var(--background)" }}>{labelW === 0 ? <span className="truncate">{t.n}</span> : null}</div>}
            </div>
          </div>
        ))}
        <div className="pointer-events-none absolute inset-y-0 border-l-2 border-dashed border-foreground/50" style={{ left: `calc(${labelW}px + (100% - ${labelW}px) * ${today / 12})` }}><span className="absolute -top-0.5 left-1 rounded bg-foreground px-1 text-[10px] text-background">Today</span></div>
      </div>
      {view(W)}
    </div>
  )
}

/* ---------- pivot table ---------- */
function PivotBody({ w, f, size }: P) {
  const rows = CHANNELS.filter((c) => f.channels.length === 0 || f.channels.includes(c))
  const cols = PLANS.filter((p) => f.plans.length === 0 || f.plans.includes(p))
  const data = filtered(f, w.metric)
  const cell = (c: string, p: string) => sum(data.filter((r) => r.channel === c && r.plan === p).map((r) => r[w.metric]))
  const m = rows.map((c) => cols.map((p) => cell(c, p)))
  const max = Math.max(...m.flat(), 1)
  const fit = Math.max(2, Math.floor((size.h - 36) / 37) - 1)
  const useHeat = w.variant === "heat"
  return (
    <div className="h-full overflow-auto [&>[data-slot=table-container]]:overflow-visible">
      <Table>
        <TableHeader><TableRow><TableHead>{dimLabel("channel")}</TableHead>{cols.map((p) => <TableHead key={p} className="text-right">{p}</TableHead>)}<TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
        <TableBody>
          {rows.slice(0, fit).map((c, ri) => (
            <TableRow key={c}>
              <TableCell className="font-medium">{c}</TableCell>
              {m[ri].map((v, ci) => <TableCell key={ci} className="text-right tabular-nums" style={useHeat ? { background: heat(w.color, v / max), color: v / max > 0.55 ? "var(--background)" : undefined } : undefined}>{fmt(w.metric, v)}</TableCell>)}
              <TableCell className="text-right font-medium tabular-nums">{fmt(w.metric, sum(m[ri]))}</TableCell>
            </TableRow>
          ))}
          <TableRow className="border-t-2 font-medium"><TableCell>Total</TableCell>{cols.map((p, ci) => <TableCell key={p} className="text-right tabular-nums">{fmt(w.metric, sum(m.map((r) => r[ci])))}</TableCell>)}<TableCell className="text-right tabular-nums">{fmt(w.metric, sum(m.flat()))}</TableCell></TableRow>
        </TableBody>
      </Table>
    </div>
  )
}

/* ---------- parallel coordinates ---------- */
function ParallelBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const [hot, setHot] = useState<number | null>(null)
  const rows = filtered(f, w.metric)
  const items = CHANNELS.filter((c) => f.channels.length === 0 || f.channels.includes(c)).map((c) => ({ c, v: METRICS.map((m) => sum(rows.filter((r) => r.channel === c).map((r) => r[m.id]))) }))
  const mx = METRICS.map((_, i) => Math.max(...items.map((it) => it.v[i]), 1))
  const W = size.w - 16, H = Math.max(size.h - (w.showTitle ? 64 : 28), 100)
  const ml = 40, mr = 34, mt = 26, mb = w.legend && size.h >= 230 ? 30 : 10
  const x = (i: number) => ml + ((W - ml - mr) / (METRICS.length - 1)) * i
  const y = (v: number, i: number) => mt + (1 - v / mx[i]) * (H - mt - mb)
  const smooth = w.variant === "smooth"
  const path = (it: (typeof items)[number]) => it.v.map((v, i) => {
    if (i === 0) return `M${x(0)},${y(v, 0)}`
    if (!smooth) return `L${x(i)},${y(v, i)}`
    const px = x(i - 1), cx = (px + x(i)) / 2
    return `C${cx},${y(it.v[i - 1], i - 1)} ${cx},${y(v, i)} ${x(i)},${y(v, i)}`
  }).join(" ")
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={() => { hide(); setHot(null) }}>
      <svg width={W} height={H} className="block">
        {METRICS.map((m, i) => (
          <g key={m.id}>
            <line x1={x(i)} x2={x(i)} y1={mt} y2={H - mb} stroke="var(--border)" strokeWidth={2} strokeLinecap="round" />
            <text x={x(i)} y={14} textAnchor="middle" className="fill-muted-foreground text-[11px]">{size.w < 340 ? m.label.split(" ").pop() : m.label}</text>
          </g>
        ))}
        {items.map((it, i) => (
          <g key={it.c} onMouseMove={(e) => { setHot(i); show(e, <><div className="font-medium">{it.c}</div>{METRICS.map((m, k) => <TRow key={m.id} k={m.label} v={fmt(m.id, it.v[k])} c={k === 0 ? cc(i) : undefined} />)}</>) }}>
            <path d={path(it)} fill="none" stroke="transparent" strokeWidth={14} />
            <path d={path(it)} fill="none" stroke={cc(i)} strokeWidth={hot === i ? 3.25 : 2} strokeOpacity={hot === null || hot === i ? 0.95 : 0.2} strokeDasharray={i >= 5 ? "5 3" : undefined} className="transition-[stroke-opacity,stroke-width]" />
            {it.v.map((v, k) => <circle key={k} cx={x(k)} cy={y(v, k)} r={hot === i ? 4 : 2.5} fill={cc(i)} fillOpacity={hot === null || hot === i ? 1 : 0.25} />)}
          </g>
        ))}
      </svg>
      {w.legend && size.h >= 230 && <div className="absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-x-3 gap-y-0.5 pb-1 text-[11px] text-muted-foreground">{items.map((it, i) => <span key={it.c} className="flex items-center gap-1"><i className="size-2 rounded-[2px]" style={{ background: cc(i) }} />{it.c}</span>)}</div>}
      {view(W)}
    </div>
  )
}

/* ---------- single record ---------- */
function RecordBody({ w, f, size }: P) {
  const dim = flatDim(w.dim)
  const top = aggregate(f, dim, w.metric)[0]
  const rows = filtered(f, w.metric)
  const of = (k: string, m: MetricId) => sum(rows.filter((r) => r[dim] === k).map((r) => r[m]))
  const all = (m: MetricId) => Math.max(sum(rows.map((r) => r[m])), 1)
  if (!top) return null
  const ih = size.h - (w.showTitle ? 52 : 14)
  const fitM = METRICS.slice(0, Math.max(1, Math.min(4, Math.floor((ih - (w.variant === "compact" ? 36 : 48)) / (w.variant === "compact" ? 46 : 28)))))
  if (w.variant === "compact") {
    return (
      <div className="flex h-full flex-col justify-center gap-2 px-3">
        <div className="text-sm font-semibold">{top.key}</div>
        <div className="grid gap-x-4 gap-y-2" style={{ gridTemplateColumns: size.w < 190 ? "1fr" : "1fr 1fr" }}>{fitM.map((m) => <div key={m.id}><div className="text-[11px] text-muted-foreground">{m.label}</div><div className="text-lg font-semibold tabular-nums">{fmt(m.id, of(top.key, m.id))}</div></div>)}</div>
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col justify-center gap-2.5 px-3">
      <div className="flex items-baseline gap-2"><span className="truncate text-xl font-semibold tracking-tight">{top.key}</span>{size.w >= 230 && <span className="truncate text-xs text-muted-foreground">top {dimLabel(dim).toLowerCase()} by {metricLabel(w.metric).toLowerCase()}</span>}</div>
      {fitM.map((m, i) => { const v = of(top.key, m.id), share = (v / all(m.id)) * 100; return (
        <div key={m.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
          <span className="text-xs text-muted-foreground">{m.label}</span><span className="text-sm font-medium tabular-nums">{fmt(m.id, v)}</span>
          {size.h >= 230 && <div className="col-span-2 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${share}%`, background: cc(i) }} /></div>}
        </div>) })}
    </div>
  )
}

export function MoreBody({ w, f, size }: P) {
  switch (w.type) {
    case "combo": return <ComboBody w={w} f={f} size={size} />
    case "scatter": return <ScatterBody w={w} f={f} size={size} />
    case "histogram": return <HistBody w={w} f={f} size={size} />
    case "heatmap": return <HeatBody w={w} f={f} size={size} />
    case "cohort": return <CohortBody w={w} f={f} size={size} />
    case "funnel": return <FunnelBody w={w} f={f} size={size} />
    case "treemap": return <TreemapBody w={w} f={f} size={size} />
    case "sunburst": return <SunBody w={w} f={f} size={size} />
    case "sankey": return <SankeyBody w={w} f={f} size={size} />
    case "waterfall": return <WaterfallBody w={w} f={f} size={size} />
    case "bullet": return <BulletBody w={w} f={f} size={size} />
    case "map": return <MapBody w={w} f={f} size={size} />
    case "boxplot": return <BoxBody w={w} f={f} size={size} />
    case "candle": return <CandleBody w={w} f={f} size={size} />
    case "wordcloud": return <WordBody w={w} f={f} size={size} />
    case "gantt": return <GanttBody w={w} f={f} size={size} />
    case "pivot": return <PivotBody w={w} f={f} size={size} />
    case "parallel": return <ParallelBody w={w} f={f} size={size} />
    case "record": return <RecordBody w={w} f={f} size={size} />
    default: return <More2Body w={w} f={f} size={size} />
  }
}
