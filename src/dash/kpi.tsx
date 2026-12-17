import { Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, DollarSign, UserPlus, Users, XCircle } from "lucide-react"
import { Area, AreaChart } from "recharts"
import { ChartContainer } from "@/components/ui/chart"
import { aggregate, filtered, fmt, getDataset, METRICS, metricLabel, metricUnit, PLANS, goalWord, targetOf, type Filters, type MetricId } from "./data"
import { anim, col, valueConfig, type Size, type Widget } from "./widgets"
import { cc, sum, TRow, useTip } from "./more"

type P = { w: Widget; f: Filters; size: Size }
const UP = "var(--chart-3)", DOWN = "var(--chart-1)", MID = "var(--chart-4)"
const ICON: Record<MetricId, typeof Users> = { users: Users, sessions: Activity, revenue: DollarSign, signups: UserPlus }
/** The sample counts in months; other data in its own step (day, week, quarter). */
export const perWord = (s: string) => s.replace(/month/g, getDataset().grain ?? "month")
export const CMP: { id: string; label: string; short: string }[] = [
  { id: "prev", label: "Previous month", short: "vs last month" },
  { id: "avg", label: "3-month average", short: "vs 3-month average" },
  { id: "best", label: "Best month", short: "vs best month" },
  { id: "first", label: "Start of period", short: "vs start of period" },
]
export const GOAL_STEPS = [5, 8, 10, 15, 20, 30]

const mean = (a: number[]) => sum(a) / Math.max(a.length, 1)
const num = (w: Widget, m: MetricId, v: number) => (w.full ? `${metricUnit(m) === "currency" ? "$" : ""}${Math.round(v).toLocaleString("en-US")}` : fmt(m, v))

function calc(w: Widget, f: Filters) {
  const s = aggregate(f, "month", w.metric), vals = s.map((x) => x.value), n = vals.length
  const last = vals[n - 1], prev = vals[n - 2] ?? last, hist = vals.slice(0, -1)
  const base = w.cmp === "avg" ? mean(hist.slice(-3)) : w.cmp === "best" ? Math.max(...hist) : w.cmp === "first" ? vals[0] : prev
  const chg = base ? ((last - base) / base) * 100 : 0
  // the data's own target for the latest period wins over the set percentage
  const tk = targetOf(w.metric), tv = tk ? aggregate(f, "month", tk).map((x) => x.value) : []
  const goal = tv.length && tv[tv.length - 1] > 0 ? tv[tv.length - 1] : Math.max(...vals) * (1 + (w.goalPct ?? 8) / 100)
  const cmp = perWord((CMP.find((c) => c.id === (w.cmp ?? "prev")) ?? CMP[0]).short)
  // the date filter changes how much history is drawn, not which period the big number is, so the card names it
  const short = cmp, label = n ? `${s[n - 1].key}, ${cmp}` : cmp
  return { s, vals, n, last, base, chg, up: chg >= 0, goal, prog: last / goal, short, label }
}

function Chip({ chg, size, label, solid }: { chg: number; size: Size; label?: string; solid?: boolean }) {
  const up = chg >= 0
  // no dates means nothing to compare against
  if (!getDataset().hasTime) return null
  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium tabular-nums" style={{ color: solid ? "inherit" : up ? UP : DOWN, background: solid ? "rgb(255 255 255 / 0.2)" : `color-mix(in oklch, ${up ? UP : DOWN} 14%, transparent)` }}>
        {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{Math.abs(chg).toFixed(1)}%
      </span>
      {size.w >= 150 && label && <span className={solid ? "opacity-80" : ""}>{label}</span>}
    </div>
  )
}
const Big = ({ children, size, className = "" }: { children: React.ReactNode; size: Size; className?: string }) => (
  <div className={`font-semibold tracking-tight tabular-nums ${size.h < 100 ? "text-2xl" : size.w < 190 ? "text-3xl" : "text-4xl"} ${className}`}>{children}</div>
)

