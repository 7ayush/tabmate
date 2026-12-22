// Plain SVG bar chart. data: [{label, seconds}]
const NS = 'http://www.w3.org/2000/svg';
const el = (name, attrs = {}, text) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};
export const fmtDuration = (sec) => {
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
};

export function renderBarChart(container, data, { width = 600, height = 180 } = {}) {
  const pad = { l: 8, r: 8, t: 16, b: 28 };
  const max = Math.max(1, ...data.map((d) => d.seconds));
  const slot = (width - pad.l - pad.r) / data.length;
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', role: 'img', 'aria-label': 'Screen time bar chart' });
  svg.append(el('line', { class: 'chart-axis', x1: pad.l, x2: width - pad.r, y1: height - pad.b, y2: height - pad.b }));
  data.forEach((d, i) => {
    const h = ((height - pad.t - pad.b) * d.seconds) / max;
    const x = pad.l + i * slot + slot * 0.15;
    const bar = el('rect', { x, y: height - pad.b - h, width: slot * 0.7, height: h, class: 'chart-bar', rx: 3 });
    bar.append(el('title', {}, `${d.label}: ${fmtDuration(d.seconds)}`));
    svg.append(bar);
    svg.append(el('text', { class: 'chart-value', x: x + slot * 0.35, y: height - pad.b - h - 3, 'text-anchor': 'middle' }, d.seconds ? fmtDuration(d.seconds) : ''));
    svg.append(el('text', { class: 'chart-label', x: x + slot * 0.35, y: height - 12, 'text-anchor': 'middle' }, d.label.slice(5)));
  });
  container.replaceChildren(svg);
}
