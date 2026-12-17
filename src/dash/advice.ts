import type { WType, Widget } from "./widgets"

/*
 * Chart advice, condensed from the Graph Craft knowledge base (137 charts: when to use, when to avoid).
 * `ids` are the catalog numbers, `fits` says which data shape the chart reads well.
 *   time     = one value per month, in order (Dimension: Month)
 *   category = one value per group such as channel or plan (about 4 to 6 groups)
 */
export type Shape = "time" | "category"
type Advice = { ids: number[]; fits: Shape[]; when: string; avoid: string }

export const ADVICE: Record<WType, Advice> = {
  text: { ids: [], fits: ["time", "category"], when: "A heading or a few lines that tell the reader what to look at.", avoid: "Long essays. Keep it to what the charts cannot say." },
  callout: { ids: [], fits: ["time", "category"], when: "A short note the reader must not miss: a caveat, a target, a good result.", avoid: "Many in one dashboard. If everything shouts, nothing does." },
  divider: { ids: [], fits: ["time", "category"], when: "A named line that splits a long dashboard into sections.", avoid: "Between every two charts." },
  button: { ids: [], fits: ["time", "category"], when: "A link out: the full report, the source data, a related page.", avoid: "Links that need a login the reader may not have." },
  image: { ids: [], fits: ["time", "category"], when: "A logo, a photo or a diagram that gives the charts context.", avoid: "Pictures that repeat what a chart already shows." },
  kpi: { ids: [88], fits: ["time", "category"], when: "One headline number that people check often.", avoid: "When the reader needs to see how the number got there. Add a trend." },
  area: { ids: [16, 17], fits: ["time"], when: "A total changing over time, where the size of the change matters.", avoid: "Many overlapping series, or a baseline that is not zero." },
  line: { ids: [14, 15, 19], fits: ["time"], when: "Change over time, especially many points or several series.", avoid: "Unordered groups. A line implies the points are connected." },
  bar: { ids: [1, 2, 3, 4], fits: ["category", "time"], when: "Comparing values between groups. Long names read best sideways.", avoid: "An axis that does not start at zero, or too many groups." },
  pie: { ids: [27, 28], fits: ["category"], when: "A few parts of one whole, up to about five slices.", avoid: "Over five slices, or parts that are close in size. Use a bar." },
  radar: { ids: [12], fits: ["category"], when: "A profile across a handful of measures on one scale.", avoid: "Comparing exact values. The area shape misleads." },
  radial: { ids: [89, 130], fits: ["category"], when: "Progress to a goal, one value per ring.", avoid: "Many rings, or values with no goal behind them." },
  table: { ids: [104, 135], fits: ["category", "time"], when: "People need to look up exact numbers.", avoid: "Spotting patterns at a glance. Add bars or colour." },
  combo: { ids: [105], fits: ["time"], when: "A volume and a rate over the same months.", avoid: "Two unrelated scales. Never fake a second axis." },
  scatter: { ids: [49, 50, 111], fits: ["category", "time"], when: "The link between two measures, one dot per item.", avoid: "Fewer than about ten points, or a link you cannot explain." },
  histogram: { ids: [38], fits: ["time", "category"], when: "How values are spread: where most of them sit.", avoid: "Comparing groups. Use a box plot or ridgeline." },
  heatmap: { ids: [53, 22], fits: ["time", "category"], when: "A pattern across two groupings, such as day by hour.", avoid: "Exact values. Colour alone is hard to read as a number." },
  cohort: { ids: [132], fits: ["time"], when: "How groups that started together hold up over time.", avoid: "Data with no start date per group." },
  funnel: { ids: [34], fits: ["category"], when: "Steps where people drop out in order.", avoid: "Steps that are not sequential." },
  treemap: { ids: [30, 114], fits: ["category"], when: "Parts of a whole with many groups, or groups inside groups.", avoid: "Precise comparison. Area is hard to judge." },
  sunburst: { ids: [31], fits: ["category"], when: "Two levels of hierarchy in one view.", avoid: "Deep trees or small slices." },
  sankey: { ids: [60], fits: ["category"], when: "How a total flows from sources to destinations.", avoid: "Data with no flow. Many crossing links turn to noise." },
  waterfall: { ids: [36], fits: ["time"], when: "How a start value becomes an end value, step by step.", avoid: "Series that are not additive." },
  bullet: { ids: [11, 90], fits: ["category"], when: "Actual against a target, many items stacked.", avoid: "No target to compare with." },
  map: { ids: [116], fits: ["category"], when: "A rough sense of place, one tile per region.", avoid: "Exact borders or distances. Tiles are not geography." },
  boxplot: { ids: [40], fits: ["category"], when: "Comparing the spread of several groups.", avoid: "Audiences who do not know how to read quartiles." },
  candle: { ids: [94], fits: ["time"], when: "Open, high, low and close for each period.", avoid: "Data with a single value per period." },
  wordcloud: { ids: [120], fits: ["category"], when: "A playful first look at which words come up most.", avoid: "Anything that needs real comparison." },
  gantt: { ids: [25, 26], fits: ["time"], when: "Tasks with a start and an end across a calendar.", avoid: "Items with only a single date." },
  pivot: { ids: [127], fits: ["category", "time"], when: "Cross-checking two groupings with totals.", avoid: "Telling a story. Pick one comparison." },
  parallel: { ids: [56], fits: ["category"], when: "Comparing items across several measures at once.", avoid: "A general audience. It takes practice to read." },
  record: { ids: [88, 134], fits: ["category"], when: "The top item with its full profile.", avoid: "Comparing items. Show a ranking." },
  dumbbell: { ids: [8, 9, 107], fits: ["category"], when: "Before and after, or a range, for each group.", avoid: "More than two points per group." },
  slope: { ids: [10, 106], fits: ["time", "category"], when: "Change in rank or value between two moments.", avoid: "Many periods. Use a line." },
  lollipop: { ids: [7, 134], fits: ["category"], when: "A ranking with many items. Lighter than bars.", avoid: "Negative values around zero without a clear baseline." },
  stream: { ids: [23, 18], fits: ["time"], when: "How the mix of parts shifts over time.", avoid: "Reading exact values. Use stacked columns." },
  marimekko: { ids: [33, 5], fits: ["category"], when: "Two splits at once: width by one measure, height by share.", avoid: "More than about six columns." },
  bubblepack: { ids: [114], fits: ["category"], when: "Many groups sized by one measure, for a rough feel.", avoid: "Precise ranking. Use a bar." },
  race: { ids: [], fits: ["time"], when: "How the ranking changes month by month, with a play button.", avoid: "A static report. Use a ranked bar." },
  likert: { ids: [6, 5], fits: ["category"], when: "A scale split around a middle, such as agree and disagree.", avoid: "Categories with no natural order." },
  bracket: { ids: [], fits: ["category", "time"], when: "Head-to-head knockout of the top items, a fun way to rank.", avoid: "Serious analysis. A bar says more." },
  insights: { ids: [88], fits: ["time", "category"], when: "A few written points next to the charts: what grew, what leads, how close to target.", avoid: "As the only thing on the page. The charts are the proof." },
  multikpi: { ids: [88], fits: ["time", "category"], when: "Several headline numbers in one place, same period.", avoid: "Numbers that need explaining. Give each its own card." },
  connected: { ids: [112], fits: ["time"], when: "Two measures moving together over time.", avoid: "Unordered data. Order is the point." },
  alluvial: { ids: [61, 57], fits: ["category"], when: "How one group splits into the next across stages.", avoid: "A single stage. Use a bar." },
  pictogram: { ids: [108, 29], fits: ["category"], when: "Counts of things people can picture.", avoid: "Large numbers or fine differences." },
  seats: { ids: [29], fits: ["category"], when: "A whole made of units, such as seats or members.", avoid: "Continuous values." },
  multiples: { ids: [21], fits: ["time", "category"], when: "The same chart repeated per group, on one shared scale.", avoid: "A single series." },
  butterfly: { ids: [37, 6], fits: ["category"], when: "Two sides compared mirror-style.", avoid: "Groups with no natural opposite." },
  sparktable: { ids: [131, 20], fits: ["category"], when: "A trend next to each row of a table.", avoid: "Anything that needs axes or exact reading." },
  horizon: { ids: [24], fits: ["time"], when: "Many time series in a small space.", avoid: "First-time readers. Teach the encoding first." },
  distribution: { ids: [44, 41, 42, 45], fits: ["category"], when: "The shape of values within each group.", avoid: "Very small samples." },
  pareto: { ids: [91], fits: ["category"], when: "Finding the few causes behind most of the total.", avoid: "Groups of similar size." },
  bands: { ids: [92, 93, 109], fits: ["time"], when: "Telling normal variation from a real shift.", avoid: "Series too short to set limits." },
  burndown: { ids: [110], fits: ["time"], when: "Work remaining against a plan.", avoid: "Metrics that grow instead of shrink." },
  rose: { ids: [13, 130], fits: ["category"], when: "A cycle or a few categories with a strong visual shape.", avoid: "Precise comparison. Radius distorts size." },
  hierarchy: { ids: [32, 77, 129], fits: ["category"], when: "A total broken into the things that drive it.", avoid: "Flat data with no levels." },
  links: { ids: [59, 62, 115], fits: ["category"], when: "How groups connect to each other.", avoid: "Dense networks. Show a table or matrix." },
  corr: { ids: [54], fits: ["category"], when: "Which measures move together.", avoid: "Few observations. Correlation is not cause." },
  interval: { ids: [47, 99], fits: ["category"], when: "An estimate with its uncertainty.", avoid: "Exact counts with no uncertainty." },
  status: { ids: [133, 136, 137], fits: ["category"], when: "On track, at risk or behind, for many items.", avoid: "Status shown by colour only. Always add a label." },
  datatable: { ids: [122, 104, 121], fits: ["category", "time"], when: "Exact figures with colour to guide the eye.", avoid: "Long tables with no highlight." },
}

