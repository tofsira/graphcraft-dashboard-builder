import { useState } from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip } from "@/components/ui/chart"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { aggregate, CHANNELS, dimLabel, filtered, fmt, periodsOf, PLANS, type DimId, type Filters, type MetricId } from "./data"
import { anim, col, planConfig, serKey, type Size, type Widget } from "./widgets"
import { cc, clamp, flatDim, heat, room, sum, TRow, useTip } from "./more"
import { More3Body } from "./more3"

export type P = { w: Widget; f: Filters; size: Size }

/* ---------- shared data helpers ---------- */
export const monthsOf = (f: Filters) => periodsOf(f)
export function series(f: Filters, dim: DimId, metric: MetricId) {
  const months = monthsOf(f), rows = filtered(f, metric)
  const keys = aggregate(f, dim, metric).map((d) => d.key)
  const data = keys.map((k) => months.map((m) => sum(rows.filter((r) => r[dim] === k && r.month === m).map((r) => r[metric]))))
  return { months, keys, data }
}
export const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0)
export const sgn = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`
export const box = (w: Widget, s: Size) => ({ W: Math.max(s.w - 16, 60), H: Math.max(s.h - (w.showTitle ? 74 : 34), 90) })
const UP = "var(--chart-3)", DOWN = "var(--chart-1)"
export function spread(ys: number[], gap: number, lo: number, hi: number) {
  const idx = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b])
  const out = [...ys]
  let prev = lo - gap
  for (const i of idx) { out[i] = Math.max(ys[i], prev + gap); prev = out[i] }
  let next = hi + gap
  for (const i of [...idx].reverse()) { out[i] = Math.min(out[i], next - gap); next = out[i] }
  return out
}

/* ---------- dot / dumbbell / arrow / range plot ---------- */
function DumbbellBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const { months, keys, data } = series(f, flatDim(w.dim), w.metric)
  const n = months.length
  const items = keys.map((k, i) => ({ k, s: data[i][0], e: data[i][n - 1], i })).sort((a, b) => b.e - a.e)
  const { W, H } = box(w, size)
  const ml = size.w >= 300 ? 76 : 56, mr = 56, mt = 6, mb = 24
  const all = items.flatMap((d) => [d.s, d.e])
  const lo0 = Math.min(...all), hi = Math.max(...all)
  const lo = Math.max(0, lo0 - (hi - lo0) * 0.4), top = hi + (hi - lo0) * 0.15
  const x = (v: number) => ml + ((v - lo) / (top - lo || 1)) * (W - ml - mr)
  const rh = (H - mt - mb) / Math.max(items.length, 1)
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            {w.grid && <line x1={x(lo + (top - lo) * t)} x2={x(lo + (top - lo) * t)} y1={mt} y2={H - mb} stroke="var(--border)" strokeDasharray="3 3" />}
            <text x={x(lo + (top - lo) * t)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">{fmt(w.metric, lo + (top - lo) * t)}</text>
          </g>
        ))}
        {items.map((d, r) => {
          const cy = mt + rh * r + rh / 2, up = d.e >= d.s, c = up ? UP : DOWN, xs = x(d.s), xe = x(d.e)
          const dir = up ? 1 : -1
          return (
            <g key={d.k} onMouseMove={(e) => show(e, <><div className="font-medium">{d.k}</div><TRow k={months[0]} v={fmt(w.metric, d.s)} /><TRow k={months[n - 1]} v={fmt(w.metric, d.e)} /><TRow k="Change" v={sgn(pct(d.e, d.s))} /></>)}>
              <rect x={0} y={cy - rh / 2} width={W} height={rh} fill="transparent" />
              <text x={ml - 10} y={cy} dy="0.33em" textAnchor="end" className="fill-foreground text-xs">{d.k}</text>
              {w.variant === "range" && <rect x={Math.min(xs, xe)} y={cy - 6} width={Math.max(2, Math.abs(xe - xs))} height={12} rx={6} fill={cc(d.i)} fillOpacity={0.28} />}
              {w.variant === "dumbbell" && <line x1={xs} x2={xe} y1={cy} y2={cy} stroke="var(--muted-foreground)" strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" />}
              {w.variant === "arrow" && <><line x1={xs} x2={xe - dir * 7} y1={cy} y2={cy} stroke={c} strokeWidth={2.25} strokeLinecap="round" /><path d={`M${xe},${cy} l${-dir * 9},-5 l0,10 z`} fill={c} /></>}
              {w.variant !== "arrow" && <><circle cx={xs} cy={cy} r={5} fill="var(--card)" stroke="var(--muted-foreground)" strokeWidth={2} /><circle cx={xe} cy={cy} r={6} fill={w.variant === "range" ? cc(d.i) : c} stroke="var(--card)" strokeWidth={2} /></>}
              {w.variant === "arrow" && <circle cx={xs} cy={cy} r={2.5} fill={c} />}
              <text x={W - mr + 8} y={cy} dy="0.33em" className="text-[11px] font-medium tabular-nums" fill={c}>{sgn(pct(d.e, d.s))}</text>
            </g>
          )
        })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- slope / bump ---------- */
function SlopeBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const [hot, setHot] = useState<number | null>(null)
  const { months, keys, data } = series(f, flatDim(w.dim), w.metric)
  const n = months.length, bump = w.variant === "bump"
  const { W, H } = box(w, size)
  const narrow = size.w < 340
  const ml = narrow ? 36 : bump ? 72 : 96, mr = ml, mt = 22, mb = 10
  const xs = (m: number) => (bump ? ml + ((W - ml - mr) / Math.max(n - 1, 1)) * m : m === 0 ? ml : W - mr)
  const ranks = months.map((_, m) => keys.map((_, i) => 1 + data.filter((d) => d[m] > data[i][m]).length))
  const all = data.flatMap((d) => [d[0], d[n - 1]])
  const lo = Math.min(...all), hi = Math.max(...all)
  const y = (i: number, m: number) => bump ? mt + ((H - mt - mb) / Math.max(keys.length - 1, 1)) * (ranks[m][i] - 1) : mt + (1 - (data[i][m] - lo) / (hi - lo || 1)) * (H - mt - mb)
  const mids = bump ? months.map((_, i) => i) : [0, n - 1]
  const left = spread(keys.map((_, i) => y(i, 0)), 15, mt, H - mb), right = spread(keys.map((_, i) => y(i, n - 1)), 15, mt, H - mb)
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={() => { hide(); setHot(null) }}>
      <svg width={W} height={H} className="block">
        <text x={xs(0)} y={12} textAnchor={bump || narrow ? "middle" : "end"} className="fill-muted-foreground text-[11px]">{months[0]}</text>
        <text x={xs(n - 1)} y={12} textAnchor={bump || narrow ? "middle" : "start"} className="fill-muted-foreground text-[11px]">{months[n - 1]}</text>
        {keys.map((k, i) => {
          const c = cc(i), on = hot === null || hot === i
          const d = mids.map((m, j) => `${j ? "L" : "M"}${xs(m)},${y(i, m)}`).join(" ")
          const tip = (e: React.MouseEvent) => { setHot(i); show(e, <><div className="font-medium">{k}</div>{bump ? <><TRow k={`Rank, ${months[0]}`} v={`#${ranks[0][i]}`} /><TRow k={`Rank, ${months[n - 1]}`} v={`#${ranks[n - 1][i]}`} /></> : <><TRow k={months[0]} v={fmt(w.metric, data[i][0])} /><TRow k={months[n - 1]} v={fmt(w.metric, data[i][n - 1])} /></>}<TRow k="Change" v={sgn(pct(data[i][n - 1], data[i][0]))} /></>) }
          return (
            <g key={k} onMouseMove={tip} className="cursor-default">
              <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
              <path d={d} fill="none" stroke={c} strokeWidth={hot === i ? 4 : bump ? 3 : 2.25} strokeOpacity={on ? 0.95 : 0.18} strokeLinejoin="round" strokeLinecap="round" style={{ transition: "stroke-opacity .15s, stroke-width .15s" }} />
              {mids.map((m) => bump && n <= 9 && size.w >= 300
                ? <g key={m} opacity={on ? 1 : 0.25}><circle cx={xs(m)} cy={y(i, m)} r={9} fill={c} stroke="var(--card)" strokeWidth={2} /><text x={xs(m)} y={y(i, m)} dy="0.34em" textAnchor="middle" className="fill-background text-[10px] font-semibold">{ranks[m][i]}</text></g>
                : <circle key={m} cx={xs(m)} cy={y(i, m)} r={4} fill={c} stroke="var(--card)" strokeWidth={1.5} opacity={on ? 1 : 0.25} />)}
              {!narrow && <text x={xs(0) - (bump ? 16 : 10)} y={left[i]} dy="0.33em" textAnchor="end" className="fill-foreground text-[11px]" opacity={on ? 1 : 0.35}>{bump ? k : `${k}  ${fmt(w.metric, data[i][0])}`}</text>}
              {!narrow && <text x={xs(n - 1) + (bump ? 16 : 10)} y={right[i]} dy="0.33em" className="fill-foreground text-[11px]" opacity={on ? 1 : 0.35}>{bump ? k : `${fmt(w.metric, data[i][n - 1])}  ${k}`}</text>}
            </g>
          )
        })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- lollipop / ranked bars / leaderboard ---------- */
function LollipopBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const { keys, data } = series(f, flatDim(w.dim), w.metric)
  const items = keys.map((k, i) => { const n = data[i].length; return { k, v: sum(data[i]), d: pct(data[i][n - 1], data[i][n - 2] ?? data[i][n - 1]), i } }).sort((a, b) => b.v - a.v)
  const mx = Math.max(...items.map((d) => d.v), 1), tot = sum(items.map((d) => d.v)) || 1
  const lead = w.variant === "leaderboard"
  const fit = Math.max(3, Math.floor((size.h - (w.showTitle ? 76 : 36)) / (lead ? 40 : 32)))
  const { W } = room(w, size)
  return (
    <div ref={ref} className="relative flex h-full flex-col justify-center gap-1.5 px-3" onMouseLeave={hide}>
      {items.slice(0, fit).map((d, r) => (
        <div key={d.k} className="flex items-center gap-3" style={{ height: lead ? 34 : 26 }}
          onMouseMove={(e) => show(e, <><div className="font-medium">{d.k}</div><TRow k="Total" v={fmt(w.metric, d.v)} /><TRow k="Share" v={`${((d.v / tot) * 100).toFixed(1)}%`} /><TRow k="Last month" v={sgn(d.d)} /></>)}>
          {lead && <span className={`grid shrink-0 place-items-center text-xs tabular-nums ${lead ? "size-6 rounded-full bg-muted font-semibold" : "w-4 text-muted-foreground"}`}>{r + 1}</span>}
          <span className="w-16 shrink-0 truncate text-xs text-foreground">{d.k}</span>
          <div className="relative h-full flex-1">
            {!lead && <><div className="absolute left-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full" style={{ width: `${(d.v / mx) * 100}%`, background: w.emph && r > 0 ? "var(--muted-foreground)" : cc(d.i), opacity: 0.5, transition: "width .5s cubic-bezier(.16,1,.3,1)" }} /><div className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card" style={{ left: `${(d.v / mx) * 100}%`, background: w.emph && r > 0 ? "var(--muted-foreground)" : cc(d.i) }} /></>}
            {lead && <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${(d.v / mx) * 100}%`, background: col(w.color), transition: "width .5s cubic-bezier(.16,1,.3,1)" }} /></div>}
          </div>
          <span className="w-16 shrink-0 text-right text-sm font-medium tabular-nums">{fmt(w.metric, d.v)}</span>
          {lead && size.w >= 320 && <span className="flex w-16 shrink-0 items-center justify-end gap-0.5 text-xs tabular-nums" style={{ color: d.d >= 0 ? UP : DOWN }}>{d.d >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{Math.abs(d.d).toFixed(1)}%</span>}
        </div>
      ))}
      {view(W)}
    </div>
  )
}

/* ---------- streamgraph, 100% area ---------- */
function StreamBody({ w, f, size }: P) {
  const months = monthsOf(f), rows = filtered(f, w.metric)
  const keys = PLANS.map((_, i) => serKey(i))
  const data = months.map((m) => ({ key: m, ...Object.fromEntries(PLANS.map((p, i) => [serKey(i), sum(rows.filter((r) => r.month === m && r.plan === p).map((r) => r[w.metric]))])) }))
  const v = w.variant
  return (
    <ChartContainer config={planConfig()} className="aspect-auto h-full w-full">
      <AreaChart data={data} stackOffset={v === "stream" ? "wiggle" : v === "share" ? "expand" : "none"} margin={{ left: v === "stream" ? 14 : 0, right: 16, top: 8 }}>
        {w.grid && v !== "stream" && <CartesianGrid vertical={false} />}
        <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 330 ? 1 : 0} />
        {v === "stream" ? <YAxis hide /> : size.w >= 280 && <YAxis tickLine={false} axisLine={false} width="auto" tickFormatter={(t) => v === "share" ? `${Math.round(t * 100)}%` : fmt(w.metric, t)} />}
        <ChartTooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} content={({ active, payload, label }: any) => active && payload?.length ? (
          <div className="grid min-w-40 gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
            <div className="font-medium">{label}</div>
            {[...payload].reverse().map((p: any) => <TRow key={p.dataKey} k={p.name} v={`${fmt(w.metric, Number(p.payload[p.dataKey]))}  ${((Number(p.payload[p.dataKey]) / (sum(keys.map((k) => Number(p.payload[k]))) || 1)) * 100).toFixed(0)}%`} c={p.stroke} />)}
          </div>) : null} />
        {keys.map((k) => <Area {...anim} key={k} dataKey={k} type={v === "stream" ? "basis" : "monotone"} stackId="a" fill={`var(--color-${k})`} fillOpacity={0.78} stroke={`var(--color-${k})`} strokeWidth={1.25} />)}
        {w.legend && size.h >= 210 && <ChartLegend content={<ChartLegendContent />} />}
      </AreaChart>
    </ChartContainer>
  )
}

/* ---------- marimekko / 100% bars ---------- */
function MekkoBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const rows = filtered(f, w.metric)
  const chs = CHANNELS.filter((c) => rows.some((r) => r.channel === c))
  const m = chs.map((c) => PLANS.map((p) => sum(rows.filter((r) => r.channel === c && r.plan === p).map((r) => r[w.metric]))))
  const tot = m.map(sum), all = sum(tot) || 1
  const { W, H } = box(w, size)
  const tipFor = (e: React.MouseEvent, c: string, p: string, v: number, t: number) => show(e, <><div className="font-medium">{c}, {p}</div><TRow k="Value" v={fmt(w.metric, v)} /><TRow k={`Share of ${c}`} v={`${((v / t) * 100).toFixed(1)}%`} /><TRow k="Share of all" v={`${((v / all) * 100).toFixed(1)}%`} /></>)
  const legend = (size.h >= 230) && <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 pb-1 text-[11px] text-muted-foreground">{PLANS.map((p, i) => <span key={p} className="flex items-center gap-1"><i className="size-2 rounded-[2px]" style={{ background: col(i + 1) }} />{p}</span>)}</div>
  if (w.variant === "percent") {
    return (
      <div ref={ref} className="relative flex h-full flex-col justify-center gap-1.5 overflow-hidden px-3" onMouseLeave={hide}>
        {chs.map((c, ci) => (
          <div key={c} className="flex items-center gap-3">
            <span className="w-16 shrink-0 truncate text-xs">{c}</span>
            <div className="flex flex-1 gap-0.5 overflow-hidden rounded-md" style={{ height: clamp((H - (legend ? 30 : 6)) / chs.length - 6, 12, 24) }}>
              {PLANS.map((p, pi) => <div key={p} className="grid place-items-center text-[10px] font-medium" style={{ flex: m[ci][pi], background: col(pi + 1), color: "var(--background)" }} onMouseMove={(e) => tipFor(e, c, p, m[ci][pi], tot[ci])}>{m[ci][pi] / tot[ci] > 0.1 && size.w > 300 ? `${Math.round((m[ci][pi] / tot[ci]) * 100)}%` : ""}</div>)}
            </div>
            <span className="w-14 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{fmt(w.metric, tot[ci])}</span>
          </div>
        ))}
        {legend}
        {view(W)}
      </div>
    )
  }
  const gap = 3, ph = H - 28 - (legend ? 24 : 0), avail = W - 8 - gap * (chs.length - 1)
  let cx = 4
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={ph + 28} className="block">
        {chs.map((c, ci) => {
          const wd = (avail * tot[ci]) / all, x0 = cx
          // eslint-disable-next-line react-hooks/immutability -- a local accumulator for this render pass only
          cx += wd + gap
          let cy = 0
          return (
            <g key={c}>
              {PLANS.map((p, pi) => {
                const h = ((ph - gap * 3) * m[ci][pi]) / (tot[ci] || 1), y0 = cy
                cy += h + gap
                return (
                  <g key={p} onMouseMove={(e) => tipFor(e, c, p, m[ci][pi], tot[ci])}>
                    <rect x={x0} y={y0} width={wd} height={Math.max(h, 0)} rx={4} fill={col(pi + 1)} fillOpacity={0.85} className="transition-opacity hover:opacity-80" />
                    {h > 18 && wd > 40 && <text x={x0 + 7} y={y0 + 15} className="fill-background text-[10px] font-medium">{Math.round((m[ci][pi] / tot[ci]) * 100)}%</text>}
                  </g>
                )
              })}
              {wd > 44 && <text x={x0 + wd / 2} y={ph + 18} textAnchor="middle" className="fill-muted-foreground text-[11px]">{c}</text>}
            </g>
          )
        })}
      </svg>
      {legend}
      {view(W)}
    </div>
  )
}

/* ---------- circle packing ---------- */
function pack(vals: number[]) {
  const mx = Math.max(...vals, 1e-9)
  const r = vals.map((v) => 8 + Math.sqrt(Math.max(v, 0) / mx) * 42)
  const pos: { x: number; y: number; r: number }[] = []
  r.forEach((ri, i) => {
    if (i === 0) { pos.push({ x: 0, y: 0, r: ri }); return }
    for (let k = 0; k < 6000; k++) {
      const a = k * 0.45, d = 2 + k * 0.12, x = Math.cos(a) * d, y = Math.sin(a) * d
      if (pos.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + ri + 3)) { pos.push({ x, y, r: ri }); return }
    }
    pos.push({ x: 0, y: 0, r: ri })
  })
  return pos
}
function PackBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const items = aggregate(f, flatDim(w.dim), w.metric)
  const pos = pack(items.map((d) => d.value))
  const { W, H } = box(w, size)
  const x0 = Math.min(...pos.map((p) => p.x - p.r)), x1 = Math.max(...pos.map((p) => p.x + p.r)), y0 = Math.min(...pos.map((p) => p.y - p.r)), y1 = Math.max(...pos.map((p) => p.y + p.r))
  const s = Math.min(W / (x1 - x0), H / (y1 - y0), 3)
  const ox = (W - (x1 - x0) * s) / 2 - x0 * s, oy = (H - (y1 - y0) * s) / 2 - y0 * s
  const mx = Math.max(...items.map((d) => d.value), 1), tot = sum(items.map((d) => d.value)) || 1
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block">
        {items.map((d, i) => {
          const r = pos[i].r * s, cx = pos[i].x * s + ox, cy = pos[i].y * s + oy
          return (
            <g key={d.key} className="cursor-default" onMouseMove={(e) => show(e, <><div className="font-medium">{d.key}</div><TRow k="Value" v={fmt(w.metric, d.value)} /><TRow k="Share" v={`${((d.value / tot) * 100).toFixed(1)}%`} /></>)}>
              <circle cx={cx} cy={cy} r={r} fill={w.variant === "heat" ? heat(w.color, d.value / mx) : cc(i)} fillOpacity={w.variant === "heat" ? 1 : 0.82} stroke="var(--card)" strokeWidth={2} className="transition-transform [transform-box:fill-box] [transform-origin:center] hover:scale-105" />
              {r > 24 && <text x={cx} y={cy - (r > 34 ? 5 : 0)} dy="0.34em" textAnchor="middle" className="text-[11px] font-semibold" fill={w.variant === "heat" && d.value / mx < 0.5 ? "var(--foreground)" : "var(--background)"}>{d.key}</text>}
              {r > 34 && <text x={cx} y={cy + 11} textAnchor="middle" className="text-[10px] tabular-nums" fill={w.variant === "heat" && d.value / mx < 0.5 ? "var(--foreground)" : "var(--background)"} fillOpacity={0.85}>{fmt(w.metric, d.value)}</text>}
            </g>
          )
        })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- parliament, waffle, pictogram ---------- */
function alloc(vals: number[], n: number) {
  const t = sum(vals) || 1
  const raw = vals.map((v) => (v / t) * n)
  const base = raw.map(Math.floor)
  let left = n - sum(base)
  raw.map((x, i) => ({ i, r: x - base[i] })).sort((a, b) => b.r - a.r).forEach(({ i }) => { if (left-- > 0) base[i]++ })
  return base
}
function SeatsBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const rows = filtered(f, w.metric)
  const vals = PLANS.map((p) => sum(rows.filter((r) => r.plan === p).map((r) => r[w.metric])))
  const tot = sum(vals) || 1
  const n = 100, seats = alloc(vals, n)
  const owner = seats.flatMap((c, i) => Array<number>(c).fill(i))
  const { W, H } = box(w, size)
  const legend = (
    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      {PLANS.map((p, i) => <span key={p} className="flex items-center gap-1"><i className="size-2 rounded-full" style={{ background: col(i + 1) }} />{p} <span className="tabular-nums">{Math.round((vals[i] / tot) * 100)}%</span></span>)}
    </div>
  )
  const tip = (e: React.MouseEvent, i: number) => show(e, <><div className="font-medium">{PLANS[i]}</div><TRow k="Value" v={fmt(w.metric, vals[i])} /><TRow k="Share" v={`${((vals[i] / tot) * 100).toFixed(1)}%`} /><TRow k="Seats" v={`${seats[i]} of ${n}`} /></>)
  const LH = size.h >= 220 ? 28 : 0
  if (w.variant === "waffle") {
    const cell = Math.max(8, Math.floor(Math.min(W, H - LH - 4) / 10))
    return (
      <div ref={ref} className="relative flex h-full flex-col items-center justify-center gap-3" onMouseLeave={hide}>
        <div className="grid" style={{ gridTemplateColumns: `repeat(10, ${cell}px)`, gridAutoFlow: "column", gridTemplateRows: `repeat(10, ${cell}px)`, gap: 3 }}>
          {Array.from({ length: n }, (_, k) => { const i = owner[k] ?? 0; return <div key={k} className="rounded-[3px] transition-transform hover:scale-110" style={{ background: col(i + 1) }} onMouseMove={(e) => tip(e, i)} /> })}
        </div>
        {LH > 0 && legend}
        {view(W)}
      </div>
    )
  }
  const R = Math.max(Math.min(W / 2 - 8, H - LH - 24), 40), rowsN = R > 150 ? 6 : 5, inner = 0.4
  const radii = Array.from({ length: rowsN }, (_, i) => inner + ((1 - inner) * i) / (rowsN - 1))
  const counts = radii.map((r) => Math.round((n * r) / sum(radii)))
  counts[counts.length - 1] += n - sum(counts)
  const pts = radii.flatMap((r, ri) => Array.from({ length: counts[ri] }, (_, k) => ({ a: Math.PI * (1 - (counts[ri] === 1 ? 0.5 : k / (counts[ri] - 1))), r })))
  pts.sort((p, q) => q.a - p.a || p.r - q.r)
  const dot = ((R * (1 - inner)) / (rowsN - 1)) * 0.38
  return (
    <div ref={ref} className="relative flex h-full flex-col items-center justify-center gap-1" onMouseLeave={hide}>
      <svg width={W} height={R + 16} className="block">
        {pts.map((p, k) => <circle key={k} cx={W / 2 + Math.cos(p.a) * p.r * R} cy={R + 4 - Math.sin(p.a) * p.r * R} r={dot} fill={col((owner[k] ?? 0) + 1)} className="transition-transform [transform-box:fill-box] [transform-origin:center] hover:scale-125" onMouseMove={(e) => tip(e, owner[k] ?? 0)} />)}
        <text x={W / 2} y={R - 14} textAnchor="middle" className="fill-foreground text-2xl font-semibold">{fmt(w.metric, tot)}</text>
      </svg>
      {LH > 0 && legend}
      {view(W)}
    </div>
  )
}

/* ---------- small multiples ---------- */
function MultiplesBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const { months, keys, data } = series(f, flatDim(w.dim), w.metric)
  const { W, H } = box(w, size)
  const cols = clamp(Math.floor(W / 140), 2, 4), rowsN = Math.max(1, Math.ceil(Math.min(keys.length, 8) / cols))
  const tileH = (H - 8 * (rowsN - 1)) / rowsN
  const mx = Math.max(...data.flat(), 1), tot = sum(data.flat()) || 1
  return (
    <div ref={ref} className="relative grid h-full gap-2 px-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, gridAutoRows: tileH }} onMouseLeave={hide}>
      {keys.slice(0, cols * rowsN).map((k, i) => {
        const n = months.length, last = data[i][n - 1], dlt = pct(last, data[i][n - 2] ?? last), share = sum(data[i]) / tot
        const bw = 100 / n
        const spark = w.variant === "spark"
        return (
          <div key={k} className={spark ? "flex min-h-0 flex-col px-0.5" : "flex min-h-0 flex-col rounded-lg border bg-muted/30 px-2 py-1.5"} onMouseMove={(e) => show(e, <><div className="font-medium">{k}</div><TRow k="Latest" v={fmt(w.metric, last)} /><TRow k="Peak" v={fmt(w.metric, Math.max(...data[i]))} /><TRow k="Share of all" v={`${(share * 100).toFixed(1)}%`} /></>)}>
            {!spark && <div className="flex items-baseline justify-between gap-1 text-xs"><span className="truncate font-medium">{k}</span><span className="tabular-nums text-muted-foreground">{w.variant === "donuts" ? `${(share * 100).toFixed(0)}%` : fmt(w.metric, last)}</span></div>}
            <div className="min-h-0 flex-1">
              {(w.variant === "lines" || spark) && (
                <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                  <path d={data[i].map((v, m) => `${m ? "L" : "M"}${(m / (n - 1)) * 100},${38 - (v / mx) * 34}`).join(" ")} fill="none" stroke={cc(i)} strokeWidth={spark ? 1.5 : 2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                  {!spark && <path d={`${data[i].map((v, m) => `${m ? "L" : "M"}${(m / (n - 1)) * 100},${38 - (v / mx) * 34}`).join(" ")} L100,40 L0,40 Z`} fill={cc(i)} fillOpacity={0.12} />}
                </svg>
              )}
              {w.variant === "columns" && (
                <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-full w-full">
                  {data[i].map((v, m) => <rect key={m} x={m * bw + bw * 0.14} width={bw * 0.72} y={40 - (v / mx) * 38} height={(v / mx) * 38} rx={1} fill={cc(i)} fillOpacity={m === n - 1 ? 1 : 0.5} />)}
                </svg>
              )}
              {w.variant === "donuts" && (
                <svg viewBox="0 0 40 40" className="mx-auto h-full max-h-24"><circle cx="20" cy="20" r="14" fill="none" stroke="var(--muted)" strokeWidth="6" /><circle cx="20" cy="20" r="14" fill="none" stroke={cc(i)} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${share * 88} 88`} transform="rotate(-90 20 20)" /></svg>
              )}
            </div>
            {!spark && w.variant !== "donuts" && <div className="flex items-center gap-0.5 text-[11px] tabular-nums" style={{ color: dlt >= 0 ? UP : DOWN }}>{dlt >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}{Math.abs(dlt).toFixed(1)}%</div>}
            {spark && <div className="truncate text-[10px] text-muted-foreground">{k}</div>}
          </div>
        )
      })}
      {view(W)}
    </div>
  )
}

