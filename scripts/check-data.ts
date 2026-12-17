// node scripts/check-data.ts
// One small input per case in DATA-HANDLING.md. Each says what we must understand.
import { parseNumber, parseDate, profileTable, profileReport, buildDataset, combine } from "../src/dash/dataset.ts"
import { sheetToText, decodeText, jsonToText, joinParts } from "../src/dash/files.ts"
import { readReport } from "../src/dash/report.ts"

let fails = 0
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) { fails++; console.log(`FAIL ${name}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`) } else console.log(`ok   ${name}`)
}
const types = (t: string) => profileTable(t).columns.map((c) => c.type)
const roles = (t: string) => profileTable(t).columns.map((c) => c.role)

const MONTHS_T = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
// numbers
for (const [s, v, u] of [["1,234.56", 1234.56], ["1.234,56", 1234.56], ["$1.2K", 1200, "currency"], ["12%", 12, "percent"], ["(500)", -500], ["-7", -7], ["1e3", 1000], ["฿3,000", 3000, "currency"], ["2,5", 2.5], ["12,345", 12345], ["3.5M", 3500000]] as [string, number, string?][]) {
  const r = parseNumber(s); eq(`number ${s}`, r && [r.value, r.unit], [v, u])
}
for (const s of ["", "N/A", "-", "abc", "12abc"]) eq(`number missing/invalid "${s}"`, parseNumber(s), null)

// dates
for (const [s, key, grain] of [["2024-03-05", "2024-03-05", "day"], ["2024-03", "2024-03", "month"], ["Mar 2024", "2024-03", "month"], ["March 5, 2024", "2024-03-05", "day"], ["5 Mar 2024", "2024-03-05", "day"], ["2024-Q3", "2024-Q3", "quarter"], ["Q3 2024", "2024-Q3", "quarter"], ["2024-W12", "2024-W12", "week"], ["25/03/2024", "2024-03-25", "day"], ["03/25/2024", "2024-03-25", "day"]] as const) {
  const r = parseDate(s); eq(`date ${s}`, r && [r.key, r.grain], [key, grain])
}
eq("date ambiguous 03/05/2024 is flagged", parseDate("03/05/2024")?.order, "ambiguous")
eq("date epoch with date header", parseDate("1709600000", "created_at")?.grain, "day")
eq("date excel serial with date header", parseDate("45000", "Date")?.key, "2023-03-15")
eq("year only needs a year header", [parseDate("2020"), parseDate("2020", "Year")?.grain], [null, "year"])

// 1 tidy
const tidy = "date,region,units,revenue\n2024-01-01,North,10,$1,200\n2024-01-01,South,12,900\n2024-02-01,North,14,1500\n2024-02-01,South,9,700\n2024-03-01,North,11,1300\n2024-03-01,South,13,950"
eq("tidy types (quoted $1,200 is wrong without quotes, so revenue is mixed or number)", types(tidy).slice(0, 3), ["date", "category", "number"])
eq("tidy roles", roles(tidy).slice(0, 3), ["time", "dimension", "metric"])

// 2 quoted cell with delimiter and money
const q = 'month,region,revenue\nJan,"North, East","$1,200"\nFeb,"North, East","$1,500"\nMar,West,"$900"\nApr,West,"$1,100"\nMay,West,"$1,000"'
eq("quoted cells keep commas", [types(q), profileTable(q).rows[0][1], profileTable(q).columns[2].unit], [["date", "category", "number"], "North, East", "currency"])

// 3 semicolon and comma decimal
const semi = "datum;land;umsatz\n2024-01-01;DE;1.234,50\n2024-02-01;DE;2.100,00\n2024-03-01;FR;980,25\n2024-04-01;FR;1.050,10\n2024-05-01;FR;1.300,00"
eq("semicolon delimiter and comma decimals", [profileTable(semi).delimiter, types(semi)], [";", ["date", "category", "number"]])

