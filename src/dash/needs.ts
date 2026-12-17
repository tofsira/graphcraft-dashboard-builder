// What each chart needs from the data. A chart that cannot be drawn says why, in plain words, instead of showing nothing.
import type { Dataset } from "./dataset"
import type { WType } from "./widgets"

type Need = { time?: boolean; cats?: 1 | 2; metrics?: 2 | 3; sample?: boolean; target?: boolean }
const T: Need = { time: true }, C1: Need = { cats: 1 }, C2: Need = { cats: 2 }

export const NEEDS: Partial<Record<WType, Need>> = {
  // goals are made up on the sample; other data needs its own target column (Budget, Sales target, Quota)
  radial: { target: true }, bullet: { target: true, cats: 1 }, status: { target: true, cats: 1 },
  area: T, line: T, combo: T, waterfall: T, candle: T, bands: T, burndown: T, bracket: T,
  stream: { time: true, cats: 2 }, heatmap: { time: true, cats: 1 }, horizon: { time: true, cats: 1 },
  sparktable: { time: true, cats: 1 }, multiples: { time: true, cats: 1 },
  scatter: { time: true, metrics: 2 }, connected: { time: true, metrics: 2 },
  pie: C1, radar: C1, table: C1, boxplot: { time: true, cats: 1 }, treemap: C2, dumbbell: { time: true, cats: 1 }, slope: { time: true, cats: 1 },
  lollipop: C1, bubblepack: C1, pictogram: C1, race: { time: true, cats: 1 }, pareto: C1, rose: C1, interval: { time: true, cats: 1 },
  datatable: C1, distribution: { time: true, cats: 1 }, record: C1, hierarchy: C2, seats: C2,
  sunburst: C2, sankey: C2, pivot: C2, marimekko: C2, alluvial: C2, links: C2, likert: C2,
  parallel: { cats: 1, metrics: 3 }, corr: { metrics: 3 }, multikpi: { metrics: 2 },
  // these draw made-up content (a roadmap, search terms, tiles of US states), so they only make sense on the sample
  cohort: { sample: true }, funnel: { sample: true }, wordcloud: { sample: true }, gantt: { sample: true }, map: { sample: true }, butterfly: { sample: true },
}

// words and pictures need no data
const BLOCKS = new Set<WType>(["text", "image", "callout", "divider", "button"])
// these read several numbers at once, which on one page of several tables would line up unrelated rows
const SEVERAL = new Set<WType>(["parallel", "corr", "multikpi", "datatable", "record", "insights", "scatter", "connected", "combo"])

/** Returns why the chart cannot be drawn with this data, or null when it can. */
export function unmet(type: WType, ds: Dataset): string | null {
  if (ds.sample || BLOCKS.has(type)) return null
  // printed averages and shares must not be added together: keep to charts that show each row as printed
  if (ds.published && type !== "bar" && type !== "table" && !(type === "pie" && ds.shares)) return "These are printed figures, so they are not added up. Use a bar chart or a table."
  if (ds.overview && SEVERAL.has(type)) return "This page shows several tables. Open one table for this chart."
  const n = NEEDS[type]; if (!n) return null
  if (n.target && !ds.metrics.some((m) => m.target)) return "Needs a target column, like Budget or Sales target. Mark one in What we understood."
  if (n.sample) return "This chart shows made-up sample content, so it is not available for your data."
  const cats = ds.dims.filter((d) => d.kind === "cat").length
  if (n.time && (!ds.hasTime || ds.periods.length < 3)) return ds.hasTime ? "Needs at least 3 dates." : "Needs a date column."
  if (n.cats && cats < n.cats) return n.cats === 1 ? "Needs a column of groups, like region or product." : "Needs two columns of groups."
  if (n.metrics && ds.metrics.length < n.metrics) return `Needs at least ${n.metrics} number columns.`
  return null
}