/* ---------- butterfly / population pyramid ---------- */
function ButterflyBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const dim = flatDim(w.dim), rows = filtered(f, w.metric)
  const keys = aggregate(f, dim, w.metric).map((d) => d.key)
  const items = keys.map((k) => ({ k, l: sum(rows.filter((r) => r[dim] === k && (r.plan === "Free" || r.plan === "Team")).map((r) => r[w.metric])), r: sum(rows.filter((r) => r[dim] === k && (r.plan === "Business" || r.plan === "Enterprise")).map((r) => r[w.metric])) }))
  const mx = Math.max(...items.flatMap((d) => [d.l, d.r]), 1), share = w.variant === "share"
  const fit = Math.max(3, Math.floor((size.h - (w.showTitle ? 96 : 56)) / 30))
  const { W } = room(w, size)
  return (
    <div ref={ref} className="relative flex h-full flex-col justify-center gap-1.5 px-3" onMouseLeave={hide}>
      <div className="grid grid-cols-[1fr_64px_1fr] text-[11px] text-muted-foreground"><span className="text-right">Self-serve (Free, Team)</span><span /><span>Sales-led (Business, Enterprise)</span></div>
      {items.slice(0, fit).map((d) => {
        const t = d.l + d.r || 1, lw = share ? (d.l / t) * 100 : (d.l / mx) * 100, rw = share ? (d.r / t) * 100 : (d.r / mx) * 100
        return (
          <div key={d.k} className="grid h-6 grid-cols-[1fr_64px_1fr] items-center" onMouseMove={(e) => show(e, <><div className="font-medium">{d.k}</div><TRow k="Self-serve" v={fmt(w.metric, d.l)} c={col(1)} /><TRow k="Sales-led" v={fmt(w.metric, d.r)} c={col(2)} /><TRow k="Sales-led share" v={`${((d.r / t) * 100).toFixed(0)}%`} /></>)}>
            <div className="flex items-center justify-end gap-1.5"><span className="text-[11px] tabular-nums text-muted-foreground">{share ? `${Math.round(lw)}%` : size.w > 340 ? fmt(w.metric, d.l) : ""}</span><div className="h-4 rounded-l-md" style={{ width: `${lw * (share ? 0.7 : 0.78)}%`, background: col(1), transition: "width .5s cubic-bezier(.16,1,.3,1)" }} /></div>
            <span className="truncate text-center text-xs">{d.k}</span>
            <div className="flex items-center gap-1.5"><div className="h-4 rounded-r-md" style={{ width: `${rw * (share ? 0.7 : 0.78)}%`, background: col(2), transition: "width .5s cubic-bezier(.16,1,.3,1)" }} /><span className="text-[11px] tabular-nums text-muted-foreground">{share ? `${Math.round(rw)}%` : size.w > 340 ? fmt(w.metric, d.r) : ""}</span></div>
          </div>
        )
      })}
      {view(W)}
    </div>
  )
}

