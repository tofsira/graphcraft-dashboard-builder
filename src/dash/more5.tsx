import { useEffect, useState } from "react"
import { Pause, Play, Trophy } from "lucide-react"
import { aggregate, filtered, fmt, metricLabel, PLANS } from "./data"
import { col } from "./widgets"
import { cc, clamp, flatDim, sum, TRow, useTip } from "./more"
import { box, series, spread, type P } from "./more2"
import { MultiKpiBody } from "./kpi"
import { InsightsBody } from "./insights"

/* ---------- bar / line chart race: press play and the ranking moves through the months ---------- */
function RaceBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const dim = flatDim(w.dim), { months, keys, data } = series(f, dim, w.metric)
  const n = months.length
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const [m0, setM] = useState(n - 1)
  const [play, setPlay] = useState(false)
  const m = Math.min(m0, n - 1)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setM((x) => (x >= n - 1 ? (setPlay(false), x) : x + 1)), reduce ? 1100 : 800)
    return () => clearInterval(t)
  }, [play, n, reduce])
  const { W, H } = box(w, size)
  const ctrlH = 34, gmax = Math.max(...data.flat(), 1)
  const toggle = () => { if (!play && m >= n - 1) setM(0); setPlay((p) => !p) }
  const controls = (
    <div className="flex h-8 items-center gap-2 px-1">
      <button aria-label={play ? "Pause" : "Play"} onClick={toggle} className="grid size-7 shrink-0 place-items-center rounded-md border bg-background transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
        {play ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </button>
      <input type="range" min={0} max={n - 1} value={m} aria-label="Month" onChange={(e) => { setPlay(false); setM(Number(e.target.value)) }} className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--chart-2)]" />
      <span className="w-9 shrink-0 text-right text-xs font-medium tabular-nums">{months[m]}</span>
    </div>
  )
  if (w.variant === "lines") {
    const h = H - ctrlH, ml = 8, mr = size.w >= 300 ? 92 : 56, mt = 8, mb = 6
    const x = (i: number) => ml + (n > 1 ? (i / (n - 1)) * (W - ml - mr) : 0)
    const y = (v: number) => mt + (1 - v / gmax) * (h - mt - mb)
    const ends = spread(keys.map((_, i) => y(data[i][m])), 14, mt, h - mb)
    return (
      <div ref={ref} className="relative flex h-full flex-col" onMouseLeave={hide}>
        <svg width={W} height={h} className="block" role="img" aria-label={`${metricLabel(w.metric)} by ${dim} up to ${months[m]}`}>
          <line x1={ml} x2={W - mr} y1={y(0)} y2={y(0)} stroke="var(--border)" />
          <line x1={x(m)} x2={x(m)} y1={mt} y2={y(0)} stroke="var(--border)" strokeDasharray="3 3" />
          {keys.map((k, i) => (
            <g key={k}>
              <path d={data[i].slice(0, m + 1).map((v, j) => `${j ? "L" : "M"}${x(j)},${y(v)}`).join(" ")} fill="none" stroke={cc(i)} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round"
                onMouseMove={(e) => show(e, <><div className="font-medium">{k}</div><TRow k={months[m]} v={fmt(w.metric, data[i][m])} /></>)} />
              <circle cx={x(m)} cy={y(data[i][m])} r={4} fill={cc(i)} stroke="var(--card)" strokeWidth={2} />
              <text x={x(m) + 9} y={ends[i]} dy="0.33em" className="fill-foreground text-[11px]">{k}{size.w >= 300 ? ` ${fmt(w.metric, data[i][m])}` : ""}</text>
            </g>
          ))}
        </svg>
        {controls}
        {view(W)}
      </div>
    )
  }
  const order = keys.map((_, i) => i).sort((a, b) => data[b][m] - data[a][m])
  const rank = (i: number) => order.indexOf(i)
  const rowH = clamp((H - ctrlH - 6) / keys.length, 22, 38), labW = size.w >= 260 ? 72 : 56, valW = 52
  return (
    <div ref={ref} className="relative flex h-full flex-col" onMouseLeave={hide}>
      <div className="relative min-h-0 flex-1 px-1">
        {keys.map((k, i) => {
          const v = data[i][m]
          return (
            <div key={k} className="absolute left-1 right-1 flex items-center gap-2" style={{ height: rowH, transform: `translateY(${rank(i) * rowH}px)`, transition: reduce ? "none" : "transform .6s cubic-bezier(.16,1,.3,1)" }}
              onMouseMove={(e) => show(e, <><div className="font-medium">{k}</div><TRow k={months[m]} v={fmt(w.metric, v)} /><TRow k="Rank" v={`${rank(i) + 1} of ${keys.length}`} /></>)}>
              <span className="truncate text-xs" style={{ width: labW }}>{k}</span>
              <div className="relative h-[60%] flex-1 overflow-hidden rounded-[4px] bg-muted/50"><div className="h-full rounded-[4px]" style={{ width: `${(v / gmax) * 100}%`, background: cc(i), transition: reduce ? "none" : "width .6s cubic-bezier(.16,1,.3,1)" }} /></div>
              <span className="text-right text-xs font-medium tabular-nums" style={{ width: valW }}>{fmt(w.metric, v)}</span>
            </div>
          )
        })}
      </div>
      {controls}
      {view(W)}
    </div>
  )
}