// 4 notes above header and totals row
const notes = "Quarterly report\nPrepared by finance\n\nregion,q1,q2\nNorth,10,12\nSouth,8,9\nEast,7,11\nWest,6,5\nTotal,31,37"
const pn = profileTable(notes)
eq("notes above header skipped, totals dropped", [pn.headers, pn.rows.length, pn.skipped.map((s) => s.reason.split(" ")[0])], [["region", "q1", "q2"], 4, ["Above", "Above", "Totals"]])

// 5 wide
const wide = "product,Jan 2024,Feb 2024,Mar 2024,Apr 2024\nA,10,12,14,13\nB,5,6,7,9\nC,3,4,4,6\nD,8,8,9,10\nE,2,3,2,4"
const pw = profileTable(wide)
eq("wide shape detected", [pw.shape, pw.wideColumns.length], ["wide", 4])

const unpivot = buildDataset(profileTable("product,Jan,Feb,Mar,Total\nA,10,12,14,36\nB,5,6,7,18\nC,3,4,4,11"))
eq("wide: months become a time axis", [unpivot.periods, unpivot.metrics.map((m) => m.label), unpivot.rows.reduce((t, r) => t + r[unpivot.metrics[0].id], 0)], [["Jan", "Feb", "Mar"], ["Value"], 65])
const codes = buildDataset(profileTable("Order Date,Postal Code,Unit price,Discount,Sales,Time\n2025-01-01,90210,5,0.2,100,13:08\n2025-02-01,90210,6,0,120,10:29\n2025-03-01,10001,7,0.1,90,09:00"))
eq("codes, prices, shares and clock times are not added up", codes.metrics.map((m) => m.label), ["Sales"])
eq("excel cells become table text", sheetToText([["date", "item", "total"], [new Date(Date.UTC(2025, 0, 13)), 'Tea, "large"', 6.5]]), 'date,item,total\n2025-01-13,"Tea, ""large""",6.5')
eq("old encodings still read", decodeText(new Uint8Array([0x43, 0x61, 0x66, 0xe9])), "Caf\u00e9")

const official = profileTable("Table 1 People,,,\n,,,\nProvince,2565,2566,2567\nNationwide,600,630,660\nCentral,300,315,330\nBangkok,200,210,220\nNonthaburi,100,105,110\nNorth,300,315,330\nChiang Mai,200,210,220\nLampang,100,105,110")
const off = buildDataset(official)
eq("official table: titles, years across, totals above their parts", [off.periods, off.rows.filter((r) => r.mi === 0).reduce((t, r) => t + r[off.metrics[0].id], 0), official.doubts.length], [["2565", "2566", "2567"], 600, 1])
const two = profileTable("month,total,\nJan,10,\nFeb,12,\n,,\nname,score,city\nAnn,31,York\nBo,45,Leeds\nCy,12,Hull")
eq("two tables: one is used and we say so", [two.headers, two.rows.length, two.doubts.length], [["name", "score", "city"], 3, 1])
const bare = profileTable("2025-01-01,Tea,40\n2025-02-01,Tea,41\n2025-03-01,Tea,42")
eq("no header: first row is kept and we say so", [bare.rows.length, bare.headers[0], bare.doubts.length], [3, "Column 1", 1])
const words = buildDataset(profileTable("name,answer\nA,yes\nB,no\nC,yes"))
eq("no numbers: rows are counted", [words.metrics.map((m) => m.label), words.rows.length], [["Count"], 3])
eq("Thai month names are months", parseDate("มี.ค. 2568")?.key, "2568-03")
eq("JSON list reads as a table", jsonToText('{"data":[{"a":1,"b":"x"},{"a":2,"b":"y"}]}'), "a,b\n1,x\n2,y")
eq("Thai windows-874 still reads", decodeText(new Uint8Array([0xc2, 0xcd, 0xb4])), "ยอด")

