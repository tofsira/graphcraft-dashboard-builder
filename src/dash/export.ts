// A picture of part of the dashboard, drawn by the browser itself: copy the node with
// its styles, wrap the copy in an SVG, paint that on a canvas. Nothing leaves the computer.
const CREDIT = "Made with Graph Craft  |  chart-atlas-iota.vercel.app" // change when a domain is set

const dataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = no; r.readAsDataURL(b) })
const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;")

/** the @font-face rules the copy uses, with the font files written into them */
async function fontCss(used: Set<string>) {
  const out: Promise<string>[] = []
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList
    try { rules = sheet.cssRules } catch { continue }
    for (const r of rules) {
      if (!(r instanceof CSSFontFaceRule) || !used.has(r.style.getPropertyValue("font-family").replace(/["']/g, ""))) continue
      const src = /url\(["']?([^"')]+)/.exec(r.style.getPropertyValue("src"))?.[1]
      if (src) out.push(fetch(new URL(src, sheet.href ?? document.baseURI)).then((x) => x.blob()).then(dataUrl).then((d) => r.cssText.replace(/src:[^;]+;/, `src: url("${d}");`)))
    }
  }
  return (await Promise.all(out)).join("\n")
}

// shortcut: pictures loaded from a web address come out blank; fetch them into the copy if that matters
function copy(node: HTMLElement, used: Set<string>) {
  const clone = node.cloneNode(true) as HTMLElement
  const from = [node, ...node.querySelectorAll("*")], to = [clone, ...clone.querySelectorAll("*")]
  from.forEach((el, i) => {
    const cs = getComputedStyle(el), at = to[i] as HTMLElement
    for (let k = 0; k < cs.length; k++) at.style.setProperty(cs[k], cs.getPropertyValue(cs[k]))
    at.style.animation = "none"; at.style.transition = "none"
    // a scrollbar has no place in a picture
    if (/auto|scroll/.test(cs.overflow)) at.style.overflow = "hidden"
    if (el.classList.contains("widget-card")) at.style.boxShadow = "none"
    if (el instanceof HTMLTextAreaElement) at.textContent = el.value
    if (el instanceof HTMLInputElement) at.setAttribute("value", el.value)
    cs.fontFamily.split(",").forEach((f) => used.add(f.trim().replace(/["']/g, "")))
  })
  clone.querySelectorAll("[data-noexport], .react-resizable-handle").forEach((e) => e.remove())
  return clone
}

const paint = (el: HTMLElement | null): string => {
  if (!el) return "#ffffff"
  const c = getComputedStyle(el).backgroundColor
  return c === "rgba(0, 0, 0, 0)" || c === "transparent" ? paint(el.parentElement) : c
}

/** a chart still drawing itself has no value labels yet: wait until it holds still */
async function settled(node: HTMLElement) {
  let last = ""
  for (let i = 0; i < 15 && node.innerHTML !== last; i++) {
    last = node.innerHTML
    await new Promise((r) => setTimeout(r, 400))
  }
}

/** the whole picture as one SVG file: the copy of the page plus the credit line */
async function buildSvg(node: HTMLElement) {
  await settled(node)
  const used = new Set<string>(), w = node.offsetWidth, h = node.offsetHeight
  const clone = copy(node, used)
  Object.assign(clone.style, { margin: "0", position: "relative", left: "0", top: "0", transform: "none" })
  const pad = 16, foot = 28, W = w + pad * 2, H = h + pad + foot, scale = 2
  const ink = getComputedStyle(node).color, font = getComputedStyle(document.body).fontFamily
  // what the filters leave out is said on the picture, or the numbers would read as the whole
  const kept = node.closest("[data-filtered]")?.getAttribute("data-filtered")
  const line = (x: number, anchor: string, text: string) => `<text x="${x}" y="${H - 10}" text-anchor="${anchor}" font-size="11" font-family="${xml(font)}" fill="${ink}" opacity="0.65">${xml(text)}</text>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<style>${await fontCss(used)}</style><rect width="100%" height="100%" fill="${paint(node.parentElement)}"/>` +
    `<foreignObject x="${pad}" y="${pad}" width="${w}" height="${h}">${new XMLSerializer().serializeToString(clone)}</foreignObject>` +
    line(W - pad, "end", CREDIT) + (kept ? line(pad, "start", kept) : "") + `</svg>`
  return { svg, W, H, scale }
}

const save = (blob: Blob, name: string, ext: string) => {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = (name.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "chart") + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export async function savePng(node: HTMLElement, name: string) {
  const { blob } = await toPng(node)
  save(blob, name, ".png")
}

/** the picture as a PNG blob, used by the download and by the self-contained embed */
async function toPng(node: HTMLElement, outScale = 2) {
  const { svg, W, H, scale } = await buildSvg(node)
  const k = outScale / scale
  const img = new Image()
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)
  await img.decode()
  const canvas = document.createElement("canvas")
  canvas.width = W * scale * k; canvas.height = H * scale * k
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"))
  return { blob, W, H }
}

/** the same picture as a real .svg file: text stays text and can be edited in a drawing app */
export async function saveSvgFile(node: HTMLElement, name: string) {
  const { svg } = await buildSvg(node)
  save(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), name, ".svg")
}

/** copy without the async clipboard API: works when the window is not focused */
export function oldCopy(text: string) {
  const ta = document.createElement("textarea")
  ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.top = "-1000px"; ta.style.opacity = "0"
  document.body.appendChild(ta); ta.select()
  const ok = (() => { try { return document.execCommand("copy") } catch { return false } })()
  ta.remove()
  return ok
}

/** a snippet that carries the picture inside itself, so it works with no server */
export async function embedText(node: HTMLElement, name: string) {
  const { blob, W } = await toPng(node, 1)
  const buf = new Uint8Array(await blob.arrayBuffer())
  let bin = ""
  for (const b of buf) bin += String.fromCharCode(b)
  const src = `data:image/png;base64,${btoa(bin)}`
  return `<figure>\n  <img src="${src}" width="${W}" alt="${name.replace(/"/g, "&quot;")}" loading="lazy">\n  <figcaption>${CREDIT}</figcaption>\n</figure>`
}

/** save, and say so plainly when this browser cannot */
export const download = (node: HTMLElement | null, name: string) => {
  if (node) savePng(node, name).catch(() => alert("This browser could not save the picture. Try Chrome or Edge."))
}
