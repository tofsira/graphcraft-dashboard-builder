// Highlights: a few plain sentences about what stands out in the data. Fixed rules, no AI, so each line can be checked against the charts.
import { ArrowDownRight, ArrowUpRight, Crown, Target, Trophy } from "lucide-react"
import { aggregate, dimLabel, fmt, getDataset, goalWord, hasDim, hasTime, metricLabel, targetOf, type DimId, type Filters, type MetricId } from "./data"
import type { Size, Widget } from "./widgets"

export type Insight = { kind: "up" | "down" | "top" | "best" | "target"; text: string; score: number }

const pc = (x: number) => `${Math.abs(x) < 10 ? Math.abs(x).toFixed(1) : Math.round(Math.abs(x))}%`
const change = (a: number, b: number) => (b ? ((a - b) / Math.abs(b)) * 100 : 0)

/** Every rule that has something to say, strongest first. */
export function findInsights(f: Filters, m: MetricId): Insight[] {
  const out: Insight[] = []
  const ml = metricLabel(m), mlow = ml.toLowerCase()
  // a column already called "total" should not read "total total"
  const whole = /^total\b/.test(mlow) ? `the ${mlow}` : `total ${mlow}`
  const grain = getDataset().grain ?? "month"
  const cats = (["channel", "plan"] as DimId[]).filter((d) => hasDim(d))
  const time = hasTime() && getDataset().periods.length >= 2

  // 1. the latest period against the one before, and against the start
  if (time) {
    const s = aggregate(f, "month", m), n = s.length
    if (n >= 2) {
      const last = s[n - 1], prev = s[n - 2], c = change(last.value, prev.value)
      const since = n >= 3 ? change(last.value, s[0].value) : 0
      const tail = n >= 3 && Math.abs(since) >= 5 ? `, and ${since >= 0 ? "up" : "down"} ${pc(since)} since ${s[0].key}` : ""
      out.push({ kind: c >= 0 ? "up" : "down", text: `${ml} was ${fmt(m, last.value)} in ${last.key}, ${c >= 0 ? "up" : "down"} ${pc(c)} on ${prev.key}${tail}.`, score: 90 + Math.min(Math.abs(c), 9) })
    }
    // 2. the best period, when it is not simply the latest one
    if (n >= 4) {
      const bi = s.reduce((b, x, i) => (x.value > s[b].value ? i : b), 0)
      if (bi === n - 1) out.push({ kind: "best", text: `${s[bi].key} was the best ${grain} so far.`, score: 70 })
      else if (change(s[n - 1].value, s[bi].value) < -2) out.push({ kind: "best", text: `The best ${grain} was ${s[bi].key} at ${fmt(m, s[bi].value)}. ${s[n - 1].key} is ${pc(change(s[n - 1].value, s[bi].value))} below it.`, score: 72 })
    }
  }

  for (const [ci, d] of cats.entries()) {
    const rows = aggregate(f, d, m).filter((r) => r.value > 0).sort((a, b) => b.value - a.value)
    const tot = rows.reduce((t, r) => t + r.value, 0)
    if (rows.length < 2 || !tot) continue
    const g = dimLabel(d).toLowerCase()
    // "Other" is a pile of small groups: it counts in the total but is never named a leader
    if (rows[0].key === "Other" || rows[1].key === "Other") rows.sort((a, b) => +(a.key === "Other") - +(b.key === "Other"))
    // 3. who carries the total
    const s1 = (rows[0].value / tot) * 100, s2 = ((rows[0].value + rows[1].value) / tot) * 100
    out.push(rows.length > 3 && s2 >= 60 && s1 < 50
      ? { kind: "top", text: `${rows[0].key} and ${rows[1].key} make ${pc(s2)} of ${whole}.`, score: 80 - ci * 15 }
      : { kind: "top", text: `${rows[0].key} is the biggest ${g}, with ${pc(s1)} of ${whole}.`, score: 80 - ci * 15 })
    // 4. which group moved most in the latest period; tiny groups are left out so a jump from 2 to 5 does not win
    if (time && ci === 0) {
      const ser = new Map<string, number[]>()
      for (const r of rows) ser.set(r.key, aggregate({ ...f, [d === "channel" ? "channels" : "plans"]: [r.key] }, "month", m).map((x) => x.value))
      const moves = rows.filter((r) => r.value / tot >= 0.05).map((r) => { const v = ser.get(r.key)!; return { key: r.key, c: change(v[v.length - 1], v[v.length - 2] ?? v[v.length - 1]) } })
      const up = moves.reduce((b, x) => (x.c > b.c ? x : b), { key: "", c: 0 }), dn = moves.reduce((b, x) => (x.c < b.c ? x : b), { key: "", c: 0 })
      if (up.key && up.c >= 3) out.push({ kind: "up", text: `${up.key} grew fastest in the latest ${grain}: up ${pc(up.c)}.`, score: 75 + Math.min(up.c, 10) / 2 })
      if (dn.key && dn.c <= -3) out.push({ kind: "down", text: `${dn.key} fell most in the latest ${grain}: down ${pc(dn.c)}.`, score: 76 + Math.min(-dn.c, 10) / 2 })
    }
  }

  // 5. against the data's own target
  const tk = targetOf(m)
  if (tk) {
    const word = goalWord(m)
    const all = aggregate(f, "month", m).reduce((t, r) => t + r.value, 0), goal = aggregate(f, "month", tk).reduce((t, r) => t + r.value, 0)
    if (goal) {
      let text = `${ml} is ${pc((all / goal) * 100)} of ${word} overall.`
      const d = cats[0]
      if (d) {
        const gm = new Map(aggregate(f, d, tk).map((r) => [r.key, r.value]))
        const ratios = aggregate(f, d, m).map((r) => ({ key: r.key, r: gm.get(r.key) ? r.value / gm.get(r.key)! : 0 })).filter((x) => x.r > 0)
        const over = ratios.filter((x) => x.r > 1).length
        const lo = ratios.reduce((b, x) => (x.r < b.r ? x : b), ratios[0])
        if (over) text += ` ${over} of ${ratios.length} ${dimLabel(d).toLowerCase()}s are above it.`
        else if (lo) text += ` ${lo.key} is furthest below, at ${pc(lo.r * 100)}.`
      }
      out.push({ kind: "target", text, score: 95 })
    }
  }
  return out.sort((a, b) => b.score - a.score)
}

