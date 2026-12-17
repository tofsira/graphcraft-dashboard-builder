import { Area, Bar, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, XAxis, YAxis } from "recharts"
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react"
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { aggregate, CHANNELS, dimLabel, filtered, fmt, isSample, METRICS, metricLabel, MONTHS, PLANS, targetOf } from "./data"
import { anim, col, valueConfig } from "./widgets"
import { cc, clamp, flatDim, GTip, heat, hs, room, sum, TRow, useTip } from "./more"
import { More4Body } from "./more4"
import { box, monthsOf, pct, series, sgn, type P } from "./more2"

const UP = "var(--chart-3)", DOWN = "var(--chart-1)", MID = "var(--chart-4)"
const mean = (a: number[]) => sum(a) / Math.max(a.length, 1)
const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / Math.max(a.length - 1, 1)) }
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * p, k = Math.floor(i); return s[k] + (s[Math.min(k + 1, s.length - 1)] - s[k]) * (i - k) }
const kde = (vals: number[], grid: number[], h: number) => grid.map((g) => sum(vals.map((v) => Math.exp(-0.5 * ((g - v) / h) ** 2))) / (vals.length * h * 2.5066))
const lines = (d: string[]) => d.join(" ")

/* ---------- horizon chart ---------- */
function HorizonBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const { months, keys, data } = series(f, flatDim(w.dim), w.metric)
  const n = months.length, mx = Math.max(...data.flat(), 1)
  const { W, H } = box(w, size)
  const note = H - 40 >= keys.length * 24
  const room4rows = H - (note ? 40 : 22)
  const rows4 = Math.min(keys.length, Math.max(2, Math.floor(room4rows / 22)))
  const rowH = clamp(room4rows / rows4 - 4, 16, 44)
  return (
    <div ref={ref} className="relative flex h-full flex-col justify-center gap-1 px-3" onMouseLeave={hide}>
      <div className="flex text-[11px] text-muted-foreground"><span className="w-16 shrink-0" /><div className="flex flex-1 justify-between"><span>{months[0]}</span><span>{months[n - 1]}</span></div><span className="w-14 shrink-0" /></div>
      {keys.slice(0, rows4).map((k, i) => (
        <div key={k} className="flex items-center gap-0" style={{ height: rowH }}>
          <span className="w-16 shrink-0 truncate text-xs">{k}</span>
          <svg className="h-full flex-1 overflow-hidden rounded-[4px] bg-muted/40" viewBox={`0 0 ${n} 1`} preserveAspectRatio="none"
            onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), m = clamp(Math.floor(((e.clientX - r.left) / r.width) * n), 0, n - 1); show(e, <><div className="font-medium">{k}, {months[m]}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, data[i][m])} /></>) }}>
            {data[i].map((v, m) => [0, 1, 2].map((b) => { const hgt = clamp((v / mx) * 3 - b, 0, 1); return hgt > 0 ? <rect key={`${m}-${b}`} x={m} width={1.02} y={1 - hgt} height={hgt} fill={cc(i)} fillOpacity={0.3 + b * 0.28} /> : null }))}
          </svg>
          <span className="w-14 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{fmt(w.metric, data[i][n - 1])}</span>
        </div>
      ))}
      {note && <div className="truncate pl-16 text-[11px] text-muted-foreground">Three shades stack the bands: darker means higher.</div>}
      {view(W)}
    </div>
  )
}

