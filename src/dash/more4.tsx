import { aggregate, CHANNELS, dimLabel, filtered, fmt, hasTime, METRICS, metricLabel, nPeriods, PLANS } from "./data"
import { cc, clamp, flatDim, sum, TRow, useTip } from "./more"
import { box, type P } from "./more2"
import { More5Body } from "./more5"

/* ---------- connected scatter: two measures, one point per month, joined in time order ---------- */
function ConnectedBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const xm = (METRICS.find((m) => m.id !== w.metric && m.id !== "revenue") ?? METRICS[0]).id
  const ys = aggregate(f, "month", w.metric), xs = aggregate(f, "month", xm)
  const n = ys.length
  const { W, H } = box(w, size)
  const ml = size.w >= 300 ? 44 : 8, mr = 30, mt = 12, mb = 36
  const x0 = Math.min(...xs.map((d) => d.value)), x1 = Math.max(...xs.map((d) => d.value))
  const y0 = Math.min(...ys.map((d) => d.value)), y1 = Math.max(...ys.map((d) => d.value))
  const X = (v: number) => ml + ((v - x0) / (x1 - x0 || 1)) * (W - ml - mr - 12) + 6
  const Y = (v: number) => mt + (1 - (v - y0) / (y1 - y0 || 1)) * (H - mt - mb - 12) + 6
  const pts = ys.map((d, i) => ({ k: d.key, x: X(xs[i].value), y: Y(d.value), vx: xs[i].value, vy: d.value }))
  const trail = w.variant === "trail"
  const every = size.w < 280 ? 5 : size.w < 420 ? 2 : 1
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block" role="img" aria-label={`${metricLabel(w.metric)} against ${metricLabel(xm)}, one point per month`}>
        {[0, 0.5, 1].map((t) => <g key={t}><line x1={ml} x2={W - mr} y1={Y(y0 + (y1 - y0) * t)} y2={Y(y0 + (y1 - y0) * t)} stroke="var(--border)" />{size.w >= 300 && <text x={ml - 6} y={Y(y0 + (y1 - y0) * t)} dy="0.33em" textAnchor="end" className="fill-muted-foreground text-[11px]">{fmt(w.metric, y0 + (y1 - y0) * t)}</text>}</g>)}
        {[0, 0.5, 1].map((t) => <text key={t} x={X(x0 + (x1 - x0) * t)} y={H - 18} textAnchor={t === 0 ? "start" : t === 1 ? "end" : "middle"} className="fill-muted-foreground text-[11px]">{fmt(xm, x0 + (x1 - x0) * t)}</text>)}
        <text x={ml} y={H - 3} className="fill-muted-foreground text-[11px]">{metricLabel(xm)} to the right, {metricLabel(w.metric)} upward</text>
        {pts.slice(1).map((p, i) => <line key={i} x1={pts[i].x} y1={pts[i].y} x2={p.x} y2={p.y} stroke={cc(w.color - 1)} strokeWidth={trail ? 1 + (i / n) * 3 : 2} strokeOpacity={trail ? 0.25 + (i / n) * 0.7 : 0.7} strokeLinecap="round" />)}
        {pts.map((p, i) => (
          <g key={p.k}>
            <circle cx={p.x} cy={p.y} r={trail ? 2.5 + (i / n) * 4 : i === 0 || i === n - 1 ? 5.5 : 3.5} fill={cc(w.color - 1)} stroke="var(--card)" strokeWidth={2} className="cursor-default"
              onMouseMove={(e) => show(e, <><div className="font-medium">{p.k}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, p.vy)} /><TRow k={metricLabel(xm)} v={fmt(xm, p.vx)} /></>)} />
            {(i % every === 0 || i === n - 1) && <text x={p.x + 8} y={p.y - 7} className={`text-[11px] ${i === 0 || i === n - 1 ? "fill-foreground font-medium" : "fill-muted-foreground"}`}>{p.k}</text>}
          </g>
        ))}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- alluvial: the same total split three ways, ribbons keep their colour ---------- */
function AlluvialBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const rows = filtered(f, w.metric)
  const half = (r: { mi: number }) => (r.mi < nPeriods() / 2 ? "First half" : "Second half")
  const three = w.variant === "alluvial" && hasTime()
  const stages: { name: string; keys: string[]; of: (r: (typeof rows)[number]) => string }[] = three
    ? [{ name: dimLabel("channel"), keys: CHANNELS, of: (r) => r.channel }, { name: dimLabel("plan"), keys: PLANS, of: (r) => r.plan }, { name: "Half", keys: ["First half", "Second half"], of: half }]
    : [{ name: dimLabel("plan"), keys: PLANS, of: (r) => r.plan }, { name: dimLabel("channel"), keys: CHANNELS, of: (r) => r.channel }]
  const { W, H } = box(w, size)
  const nodeW = 10, mt = 18, mb = 6, gap = 6, labelW = size.w >= 360 ? 66 : 0
  const val = (r: (typeof rows)[number]) => r[w.metric]
  const tot = (s: number, k: string) => sum(rows.filter((r) => stages[s].of(r) === k).map(val))
  const grand = sum(rows.map(val)) || 1
  const maxN = Math.max(...stages.map((s) => s.keys.length))
  const k = (H - mt - mb - gap * (maxN - 1)) / grand
  const colX = (s: number) => 4 + ((W - 8 - nodeW - labelW) / (stages.length - 1)) * s
  const y0 = stages.map((st, s) => { let y = mt; return st.keys.map((key) => { const o = y; y += tot(s, key) * k + gap; return o }) })
  const outOff = stages.map((st, s) => st.keys.map((_k, i) => y0[s][i]))
  const inOff = stages.map((st, s) => st.keys.map((_k, i) => y0[s][i]))
  const ribbons: React.ReactNode[] = []
  for (let s = 0; s < stages.length - 1; s++) {
    // order links so ribbons from one node do not cross each other
    stages[s].keys.forEach((a, ai) => stages[s + 1].keys.forEach((b, bi) => {
      const v = sum(rows.filter((r) => stages[s].of(r) === a && stages[s + 1].of(r) === b).map(val))
      if (v <= 0) return
      const h = v * k, sy = outOff[s][ai], ty = inOff[s + 1][bi]
      outOff[s][ai] += h; inOff[s + 1][bi] += h
      const xa = colX(s) + nodeW, xb = colX(s + 1), mx = (xa + xb) / 2
      const colorIdx = three ? (s === 0 ? ai : CHANNELS.indexOf(a) >= 0 ? CHANNELS.indexOf(a) : ai) : ai
      ribbons.push(
        <path key={`${s}-${a}-${b}`} d={`M${xa},${sy} C${mx},${sy} ${mx},${ty} ${xb},${ty} L${xb},${ty + h} C${mx},${ty + h} ${mx},${sy + h} ${xa},${sy + h} Z`}
          fill={cc(three && s === 1 ? PLANS.indexOf(a) + 1 : colorIdx)} fillOpacity={0.38} className="transition-[fill-opacity] duration-150 hover:[fill-opacity:0.75]"
          onMouseMove={(e) => show(e, <><div className="font-medium">{a} to {b}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, v)} /><TRow k="Share" v={`${Math.round((v / grand) * 100)}%`} /></>)} />,
      )
    }))
  }
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block" role="img" aria-label={`${stages.map((s) => s.name).join(" to ")} flow of ${metricLabel(w.metric)}`}>
        {ribbons}
        {stages.map((st, s) => (
          <g key={st.name}>
            <text x={colX(s)} y={10} className="fill-muted-foreground text-[11px]">{st.name}</text>
            {st.keys.map((key, i) => {
              const t = tot(s, key), h = Math.max(t * k, 2), last = s === stages.length - 1
              return (
                <g key={key}>
                  <rect x={colX(s)} y={y0[s][i]} width={nodeW} height={h} rx={2} fill={s === 0 ? cc(i) : "var(--foreground)"} fillOpacity={s === 0 ? 1 : 0.7}
                    onMouseMove={(e) => show(e, <><div className="font-medium">{key}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, t)} /><TRow k="Share" v={`${Math.round((t / grand) * 100)}%`} /></>)} />
                  {h >= 12 && labelW > 0 && <text x={last ? colX(s) - 5 : colX(s) + nodeW + 5} y={y0[s][i] + h / 2} dy="0.33em" textAnchor={last ? "end" : "start"} className="fill-foreground text-[11px]">{key}</text>}
                </g>
              )
            })}
          </g>
        ))}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- pictogram: one icon is a fixed amount, the last icon may be part-filled ---------- */