/* ---------- survey style diverging bars: lower tiers to the left, higher tiers to the right ---------- */
function LikertBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const rows = filtered(f, w.metric), dim = "channel" as const
  const base = aggregate(f, dim, w.metric).map((d) => d.key)
  const shares = base.map((k) => {
    const v = PLANS.map((p) => sum(rows.filter((r) => r[dim] === k && r.plan === p).map((r) => r[w.metric]))), t = sum(v) || 1
    return { k, s: v.map((x) => (x / t) * 100) }
  })
  const list = w.variant === "sorted" ? [...shares].sort((a, b) => b.s[2] + b.s[3] - (a.s[2] + a.s[3])) : shares
  const { W, H } = box(w, size)
  const labW = size.w >= 260 ? 76 : 52, mt = 34, mb = 22
  const dom = Math.max(...list.map((r) => Math.max(r.s[0] + r.s[1], r.s[2] + r.s[3]))) * 1.04
  const track = W - labW - 8, x = (p: number) => labW + ((p + dom) / (2 * dom)) * track
  const band = (H - mt - mb) / list.length, bh = Math.min(band * 0.64, 26)
  const tick = [-dom, -dom / 2, 0, dom / 2, dom]
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block" role="img" aria-label={`Plan mix by channel, lower tiers to the left and higher tiers to the right`}>
        <g className="text-[11px]">
          {PLANS.map((p, i) => <g key={p}><rect x={labW + i * 66} y={4} width={9} height={9} rx={2} fill={col(i + 1)} /><text x={labW + i * 66 + 13} y={12.5} className="fill-muted-foreground">{p}</text></g>)}
          <text x={x(-dom * 0.5)} y={mt - 6} textAnchor="middle" className="fill-muted-foreground">Lower tiers</text>
          <text x={x(dom * 0.5)} y={mt - 6} textAnchor="middle" className="fill-muted-foreground">Higher tiers</text>
        </g>
        {tick.map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={mt} y2={H - mb} stroke={t === 0 ? "var(--foreground)" : "var(--border)"} strokeOpacity={t === 0 ? 0.5 : 1} /><text x={x(t)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[11px]">{Math.abs(Math.round(t))}%</text></g>)}
        {list.map((r, i) => {
          const y = mt + i * band + (band - bh) / 2
          const segs: { p: number; a: number; b: number }[] = [
            { p: 1, a: 0, b: -r.s[1] }, { p: 0, a: -r.s[1], b: -r.s[1] - r.s[0] }, { p: 2, a: 0, b: r.s[2] }, { p: 3, a: r.s[2], b: r.s[2] + r.s[3] },
          ]
          return (
            <g key={r.k} onMouseMove={(e) => show(e, <><div className="font-medium">{r.k}</div>{PLANS.map((p, j) => <TRow key={p} k={p} v={`${r.s[j].toFixed(0)}%`} c={col(j + 1)} />)}</>)}>
              <text x={labW - 8} y={y + bh / 2} dy="0.33em" textAnchor="end" className="fill-foreground text-xs">{r.k}</text>
              {segs.map((s) => { const x0 = Math.min(x(s.a), x(s.b)), wd = Math.abs(x(s.b) - x(s.a)); return <g key={s.p}><rect x={x0 + 0.5} y={y} width={Math.max(wd - 1, 0)} height={bh} rx={2} fill={col(s.p + 1)} />{wd > 26 && <text x={x0 + wd / 2} y={y + bh / 2} dy="0.33em" textAnchor="middle" className="text-[10px] font-medium tabular-nums" fill="var(--background)">{r.s[s.p].toFixed(0)}</text>}</g> })}
            </g>
          )
        })}
      </svg>
      {view(W)}
    </div>
  )
}

