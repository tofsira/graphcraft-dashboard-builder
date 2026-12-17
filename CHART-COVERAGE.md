# Dashboard builder: chart coverage

Mock only. Sample data, localhost, nothing committed. Built from the site's 137-chart catalog
(`chart-atlas/src/data/charts.json`), plus Looker, Datawrapper and Flourish type lists.

Now: **52 chart types, 143 variants**, grouped in the picker (Numbers and tables, Over time, Compare,
Part of a whole, Distribution and statistics, Flow and pattern, Place and text).
Number cards alone have 17 designs and three options (compare with, goal stretch, full number).

## Datawrapper (23 types)

| Datawrapper | Here |
|---|---|
| Line, Area, Column, Bar, Grouped, Stacked | yes (line, area, bar variants, stream/100% area, marimekko/100% bars) |
| Pie, Donut, Election donut | yes (pie, donut, half donut, parliament) |
| Multiple lines / columns / donuts / pies | yes (small multiples: lines, columns, donuts) |
| Dot plot, Range plot, Arrow plot | yes (dumbbell, arrow, range) |
| Split bars | yes (butterfly, diverging share) |
| Bullet bars | yes (bullet, progress) |
| Scatter | yes (scatter, bubble, trend, quadrants) |
| Waterfall | yes |
| Table | yes (plain, bars, pivot, sparklines, conditional formatting, frequency) |
| Dual axis | no, on purpose: two y-scales mislead (see dataviz rules). Use small multiples or index to a base |
| Choropleth, Symbol, Locator map | partly: US tile-grid map (tiles, bubbles). Real shapes need a map layer |

## Flourish (template families)

| Flourish | Here |
|---|---|
| Line, bar, pie, scatter, bubble | yes |
| Treemap, sunburst, circle packing, hierarchy | yes (treemap, sunburst, icicle, tree, KPI driver tree, packing) |
| Sankey | yes. Alluvial: no |
| Network | basic (circular network, arc diagram, chord) |
| Slope, bump | yes |
| Radar, parliament, word cloud, calendar heatmap, streamgraph | yes |
| Bar or line chart race, time slider on scatter | no (needs a time-playback control) |
| Survey, 3D globe, projection maps, cartogram | no |
| Stories (scrolly slides), embeds, share, export | no (outside the dashboard builder) |

## The site's 137-chart catalog

Covered (about 95): bar, column, grouped, stacked, 100% stacked, diverging, lollipop, dot, dumbbell, slope,
bullet, radar, rose, line, multi-line, area (all), step, sparklines, small multiples, calendar, stream, horizon,
Gantt, timeline, pie, donut, waffle, treemap, sunburst, icicle, marimekko, funnel, waterfall, population pyramid,
histogram, density, box, violin, strip, ridgeline, ECDF, error bar, scatter, bubble, heatmap, correlation matrix,
parallel coordinates, network, Sankey, chord, tile map, tree, KPI card, gauge, progress, Pareto, control, run,
candlestick, forest, conditional table, combo, bump, range, fan, burndown, quadrant, circle packing, arc,
word cloud, stem-and-leaf, frequency table, pivot, variance, KPI tree, radial bar, sparkline table, cohort,
RAG scorecard, leaderboard, status strip, segmented status bar, data table.

Not covered, with the reason:

- Needs map geometry: choropleth, dot density, point/pin, geo heatmap, flow map, cartogram (70, 72 to 75, 76).
- Diagrams, not data charts: flowchart, swimlane, BPMN, decision tree, journey map, blueprint, PERT, mind map,
  concept map, Venn, Euler, SWOT, fishbone, logic model, org chart, probability tree, pedigree, genogram
  (63 to 69, 80 to 83, 85 to 87, 124 to 126). These belong in the Infographic Studio.
- Specialist statistics: Q-Q, hexbin, 2D density, pair plot, biplot, ROC, confusion matrix, cumulative gains,
  volcano, ternary, 3D, Kaplan-Meier, Bland-Altman, marginal histogram, raincloud, beeswarm, order book.
- Added in the last pass: connected scatter (2 looks), alluvial (2 flows), pictogram (people or squares). Pyramid already exists as butterfly. Still to add if wanted: spiral plot, true parallel sets.

## Style and look data from the variants worktree

The 390 variants there are mostly style switches (value labels at the end, highlight one mark, target line,
axis not at zero as a warning, sort order). Brought over so far as widget options: data labels, callout on the
peak, average line, highlight the largest, number comparison, goal stretch. Next candidates: target line on bars,
sort order, direct labels at line ends.


## Added from the Flourish and Datawrapper check

- Bar / line race (play, pause, scrub month by month)
- Survey / diverging bars (Likert style)
- Tournament bracket
- Multiple numbers in one card: side by side, single strip, tiles with trend, rows with trend, progress to goal, change against before
- Bar overlay variant (columns against the month before, or the average)
- Annotation: note text on one point plus a shaded range, on area, line and bar
- Dual axis, opt-in only, with a caution line

Skipped on purpose: real choropleth and locator maps, interactive SVG, 3D viewer, data explorer (not charts, or need map data).
