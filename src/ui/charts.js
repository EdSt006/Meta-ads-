// Minimal SVG chart kit: line charts with crosshair tooltip + legend,
// following the dataviz method (thin marks, recessive grid, fixed-order
// categorical palette, table fallback, both color modes via CSS vars).

const NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}

export const SERIES_COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];

export function fmtMoney(v) {
  const a = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(2)}M`;
  if (a >= 1e4) return `${sign}$${Math.round(a / 1e3)}k`;
  if (a >= 1e3) return `${sign}$${(a / 1e3).toFixed(1)}k`;
  return `${sign}$${Math.round(a)}`;
}
export function fmtNum(v) {
  const a = Math.abs(v);
  if (a >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (a >= 1e4) return `${Math.round(v / 1e3)}k`;
  if (a >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
  return `${Math.round(v * 10) / 10}`;
}
export function fmtPct(v, dp = 1) { return `${(v * 100).toFixed(dp)}%`; }

// series: [{ name, points: [{x, y}], color? , dashed? }]
export function lineChart(container, { series, yFmt = fmtNum, xFmt = (x) => `W${x}`, height = 220, title = null }) {
  container.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'chart';
  if (title) {
    const t = document.createElement('div');
    t.className = 'chart-title';
    t.textContent = title;
    wrap.appendChild(t);
  }
  const width = Math.max(320, container.clientWidth || 620);
  const pad = { l: 52, r: 34, t: 10, b: 22 };
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart-svg', role: 'img' });
  const all = series.flatMap(s => s.points).filter(p => p.y != null && Number.isFinite(p.y));
  if (!all.length) { wrap.appendChild(svg); container.appendChild(wrap); return; }
  const xs = all.map(p => p.x), ys = all.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(0, ...ys), y1 = Math.max(0, ...ys);
  if (y0 === y1) y1 = y0 + 1;
  const yPadTop = (y1 - y0) * 0.08;
  y1 += yPadTop;
  const X = (x) => pad.l + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * (width - pad.l - pad.r);
  const Y = (y) => pad.t + (1 - (y - y0) / (y1 - y0)) * (height - pad.t - pad.b);

  // gridlines: 4 recessive hairlines + labels
  for (let i = 0; i <= 4; i++) {
    const yv = y0 + (i / 4) * (y1 - y0);
    const yy = Y(yv);
    el('line', { x1: pad.l, x2: width - pad.r, y1: yy, y2: yy, class: i === 0 ? 'axis-base' : 'gridline' }, svg);
    const txt = el('text', { x: pad.l - 6, y: yy + 3, class: 'axis-label', 'text-anchor': 'end' }, svg);
    txt.textContent = yFmt(yv);
  }
  // x labels: ~6
  const ticks = Math.min(6, Math.max(2, Math.floor((x1 - x0) / 4)));
  for (let i = 0; i <= ticks; i++) {
    const xv = Math.round(x0 + (i / ticks) * (x1 - x0));
    const txt = el('text', { x: X(xv), y: height - 6, class: 'axis-label', 'text-anchor': 'middle' }, svg);
    txt.textContent = xFmt(xv);
  }

  series.forEach((s, i) => {
    const color = s.color ?? SERIES_COLORS[i % SERIES_COLORS.length];
    const pts = s.points.filter(p => p.y != null && Number.isFinite(p.y));
    if (!pts.length) return;
    const d = pts.map((p, j) => `${j === 0 ? 'M' : 'L'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
    el('path', { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': s.dashed ? '5 4' : 'none' }, svg);
    // sparse survey-style data: draw markers
    if (pts.length <= 20) pts.forEach(p => el('circle', { cx: X(p.x), cy: Y(p.y), r: 3, fill: color }, svg));
  });

  // crosshair + tooltip layer
  const cross = el('line', { y1: pad.t, y2: height - pad.b, class: 'crosshair', visibility: 'hidden' }, svg);
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.style.display = 'none';
  const hover = el('rect', { x: pad.l, y: pad.t, width: width - pad.l - pad.r, height: height - pad.t - pad.b, fill: 'transparent' }, svg);
  hover.addEventListener('mousemove', (evt) => {
    const rect = svg.getBoundingClientRect();
    const mx = (evt.clientX - rect.left) * (width / rect.width);
    const xv = Math.round(x0 + (mx - pad.l) / (width - pad.l - pad.r) * (x1 - x0));
    cross.setAttribute('x1', X(xv)); cross.setAttribute('x2', X(xv));
    cross.setAttribute('visibility', 'visible');
    const rows = series.map((s, i) => {
      const p = s.points.find(q => q.x === xv);
      if (!p || p.y == null) return '';
      const color = s.color ?? SERIES_COLORS[i % SERIES_COLORS.length];
      return `<div class="tip-row"><span class="swatch" style="background:${color}"></span>${s.name}: <b>${yFmt(p.y)}</b></div>`;
    }).join('');
    tip.innerHTML = `<div class="tip-head">${xFmt(xv)}</div>${rows}`;
    tip.style.display = 'block';
    tip.style.left = `${Math.min(evt.clientX - rect.left + 14, rect.width - 170)}px`;
    tip.style.top = `${evt.clientY - rect.top - 10}px`;
  });
  hover.addEventListener('mouseleave', () => { cross.setAttribute('visibility', 'hidden'); tip.style.display = 'none'; });

  const plotWrap = document.createElement('div');
  plotWrap.className = 'chart-plot';
  plotWrap.appendChild(svg);
  plotWrap.appendChild(tip);
  wrap.appendChild(plotWrap);

  if (series.length >= 2) {
    const legend = document.createElement('div');
    legend.className = 'legend';
    legend.innerHTML = series.map((s, i) => `<span class="legend-item"><span class="swatch" style="background:${s.color ?? SERIES_COLORS[i % SERIES_COLORS.length]}"></span>${s.name}</span>`).join('');
    wrap.appendChild(legend);
  }

  // accessible table fallback
  const details = document.createElement('details');
  details.className = 'chart-table';
  const xsAll = [...new Set(series.flatMap(s => s.points.map(p => p.x)))].sort((a, b) => a - b);
  details.innerHTML = `<summary>Data table</summary><div class="table-scroll"><table><thead><tr><th>Week</th>${series.map(s => `<th>${s.name}</th>`).join('')}</tr></thead><tbody>${xsAll.map(x => `<tr><td>${xFmt(x)}</td>${series.map(s => { const p = s.points.find(q => q.x === x); return `<td>${p && p.y != null ? yFmt(p.y) : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  wrap.appendChild(details);
  container.appendChild(wrap);
}

export function statTile(label, value, sub = null, status = null) {
  return `<div class="tile"><div class="tile-label">${label}</div><div class="tile-value${status ? ` tile-${status}` : ''}">${value}</div>${sub ? `<div class="tile-sub">${sub}</div>` : ''}</div>`;
}
