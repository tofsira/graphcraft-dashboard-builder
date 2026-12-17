# Bringing data in: every case and how we handle it

Status: plan only. Nothing here is built yet. The mock still runs on one fixed sample dataset
(3 dimensions, 4 metrics). The biggest job is to make the data layer general.

## 1. Where data comes from

| Source | Phase |
|---|---|
| Paste from clipboard (CSV, TSV, table copied from Excel or Sheets) | 1 |
| CSV / TSV file | 1 |
| JSON array of objects | 3 |
| Excel (.xlsx, biggest sheet; a sheet picker later) | 1 |
| Google Sheets link | 3 |
| Database, API | later |
| Sample datasets (SaaS, retail, marketing, survey) | 1 |

## 2. Shapes of data

| Shape | Looks like | What we do |
|---|---|---|
| Tidy (long) | One row per record, one column per field | The default. Use as is. |
| Wide | Months or years as columns (Jan, Feb, Mar...) | Detect repeated date-like headers. Offer "unpivot to rows". |
| Cross-tab with totals | Row and column totals, a "Total" row at the bottom | Detect and drop totals rows and columns. Say so. |
| Notes above the header | Title lines, blank lines, then the table | Find the header row by looking for the first row where most cells are text and the rows below are consistent. |
| Multi-row header | Two header rows (group, then name) | Join them: "Revenue / Q1". |
| Transposed | Fields down the first column | Detect when column 1 is all labels and the rest are numbers. Offer to flip. |
| Nested JSON | Objects inside objects | Flatten with dotted names (user.country). Arrays become a count or are skipped with a note. |
| Key-value | Two columns: name, value | One dimension, one metric. Fine as tidy. |
| Edge list | source, target, value | Offer Sankey, chord, alluvial. |
| Hierarchy | parent, child, value (or path columns) | Offer treemap, sunburst, icicle. |
| Event log | timestamp, user id, event name | Offer funnel, cohort, retention, activity over time. Needs counting distinct ids. |
| Survey | One column per question, answers on a scale | Offer diverging bars. Detect repeated scale labels (Agree ... Disagree). |
| OHLC | open, high, low, close by date | Offer candlestick. |
| Text | Free text column | Offer word cloud. Ignore otherwise. |
| Geo | Country names, ISO codes, states, lat/lon | Offer maps (needs boundary data). |

## 3. Column types we must detect

| Type | Cases to parse |
|---|---|
| Date and time | 2024-03-05, 05/03/2024 vs 03/05/2024 (ambiguous: ask once, show a sample), Mar 2024, 2024-Q3, 2024-W12, year only, epoch seconds or ms, Excel serial numbers, with time zones |
| Number | 1,234.56, 1.234,56 (comma decimal), $1.2K, 12%, (500) as negative, 1e6, trailing units, blanks as missing, "N/A" and "-" as missing |
| Category | Low number of distinct values. Treat as a dimension. |
| Boolean | yes/no, true/false, 0/1 |
| Identifier | Almost every value is unique. Never a chart axis. Used only for counting. |
| Free text | Long, many distinct values |
| Geo | Country, region, city, lat, lon |
| Currency code, URL, email | Keep as text. Do not chart. |
| Mixed | Numbers and text in one column. Show the count of each. Ask. |

## 4. Quality problems and the rule for each

Rule for all of them: never drop data silently. Show "Imported 4,812 rows, skipped 6" with a link to see which and why.

| Problem | Handling |
|---|---|
| Missing values | Count per column. For charts: skip in sums and averages, show a gap in lines. Offer "treat as zero". |
| Duplicate rows | Detect exact duplicates. Offer to remove. Do not remove by default. |
| Blank or duplicate headers | Name them "Column 3", "Revenue (2)". |
| Wrong delimiter, quotes, line breaks inside cells | Detect comma, semicolon, tab, pipe. Proper quote handling. |
| Encoding | UTF-8 with BOM. Try legacy Thai (TIS-620) and Latin-1 when text looks garbled. |
| Extremely large file | Parse in a worker. Aggregate in the browser. Past about 500k rows, say so and sample for previews only. |
| Too many categories | Top N by value plus "Other". Tell the user. Search box in filters. |
| Negative or zero values in part-of-whole charts | Warn on the chart. Suggest a bar or waterfall instead. |
| One value only, constant column | Mark as "no variation". Hide from suggestions. |
| Very few rows (under 5) | Suggest numbers and a table. Hide trend charts. |
| Outliers | Flag. Offer log scale or a box plot. Do not remove. |
| Dates not in order, gaps in time | Sort. Show gaps as gaps. Offer to fill with zero. |
| Mixed granularity (daily and monthly rows) | Warn. Group at the coarser grain. |

## 5. The flow for the person

1. Add data: paste, drop a file, or pick a sample.
2. "What we understood": a table of columns with a detected type and role (time, dimension, metric, identifier, geo). Each can be changed. Shows row count, skipped rows, and warnings. Preview of 5 rows.
3. Fix suggestions in one click: unpivot wide data, drop totals row, set date format, fill blanks.
4. "Build me a dashboard": the rules below pick a starting dashboard. The user can also start from a question.
5. Every chart explains its choice with the existing "Good fit / Avoid" card, now using the real columns.