const printed = readReport([
  ["Table C.3 spending by province"],
  ["", "Households", "", "Spending", "", "Size", "", "", "Area"],
  ["Province", "Total", "", "per month", "", "per house", "", "", ""],
  ["Whole kingdom", 600, "", 20, "", 3, "", "", "Whole kingdom"],
  [],
  ["Central", 300, "", 25, "", 3, "", "", "Central"],
  ["Ayutthaya1", 100, "", 24, "", 3, "", "", "Ayutthaya"],
  ["Lopburi", 200, "", "n.a.", "", 3, "", "", "Lopburi"],
  [],
  ["North", 300, "", 15, "", 3, "", "", "North"],
  ["Lampang", 100, "", 14, "", 3, "", "", "Lampang"],
  ["Phrae", 200, "", 16, "", 3, "", "", "Phrae"],
])!
eq("printed report: totals head their blocks and are set aside", [printed.rows[0], printed.rows.slice(1).map((r) => r.slice(0, 3)), printed.totals], [["Group", "Province", "Households Total", "Spending per month", "Size per house"], [["Central", "Ayutthaya", 100], ["Central", "Lopburi", 200], ["North", "Lampang", 100], ["North", "Phrae", 200]], 3])
eq("an ordinary table is not taken for a printed report", readReport([["a", "b", "c"], ["x", 1, 2], ["y", 3, 4], ["z", 5, 6]]), null)
eq("parts of one table are put back together", joinParts([{ name: "jan", csv: "item,qty\nA,1\nB,2" }, { name: "feb", csv: "item,qty\nA,3\nB,4" }], "all").map((t) => [t.name, t.csv.split("\n").length]), [["all", 5]])

const both = joinParts([{ name: "sales", csv: "date,branch,sales\n2025-01-01,A,10\n2025-02-01,B,20" }, { name: "cost", csv: "date,branch,cost\n2025-01-01,A,4\n2025-02-01,B,6" }], "all")
const bd = buildDataset(profileTable(both[0].csv))
eq("files sharing date and group become one table, each number summed once", [both.length, bd.metrics.map((m) => bd.rows.reduce((t, r) => t + r[m.id], 0))], [1, [30, 10]])
const page = combine("all", [buildDataset(profileTable("item,qty\nA,1\nB,2"), { name: "one" }), buildDataset(profileTable("city,people\nX,7\nY,8"), { name: "two" })])
eq("page of all tables: each number only reads its own table", page.metrics.map((m) => page.rows.filter((r) => r[m.id] !== undefined).map((r) => r[m.id])), [[1, 2], [7, 8]])

const gap = buildDataset(profileReport("Group,Item,All,North\nOverview,Food,10,n.a.\nOverview,Rent,20,5"), { published: true })
eq("a printed figure that is missing stays missing, not zero", gap.rows.map((r) => r[gap.metrics[1].id]), [undefined, 5])

// 6 blank and duplicate headers
const hdr = "name,,name,value\na,1,x,5\nb,2,y,6\nc,3,z,7\nd,4,w,8\ne,5,v,9"
eq("blank and duplicate headers named", profileTable(hdr).headers, ["name", "Column 2", "name (2)", "value"])

// 7 missing values
const miss = "date,region,sales\n2024-01-01,N,10\n2024-01-02,N,N/A\n2024-01-03,S,\n2024-01-04,S,-\n2024-01-05,S,14\n2024-01-06,N,20"
eq("missing counted, column still a number", [profileTable(miss).columns[2].missing, types(miss)[2]], [3, "number"])
eq("missing over 20 percent warns", profileTable(miss).warnings.some((w) => w.startsWith("sales")), true)

// 8 id and text columns
const ids = Array.from({ length: 30 }, (_, i) => `u${1000 + i},Person number ${i} wrote this long free text comment here to be text-like and long,${i * 3}`)
const pid = profileTable("user_id,comment,score\n" + ids.join("\n"))
eq("identifier and free text are not dimensions", [pid.columns[0].role, pid.columns[1].role, pid.columns[2].role], ["id", "ignore", "metric"])

// 9 boolean
eq("boolean column", types("active,n\nyes,1\nno,2\nyes,3\nno,4\nyes,5")[0], "boolean")

// 10 mixed
const mixed = "item,value\na,10\nb,twenty\nc,30\nd,forty\ne,50\nf,60"
eq("mixed column left out", [types(mixed)[1], roles(mixed)[1]], ["mixed", "ignore"])