/* ---------- tournament bracket: the top items meet head to head, the larger value advances ---------- */
type Entry = { k: string; v: number; seed: number }
function BracketBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const all = [...aggregate(f, w.dim, w.metric)].sort((a, b) => b.value - a.value)
  const N = all.length >= 8 ? 8 : all.length >= 4 ? 4 : 2
  const seeds: Entry[] = all.slice(0, N).map((d, i) => ({ k: d.key, v: d.value, seed: i + 1 }))
  const order = N === 8 ? [1, 8, 4, 5, 3, 6, 2, 7] : N === 4 ? [1, 4, 2, 3] : [1, 2]
  const rounds: Entry[][] = [order.map((s) => seeds[s - 1])]
  while (rounds[rounds.length - 1].length > 1) {
    const prev = rounds[rounds.length - 1], next: Entry[] = []
    for (let i = 0; i < prev.length; i += 2) next.push(prev[i].v >= prev[i + 1].v ? prev[i] : prev[i + 1])
    rounds.push(next)
  }
  const { W, H } = box(w, size)
  const cols = rounds.length, colW = (W - 4) / cols, gap = 14, boxW = colW - gap, rowH = (H - 20) / N
  const ph = Math.min(rowH * 0.88, 24), showVal = w.variant !== "names" && boxW > 96
  const labels = N === 8 ? ["Quarter-finals", "Semi-finals", "Final", "Winner"] : N === 4 ? ["Semi-finals", "Final", "Winner"] : ["Final", "Winner"]
  const cy = (r: number, j: number) => 20 + (j + 0.5) * 2 ** r * rowH
  const cell = (e: Entry, x: number, y: number, win: boolean, final?: boolean) => (
    <g key={e.k + x + y} onMouseMove={(ev) => show(ev, <><div className="font-medium">{e.k}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, e.v)} /><TRow k="Seed" v={`#${e.seed}`} /></>)}>
      <rect x={x} y={y - ph / 2} width={boxW} height={ph} rx={4} fill={win ? "var(--muted)" : "transparent"} stroke="var(--border)" />
      {win && <rect x={x} y={y - ph / 2} width={3} height={ph} rx={1.5} fill={cc(w.color - 1)} />}
      <text x={x + 9} y={y} dy="0.33em" className={`text-[11px] ${win ? "fill-foreground font-medium" : "fill-muted-foreground"}`}>{final ? "" : `${e.seed}  `}{e.k}</text>
      {showVal && <text x={x + boxW - 6} y={y} dy="0.33em" textAnchor="end" className={`text-[11px] tabular-nums ${win ? "fill-foreground" : "fill-muted-foreground"}`}>{fmt(w.metric, e.v)}</text>}
    </g>
  )
  return (
    <div ref={ref} className="relative h-full" onMouseLeave={hide}>
      <svg width={W} height={H} className="block" role="img" aria-label={`Bracket of the top ${N} by ${metricLabel(w.metric)}`}>
        {labels.map((l, r) => <text key={l} x={2 + r * colW} y={11} className="fill-muted-foreground text-[11px]">{l}</text>)}
        {rounds.map((rd, r) => rd.map((e, i) => {
          const x = 2 + r * colW
          if (r === cols - 1) return <g key={e.k}>{cell(e, x, cy(r, 0), true, true)}<g transform={`translate(${x + boxW - 18},${cy(r, 0) - 8})`}><Trophy width={14} height={14} stroke="var(--chart-4)" fill="none" /></g></g>
          const match = Math.floor(i / 2)
          const y = cy(r, i)
          const winner = rounds[r + 1][match]
          const win = winner.k === e.k
          const my = cy(r + 1, match), x2 = 2 + (r + 1) * colW
          const ex = x + boxW, mid = ex + gap / 2
          return (
            <g key={e.k + r}>
              {cell(e, x, y, win)}
              <path d={`M${ex},${y} H${mid} V${my} H${x2}`} fill="none" stroke="var(--muted-foreground)" strokeOpacity={0.5} />
            </g>
          )
        }))}
      </svg>
      {view(W)}
    </div>
  )
}

export function More5Body({ w, f, size }: P) {
  switch (w.type) {
    case "race": return <RaceBody w={w} f={f} size={size} />
    case "likert": return <LikertBody w={w} f={f} size={size} />
    case "bracket": return <BracketBody w={w} f={f} size={size} />
    case "multikpi": return <MultiKpiBody w={w} f={f} size={size} />
    case "insights": return <InsightsBody w={w} f={f} size={size} />
    default: return null
  }
}