## 6. Rules that pick charts (no AI)

Inputs: how many time, dimension, metric, geo, identifier columns; cardinality of each dimension; row count.

| Data has | First choice | Also offer |
|---|---|---|
| One metric, one time column | Line or area | Column, forecast band |
| One metric, one dimension, up to 7 values | Horizontal bar, sorted | Lollipop, donut if shares and 6 or fewer |
| One metric, one dimension, 8 to 30 values | Sorted bar with top N | Treemap, Pareto |
| One metric, one dimension, over 30 values | Top N bar plus "Other" | Table, treemap |
| One metric, time and a dimension | Multi-line, small multiples | Stacked area, stream, heatmap |
| Two dimensions and a metric | Heatmap, grouped bar | Pivot, treemap (if nested) |
| Two metrics | Scatter or bubble | Connected scatter if time, dual-axis only on request |
| Dimension with a natural order (rating, tier) | Diverging bars | Stacked 100% |
| Hierarchy columns | Treemap | Sunburst, icicle |
| Edge list | Sankey | Chord, alluvial |
| Event log | Funnel and cohort | Activity heatmap |
| Geo column | Map | Bar fallback |
| Many metrics, few rows | Table, KPI cards | Parallel coordinates, small multiples |
| Single numbers, goals | KPI cards, bullet | Gauge |

Dashboard layout from the same facts: KPI row of the top 3 or 4 metrics (with change over time if a date exists), one main trend, one ranking, one mix, one detail table.

## 7. What must change in the code

The mock hard-codes three dimensions (month, channel, plan) and four metrics (users, sessions, revenue, signups) in about 70 places. To support real data:

1. A `Dataset` type: columns with name, type, role, default aggregation (sum, average, count, distinct count, min, max); rows.
2. Widgets bind to column names, not fixed ids. The Dimension and Metric selects, the field panel, the filters and the cross-filter all read the dataset.
3. Time grain: day, week, month, quarter, year, chosen per widget.
4. Aggregation per metric, with weighted ratios (a ratio is never summed or averaged naively).
5. Charts that assume the sample (word cloud, map, roadmap, cohort, plan tiers in butterfly and likert) read real columns or stay hidden when the data cannot support them.
6. Derived fields later: share of total, growth percent, conversion, running total, ratio of two metrics.

## 8. Phases

1. Tidy data in (paste, CSV), profile, confirm roles, auto dashboard, rules above. Generalise the data layer. Samples.
2. Wide data, totals rows, date formats, number formats, time grains, missing values, top N and Other.
3. Excel, JSON, Google Sheets.
4. Hierarchy, edges, events, geo (with boundary data).
5. Derived fields, joins of two tables, saved datasets.

Test set to build alongside phase 1: 15 small files, one per row of sections 2 to 4, each with the expected result written down.

## 9. When the person has no clean data, or does not know where to start

Most first-time users are here, not in section 5. The tool has to help them think, not just wait for a file.

| Situation | What the tool does |
|---|---|
| No data yet | Start from a question (the screen we already have). Each question lists the columns it needs, shows a sample table, and offers a blank CSV template to fill in or a sample dataset to try. |
| Has data, but it cannot answer the question | Compare the columns with what the question needs. Say what is missing in plain words: "To see which channel works you need a channel column and a count of signups. You have no channel column." Suggest the closest question the data can answer. |
| Has data, no question | "Show me what is interesting": rule-based findings, each with a chart. Biggest and smallest, fastest growing and falling, sudden jumps, outliers, strongest relationship between two metrics, the share held by the top item. The person picks the findings worth keeping. |
| Data is messy | A guided checklist, one fix per line with a count and an example: "14 rows have no date. Skip them / fill from the row above." Each fix is one click and can be undone. |
| Data is too small or too thin | Say so, and say what still works: "6 rows is enough for a ranking, not for a trend." |
| Does not know the vocabulary | Plain names everywhere: "split by" for dimension, "measured as" for metric, "over time" for time. Each column shows a one-line meaning and a sample value. |
| Wants to compare with something | Offer the missing context as a prompt, not an error: "Add a target column to see progress to goal." |

### Question to needs map (the core of the start screen)

| Question | Needs | Nice to have |
|---|---|---|
| Are we growing? | date, one metric | a target |
| Which is best? | one category, one metric | a cost or a second metric |
| What is the mix? | one category, one metric (parts add up) | a date, to see the mix change |
| Where are we against the goal? | one metric, one target | a date |
| Who or what is driving the change? | date, metric, category | a second category |
| Where does it happen? | place column, metric | a date |
| How do people move through steps? | step name or event, id | a date |
| What do people say? | scale answers or text | a group to split by |

Each row also gets a template CSV with the exact headers, so a person with no data can see what to collect and fill it in.

### Phase placement

Phase 1 gains: the question to needs map, the "what is missing" message, "show me what is interesting", the template CSVs. These come before file formats such as Excel, because they decide whether a first-time user succeeds.