const niceUnit = (x: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(x, 1))), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p }
function PictoBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const dim = flatDim(w.dim), data = aggregate(f, dim, w.metric)
  const { W, H } = box(w, size)
  const ml = size.w >= 260 ? 70 : 0, mv = size.w >= 260 ? 52 : 0
  const legendH = 20
  const n = Math.min(data.length, Math.max(2, Math.floor((H - legendH) / 24)))
  const rowH = (H - legendH) / n
  const mx = Math.max(...data.slice(0, n).map((d) => d.value), 1)
  const availW = Math.max(W - ml - mv - 4, 40)
  const target = Math.max(4, Math.floor(availW / Math.max(Math.min(rowH - 4, 22), 12)))
  const unit = niceUnit(mx / target)
  const maxIcons = Math.ceil(mx / unit)
  const s = clamp(Math.min((rowH - 4) , availW / maxIcons), 10, 28)
  const people = w.variant === "people"
  const uid = (k: string, i: number) => `pg${w.id}${k}${i}`.replace(/\s/g, "")
  const Icon = ({ x, y, frac, color, id }: { x: number; y: number; frac: number; color: string; id: string }) => (
    <g>
      <defs>{frac < 1 && <clipPath id={id}><rect x={x} y={y} width={s * frac} height={s} /></clipPath>}</defs>
      {[0, 1].map((layer) => (
        <g key={layer} clipPath={layer === 1 && frac < 1 ? `url(#${id})` : undefined} opacity={layer === 0 ? (frac < 1 ? 0.18 : 0) : 1}>
          {people ? <><circle cx={x + s / 2} cy={y + s * 0.24} r={s * 0.2} fill={color} /><path d={`M${x + s * 0.18},${y + s} v${-s * 0.34} a${s * 0.32},${s * 0.3} 0 0 1 ${s * 0.64},0 v${s * 0.34} z`} fill={color} /></>
            : <rect x={x + 1} y={y + 1} width={s - 2} height={s - 2} rx={s * 0.22} fill={color} />}
        </g>
      ))}
    </g>
  )
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block" role="img" aria-label={`${metricLabel(w.metric)} by ${dim}, one icon is ${fmt(w.metric, unit)}`}>
        {data.slice(0, n).map((d, r) => {
          const full = Math.floor(d.value / unit), part = d.value / unit - full, y = r * rowH + (rowH - s) / 2
          return (
            <g key={d.key} onMouseMove={(e) => show(e, <><div className="font-medium">{d.key}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, d.value)} /><TRow k="Icons" v={(d.value / unit).toFixed(1)} /></>)}>
              <rect x={0} y={r * rowH} width={W} height={rowH} fill="transparent" />
              {ml > 0 && <text x={0} y={y + s / 2} dy="0.33em" className="fill-foreground text-xs">{d.key}</text>}
              {Array.from({ length: full }, (_, i) => <Icon key={i} x={ml + i * (s + 2)} y={y} frac={1} color={cc(r)} id={uid(d.key, i)} />)}
              {part > 0.05 && <Icon x={ml + full * (s + 2)} y={y} frac={part} color={cc(r)} id={uid(d.key, full)} />}
              {mv > 0 && <text x={W - 2} y={y + s / 2} dy="0.33em" textAnchor="end" className="fill-foreground text-xs font-medium tabular-nums">{fmt(w.metric, d.value)}</text>}
            </g>
          )
        })}
        <text x={ml} y={H - 4} className="fill-muted-foreground text-[11px]">One icon is {fmt(w.metric, unit)}</text>
      </svg>
      {view(W)}
    </div>
  )
}

export function More4Body({ w, f, size }: P) {
  switch (w.type) {
    case "connected": return <ConnectedBody w={w} f={f} size={size} />
    case "alluvial": return <AlluvialBody w={w} f={f} size={size} />
    case "pictogram": return <PictoBody w={w} f={f} size={size} />
    default: return <More5Body w={w} f={f} size={size} />
  }
}