// 11 ambiguous date order is reported
const amb = "d,v\n01/02/2024,1\n03/04/2024,2\n05/06/2024,3\n07/08/2024,4\n09/10/2024,5"
eq("ambiguous day/month order flagged", profileTable(amb).columns[0].dateOrder, "ambiguous")
const dmy = "d,v\n01/02/2024,1\n13/04/2024,2\n05/06/2024,3\n07/08/2024,4\n09/10/2024,5"
eq("day/month order settled by a 13", profileTable(dmy).columns[0].dateOrder, "dmy")

// 12 BOM and CRLF
eq("BOM and Windows line breaks", profileTable("\uFEFFa,b\r\n1,2\r\n3,4\r\n5,6\r\n7,8\r\n9,10\r\n").headers, ["a", "b"])

// 13 too few rows, constant column
const few = profileTable("a,b\nx,1\ny,1")
eq("few rows warns", few.warnings.some((w) => w.startsWith("Only 2 rows")), true)
const cons = profileTable("c,v\nx,1\nx,2\nx,3\nx,4\nx,5\nx,6")
eq("constant column warns", cons.warnings.some((w) => w.includes("same value")), true)

// 14 many categories
const many = "name,v\n" + Array.from({ length: 40 }, (_, i) => `item${i % 35},${i}`).join("\n")
eq("many categories warns", profileTable(many).warnings.some((w) => w.includes("top few")), true)

// 15 empty and tab separated
eq("empty input", profileTable("").columns.length, 0)
eq("tab separated paste from a sheet", [profileTable("a\tb\n1\t2\n3\t4\n5\t6\n7\t8\n9\t10").delimiter, types("a\tb\n1\t2\n3\t4\n5\t6\n7\t8\n9\t10")], ["\t", ["number", "number"]])

