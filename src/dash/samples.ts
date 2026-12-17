// Example tables people can try before bringing their own. Generated, so they stay small in the bundle.
function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
}

function shopSales() {
  const r = rng(7), regions = ["North", "South", "East", "West"], products = ["Shoes", "Bags", "Hats", "Socks", "Coats"]
  const lines = ["date,region,product,orders,sales"]
  for (let d = 0; d < 182; d += 7) {
    const dt = new Date(Date.UTC(2025, 0, 1 + d)).toISOString().slice(0, 10)
    regions.forEach((rg, ri) => products.forEach((p, pi) => {
      const o = Math.round((20 + ri * 6 + pi * 3) * (1 + d / 400) * (0.8 + r() * 0.4))
      lines.push(`${dt},${rg},${p},${o},${(o * (18 + pi * 9)).toFixed(2)}`)
    }))
  }
  return lines.join("\n")
}

function webTraffic() {
  const r = rng(11), sources = ["Google", "Newsletter", "Instagram", "TikTok", "Direct"]
  const lines = ["Month;Source;Visits;Signups;Bounce rate"]
  const months = ["Jan 2024", "Feb 2024", "Mar 2024", "Apr 2024", "May 2024", "Jun 2024", "Jul 2024", "Aug 2024", "Sep 2024", "Oct 2024", "Nov 2024", "Dec 2024"]
  months.forEach((m, mi) => sources.forEach((s, si) => {
    const v = Math.round((3000 - si * 450) * (1 + mi * 0.05) * (0.85 + r() * 0.3))
    lines.push(`${m};${s};${v};${Math.round(v * (0.02 + r() * 0.02))};${(30 + r() * 30).toFixed(1)}%`)
  }))
  return lines.join("\n")
}

function teamBudget() {
  const lines = ["Team,Category,Budget,Spent"]
  const rows: [string, string, number, number][] = [
    ["Design", "Software", 12000, 10400], ["Design", "Travel", 6000, 3100], ["Design", "Hiring", 20000, 18000],
    ["Engineering", "Software", 40000, 44500], ["Engineering", "Travel", 9000, 7200], ["Engineering", "Hiring", 65000, 52000],
    ["Marketing", "Software", 15000, 12900], ["Marketing", "Travel", 14000, 15800], ["Marketing", "Events", 30000, 26400],
    ["Sales", "Software", 11000, 9800], ["Sales", "Travel", 26000, 29100], ["Sales", "Events", 18000, 12500],
  ]
  rows.forEach((x) => lines.push(x.join(",")))
  return lines.join("\n")
}

export const TEMPLATE_CSVS = [
  { id: "shop", name: "Shop sales", csv: shopSales() },
  { id: "web", name: "Website traffic", csv: webTraffic() },
  { id: "budget", name: "Team budget", csv: teamBudget() },
]