/* ---------- table with sparklines ---------- */
function SparkTable({ w, f, size }: P) {
  const dim = flatDim(w.dim)
  const { keys, data } = series(f, dim, w.metric)
  const fit = Math.max(2, Math.floor((size.h - 52) / 41))
  const bars = w.variant === "bars"
  const mx = Math.max(...data.flat(), 1)
  return (
    <div className="h-full overflow-auto [&>[data-slot=table-container]]:overflow-visible">
      <Table>
        <TableHeader><TableRow><TableHead>{dimLabel(dim)}</TableHead><TableHead>Trend</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Last month</TableHead></TableRow></TableHeader>
        <TableBody>
          {keys.slice(0, fit).map((k, i) => {
            const d = data[i], n = d.length, dl = pct(d[n - 1], d[n - 2] ?? d[n - 1])
            return (
              <TableRow key={k}>
                <TableCell className="font-medium">{k}</TableCell>
                <TableCell>
                  <svg width="104" height="26" viewBox="0 0 104 26" className="block overflow-visible">
                    {bars
                      ? d.map((v, m) => <rect key={m} x={(m * 104) / n + 1} width={(104 / n) * 0.7} y={26 - (v / mx) * 24} height={(v / mx) * 24} rx={1.5} fill={cc(i)} fillOpacity={m === n - 1 ? 1 : 0.45} />)
                      : <><path d={d.map((v, m) => `${m ? "L" : "M"}${(m / (n - 1)) * 100 + 2},${24 - (v / mx) * 22}`).join(" ")} fill="none" stroke={cc(i)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /><circle cx={102} cy={24 - (d[n - 1] / mx) * 22} r={2.75} fill={cc(i)} /></>}
                  </svg>
                </TableCell>
                <TableCell className="text-right tabular-nums">{fmt(w.metric, sum(d))}</TableCell>
                <TableCell className="text-right tabular-nums" style={{ color: dl >= 0 ? UP : DOWN }}><span className="inline-flex items-center gap-0.5">{dl >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{Math.abs(dl).toFixed(1)}%</span></TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

export function More2Body({ w, f, size }: P) {
  switch (w.type) {
    case "dumbbell": return <DumbbellBody w={w} f={f} size={size} />
    case "slope": return <SlopeBody w={w} f={f} size={size} />
    case "lollipop": return <LollipopBody w={w} f={f} size={size} />
    case "stream": return <StreamBody w={w} f={f} size={size} />
    case "marimekko": return <MekkoBody w={w} f={f} size={size} />
    case "bubblepack": return <PackBody w={w} f={f} size={size} />
    case "seats": return <SeatsBody w={w} f={f} size={size} />
    case "multiples": return <MultiplesBody w={w} f={f} size={size} />
    case "butterfly": return <ButterflyBody w={w} f={f} size={size} />
    case "sparktable": return <SparkTable w={w} f={f} size={size} />
    default: return <More3Body w={w} f={f} size={size} />
  }
}