// ---- buildDataset ----
const day = (i: number) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10)
const daily = "date,region,product,units,revenue\n" + Array.from({ length: 120 }, (_, i) => `${day(i)},${["North", "South", "East"][i % 3]},${["A", "B"][i % 2]},${10 + (i % 7)},"$${100 + i}"`).join("\n")
const dsD = buildDataset(profileTable(daily))
eq("build: 120 days become weeks", [dsD.grain, dsD.periods.length, dsD.hasTime], ["week", 18, true])
const long = buildDataset(profileTable("date,v\n" + Array.from({ length: 400 }, (_, i) => day(i) + "," + i).join("\n")))
eq("build: 400 days become months with a year suffix", [long.grain, long.periods.length, long.periods[0], long.periods[13]], ["month", 14, "Jan 25", "Feb 26"])
eq("build: slots and labels", [dsD.dims.map((d) => d.id + ":" + d.label), dsD.metrics.map((m) => m.id + ":" + m.unit), dsD.cat1.length, dsD.cat2.length], [["month:Date", "channel:Region", "plan:Product"], ["units:count", "revenue:currency"], 3, 2])
eq("build: totals survive", dsD.rows.reduce((s, r) => s + r.units, 0), Array.from({ length: 120 }, (_, i) => 10 + (i % 7)).reduce((a, b) => a + b, 0))
eq("build: 30 days stay days", buildDataset(profileTable("date,v\n" + Array.from({ length: 30 }, (_, i) => day(i) + "," + i).join("\n"))).grain, "day")
const nodate = buildDataset(profileTable("team,score,hours\nA,5,10\nB,7,12\nC,3,8\nD,9,11\nE,4,9\nF,8,7"))
eq("build: no date means no time axis", [nodate.hasTime, nodate.periods, nodate.dims.map((d) => d.kind), nodate.metrics.length], [false, ["All"], ["cat"], 2])
const nocat = buildDataset(profileTable("date,v\n2025-01-01,1\n2025-02-01,2\n2025-03-01,3\n2025-04-01,4\n2025-05-01,5\n2025-06-01,6"))
eq("build: no category gets one All", [nocat.cat1, nocat.cat2, nocat.dims.map((d) => d.kind)], [["All"], ["All"], ["time"]])
const manyCats = buildDataset(profileTable("name,v\n" + Array.from({ length: 40 }, (_, i) => `item${i % 20},${i + 1}`).join("\n")))
eq("build: 20 values keep 11 and Other", [manyCats.cat1.length, manyCats.cat1[manyCats.cat1.length - 1]], [12, "Other"])
const rate = buildDataset(profileTable("date,region,visits,conversion rate\n2025-01-01,N,100,2%\n2025-02-01,N,120,3%\n2025-03-01,S,90,2%\n2025-04-01,S,95,4%\n2025-05-01,N,99,3%"))
eq("build: rate column left out with a reason", [rate.metrics.map((m) => m.id), rate.left.map((l) => l.name)], [["visits"], ["conversion rate"]])
const amb2 = "d,v\n01/02/2024,1\n03/04/2024,2\n05/06/2024,3\n07/08/2024,4\n09/10/2024,5"
eq("build: day first changes the month", [buildDataset(profileTable(amb2), { dateOrder: "mdy", grain: "month" }).periods[0], buildDataset(profileTable(amb2), { dateOrder: "dmy", grain: "month" }).periods[0]], ["Jan", "Feb"])
const quarters = buildDataset(profileTable("quarter,sales\n2024-Q1,10\n2024-Q2,12\n2024-Q3,9\n2024-Q4,14\n2025-Q1,11"))
eq("build: quarters kept as quarters", [quarters.grain, quarters.periods], ["quarter", ["Q1 24", "Q2 24", "Q3 24", "Q4 24", "Q1 25"]])
const years2 = buildDataset(profileTable("month,v\n" + ["2023", "2024"].flatMap((y) => MONTHS_T.map((m) => `${m} ${y},1`)).join("\n")))
eq("build: two years of months get year suffix", [years2.periods.length, years2.periods[0], years2.periods[23]], [24, "Jan 23", "Dec 24"])
eq("build: weekly on request", buildDataset(profileTable("date,v\n" + Array.from({ length: 70 }, (_, i) => day(i) + "," + i).join("\n")), { grain: "week" }).grain, "week")
eq("build: finer than the data is ignored", buildDataset(profileTable("date,v\n2025-01,1\n2025-02,2\n2025-03,3\n2025-04,4\n2025-05,5"), { grain: "day" }).grain, "month")
const wk = buildDataset(profileTable("date,v\n" + Array.from({ length: 20 }, (_, i) => day(i * 7) + "," + i).join("\n")))
eq("build: a date every 7 days counts as weekly", [wk.grain, wk.periods.length], ["week", 20])
const mo = buildDataset(profileTable("date,v\n" + Array.from({ length: 10 }, (_, i) => `2025-${String(i + 1).padStart(2, "0")}-01,${i}`).join("\n")))
eq("build: the first of each month counts as monthly", [mo.grain, mo.periods.length], ["month", 10])

// targets
const bt = buildDataset(profileTable("team,budget,spent\nA,100,90\nB,50,60\nC,80,40"))
eq("target: budget is the goal for spent", [bt.metrics.map((m) => m.label), !!bt.metrics[0].target, bt.rows[0][bt.metrics[0].target!]], [["Spent"], true, 100])
const st = buildDataset(profileTable("month,orders,sales,sales target\nJan,5,100,120\nFeb,6,110,120\nMar,7,130,120"))
eq("target: pairs by shared word", st.metrics.map((m) => [m.label, !!m.target]), [["Orders", false], ["Sales", true]])
eq("target: a lone goal column stays a number", profileTable("team,goal\nA,1\nB,2").columns[1].role, "metric")
const ov = buildDataset(profileTable("team,budget,spent\nA,100,90\nB,50,60"), { roles: { budget: "metric" } })
eq("target: the owner can turn it back into a number", ov.metrics.map((m) => m.label), ["Budget", "Spent"])

console.log(fails ? `\n${fails} FAILED` : "\nall passed")
process.exit(fails ? 1 : 0)