/* ---------- distributions: ridgeline, violin, strip, ECDF ---------- */
function DistBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const rows = filtered(f, w.metric), dim = flatDim(w.dim)
  const keys = aggregate(f, dim, w.metric).map((d) => d.key)
  const vals = keys.map((k) => rows.filter((r) => r[dim] === k).map((r) => r[w.metric]))
  const all = vals.flat(), lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * 0.08
  const x0 = lo >= 0 ? Math.max(0, lo - pad) : lo - pad, x1 = hi + pad, h = 1.06 * sd(all) * Math.pow(all.length, -0.2) * 0.9 || 1
  const grid = Array.from({ length: 48 }, (_, i) => x0 + ((x1 - x0) * i) / 47)
  const dens = vals.map((v) => kde(v, grid, h)), dmax = Math.max(...dens.flat(), 1e-12)
  const { W, H } = box(w, size)
  const ml = size.w >= 300 ? 70 : 40, mr = 24, mt = 8, mb = 24
  const x = (v: number) => ml + ((v - x0) / (x1 - x0 || 1)) * (W - ml - mr)
  const v = w.variant, band = (H - mt - mb) / keys.length
  const tipFor = (e: React.MouseEvent, k: string, a: number[]) => show(e, <><div className="font-medium">{k}</div><TRow k="Median" v={fmt(w.metric, q(a, 0.5))} /><TRow k="Middle half" v={`${fmt(w.metric, q(a, 0.25))} to ${fmt(w.metric, q(a, 0.75))}`} /><TRow k="Range" v={`${fmt(w.metric, Math.min(...a))} to ${fmt(w.metric, Math.max(...a))}`} /></>)
  const axis = [0, 0.25, 0.5, 0.75, 1].map((t) => <text key={t} x={x(x0 + (x1 - x0) * t)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">{fmt(w.metric, x0 + (x1 - x0) * t)}</text>)
  if (v === "violin") {
    const cw = (W - ml - mr) / keys.length, ym = (val: number) => mt + (1 - (val - x0) / (x1 - x0 || 1)) * (H - mt - mb)
    return (
      <div ref={ref} className="relative h-full" onMouseLeave={hide}>
        <svg width={W} height={H} className="block">
          {keys.map((k, i) => {
            const cx = ml + cw * i + cw / 2, half = Math.min(cw * 0.42, 34)
            const right = grid.map((g, j) => `${j ? "L" : "M"}${cx + (dens[i][j] / dmax) * half},${ym(g)}`)
            const left = [...grid].reverse().map((g, j) => `L${cx - (dens[i][47 - j] / dmax) * half},${ym(g)}`)
            return (
              <g key={k} onMouseMove={(e) => tipFor(e, k, vals[i])}>
                <path d={`${lines(right)} ${lines(left)} Z`} fill={cc(i)} fillOpacity={0.3} stroke={cc(i)} strokeWidth={1.5} />
                <line x1={cx} x2={cx} y1={ym(q(vals[i], 0.25))} y2={ym(q(vals[i], 0.75))} stroke="var(--foreground)" strokeWidth={4} strokeLinecap="round" />
                <circle cx={cx} cy={ym(q(vals[i], 0.5))} r={3} fill="var(--card)" />
                <text x={cx} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">{k}</text>
              </g>
            )
          })}
          {ml > 40 && [0, 0.5, 1].map((t) => <text key={t} x={ml - 8} y={ym(x0 + (x1 - x0) * t)} dy="0.33em" textAnchor="end" className="fill-muted-foreground text-[11px]">{fmt(w.metric, x0 + (x1 - x0) * t)}</text>)}
        </svg>
        {view(W)}
      </div>
    )
  }
  if (v === "ecdf") {
    return (
      <div ref={ref} className="relative h-full" onMouseLeave={hide}>
        <svg width={W} height={H} className="block">
          {[0, 0.5, 1].map((t) => <g key={t}>{w.grid && <line x1={ml} x2={W - mr} y1={mt + (1 - t) * (H - mt - mb)} y2={mt + (1 - t) * (H - mt - mb)} stroke="var(--border)" strokeDasharray="3 3" />}<text x={ml - 8} y={mt + (1 - t) * (H - mt - mb)} dy="0.33em" textAnchor="end" className="fill-muted-foreground text-[11px]">{Math.round(t * 100)}%</text></g>)}
          {keys.map((k, i) => {
            const s = [...vals[i]].sort((a, b) => a - b)
            const d = s.map((val, j) => `${j ? "L" : "M"}${x(val)},${mt + (1 - j / (s.length - 1)) * (H - mt - mb)}`)
            return <path key={k} d={lines(d)} fill="none" stroke={cc(i)} strokeWidth={2} strokeLinejoin="round" onMouseMove={(e) => tipFor(e, k, vals[i])} className="cursor-default" />
          })}
          {axis}
        </svg>
        {view(W)}
      </div>
    )
  }
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block">
        {keys.map((k, i) => {
          const base = mt + band * (i + 1) - 4, cy = mt + band * i + band / 2
          return (
            <g key={k} onMouseMove={(e) => tipFor(e, k, vals[i])}>
              <rect x={0} y={mt + band * i} width={W} height={band} fill="transparent" />
              <text x={ml - 8} y={v === "ridge" ? base : cy} dy={v === "ridge" ? 0 : "0.33em"} textAnchor="end" className="fill-foreground text-xs">{k}</text>
              {v === "ridge" && <path d={`M${x(grid[0])},${base} ${lines(grid.map((g, j) => `L${x(g)},${base - (dens[i][j] / dmax) * band * 1.7}`))} L${x(grid[47])},${base} Z`} fill={cc(i)} fillOpacity={0.5} stroke={cc(i)} strokeWidth={1.5} strokeLinejoin="round" />}
              {v === "ridge" && <line x1={ml} x2={W - mr} y1={base} y2={base} stroke="var(--border)" />}
              {v === "strip" && vals[i].map((val, j) => <circle key={j} cx={x(val)} cy={cy + (hs(k + j) - 0.5) * band * 0.7} r={3.5} fill={cc(i)} fillOpacity={0.6} stroke="var(--card)" strokeWidth={1} />)}
            </g>
          )
        })}
        {axis}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- pareto: bars as share of total, cumulative line, one axis ---------- */
function ParetoBody({ w, f, size }: P) {
  const items = aggregate(f, flatDim(w.dim), w.metric), t = sum(items.map((d) => d.value)) || 1
  let run = 0
  // eslint-disable-next-line react-hooks/immutability -- a local accumulator for this render pass only
  const data = items.map((d) => { run += d.value; return { key: d.key, share: (d.value / t) * 100, cum: (run / t) * 100, value: d.value } })
  const cfg = { share: { label: "Share of total", color: col(w.color) }, cum: { label: "Cumulative share", color: "var(--foreground)" } } satisfies ChartConfig
  return (
    <ChartContainer config={cfg} className="aspect-auto h-full w-full">
      <ComposedChart data={data} margin={{ left: 0, right: 12, top: 12 }}>
        {w.grid && <CartesianGrid vertical={false} />}
        <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 330 ? 1 : 0} />
        {size.w >= 280 && <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} width="auto" tickFormatter={(v) => `${v}%`} />}
        <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<GTip fv={(v, p) => p.dataKey === "share" ? `${v.toFixed(1)}%  (${fmt(w.metric, p.payload.value)})` : `${v.toFixed(1)}%`} />} />
        <ReferenceLine y={80} stroke="var(--muted-foreground)" strokeDasharray="5 4" label={{ value: "80%", position: "insideBottomRight", fontSize: 11, fill: "var(--muted-foreground)" }} />
        <Bar {...anim} dataKey="share" name="Share of total" fill="var(--color-share)" radius={[4, 4, 0, 0]} />
        <Line {...anim} dataKey="cum" name="Cumulative share" type="monotone" stroke="var(--foreground)" strokeWidth={2} dot={{ r: 3.5, fill: "var(--card)", strokeWidth: 2 }} />
      </ComposedChart>
    </ChartContainer>
  )
}