const ICON = { up: ArrowUpRight, down: ArrowDownRight, top: Crown, best: Trophy, target: Target }
const TONE = { up: "var(--chart-3)", down: "var(--chart-1)", top: "var(--chart-2)", best: "var(--chart-5)", target: "var(--chart-4)" }

export function InsightsBody({ w, f, size }: { w: Widget; f: Filters; size: Size }) {
  const all = findInsights(f, w.metric)
  const room = size.h - (w.showTitle ? 60 : 24)
  const two = size.w >= 720
  const fit = Math.max(1, Math.floor(room / (size.w < 360 ? 58 : 44))) * (two ? 2 : 1)
  if (!all.length) return <div className="grid h-full place-items-center p-4 text-center text-sm text-muted-foreground">Nothing stands out yet. Add dates or a group column to compare.</div>
  return (
    <ul className={`grid h-full content-center gap-x-8 gap-y-2.5 px-3 pb-2 ${two ? "grid-cols-2" : "grid-cols-1"}`}>
      {all.slice(0, fit).map((it) => {
        const I = ICON[it.kind]
        return (
          <li key={it.text} className="flex items-start gap-2.5 text-sm leading-snug">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md" style={{ background: `color-mix(in oklch, ${TONE[it.kind]} 16%, transparent)`, color: TONE[it.kind] }}><I className="size-3.5" /></span>
            <span className="text-foreground">{it.text}</span>
          </li>
        )
      })}
    </ul>
  )
}
