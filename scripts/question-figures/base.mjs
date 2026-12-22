// Shared look for every question figure: one ink, one accent, one type stack,
// so a chart, a chat and a circuit read as the same exam paper. Figures are laid
// out at phone width (CSS px) and rasterised at 3x.
export const WIDTH = 400
export const c = {
  ink: '#1d1d1f', muted: '#55555a', line: '#c7c7cc', grid: '#e5e5ea', paper: '#ffffff', wash: '#f5f5f7',
  maroon: '#800000', blue: '#1e40af', green: '#15803d', amber: '#b45309', water: '#cfe3f7',
}
export const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch])

/** Wrap a figure body (HTML or inline SVG) in the shared page. */
export function page(body, { width = WIDTH, css = '' } = {}) {
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:${c.paper}}
#fig{width:${width}px;padding:16px;background:${c.paper};color:${c.ink};font:15px/1.4 "Segoe UI",Roboto,system-ui,sans-serif}
#fig svg{display:block;width:100%;height:auto;overflow:visible}
#fig svg text{font-family:"Segoe UI",Roboto,system-ui,sans-serif;fill:${c.ink}}
${css}</style><div id="fig">${body}</div>`
}