/* ---------- control chart, run chart, fan chart ---------- */
function BandsBody({ w, f, size }: P) {
  const s = aggregate(f, "month", w.metric), vals = s.map((d) => d.value), m = mean(vals), sg = sd(vals), v = w.variant
  const cfg = valueConfig(w)
  if (v === "fan") {
    const n = vals.length, tr = (vals[n - 1] - vals[0]) / Math.max(n - 1, 1), fk = 6
    const hist = s.map((d) => ({ key: d.key, value: d.value, fc: null as number | null, band: null as number[] | null }))
    hist[n - 1].fc = vals[n - 1]
    const fut = Array.from({ length: fk }, (_, k) => { const mid = vals[n - 1] + tr * (k + 1), sp = sg * 0.6 * Math.sqrt(k + 1); return { key: isSample() ? MONTHS[(MONTHS.indexOf(s[n - 1].key) + k + 1) % 12] : `+${k + 1}`, value: null as number | null, fc: mid, band: [mid - sp * 1.2, mid + sp * 1.2] } })
    hist[n - 1].band = [vals[n - 1], vals[n - 1]]
    const data = [...hist, ...fut]
    return (
      <ChartContainer config={cfg} className="aspect-auto h-full w-full">
        <ComposedChart data={data} margin={{ left: 0, right: 8, top: 12 }}>
          {w.grid && <CartesianGrid vertical={false} />}
          <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 420 ? 2 : 1} />
          {size.w >= 300 && <YAxis tickLine={false} axisLine={false} width="auto" tickFormatter={(t) => fmt(w.metric, t)} domain={["auto", "auto"]} />}
          <ReferenceArea x1={s[n - 1].key} x2={data[data.length - 1].key} fill="var(--muted)" fillOpacity={0.4} label={{ value: "Forecast", position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }} />
          <ChartTooltip content={<GTip fv={(t) => fmt(w.metric, t)} />} />
          <Area {...anim} dataKey="band" name="Likely range" type="monotone" fill="var(--color-value)" fillOpacity={0.18} stroke="none" />
          <Line {...anim} dataKey="value" name={metricLabel(w.metric)} type="monotone" stroke="var(--color-value)" strokeWidth={2.25} dot={false} connectNulls />
          <Line {...anim} dataKey="fc" name="Forecast" type="monotone" stroke="var(--color-value)" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls />
        </ComposedChart>
      </ChartContainer>
    )
  }
  const med = q(vals, 0.5), centre = v === "run" ? med : m, ucl = m + 2 * sg, lcl = m - 2 * sg
  const data = s.map((d) => ({ key: d.key, value: d.value }))
  return (
    <ChartContainer config={cfg} className="aspect-auto h-full w-full">
      <ComposedChart data={data} margin={{ left: 0, right: 12, top: 12 }}>
        {w.grid && <CartesianGrid vertical={false} />}
        <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 330 ? 1 : 0} />
        {size.w >= 300 && <YAxis tickLine={false} axisLine={false} width="auto" tickFormatter={(t) => fmt(w.metric, t)} domain={[Math.min(lcl, ...vals) * 0.97, Math.max(ucl, ...vals) * 1.03]} />}
        {v === "control" && <ReferenceArea y1={lcl} y2={ucl} fill="var(--chart-3)" fillOpacity={0.08} />}
        <ReferenceLine y={centre} stroke="var(--muted-foreground)" label={{ value: v === "run" ? "Median" : "Mean", position: "insideTopLeft", fontSize: 11, fill: "var(--muted-foreground)" }} />
        {v === "control" && <><ReferenceLine y={ucl} stroke="var(--chart-1)" strokeDasharray="5 4" label={{ value: "Upper limit", position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }} /><ReferenceLine y={lcl} stroke="var(--chart-1)" strokeDasharray="5 4" label={{ value: "Lower limit", position: "insideBottomRight", fontSize: 11, fill: "var(--muted-foreground)" }} /></>}
        <ChartTooltip content={<GTip fv={(t) => fmt(w.metric, t)} />} />
        <Line {...anim} dataKey="value" name={metricLabel(w.metric)} type="linear" stroke="var(--color-value)" strokeWidth={2} dot={(p: any) => { const out = v === "control" ? p.payload.value > ucl || p.payload.value < lcl : (p.payload.value > centre) !== (data[Math.max(p.index - 1, 0)].value > centre); return <circle key={p.index} cx={p.cx} cy={p.cy} r={out ? 5.5 : 3.5} fill={out ? "var(--chart-1)" : "var(--card)"} stroke={out ? "var(--card)" : "var(--color-value)"} strokeWidth={2} /> }} />
      </ComposedChart>
    </ChartContainer>
  )
}

/* ---------- burndown ---------- */
function BurndownBody({ w, f, size }: P) {
  const s = aggregate(f, "month", w.metric), scope = sum(s.map((d) => d.value)) * 1.06
  let run = 0
  const n = s.length
  const data = [{ key: "Start", actual: scope, ideal: scope }, ...s.map((d, i) => {
    // eslint-disable-next-line react-hooks/immutability -- a local accumulator for this render pass only
    run += d.value
    return { key: d.key, actual: scope - run, ideal: scope * (1 - (i + 1) / n) }
  })]
  const cfg = { actual: { label: "Remaining", color: col(w.color) }, ideal: { label: "Ideal pace", color: "var(--muted-foreground)" } } satisfies ChartConfig
  return (
    <ChartContainer config={cfg} className="aspect-auto h-full w-full">
      <ComposedChart data={data} margin={{ left: 0, right: 12, top: 12 }}>
        {w.grid && <CartesianGrid vertical={false} />}
        <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} interval={size.w < 330 ? 1 : 0} />
        {size.w >= 280 && <YAxis tickLine={false} axisLine={false} width="auto" tickFormatter={(t) => fmt(w.metric, t)} />}
        <ChartTooltip content={<GTip fv={(t) => fmt(w.metric, t)} />} />
        <Area {...anim} dataKey="actual" name="Remaining" type="stepAfter" fill="var(--color-actual)" fillOpacity={0.16} stroke="var(--color-actual)" strokeWidth={2.25} />
        <Line {...anim} dataKey="ideal" name="Ideal pace" type="linear" stroke="var(--muted-foreground)" strokeDasharray="6 4" strokeWidth={1.75} dot={false} />
      </ComposedChart>
    </ChartContainer>
  )
}

/* ---------- rose / radial bars ---------- */
const polar = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]
const arcP = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) => {
  const [x0, y0] = polar(cx, cy, r1, a0), [x1, y1] = polar(cx, cy, r1, a1), [x2, y2] = polar(cx, cy, r0, a1), [x3, y3] = polar(cx, cy, r0, a0), big = a1 - a0 > Math.PI ? 1 : 0
  return `M${x0},${y0} A${r1},${r1} 0 ${big} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${big} 0 ${x3},${y3} Z`
}
function RoseBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const items = aggregate(f, flatDim(w.dim), w.metric), mx = Math.max(...items.map((d) => d.value), 1), t = sum(items.map((d) => d.value)) || 1
  const { W, H } = box(w, size)
  const cx = W / 2, cy = H / 2, R = Math.max(Math.min(W / 2 - 58, H / 2 - 22), 40)
  const tip = (e: React.MouseEvent, d: { key: string; value: number }) => show(e, <><div className="font-medium">{d.key}</div><TRow k="Value" v={fmt(w.metric, d.value)} /><TRow k="Share" v={`${((d.value / t) * 100).toFixed(1)}%`} /></>)
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block">
        {w.variant === "radialbar"
          ? items.map((d, i) => {
              const gap = 4, bw = Math.min(16, (R - 24) / items.length - gap), r1 = R - i * (bw + gap), r0 = r1 - bw, a1 = -Math.PI / 2 + (d.value / mx) * Math.PI * 1.5
              return (
                <g key={d.key} onMouseMove={(e) => tip(e, d)}>
                  <path d={arcP(cx, cy, r0, r1, -Math.PI / 2, Math.PI)} fill="var(--muted)" />
                  <path d={arcP(cx, cy, r0, r1, -Math.PI / 2, a1)} fill={cc(i)} className="transition-opacity hover:opacity-80" />
                  <text x={cx - 6} y={cy - (r1 - bw / 2)} dy="0.33em" textAnchor="end" className="fill-foreground text-[10px]">{d.key}</text>
                </g>
              )
            })
          : items.map((d, i) => {
              const a0 = (i / items.length) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / items.length) * Math.PI * 2 - Math.PI / 2, r = 14 + Math.sqrt(d.value / mx) * (R - 14), [lx, ly] = polar(cx, cy, R + 12, (a0 + a1) / 2)
              return (
                <g key={d.key} onMouseMove={(e) => tip(e, d)}>
                  <path d={arcP(cx, cy, 14, R, a0 + 0.01, a1 - 0.01)} fill="var(--muted)" fillOpacity={0.5} />
                  <path d={arcP(cx, cy, 14, r, a0 + 0.01, a1 - 0.01)} fill={cc(i)} fillOpacity={0.88} className="transition-opacity hover:opacity-75" />
                  <text x={lx} y={ly} dy="0.33em" textAnchor={Math.cos((a0 + a1) / 2) > 0.2 ? "start" : Math.cos((a0 + a1) / 2) < -0.2 ? "end" : "middle"} className="fill-foreground text-[11px]">{d.key}</text>
                </g>
              )
            })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- hierarchy: icicle, tree, KPI driver tree ---------- */