function Spark({ w, c, h = 40 }: { w: Widget; c: ReturnType<typeof calc>; h?: number }) {
  return (
    <ChartContainer config={valueConfig(w)} className="aspect-auto w-full flex-none" style={{ height: h }}>
      <AreaChart data={c.s} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}>
        <defs><linearGradient id={`k${w.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--color-value)" stopOpacity={0.4} /><stop offset="1" stopColor="var(--color-value)" stopOpacity={0} /></linearGradient></defs>
        <Area {...anim} dataKey="value" type="monotone" stroke="var(--color-value)" strokeWidth={1.75} fill={`url(#k${w.id})`} />
      </AreaChart>
    </ChartContainer>
  )
}

export function KpiBody2({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const c = calc(w, f), v = w.variant
  const tall = size.h >= 130, mid = size.h >= 100, wide = size.w >= 220
  const Ic = ICON[w.metric] ?? (metricUnit(w.metric) === "currency" ? DollarSign : Activity)
  const title = <div className={`text-xs text-muted-foreground ${w.showTitle ? "hidden" : ""}`}>{w.title}</div>
  const shell = (children: React.ReactNode) => <div ref={ref} className="relative flex h-full flex-col justify-center px-2" onMouseLeave={hide}>{title}{children}{view(size.w)}</div>
  const pctGoal = Math.round(c.prog * 100)
  const st = c.prog >= 1 ? 0 : c.prog >= 0.9 ? 1 : 2
  const STAT = [{ l: "On track", I: CheckCircle2, k: UP }, { l: "At risk", I: AlertTriangle, k: MID }, { l: "Behind", I: XCircle, k: DOWN }][st]

  if (v === "accent") {
    return (
      <div ref={ref} className="relative h-full p-1" onMouseLeave={hide}>
        <div className="flex h-full flex-col justify-between overflow-hidden rounded-xl p-3" style={{ background: col(w.color), color: "var(--background)" }}>
          <div>{!w.showTitle && <div className="text-xs opacity-80">{w.title}</div>}<Big size={size}>{num(w, w.metric, c.last)}</Big>{mid && <div className="mt-1"><Chip chg={c.chg} size={size} label={c.label} solid /></div>}</div>
          {tall && (
            <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-full overflow-visible">
              <path d={c.vals.map((x, i) => `${i ? "L" : "M"}${(i / (c.n - 1)) * 100},${28 - ((x - Math.min(...c.vals)) / (Math.max(...c.vals) - Math.min(...c.vals) || 1)) * 24}`).join(" ")} fill="none" stroke="currentColor" strokeOpacity={0.9} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
      </div>
    )
  }

  if (v === "icon") {
    return shell(
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in oklch, ${col(w.color)} 16%, transparent)`, color: col(w.color) }}><Ic className="size-5" /></span>
        <div className="min-w-0"><Big size={size} className="!text-3xl">{num(w, w.metric, c.last)}</Big>{mid && <Chip chg={c.chg} size={size} label={c.label} />}</div>
      </div>,
    )
  }

  if (v === "delta") {
    const diff = c.last - c.base
    return shell(
      <>
        <Big size={size}>{num(w, w.metric, c.last)}</Big>
        {mid && (
          <div className="mt-2 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-sm font-semibold tabular-nums" style={{ color: c.up ? UP : DOWN, background: `color-mix(in oklch, ${c.up ? UP : DOWN} 14%, transparent)` }}>{c.up ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}{Math.abs(c.chg).toFixed(1)}%</span>
            <span className="text-xs text-muted-foreground tabular-nums">{diff >= 0 ? "+" : "-"}{num(w, w.metric, Math.abs(diff))}</span>
          </div>
        )}
        {tall && <div className="mt-1.5 text-xs text-muted-foreground">Was {num(w, w.metric, c.base)}, {c.short.replace("vs ", "")}</div>}
      </>,
    )
  }

  if (v === "compare") {
    const mx = Math.max(c.last, c.base, 1)
    return shell(
      <div className="flex flex-col gap-2">
        {[{ k: perWord("This month"), val: c.last, on: true }, { k: c.short.replace("vs ", ""), val: c.base, on: false }].map((r) => (
          <div key={r.k}>
            <div className="mb-1 flex items-baseline justify-between text-xs"><span className="truncate text-muted-foreground">{r.k}</span><span className={`tabular-nums ${r.on ? "text-base font-semibold" : "font-medium"}`}>{num(w, w.metric, r.val)}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${(r.val / mx) * 100}%`, background: r.on ? col(w.color) : "var(--muted-foreground)", opacity: r.on ? 1 : 0.5, transition: "width .5s cubic-bezier(.16,1,.3,1)" }} /></div>
          </div>
        ))}
        {size.h >= 120 && <Chip chg={c.chg} size={size} />}
      </div>,
    )
  }

  if (v === "bars") {
    const mx = Math.max(...c.vals, 1)
    return shell(
      <>
        <Big size={size}>{num(w, w.metric, c.last)}</Big>
        {mid && <Chip chg={c.chg} size={size} label={c.label} />}
        {tall && (
          <div className="mt-2 flex h-10 items-end gap-[3px]">
            {c.vals.map((x, i) => <div key={i} className="flex-1 rounded-[2px]" style={{ height: `${Math.max(6, (x / mx) * 100)}%`, background: col(w.color), opacity: i === c.n - 1 ? 1 : 0.35 }} onMouseMove={(e) => show(e, <><div className="font-medium">{c.s[i].key}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, x)} /></>)} />)}
          </div>
        )}
      </>,
    )
  }

  if (v === "heat") {
    return shell(
      <>
        <Big size={size}>{num(w, w.metric, c.last)}</Big>
        {mid && <Chip chg={c.chg} size={size} label={c.label} />}
        {tall && (
          <>
            <div className="mt-2 flex gap-[3px]">
              {c.vals.map((x, i) => { const p = i ? ((x - c.vals[i - 1]) / c.vals[i - 1]) * 100 : 0, k = Math.min(1, Math.abs(p) / 8); return <div key={i} className="h-5 flex-1 rounded-[3px]" style={{ background: i === 0 ? "var(--muted)" : `color-mix(in oklch, ${p >= 0 ? UP : DOWN} ${Math.round(30 + k * 60)}%, var(--muted))` }} onMouseMove={(e) => show(e, <><div className="font-medium">{c.s[i].key}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, x)} />{i > 0 && <TRow k="Change" v={`${p >= 0 ? "+" : ""}${p.toFixed(1)}%`} />}</>)} /> })}
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-muted-foreground"><span>{c.s[0].key}</span><span>{c.s[c.n - 1].key}</span></div>
          </>
        )}
      </>,
    )
  }

  if (v === "ring" || v === "gauge") {
    const R = 28, C = 2 * Math.PI * R, G = Math.PI * 46
    return shell(
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0"><Big size={size}>{num(w, w.metric, c.last)}</Big>{mid && <Chip chg={c.chg} size={size} label={c.label} />}</div>
        {size.w >= 170 && (v === "ring" ? (
          <svg viewBox="0 0 72 72" className="size-16 shrink-0"><circle cx="36" cy="36" r={R} fill="none" stroke="var(--muted)" strokeWidth="7" /><circle cx="36" cy="36" r={R} fill="none" stroke={col(w.color)} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${Math.min(c.prog, 1) * C} ${C}`} transform="rotate(-90 36 36)" /><text x="36" y="36" dy="0.34em" textAnchor="middle" className="fill-foreground text-[13px] font-semibold">{pctGoal}%</text></svg>
        ) : (
          <svg viewBox="0 0 100 58" className="w-20 shrink-0"><path d="M4,52 A46,46 0 0 1 96,52" fill="none" stroke="var(--muted)" strokeWidth="9" strokeLinecap="round" /><path d="M4,52 A46,46 0 0 1 96,52" fill="none" stroke={col(w.color)} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${Math.min(c.prog, 1) * G} ${G}`} /><text x="50" y="50" textAnchor="middle" className="fill-foreground text-[15px] font-semibold">{pctGoal}%</text></svg>
        ))}
      </div>,
    )
  }

  if (v === "range") {
    const lo = Math.min(...c.vals), hi = Math.max(...c.vals), av = mean(c.vals), pos = (x: number) => ((x - lo) / (hi - lo || 1)) * 100
    return shell(
      <>
        <Big size={size}>{num(w, w.metric, c.last)}</Big>
        {mid && <Chip chg={c.chg} size={size} label={c.label} />}
        {tall && (
          <div className="mt-3">
            <div className="relative h-2 rounded-full bg-muted"><div className="absolute inset-y-0 w-0.5 bg-foreground/40" style={{ left: `${pos(av)}%` }} /><div className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card" style={{ left: `${pos(c.last)}%`, background: col(w.color) }} /></div>
            <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-muted-foreground"><span>Low {fmt(w.metric, lo)}</span><span>Avg {fmt(w.metric, av)}</span><span>High {fmt(w.metric, hi)}</span></div>
          </div>
        )}
      </>,
    )
  }

  if (v === "plans") {
    const key = c.s[c.n - 1].key, rows = filtered(f, w.metric).filter((r) => r.month === key)
    const parts = PLANS.map((p) => sum(rows.filter((r) => r.plan === p).map((r) => r[w.metric]))), tot = sum(parts) || 1
    return shell(
      <>
        <Big size={size}>{num(w, w.metric, c.last)}</Big>
        {mid && <Chip chg={c.chg} size={size} label={c.label} />}
        {mid && <div className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full">{parts.map((x, i) => <div key={i} style={{ flex: x, background: col(i + 1) }} onMouseMove={(e) => show(e, <><div className="font-medium">{PLANS[i]}</div><TRow k={metricLabel(w.metric)} v={fmt(w.metric, x)} /><TRow k="Share" v={`${Math.round((x / tot) * 100)}%`} /></>)} />)}</div>}
        {tall && <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">{PLANS.map((p, i) => <span key={p} className="flex items-center gap-1"><i className="size-2 rounded-full" style={{ background: col(i + 1) }} />{p}<span className="ml-auto tabular-nums text-foreground">{Math.round((parts[i] / tot) * 100)}%</span></span>)}</div>}
      </>,
    )
  }

  if (v === "multi") {
    const others = METRICS.filter((m) => m.id !== w.metric).slice(0, wide ? 3 : 2)
    return shell(
      <>
        <Big size={size}>{num(w, w.metric, c.last)}</Big>
        {mid && <Chip chg={c.chg} size={size} label={c.label} />}
        {size.h >= 170 && (
          <div className="mt-2.5 grid gap-2 border-t pt-2" style={{ gridTemplateColumns: `repeat(${others.length}, minmax(0,1fr))` }}>
            {others.map((m) => { const s = aggregate(f, "month", m.id), a = s[s.length - 1].value, b = s[s.length - 2]?.value ?? a, p = b ? ((a - b) / b) * 100 : 0; return (
              <div key={m.id} className="min-w-0"><div className="truncate text-[11px] text-muted-foreground">{m.label}</div><div className="text-sm font-semibold tabular-nums">{fmt(m.id, a)}</div><div className="text-[11px] tabular-nums" style={{ color: p >= 0 ? UP : DOWN }}>{p >= 0 ? "+" : ""}{p.toFixed(1)}%</div></div>) })}
          </div>
        )}
      </>,
    )
  }

  if (v === "ranked") {
    const top = aggregate(f, "channel", w.metric).slice(0, size.h >= 190 ? 4 : 3), mx = Math.max(...top.map((d) => d.value), 1)
    return shell(
      <>
        <Big size={size} className="!text-3xl">{num(w, w.metric, c.last)}</Big>
        {tall && <div className="mt-2 flex flex-col gap-1.5">{top.map((d, i) => <div key={d.key} className="flex items-center gap-2 text-xs"><span className="w-14 shrink-0 truncate text-muted-foreground">{d.key}</span><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${(d.value / mx) * 100}%`, background: cc(i) }} /></div><span className="w-12 shrink-0 text-right tabular-nums">{fmt(w.metric, d.value)}</span></div>)}</div>}
      </>,
    )
  }

  if (v === "status") {
    return shell(
      <>
        <div className="flex items-center justify-between gap-2"><Big size={size}>{num(w, w.metric, c.last)}</Big><span className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs" style={{ color: STAT.k }}><STAT.I className="size-3.5" /><span className="text-foreground">{STAT.l}</span></span></div>
        {mid && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.min(pctGoal, 100)}%`, background: STAT.k, transition: "width .5s cubic-bezier(.16,1,.3,1)" }} /></div>}
        {mid && <div className="mt-1.5 text-xs text-muted-foreground tabular-nums">{pctGoal}% of {num(w, w.metric, c.goal)} {goalWord(w.metric)}</div>}
        {tall && <Chip chg={c.chg} size={size} label={c.label} />}
      </>,
    )
  }

  if (v === "forecast") {
    const gr = mean(c.vals.slice(-4).map((x, i, a) => (i ? (x - a[i - 1]) / a[i - 1] : 0)).slice(1)), proj = c.last * (1 + gr)
    const all = [...c.vals, proj], lo = Math.min(...all), hi = Math.max(...all), X = (i: number) => (i / (all.length - 1)) * 100, Y = (x: number) => 28 - ((x - lo) / (hi - lo || 1)) * 24
    return shell(
      <>
        <Big size={size}>{num(w, w.metric, c.last)}</Big>
        {mid && <Chip chg={c.chg} size={size} label={c.label} />}
        {tall && (
          <>
            <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="mt-1.5 h-9 w-full overflow-visible">
              <path d={c.vals.map((x, i) => `${i ? "L" : "M"}${X(i)},${Y(x)}`).join(" ")} fill="none" stroke={col(w.color)} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
              <path d={`M${X(c.n - 1)},${Y(c.last)} L${X(c.n)},${Y(proj)}`} fill="none" stroke={col(w.color)} strokeWidth={2} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="text-xs text-muted-foreground">Next month on this pace: <span className="font-medium tabular-nums text-foreground">{num(w, w.metric, proj)}</span></div>
          </>
        )}
      </>,
    )
  }

  if (v === "goal") {
    return shell(
      <>
        <Big size={size}>{num(w, w.metric, c.last)}</Big>
        {mid && <Chip chg={c.chg} size={size} label={c.label} />}
        {tall && (
          <div className="mt-2">
            <div className="relative h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.min(pctGoal, 100)}%`, background: col(w.color), transition: "width .5s cubic-bezier(.16,1,.3,1)" }} />{[25, 50, 75].map((t) => <i key={t} className="absolute inset-y-0 w-px bg-card" style={{ left: `${t}%` }} />)}</div>
            <div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted-foreground"><span>{pctGoal}% of {goalWord(w.metric)}</span><span>{num(w, w.metric, c.goal)}</span></div>
          </div>
        )}
      </>,
    )
  }

  return shell(
    <>
      <Big size={size}>{num(w, w.metric, c.last)}</Big>
      {mid && <Chip chg={c.chg} size={size} label={c.label} />}
      {v === "spark" && tall && <div className="mt-1"><Spark w={w} c={c} h={Math.max(40, Math.min(size.h - 130, 140))} /></div>}
    </>,
  )
}

/* ---------- several numbers in one card ---------- */
const sparkPath = (v: number[], W: number, H: number) => {
  const lo = Math.min(...v), hi = Math.max(...v)
  return v.map((x, i) => `${i ? "L" : "M"}${(i / Math.max(v.length - 1, 1)) * W},${H - 2 - ((x - lo) / (hi - lo || 1)) * (H - 4)}`).join(" ")
}
export function MultiKpiBody({ w, f, size }: P) {
  const { ref, show, hide, view } = useTip()
  const items = METRICS.map((m, i) => ({ m, i, c: calc({ ...w, metric: m.id }, f) }))
  const v = w.variant
  const cols = size.w >= 560 ? 4 : size.w >= 250 ? 2 : 1
  const ih = size.h - (w.showTitle ? 52 : 14)
  const fitN = (rowMin: number) => Math.max(1, Math.min(4, Math.floor(ih / rowMin)))
  const tip = (e: React.MouseEvent, it: (typeof items)[number]) => show(e, <><div className="font-medium">{it.m.label}</div><TRow k={perWord("This month")} v={num(w, it.m.id, it.c.last)} /><TRow k={it.c.short.replace("vs ", "")} v={num(w, it.m.id, it.c.base)} /><TRow k="Change" v={`${it.c.chg >= 0 ? "+" : ""}${it.c.chg.toFixed(1)}%`} /></>)
  const chg = (c: ReturnType<typeof calc>) => <span className="inline-flex items-center gap-0.5 text-xs font-medium tabular-nums" style={{ color: c.up ? UP : DOWN }}>{c.up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{Math.abs(c.chg).toFixed(1)}%</span>
  const wrap = (children: React.ReactNode, cls = "") => <div ref={ref} className={`relative h-full ${cls}`} onMouseLeave={hide}>{children}{view(size.w)}</div>

  if (v === "strip") {
    return wrap(
      <div className="flex h-full items-center gap-5 overflow-hidden px-3">
        {items.slice(0, size.w >= 360 ? 4 : size.w >= 240 ? 3 : 2).map((it, k) => (
          <div key={it.m.id} className={`flex min-w-0 items-baseline gap-2 ${k ? "border-l pl-5" : ""}`} onMouseMove={(e) => tip(e, it)}>
            <span className="truncate text-xs text-muted-foreground">{it.m.label}</span>
            <span className="text-lg font-semibold tabular-nums">{num(w, it.m.id, it.c.last)}</span>
            {chg(it.c)}
          </div>
        ))}
      </div>,
    )
  }
  if (v === "grid") {
    const gc = size.w >= 420 ? 2 : 1, cap = Math.max(1, Math.min(4, gc * Math.floor(ih / 52))), rowsN = Math.ceil(cap / gc), cellH = Math.max((ih - 12) / rowsN, 44)
    return wrap(
      <div className="grid h-full gap-2 p-1" style={{ gridTemplateColumns: `repeat(${gc}, minmax(0,1fr))`, gridAutoRows: cellH }}>
        {items.slice(0, cap).map((it) => (
          <div key={it.m.id} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border bg-muted/30 px-3" onMouseMove={(e) => tip(e, it)}>
            <div className="min-w-0"><div className="truncate text-xs text-muted-foreground">{it.m.label}</div><div className={`font-semibold tabular-nums ${cellH >= 64 ? "text-2xl" : "text-lg"}`}>{num(w, it.m.id, it.c.last)}</div>{cellH >= 64 && chg(it.c)}</div>
            {size.w >= 260 && <svg viewBox="0 0 60 28" className="h-8 w-16 shrink-0 overflow-visible"><path d={sparkPath(it.c.vals, 60, 28)} fill="none" stroke={it.c.up ? UP : DOWN} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>}
          </div>
        ))}
      </div>,
    )
  }
  if (v === "list") {
    const nL = fitN(30), rh = Math.max(ih / nL - 2, 28)
    return wrap(
      <div className="flex h-full flex-col justify-center px-3">
        {items.slice(0, nL).map((it, k) => (
          <div key={it.m.id} className={`flex items-center gap-3 ${k ? "border-t" : ""}`} style={{ height: rh }} onMouseMove={(e) => tip(e, it)}>
            <span className="w-24 shrink-0 truncate text-xs text-muted-foreground">{it.m.label}</span>
            <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="h-6 min-w-0 flex-1 overflow-visible"><path d={sparkPath(it.c.vals, 100, 24)} fill="none" stroke={cc(it.i)} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>
            <span className="w-16 shrink-0 text-right text-sm font-semibold tabular-nums">{num(w, it.m.id, it.c.last)}</span>
            <span className="w-14 shrink-0 text-right">{chg(it.c)}</span>
          </div>
        ))}
      </div>,
    )
  }
  if (v === "goals") {
    return wrap(
      <div className="flex h-full flex-col justify-center gap-3 overflow-hidden px-3">
        {items.slice(0, fitN(44)).map((it) => {
          const p = Math.min(it.c.prog, 1), st = it.c.prog >= 1 ? UP : it.c.prog >= 0.9 ? MID : DOWN, lab = it.c.prog >= 1 ? "On track" : it.c.prog >= 0.9 ? "At risk" : "Behind"
          return (
            <div key={it.m.id} onMouseMove={(e) => tip(e, it)}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-xs"><span className="truncate text-muted-foreground">{it.m.label}</span><span className="tabular-nums"><span className="font-semibold">{num(w, it.m.id, it.c.last)}</span><span className="text-muted-foreground"> of {num(w, it.m.id, it.c.goal)}</span></span></div>
              <div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${p * 100}%`, background: st, transition: "width .5s cubic-bezier(.16,1,.3,1)" }} /></div>{size.w >= 240 && <span className="w-16 shrink-0 text-right text-[11px]" style={{ color: st }}>{lab}</span>}</div>
            </div>
          )
        })}
      </div>,
    )
  }
  if (v === "variance") {
    const mx = Math.max(...items.map((it) => Math.abs(it.c.chg)), 1)
    return wrap(
      <div className="flex h-full flex-col justify-center gap-3 overflow-hidden px-3">
        {items.slice(0, fitN(28)).map((it) => (
          <div key={it.m.id} className="grid items-center gap-2" style={{ gridTemplateColumns: "84px 1fr 56px" }} onMouseMove={(e) => tip(e, it)}>
            <span className="truncate text-xs text-muted-foreground">{it.m.label}</span>
            <div className="relative h-3"><i className="absolute inset-y-0 left-1/2 w-px bg-border" /><div className="absolute top-0.5 h-2 rounded-[3px]" style={{ background: it.c.up ? UP : DOWN, width: `${(Math.abs(it.c.chg) / mx) * 50}%`, left: it.c.up ? "50%" : undefined, right: it.c.up ? undefined : "50%" }} /></div>
            <span className="text-right">{chg(it.c)}</span>
          </div>
        ))}
        {size.h >= 150 && <div className="text-[11px] text-muted-foreground">{items[0].c.short}. Bars to the right grew, bars to the left fell.</div>}
      </div>,
    )
  }
  return wrap(
    <div className="grid h-full items-center gap-0 overflow-hidden px-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
      {items.slice(0, Math.min(4, cols * Math.max(1, Math.floor(ih / 66)))).map((it, k) => (
        <div key={it.m.id} className={`min-w-0 px-3 py-1 ${k % cols ? "border-l" : ""} ${k >= cols ? "border-t" : ""}`} onMouseMove={(e) => tip(e, it)}>
          <div className="truncate text-xs text-muted-foreground">{it.m.label}</div>
          <div className="text-2xl font-semibold tracking-tight tabular-nums">{num(w, it.m.id, it.c.last)}</div>
          {size.h >= 100 && getDataset().hasTime && <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{chg(it.c)}{size.w >= 150 * cols && <span className="truncate">{it.c.short}</span>}</div>}
        </div>
      ))}
    </div>,
  )
}
