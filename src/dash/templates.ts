import type { LayoutItem } from "react-grid-layout"
import type { WType, Widget } from "./widgets"

type Mk = (type: WType, over?: Partial<Widget>) => Widget
type Item = (id: string, type: WType, x: number, y: number, w?: number, h?: number) => LayoutItem
type Built = { widgets: Widget[]; layout: LayoutItem[] }

export type Template = {
  id: string
  question: string
  blurb: string
  gets: string[]
  title: string
  build: (mk: Mk, item: Item) => Built
}

// a tiny DSL: [widget, x, y, w, h]
const put = (mk: Mk, item: Item, rows: [WType, Partial<Widget>, number, number, number, number][]): Built => {
  const widgets: Widget[] = [], layout: LayoutItem[] = []
  for (const [t, o, x, y, w, h] of rows) { const wd = mk(t, o); widgets.push(wd); layout.push(item(wd.id, t, x, y, w, h)) }
  return { widgets, layout }
}

export const TEMPLATES: Template[] = [
  {
    id: "growth", question: "Are we growing?", blurb: "The trend, the pace, and how far from the goal.",
    gets: ["Three headline numbers with change", "Revenue over time with the peak called out", "A goal gauge", "Users by plan over time"],
    title: "Growth overview",
    build: (mk, item) => put(mk, item, [
      ["kpi", { metric: "revenue", title: "Revenue", variant: "spark", color: 1 }, 0, 0, 4, 4],
      ["kpi", { metric: "users", title: "Active users", variant: "delta", color: 2 }, 4, 0, 4, 4],
      ["kpi", { metric: "signups", title: "Signups", variant: "bars", color: 4 }, 8, 0, 4, 4],
      ["area", { title: "Revenue over time", color: 1, callout: true, avg: true }, 0, 4, 8, 8],
      ["radial", { title: "Revenue goal", color: 3, variant: "gauge" }, 8, 4, 4, 8],
      ["line", { title: "Users by plan", variant: "smooth", split: "plan", endLabels: true }, 0, 12, 12, 7],
    ]),
  },
  {
    id: "channels", question: "Which channel works best?", blurb: "Rank the channels and see who earns their keep.",
    gets: ["Signups by channel, the winner highlighted", "Traffic against revenue per channel", "A table with bars to check the details"],
    title: "Channel performance",
    build: (mk, item) => put(mk, item, [
      ["bar", { metric: "signups", title: "Signups by channel", variant: "horizontal", sort: "high", emph: true, labels: true, color: 2 }, 0, 0, 6, 8],
      ["scatter", { title: "Traffic against revenue", variant: "bubble" }, 6, 0, 6, 8],
      ["table", { title: "Channel breakdown", variant: "bars" }, 0, 8, 12, 7],
    ]),
  },
  {
    id: "mix", question: "What does the mix look like?", blurb: "Who pays, in what plan, and how that shifts.",
    gets: ["Revenue split by plan", "The plan mix changing month by month", "Revenue by channel and plan"],
    title: "Plan and revenue mix",
    build: (mk, item) => put(mk, item, [
      ["pie", { metric: "revenue", title: "Revenue by plan", variant: "text" }, 0, 0, 4, 8],
      ["stream", { title: "Revenue by plan over time", variant: "stream" }, 4, 0, 8, 8],
      ["treemap", { title: "Revenue by channel and plan", variant: "nested" }, 0, 8, 12, 8],
    ]),
  },
  {
    id: "exec", question: "Give me an executive one-pager", blurb: "Numbers on top, trend in the middle, detail below.",
    gets: ["Four headline cards, each in a different style", "Trend, ranking and mix side by side", "A breakdown table"],
    title: "Product growth dashboard",
    build: (mk, item) => put(mk, item, [
      ["kpi", { metric: "revenue", title: "Revenue", color: 1, variant: "spark" }, 0, 0, 3, 4],
      ["kpi", { metric: "users", title: "Active users", color: 2, variant: "bars" }, 3, 0, 3, 4],
      ["kpi", { metric: "sessions", title: "Sessions", color: 3, variant: "ring" }, 6, 0, 3, 4],
      ["kpi", { metric: "signups", title: "Signups", color: 4, variant: "status" }, 9, 0, 3, 4],
      ["area", { title: "Revenue over time", color: 1, callout: true, avg: true }, 0, 4, 8, 8],
      ["bar", { title: "Users by channel", color: 2, labels: true }, 8, 4, 4, 8],
      ["line", { title: "Users by plan", variant: "smooth", split: "plan" }, 0, 12, 6, 7],
      ["pie", { title: "Revenue by plan", metric: "revenue", variant: "text" }, 6, 12, 3, 7],
      ["radial", { title: "Revenue goal", color: 3, variant: "gauge" }, 9, 12, 3, 7],
      ["radar", { title: "Sessions by channel", color: 4 }, 0, 19, 4, 7],
      ["table", { title: "Channel breakdown" }, 4, 19, 8, 7],
    ]),
  },
]