function Node({ name, value, delta, kids, tag }: { name: string; value: string; delta?: number; kids?: React.ReactNode[]; tag?: string }) {
  return (
    <div className="flex items-center">
      <div className="relative z-10 shrink-0 rounded-lg border bg-card px-2.5 py-1.5 text-xs shadow-xs">
        <div className="text-muted-foreground">{name}</div>
        <div className="flex items-baseline gap-1.5"><span className="text-sm font-semibold tabular-nums">{value}</span>{delta != null && <span className="text-[11px] tabular-nums" style={{ color: delta >= 0 ? UP : DOWN }}>{sgn(delta)}</span>}</div>
      </div>
      {kids && (
        <div className="flex items-center">
          <div className="flex w-5 shrink-0 items-center justify-center text-xs text-muted-foreground">{tag}</div>
          <div className="flex flex-col gap-2 border-l-2 pl-3">{kids.map((k, i) => <div key={i} className="relative before:absolute before:-left-3 before:top-1/2 before:h-0.5 before:w-3 before:bg-border">{k}</div>)}</div>
        </div>
      )}
    </div>
  )
}
function HierBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const rows = filtered(f, w.metric), { W, H } = box(w, size)
  const chs = CHANNELS.filter((c) => rows.some((r) => r.channel === c))
  const cell = (c?: string, p?: string) => sum(rows.filter((r) => (!c || r.channel === c) && (!p || r.plan === p)).map((r) => r[w.metric]))
  const all = cell()
  if (w.variant === "drivers") {
    const half = Math.floor(f.months / 2), ms = monthsOf(f), cur = rows.filter((r) => ms.slice(half).includes(r.month)), prv = rows.filter((r) => ms.slice(0, half).includes(r.month))
    const tot = (rs: typeof rows, m: "users" | "sessions" | "revenue" | "signups") => sum(rs.map((r) => r[m]))
    const d = (m: "users" | "sessions" | "revenue" | "signups") => pct(tot(cur, m), tot(prv, m))
    const ratio = (a: "users" | "sessions" | "revenue" | "signups", b: "users" | "sessions" | "revenue" | "signups") => pct(tot(cur, a) / (tot(cur, b) || 1), tot(prv, a) / (tot(prv, b) || 1))
    return (
      <div className="flex h-full items-center overflow-hidden px-3">
        <Node name="Revenue" value={fmt("revenue", tot(rows, "revenue"))} delta={d("revenue")} tag="=" kids={[
          <Node key="s" name="Sessions" value={fmt("sessions", tot(rows, "sessions"))} delta={d("sessions")} tag="=" kids={[<Node key="u" name="Active users" value={fmt("users", tot(rows, "users"))} delta={d("users")} />, <Node key="su" name="Sessions per user" value={(tot(rows, "sessions") / (tot(rows, "users") || 1)).toFixed(1)} delta={ratio("sessions", "users")} />]} />,
          <Node key="r" name="Revenue per session" value={`$${(tot(rows, "revenue") / (tot(rows, "sessions") || 1)).toFixed(2)}`} delta={ratio("revenue", "sessions")} />,
        ]} />
      </div>
    )
  }
  const tipFor = (e: React.MouseEvent, name: string, v: number) => show(e, <><div className="font-medium">{name}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, v)} /><TRow k="Share of all" v={`${((v / (all || 1)) * 100).toFixed(1)}%`} /></>)
  if (w.variant === "tree") {
    const deep = H > 260, rh = deep ? (H - 8) / (chs.length * PLANS.length) : (H - 8) / chs.length
    const colX = [8, W * 0.24, W * 0.54]
    return (
      <div ref={ref} className="relative h-full" onMouseLeave={hide}>
        <svg width={W} height={H} className="block">
          {chs.map((c, ci) => {
            const cy = 4 + (deep ? (ci * PLANS.length + PLANS.length / 2) * rh : ci * rh + rh / 2)
            return (
              <g key={c}>
                <path d={`M${colX[0] + 64},${H / 2} C${colX[1] - 20},${H / 2} ${colX[1] - 20},${cy} ${colX[1]},${cy}`} fill="none" stroke={cc(ci)} strokeOpacity={0.5} strokeWidth={Math.max(1.5, (cell(c) / (all || 1)) * 22)} />
                {deep && PLANS.map((p, pi) => { const py = 4 + (ci * PLANS.length + pi + 0.5) * rh; return (
                  <g key={p} onMouseMove={(e) => tipFor(e, `${c}, ${p}`, cell(c, p))}>
                    <path d={`M${colX[1] + 66},${cy} C${colX[2] - 16},${cy} ${colX[2] - 16},${py} ${colX[2]},${py}`} fill="none" stroke={cc(ci)} strokeOpacity={0.4} strokeWidth={Math.max(1, (cell(c, p) / (all || 1)) * 22)} />
                    <text x={colX[2] + 6} y={py} dy="0.33em" className="fill-muted-foreground text-[11px]">{p} <tspan className="fill-foreground tabular-nums">{fmt(w.metric, cell(c, p))}</tspan></text>
                  </g>) })}
                <g onMouseMove={(e) => tipFor(e, c, cell(c))}><rect x={colX[1]} y={cy - 12} width={66} height={24} rx={6} fill="var(--card)" stroke={cc(ci)} strokeWidth={1.5} /><text x={colX[1] + 33} y={cy} dy="0.34em" textAnchor="middle" className="fill-foreground text-[11px]">{c}</text></g>
              </g>
            )
          })}
          <g onMouseMove={(e) => tipFor(e, "All", all)}><rect x={colX[0]} y={H / 2 - 16} width={64} height={32} rx={8} fill="var(--muted)" stroke="var(--border)" /><text x={colX[0] + 32} y={H / 2 - 3} textAnchor="middle" className="fill-foreground text-[10px]">All</text><text x={colX[0] + 32} y={H / 2 + 10} textAnchor="middle" className="fill-foreground text-[11px] font-semibold tabular-nums">{fmt(w.metric, all)}</text></g>
        </svg>
        {view(W)}
      </div>
    )
  }
  const rh = (H - 12) / 3
  let cx = 4
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block">
        <g onMouseMove={(e) => tipFor(e, "All", all)}><rect x={4} y={4} width={W - 8} height={rh - 3} rx={6} fill="var(--muted)" stroke="var(--border)" /><text x={14} y={4 + (rh - 3) / 2} dy="0.34em" className="fill-foreground text-xs font-medium">All  {fmt(w.metric, all)}</text></g>
        {chs.map((c, ci) => {
          const wd = ((W - 8) * cell(c)) / (all || 1), x0 = cx
          // eslint-disable-next-line react-hooks/immutability -- a local accumulator for this render pass only
          cx += wd
          let px = x0
          return (
            <g key={c}>
              <g onMouseMove={(e) => tipFor(e, c, cell(c))}><rect x={x0 + 1} y={4 + rh} width={Math.max(wd - 2, 0)} height={rh - 3} rx={6} fill={cc(ci)} fillOpacity={0.9} />{wd > 50 && <text x={x0 + 9} y={4 + rh + (rh - 3) / 2} dy="0.34em" className="fill-background text-[11px] font-medium">{c}</text>}</g>
              {PLANS.map((p, pi) => { const pw = (wd * cell(c, p)) / (cell(c) || 1), xx = px; px += pw; return (
                <g key={p} onMouseMove={(e) => tipFor(e, `${c}, ${p}`, cell(c, p))}><rect x={xx + 1} y={4 + rh * 2} width={Math.max(pw - 2, 0)} height={rh - 3} rx={5} fill={cc(ci)} fillOpacity={0.35 + pi * 0.14} />{pw > p.length * 6.4 + 12 && rh > 26 && <text x={xx + 6} y={4 + rh * 2 + (rh - 3) / 2} dy="0.34em" className="fill-foreground text-[10px]">{p}</text>}</g>) })}
            </g>
          )
        })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- links: chord, arc diagram, network ---------- */
function LinksBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const rows = filtered(f, w.metric), { W, H } = box(w, size)
  const chs = CHANNELS.filter((c) => rows.some((r) => r.channel === c)), nodes = [...chs, ...PLANS]
  const link = chs.flatMap((c, ci) => PLANS.map((p, pi) => ({ c, p, ci, pi, v: sum(rows.filter((r) => r.channel === c && r.plan === p).map((r) => r[w.metric])) }))).filter((l) => l.v > 0)
  const tot = nodes.map((n) => sum(link.filter((l) => l.c === n || l.p === n).map((l) => l.v))), mxl = Math.max(...link.map((l) => l.v), 1)
  const tipL = (e: React.MouseEvent, l: (typeof link)[number]) => show(e, <><div className="font-medium">{l.c} and {l.p}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, l.v)} /></>)
  const colorOf = (n: string, i: number) => (i < chs.length ? cc(i) : "var(--muted-foreground)") + (n ? "" : "")
  if (w.variant === "arc") {
    const mt = 10, mb = 28, ml = 18, step = (W - ml * 2) / (nodes.length - 1), yb = H - mb
    const xs = (i: number) => ml + step * i
    return (
      <div ref={ref} className="relative h-full" onMouseLeave={hide}>
        <svg width={W} height={H} className="block">
          {link.map((l) => { const a = xs(l.ci), b = xs(chs.length + l.pi), rx = Math.abs(b - a) / 2, ry = Math.min(rx, yb - mt); return <path key={l.c + l.p} d={`M${a},${yb} A${rx},${ry} 0 0 1 ${b},${yb}`} fill="none" stroke={cc(l.ci)} strokeOpacity={0.45} strokeWidth={Math.max(1.5, (l.v / mxl) * 10)} className="transition-[stroke-opacity] hover:[stroke-opacity:0.85]" onMouseMove={(e) => tipL(e, l)} /> })}
          {nodes.map((n, i) => <g key={n}><circle cx={xs(i)} cy={yb} r={5 + (tot[i] / (sum(tot) / 2)) * 22 > 12 ? 8 : 5} fill={colorOf(n, i)} stroke="var(--card)" strokeWidth={2} /><text x={xs(i)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">{size.w < 360 ? n.slice(0, 3) : n}</text></g>)}
        </svg>
        {view(W)}
      </div>
    )
  }
  const R = Math.max(Math.min(W / 2 - (size.w > 300 ? 66 : 12), H / 2 - (size.w > 300 ? 18 : 12)), 40), cx = W / 2, cy = H / 2, gap = 0.05, N = nodes.length
  const unit = (Math.PI * 2 - gap * N) / (sum(tot) || 1)
  const start: number[] = []
  let a = -Math.PI / 2
  tot.forEach((t, i) => { start[i] = a; a += t * unit + gap })
  if (w.variant === "network") {
    const pos = nodes.map((_, i) => polar(cx, cy, R * 0.82, (i / N) * Math.PI * 2 - Math.PI / 2))
    return (
      <div ref={ref} className="relative h-full" onMouseLeave={hide}>
        <svg width={W} height={H} className="block">
          {link.map((l) => <line key={l.c + l.p} x1={pos[l.ci][0]} y1={pos[l.ci][1]} x2={pos[chs.length + l.pi][0]} y2={pos[chs.length + l.pi][1]} stroke={cc(l.ci)} strokeOpacity={0.4} strokeWidth={Math.max(1, (l.v / mxl) * 8)} className="transition-[stroke-opacity] hover:[stroke-opacity:0.85]" onMouseMove={(e) => tipL(e, l)} />)}
          {nodes.map((n, i) => { const r = 6 + Math.sqrt(tot[i] / Math.max(...tot)) * 12, ang = (i / N) * Math.PI * 2 - Math.PI / 2, [lx, ly] = polar(cx, cy, R * 0.82 + r + 8, ang); return <g key={n}><circle cx={pos[i][0]} cy={pos[i][1]} r={r} fill={colorOf(n, i)} stroke="var(--card)" strokeWidth={2} />{size.w > 300 && <text x={lx} y={ly} dy="0.33em" textAnchor={Math.cos(ang) > 0.2 ? "start" : Math.cos(ang) < -0.2 ? "end" : "middle"} className="fill-foreground text-[11px]">{n}</text>}</g> })}
        </svg>
        {view(W)}
      </div>
    )
  }
  const cur = [...start]
  const r0 = R - 10
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block">
        {link.map((l) => {
          const ia = l.ci, ib = chs.length + l.pi, la = l.v * unit, s0 = cur[ia], s1 = s0 + la, t0 = cur[ib], t1 = t0 + la
          cur[ia] = s1; cur[ib] = t1
          const [sx0, sy0] = polar(cx, cy, r0, s0), [sx1, sy1] = polar(cx, cy, r0, s1), [tx0, ty0] = polar(cx, cy, r0, t0), [tx1, ty1] = polar(cx, cy, r0, t1)
          return <path key={l.c + l.p} d={`M${sx0},${sy0} A${r0},${r0} 0 ${la > Math.PI ? 1 : 0} 1 ${sx1},${sy1} Q${cx},${cy} ${tx0},${ty0} A${r0},${r0} 0 ${la > Math.PI ? 1 : 0} 1 ${tx1},${ty1} Q${cx},${cy} ${sx0},${sy0} Z`} fill={cc(l.ci)} fillOpacity={0.4} stroke={cc(l.ci)} strokeOpacity={0.5} className="transition-[fill-opacity] hover:[fill-opacity:0.75]" onMouseMove={(e) => tipL(e, l)} />
        })}
        {nodes.map((n, i) => { const a1 = start[i] + tot[i] * unit, mid = (start[i] + a1) / 2, [lx, ly] = polar(cx, cy, R + 8, mid); return <g key={n}><path d={arcP(cx, cy, R - 7, R, start[i], a1)} fill={colorOf(n, i)} />{size.w > 300 && tot[i] * unit * (R + 8) > 9 && <text x={lx} y={ly} dy="0.33em" textAnchor={Math.cos(mid) > 0.2 ? "start" : Math.cos(mid) < -0.2 ? "end" : "middle"} className="fill-foreground text-[11px]">{n}</text>}</g> })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- correlation matrix ---------- */
function CorrBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const rows = filtered(f, w.metric), keys = new Map<string, number[]>()
  for (const r of rows) { const k = r.month + r.channel, a = keys.get(k) ?? [0, 0, 0, 0]; METRICS.forEach((m, i) => (a[i] += r[m.id])); keys.set(k, a) }
  const pts = [...keys.values()], cols = METRICS.map((_, i) => pts.map((p) => p[i]))
  const corr = (a: number[], b: number[]) => { const ma = mean(a), mb = mean(b); return sum(a.map((x, i) => (x - ma) * (b[i] - mb))) / (Math.sqrt(sum(a.map((x) => (x - ma) ** 2)) * sum(b.map((x) => (x - mb) ** 2))) || 1) }
  const { W, H } = room(w, size), labW = size.w >= 300 ? 76 : 44, cell = clamp(Math.min(Math.floor((W - labW) / 4), Math.floor((H - 56) / 3.5)), 20, 84)
  const word = (r: number) => (Math.abs(r) > 0.8 ? "very strong" : Math.abs(r) > 0.6 ? "strong" : Math.abs(r) > 0.4 ? "moderate" : "weak")
  return (
    <div ref={ref} className="relative flex h-full flex-col items-center justify-center gap-2" onMouseLeave={hide}>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `${labW}px repeat(4, ${cell}px)` }}>
        <span />{METRICS.map((m) => <span key={m.id} className="truncate text-center text-[11px] text-muted-foreground">{cell < 56 ? { users: "Users", sessions: "Sess.", revenue: "Rev.", signups: "Sign." }[m.id] : m.label.split(" ").pop()}</span>)}
        {METRICS.map((a, i) => (
          <div key={a.id} className="contents">
            <span className="flex items-center truncate text-[11px] text-muted-foreground">{a.label}</span>
            {METRICS.map((b, j) => {
              if (w.variant === "triangle" && j > i) return <span key={b.id} />
              const r = corr(cols[i], cols[j]), neg = r < 0, t = Math.abs(r)
              return <div key={b.id} className="flex items-center justify-center rounded-md text-xs font-medium tabular-nums transition-transform hover:scale-105" style={{ height: cell * 0.7, background: `color-mix(in oklch, var(${neg ? "--chart-1" : "--chart-2"}) ${Math.round(8 + t * 84)}%, var(--muted))`, color: t > 0.55 ? "var(--background)" : "var(--foreground)" }} onMouseMove={(e) => show(e, <><div className="font-medium">{a.label} and {b.label}</div><TRow k="Correlation" v={r.toFixed(2)} /><div className="text-muted-foreground">A {word(r)} {neg ? "negative" : "positive"} link</div></>)}>{r.toFixed(2)}</div>
            })}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground"><span>-1</span><div className="h-1.5 w-24 rounded-full" style={{ background: "linear-gradient(90deg, var(--chart-1), var(--muted), var(--chart-2))" }} /><span>+1</span></div>
      {view(W)}
    </div>
  )
}

/* ---------- confidence intervals: forest plot, error bars ---------- */
function IntervalBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const { keys, data } = series(f, flatDim(w.dim), w.metric)
  const items = keys.map((k, i) => { const m = mean(data[i]), se = sd(data[i]) / Math.sqrt(data[i].length); return { k, m, lo: m - 1.96 * se, hi: m + 1.96 * se, i } }).sort((a, b) => b.m - a.m)
  const all = mean(items.map((d) => d.m)), { W, H } = box(w, size)
  const vmin = Math.min(...items.map((d) => d.lo)), vmax = Math.max(...items.map((d) => d.hi))
  const tip = (e: React.MouseEvent, d: (typeof items)[number]) => show(e, <><div className="font-medium">{d.k}</div><TRow k="Monthly average" v={fmt(w.metric, d.m)} /><TRow k="95% interval" v={`${fmt(w.metric, d.lo)} to ${fmt(w.metric, d.hi)}`} /></>)
  if (w.variant === "errorbar") {
    const ml = size.w >= 300 ? 46 : 8, mb = 24, mt = 10, mr = 8, top = vmax * 1.08, y = (v: number) => mt + (1 - v / top) * (H - mt - mb), band = (W - ml - mr) / items.length
    return (
      <div ref={ref} className="relative h-full" onMouseLeave={hide}>
        <svg width={W} height={H} className="block">
          {[0, 0.5, 1].map((t) => <g key={t}>{w.grid && <line x1={ml} x2={W - mr} y1={y(top * t)} y2={y(top * t)} stroke="var(--border)" strokeDasharray="3 3" />}{ml > 8 && <text x={ml - 8} y={y(top * t)} dy="0.33em" textAnchor="end" className="fill-muted-foreground text-[11px]">{fmt(w.metric, top * t)}</text>}</g>)}
          {items.map((d, r) => { const cx = ml + band * r + band / 2, bw = Math.min(34, band * 0.55); return (
            <g key={d.k} onMouseMove={(e) => tip(e, d)}>
              <rect x={cx - bw / 2} y={y(d.m)} width={bw} height={H - mb - y(d.m)} rx={4} fill={cc(d.i)} fillOpacity={0.7} />
              <line x1={cx} x2={cx} y1={y(d.hi)} y2={y(d.lo)} stroke="var(--foreground)" strokeWidth={1.75} />
              {[d.hi, d.lo].map((v) => <line key={v} x1={cx - 6} x2={cx + 6} y1={y(v)} y2={y(v)} stroke="var(--foreground)" strokeWidth={1.75} />)}
              <text x={cx} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">{d.k}</text>
            </g>) })}
        </svg>
        {view(W)}
      </div>
    )
  }
  const ml = size.w >= 300 ? 76 : 52, mr = 12, mt = 6, mb = 24, x = (v: number) => ml + ((v - vmin * 0.96) / ((vmax * 1.04 - vmin * 0.96) || 1)) * (W - ml - mr), rh = (H - mt - mb) / items.length
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block">
        <line x1={x(all)} x2={x(all)} y1={mt} y2={H - mb} stroke="var(--muted-foreground)" strokeDasharray="5 4" />
        <text x={x(all)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">Overall {fmt(w.metric, all)}</text>
        {items.map((d, r) => { const cy = mt + rh * r + rh / 2; return (
          <g key={d.k} onMouseMove={(e) => tip(e, d)}>
            <rect x={0} y={cy - rh / 2} width={W} height={rh} fill="transparent" />
            <text x={ml - 10} y={cy} dy="0.33em" textAnchor="end" className="fill-foreground text-xs">{d.k}</text>
            <line x1={x(d.lo)} x2={x(d.hi)} y1={cy} y2={cy} stroke={cc(d.i)} strokeWidth={2} strokeLinecap="round" />
            <rect x={x(d.m) - 5} y={cy - 5} width={10} height={10} rx={2} fill={cc(d.i)} stroke="var(--card)" strokeWidth={1.5} />
          </g>) })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- status: scorecard, strip, segmented bar ---------- */
const STATUS = [
  { id: "ok", label: "On track", Icon: CheckCircle2, color: UP },
  { id: "risk", label: "At risk", Icon: AlertTriangle, color: MID },
  { id: "bad", label: "Behind", Icon: XCircle, color: DOWN },
] as const
const stat = (ratio: number) => (ratio >= 1 ? 0 : ratio >= 0.9 ? 1 : 2)
function StatusBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const { months, keys, data } = series(f, flatDim(w.dim), w.metric)
  const { W } = room(w, size), n = months.length
  const goal = (k: string) => 0.86 + hs(k + w.metric) * 0.3
  const tk = targetOf(w.metric), ts = tk ? series(f, flatDim(w.dim), tk) : null
  const ratio = (i: number) => (ts ? sum(data[i]) / (sum(ts.data[ts.keys.indexOf(keys[i])] ?? []) || 1) : sum(data[i]) / (sum(data[i]) / goal(keys[i]) || 1))
  const counts = [0, 1, 2].map((s) => keys.filter((_, i) => stat(ratio(i)) === s).length)
  const legend = size.h >= 190 && <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">{STATUS.map((s) => <span key={s.id} className="flex items-center gap-1"><s.Icon className="size-3.5" style={{ color: s.color }} />{s.label}</span>)}</div>
  if (w.variant === "segmented") {
    return (
      <div ref={ref} className="relative flex h-full flex-col justify-center gap-3 px-3" onMouseLeave={hide}>
        <div className="flex h-8 gap-0.5 overflow-hidden rounded-lg">
          {STATUS.map((s, i) => counts[i] > 0 && <div key={s.id} className="flex items-center gap-1.5 px-2 text-xs font-medium" style={{ flex: counts[i], background: s.color, color: "var(--background)" }} onMouseMove={(e) => show(e, <><div className="font-medium">{s.label}</div><div className="text-muted-foreground">{keys.filter((_, k) => stat(ratio(k)) === i).join(", ")}</div></>)}><s.Icon className="size-4 shrink-0" />{counts[i]}</div>)}
        </div>
        {legend}
        {view(W)}
      </div>
    )
  }
  if (w.variant === "strip") {
    return (
      <div ref={ref} className="relative flex h-full flex-col justify-center gap-1.5 px-3" onMouseLeave={hide}>
        {keys.slice(0, Math.max(2, Math.floor((size.h - 110) / 26))).map((k, i) => (
          <div key={k} className="flex items-center gap-3">
            <span className="w-16 shrink-0 truncate text-xs">{k}</span>
            <div className="flex flex-1 gap-[3px]">
              {data[i].map((v, m) => { const prev = data[i][m - 1], up = prev == null ? null : v >= prev; return <div key={m} className="h-5 flex-1 rounded-[3px]" style={{ background: up == null ? "var(--muted)" : up ? UP : DOWN, opacity: up == null ? 1 : 0.85 }} onMouseMove={(e) => show(e, <><div className="font-medium">{k}, {months[m]}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, v)} />{prev != null && <TRow k="vs previous" v={sgn(pct(v, prev))} />}</>)} /> })}
            </div>
          </div>
        ))}
        <div className="flex justify-between pl-[76px] text-[11px] text-muted-foreground"><span>{months[0]}</span><span>{months[n - 1]}</span></div>
        {size.h >= 190 && <div className="flex gap-3 pl-[76px] text-[11px] text-muted-foreground"><span className="flex items-center gap-1"><i className="size-2 rounded-[2px]" style={{ background: UP }} />Up on previous month</span><span className="flex items-center gap-1"><i className="size-2 rounded-[2px]" style={{ background: DOWN }} />Down</span></div>}
        {view(W)}
      </div>
    )
  }
  const fit = Math.max(2, Math.floor((size.h - (w.showTitle ? 120 : 80)) / 32))
  return (
    <div ref={ref} className="relative flex h-full flex-col justify-center gap-2 px-3" onMouseLeave={hide}>
      <div className="flex flex-col gap-1">
        {keys.slice(0, fit).map((k, i) => { const r = ratio(i), s = STATUS[stat(r)]; return (
          <div key={k} className="flex items-center gap-3 rounded-md px-1 py-1 text-xs hover:bg-muted/60" onMouseMove={(e) => show(e, <><div className="font-medium">{k}</div><TRow k="Actual" v={fmt(w.metric, sum(data[i]))} /><TRow k="Target" v={fmt(w.metric, sum(data[i]) / goal(k))} /><TRow k="Of target" v={`${Math.round(r * 100)}%`} /></>)}>
            <span className="w-16 shrink-0 truncate font-medium">{k}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.min(r, 1.2) * 83}%`, background: s.color }} /></div>
            <span className="w-10 shrink-0 text-right tabular-nums">{Math.round(r * 100)}%</span>
            <span className="flex w-20 shrink-0 items-center gap-1" style={{ color: s.color }}><s.Icon className="size-3.5" /><span className="text-foreground">{s.label}</span></span>
          </div>) })}
      </div>
      {legend}
      {view(W)}
    </div>
  )
}

/* ---------- data tables: conditional formatting, frequency, stem-and-leaf ---------- */
function DataTableBody({ w, f, size }: P) {
  const rows = filtered(f, w.metric)
  if (w.variant === "stem") {
    const v = aggregate(f, "month", w.metric).map((d) => d.value), mx = Math.max(...v, 1), unit = Math.pow(10, Math.floor(Math.log10(mx)) - 1)
    const sc = v.map((x) => Math.round(x / unit)).sort((a, b) => a - b), by = new Map<number, number[]>()
    sc.forEach((x) => { const s = Math.floor(x / 10), l = x % 10; by.set(s, [...(by.get(s) ?? []), l]) })
    const stems = Array.from({ length: Math.max(...by.keys()) - Math.min(...by.keys()) + 1 }, (_, i) => Math.min(...by.keys()) + i)
    return (
      <div className="flex h-full flex-col justify-center gap-2 px-4 font-mono text-sm">
        {stems.slice(0, Math.max(4, Math.floor((size.h - 110) / 22))).map((s) => <div key={s} className="flex gap-3"><span className="w-8 text-right tabular-nums text-muted-foreground">{s}</span><span className="border-l pl-3 tracking-[0.3em] tabular-nums">{(by.get(s) ?? []).join(" ")}</span></div>)}
        <div className="font-sans text-[11px] text-muted-foreground">Key: 4 | 7 means {fmt(w.metric, 47 * unit)}. Each leaf is one month.</div>
      </div>
    )
  }
  if (w.variant === "freq") {
    const vals = rows.map((r) => r[w.metric]), lo = Math.min(...vals), hi = Math.max(...vals), nb = clamp(Math.floor((size.h - 90) / 34), 3, 7), st = (hi - lo) / nb || 1
    const bins = Array.from({ length: nb }, (_, i) => ({ a: lo + st * i, b: lo + st * (i + 1), c: 0 }))
    vals.forEach((x) => { bins[Math.min(nb - 1, Math.floor((x - lo) / st))].c++ })
    let run = 0
    const mx = Math.max(...bins.map((b) => b.c), 1)
    return (
      <div className="h-full overflow-auto [&>[data-slot=table-container]]:overflow-visible">
        <Table>
          <TableHeader><TableRow><TableHead>{metricLabel(w.metric)} range</TableHead><TableHead className="text-right">Count</TableHead><TableHead>Share</TableHead><TableHead className="text-right">Cumulative</TableHead></TableRow></TableHeader>
          <TableBody>{bins.map((b) => { run += b.c; return <TableRow key={b.a}><TableCell>{fmt(w.metric, b.a)} to {fmt(w.metric, b.b)}</TableCell><TableCell className="text-right tabular-nums">{b.c}</TableCell><TableCell><div className="h-1.5 w-full min-w-12 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${(b.c / mx) * 100}%`, background: col(w.color) }} /></div></TableCell><TableCell className="text-right tabular-nums">{Math.round((run / vals.length) * 100)}%</TableCell></TableRow> })}</TableBody>
        </Table>
      </div>
    )
  }
  const dim = flatDim(w.dim), keys = aggregate(f, dim, w.metric).map((d) => d.key)
  const cell = (k: string, m: (typeof METRICS)[number]["id"]) => sum(rows.filter((r) => r[dim] === k).map((r) => r[m]))
  const colMax = METRICS.map((m) => Math.max(...keys.map((k) => cell(k, m.id)), 1))
  const fit = Math.max(2, Math.floor((size.h - 52) / 37))
  return (
    <div className="h-full overflow-auto [&>[data-slot=table-container]]:overflow-visible">
      <Table>
        <TableHeader><TableRow><TableHead>{dimLabel(dim)}</TableHead>{METRICS.map((m) => <TableHead key={m.id} className="text-right">{m.label}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{keys.slice(0, fit).map((k) => <TableRow key={k}><TableCell className="font-medium">{k}</TableCell>{METRICS.map((m, i) => { const t = cell(k, m.id) / colMax[i]; return <TableCell key={m.id} className="text-right tabular-nums" style={{ background: heat(w.color, t), color: t > 0.55 ? "var(--background)" : undefined }}>{fmt(m.id, cell(k, m.id))}</TableCell> })}</TableRow>)}</TableBody>
      </Table>
    </div>
  )
}

export function More3Body({ w, f, size }: P) {
  switch (w.type) {
    case "horizon": return <HorizonBody w={w} f={f} size={size} />
    case "distribution": return <DistBody w={w} f={f} size={size} />
    case "pareto": return <ParetoBody w={w} f={f} size={size} />
    case "bands": return <BandsBody w={w} f={f} size={size} />
    case "burndown": return <BurndownBody w={w} f={f} size={size} />
    case "rose": return <RoseBody w={w} f={f} size={size} />
    case "hierarchy": return <HierBody w={w} f={f} size={size} />
    case "links": return <LinksBody w={w} f={f} size={size} />
    case "corr": return <CorrBody w={w} f={f} size={size} />
    case "interval": return <IntervalBody w={w} f={f} size={size} />
    case "status": return <StatusBody w={w} f={f} size={size} />
    case "datatable": return <DataTableBody w={w} f={f} size={size} />
    default: return <More4Body w={w} f={f} size={size} />
  }
}
