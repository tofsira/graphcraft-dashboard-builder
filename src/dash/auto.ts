// A first dashboard from the shape of the data. Plain rules, no AI: each rule says what it saw and what it made.
import type { LayoutItem } from "react-grid-layout"
import { metricRank, type Dataset } from "./dataset"
import type { WType, Widget } from "./widgets"

type Mk = (type: WType, over?: Partial<Widget>) => Widget
type Item = (id: string, type: WType, x: number, y: number, w?: number, h?: number) => LayoutItem
export type Auto = { widgets: Widget[]; layout: LayoutItem[]; title: string; why: string[]; only?: string }

export function autoDashboard(ds: Dataset, mk: Mk, item: Item, titleOf: (w: Widget) => string): Auto {
  const widgets: Widget[] = [], layout: LayoutItem[] = [], why: string[] = []
  const put = (t: WType, o: Partial<Widget>, x: number, y: number, w: number, h: number) => {
    const wd = mk(t, { ...o, title: "" }); wd.title = o.title || titleOf(wd)
    widgets.push(wd); layout.push(item(wd.id, t, x, y, w, h))
  }
  // money first, then sales before profit before counts: usually what people care about most
  const metrics = [...ds.metrics].sort((a, b) => +(a.unit !== "currency") - +(b.unit !== "currency") || metricRank(a.label) - metricRank(b.label))
  const m0 = metrics[0]?.id
  const time = ds.hasTime && ds.periods.length >= 3
  const cat1 = ds.dims.find((d) => d.id === "channel") && ds.cat1.length >= 2 ? ds.cat1 : null
  const cat2 = ds.dims.find((d) => d.id === "plan") && ds.cat2.length >= 2 ? ds.cat2 : null
  const title = ds.name.replace(/^Sample data: /, "") + " dashboard"
  if (ds.overview) {
    ds.overview.forEach((o, i) => put("bar", { metric: o.metric, dim: "channel", variant: "horizontal", sort: o.ordered ? undefined : "high", labels: true, color: (i % 4) + 1, title: o.title }, (i % 2) * 6, Math.floor(i / 2) * 8, i === ds.overview!.length - 1 && i % 2 === 0 ? 12 : 6, 8))
    why.push("One chart from each table. Add more from any of them with Add widget.")
    return { widgets, layout, title: ds.name, why }
  }
  // printed figures (averages, shares): show them as they are. A total of them would be nonsense.
  if (ds.published) {
    const n = Math.min(4, ds.metrics.length)
    ds.metrics.slice(0, n).forEach((m, i) => put("bar", { metric: m.id, dim: "channel", variant: "horizontal", sort: ds.shares ? undefined : "high", labels: true, color: (i % 4) + 1 }, (i % 2) * 6, Math.floor(i / 2) * 8, i === n - 1 && n % 2 ? 12 : 6, 8))
    put("table", { metric: ds.metrics[0].id, dim: "channel", variant: "bars" }, 0, Math.ceil(n / 2) * 8, 12, 10)
    why.push("These are published figures, so they are shown as printed and not added up.")
    // shares only make sense within one group, so start on the first
    return { widgets, layout, title: ds.name, why, only: ds.shares ? ds.cat2[0] : undefined }
  }
  if (!m0) return { widgets, layout, title, why: ["No number columns were found, so there is nothing to chart yet. Mark at least one column as a number."] }

  let y = 0
  // 1. headline numbers
  const k = Math.min(4, metrics.length), kw = 12 / k
  metrics.slice(0, k).forEach((m, i) => put("kpi", { metric: m.id, dim: "month", variant: m.target ? "goal" : time ? (i === 0 ? "spark" : i === 1 ? "bars" : "delta") : "plain", color: (i % 4) + 1 }, i * kw, 0, kw, 4))
  why.push(`${k} headline number${k > 1 ? "s" : ""}: your main number columns.`)
  y += 4
  // a few written points, when there is something to compare
  if (time || cat1) { put("insights", { metric: m0, dim: "month", variant: "list" }, 0, y, 12, 4); why.push("A few written points: what changed, what leads."); y += 4 }

  // 2. the trend, then who drives it
  if (time) {
    if (cat1 && cat1.length <= 8) {
      put("line", { metric: m0, dim: "month", variant: "smooth", split: "channel", endLabels: true }, 0, y, 8, 8)
      why.push(`A line for ${metrics[0].label} over time, one line per ${ds.dims.find((d) => d.id === "channel")!.label}: your data has dates and a group column.`)
    } else {
      put("area", { metric: m0, dim: "month", variant: "gradient", avg: true }, 0, y, 8, 8)
      why.push(`An area chart for ${metrics[0].label} over time: your data has dates.`)
    }
  }
  if (cat1) {
    put("bar", { metric: m0, dim: "channel", variant: "horizontal", sort: "high", emph: cat1.length > 4, labels: true }, time ? 8 : 0, y, time ? 4 : 7, 8)
    why.push(`A ranking of ${ds.dims.find((d) => d.id === "channel")!.label}: the biggest first.`)
    if (!time) { put("pie", { metric: m0, dim: "channel", variant: "text" }, 7, y, 5, 8); why.push(`A donut for the shares: ${cat1.length} groups is few enough to read.`) }
  } else if (!time) {
    // nothing to group by and no dates: show the numbers against each other
    why.push("No dates and no group column, so there is only a table of the numbers.")
  }
  if (time || cat1) y += 8

  // 2b. a target column: how far each group is from it, and the whole against the whole
  const tm = metrics.find((m) => m.target)
  if (tm && cat1) {
    const g = ds.dims.find((d) => d.id === "channel")!.label
    const tl = tm.targetLabel?.toLowerCase() ?? "target"
    put("bullet", { metric: tm.id, dim: "channel", variant: "bullet", title: `${tm.label} against ${tl}, by ${g.toLowerCase()}` }, 0, y, 8, 7)
    put("radial", { metric: tm.id, dim: "month", variant: "gauge", title: `${tm.label} against ${tl}` }, 8, y, 4, 7)
    why.push(`${tm.label} against its target, per ${g} and in total: your data has a target column.`)
    y += 7
  }

  // 3. two group columns: how they mix
  if (cat1 && cat2) {
    put("bar", { metric: m0, dim: "channel", variant: "vertical", split: "plan", arrange: "stacked" }, 0, y, 8, 8)
    if (cat2.length <= 6) put("pie", { metric: m0, dim: "plan", variant: "text" }, 8, y, 4, 8)
    else put("bar", { metric: m0, dim: "plan", variant: "horizontal", sort: "high" }, 8, y, 4, 8)
    why.push(`${ds.dims.find((d) => d.id === "channel")!.label} split by ${ds.dims.find((d) => d.id === "plan")!.label}: you have two group columns.`)
    y += 8
  }

  // 4. every number in one table
  put("table", { metric: m0, dim: cat1 ? "channel" : time ? "month" : "channel", variant: "bars" }, 0, y, 12, 8)
  why.push("A table with every number column, so nothing is hidden.")

  for (const l of ds.left) why.push(`Left out: ${l.name}. ${l.why}.`)
  return { widgets, layout, title, why }
}