export const shapeOf = (w: Pick<Widget, "dim">): Shape => (w.dim === "month" ? "time" : "category")
const GROUP_COUNT: Record<string, number> = { month: 12, channel: 6, plan: 4 }

export type Verdict = { level: "good" | "poor"; note: string }
export function verdict(w: Widget): Verdict {
  const a = ADVICE[w.type], shape = shapeOf(w)
  if (w.type === "pie" && (GROUP_COUNT[w.dim] ?? 0) > 6) return { level: "poor", note: `${GROUP_COUNT[w.dim]} slices is too many to compare. A bar or line reads better.` }
  if (a.fits.includes(shape)) return { level: "good", note: shape === "time" ? "Reads well with months in order." : "Reads well with a few groups." }
  return { level: "poor", note: shape === "time" ? "Not made for values over time. Try one of the suggestions." : "Not made for plain groups. Try one of the suggestions." }
}

// curated order: the first entries are the safest picks
const ORDER: Record<Shape, WType[]> = {
  time: ["line", "area", "bar", "combo", "stream", "waterfall", "slope", "connected", "horizon", "bands", "heatmap", "multiples"],
  category: ["bar", "lollipop", "pie", "treemap", "bullet", "dumbbell", "pareto", "radar", "marimekko", "alluvial", "pictogram", "distribution"],
}
export function suggest(w: Widget, n = 5): WType[] {
  const shape = shapeOf(w)
  return ORDER[shape].filter((t) => t !== w.type && ADVICE[t].fits.includes(shape)).slice(0, n)
}
