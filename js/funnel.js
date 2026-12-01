/* "Your Hinge funnel": a flow chart from likes sent to conversations and how long they ran.
   One layout feeds both the on-page SVG and the canvas used for PDF/JPEG exports. */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  // fills are fixed so the chart reads the same in light/dark mode and in exports
  const COLORS = {
    likes: '#2a78d6', they: '#7b5cf0', conv: '#1baf7a', none: '#d03b3b', short: '#6fcf9f', long: '#0b8a4a',
  };

  // f: { likes, started, theyFirst, conv, noConv, under5, fivePlus }
  function layout(f, W, H, compact) {
    const top = 30, bottom = 10, gap = 22, nodeW = 14;
    // on wide layouts labels for the outer columns sit in side margins, off the coloured flows
    const GL = compact ? 0 : 175, GR = compact ? 0 : 175;
    const total = Math.max(1, f.likes + f.theyFirst);
    const k = (H - top - bottom - gap) / total;
    const h = v => (v > 0 ? Math.max(3, v * k) : 0);
    const x0 = GL, x1 = GL + (W - GL - GR - nodeW) / 2, x2 = W - GR - nodeW;
    const outerL = compact ? 'right' : 'left', outerR = compact ? 'left' : 'right';
    const nodes = {};
    const node = (id, label, value, x, y, color, side) => (nodes[id] = { id, label, value, x, y, w: nodeW, h: h(value), color, side, pct: pcts[id] || '' });
    // percentage shown under each label
    const P = (a, b) => (b ? fmtPct(a / b) : '');
    // short forms on small screens so labels from neighbouring columns don't run into each other
    const pcts = compact ? {
      they: f.theyFirst ? P(f.theyFirst, f.conv) : '',
      likes: f.profiles ? `${P(f.likes, f.profiles)} liked` : '',
      conv: f.conv ? `${P(f.started, f.conv)} yours` : '',
      none: P(f.noConv, f.likes),
      short: P(f.under5, f.conv),
      long: P(f.fivePlus, f.conv),
    } : {
      they: f.theyFirst ? `${P(f.theyFirst, f.conv)} of conversations` : '',
      likes: f.profiles ? `${P(f.likes, f.profiles)} of profiles` : '',
      conv: f.conv ? `you started ${P(f.started, f.conv)}` : '',
      none: `${P(f.noConv, f.likes)} of likes`,
      short: `${P(f.under5, f.conv)} of conversations`,
      long: `${P(f.fivePlus, f.conv)} of conversations`,
    };
    const hT = h(f.theyFirst);
    node('they', 'They messaged first', f.theyFirst, x0, top, COLORS.they, outerL);
    node('likes', 'Likes sent', f.likes, x0, top + (hT ? hT + gap : 0), COLORS.likes, outerL);
    const hC = h(f.conv);
    node('conv', 'Conversation', f.conv, x1, top, COLORS.conv, 'right');
    node('none', 'No conversation', f.noConv, x1, top + (hC ? hC + gap : 0), COLORS.none, 'right');
    const hS = h(f.under5);
    node('short', 'Under 5 messages', f.under5, x2, top, COLORS.short, outerR);
    node('long', '5+ messages', f.fivePlus, x2, top + (hS ? hS + gap / 2 : 0), COLORS.long, outerR);

    const links = [];
    // a band from a slice of one node's right edge to a slice of another node's left edge
    const band = (from, to, value, sy, ty) => {
      if (!(value > 0)) return;
      const a = nodes[from], b = nodes[to], hh = h(value);
      const xs = a.x + a.w, xt = b.x, mx = (xs + xt) / 2;
      const d = `M${xs},${sy} C${mx},${sy} ${mx},${ty} ${xt},${ty} L${xt},${ty + hh} C${mx},${ty + hh} ${mx},${sy + hh} ${xs},${sy + hh} Z`;
      links.push({ from, to, value, d, x0: xs, x1: xt, c0: a.color, c1: b.color });
    };
    const L = nodes.likes, C = nodes.conv;
    band('they', 'conv', f.theyFirst, nodes.they.y, C.y);
    band('likes', 'conv', f.started, L.y, C.y + hT);
    band('likes', 'none', f.noConv, L.y + h(f.started), nodes.none.y);
    band('conv', 'short', f.under5, C.y, nodes.short.y);
    band('conv', 'long', f.fivePlus, C.y + hS, nodes.long.y);
    const list = Object.values(nodes).filter(n => n.value > 0);
    // place labels, then push apart labels in the same column so they never overlap
    for (const n of list) n.lp = labelPos(n);
    const cols = {};
    for (const n of list) (cols[n.x] ||= []).push(n);
    const spaceColumn = col => {
      col.sort((a, b) => a.lp.y - b.lp.y);
      for (let i = 1; i < col.length; i++) col[i].lp.y = Math.max(col[i].lp.y, col[i - 1].lp.y + (compact ? 104 : LABEL_GAP));
    };
    Object.values(cols).forEach(spaceColumn);
    // labels from different columns: estimate their boxes and move the right-hand one down if they touch
    const sc = compact ? 1.45 : 1; // phone labels are drawn larger (see .funnel-svg.compact)
    const box = n => {
      const w = sc * Math.max(n.label.length * 8.2, n.value.toLocaleString().length * 11.5, (n.pct || '').length * 7.6);
      const x0 = n.lp.anchor === 'end' ? n.lp.x - w : n.lp.anchor === 'middle' ? n.lp.x - w / 2 : n.lp.x;
      return { x0, x1: x0 + w, y0: n.lp.y - 16 * sc, y1: n.lp.y + sc * (n.pct ? 42 : 24) };
    };
    for (let pass = 0; pass < 3; pass++) {
      for (const a of list) for (const b of list) {
        if (a.x >= b.x) continue;
        const A = box(a), B = box(b);
        if (A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1) { b.lp.y = A.y1 + 18; spaceColumn(cols[b.x]); }
      }
    }
    return { nodes: list, links, W, H };
  }
  const LABEL_GAP = 72;
  function fmtPct(v) { const p = v * 100; return (p > 0 && p < 10 ? p.toFixed(1) : Math.round(p)) + '%'; }

  // label position for a node: beside the bar, never over another bar
  function labelPos(n) {
    const cy = n.y + Math.max(8, Math.min(n.h / 2, 14));
    if (n.side === 'right') return { x: n.x + n.w + 12, y: cy, anchor: 'start' };
    if (n.side === 'left') return { x: n.x - 12, y: cy, anchor: 'end' };
    return { x: n.x + n.w / 2, y: n.y + (n.h > 40 ? n.h / 2 : n.h + 2) - (n.h > 40 ? 8 : -12), anchor: 'middle' };
  }

  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
    if (parent) parent.append(e);
    return e;
  }

  function renderSVG(host, f) {
    // phones and tablets: chart without labels plus a colour-keyed list underneath (labels can't fit beside small bars)
    const compact = !!(host.clientWidth && host.clientWidth < 820);
    const W = compact ? 600 : 1000, H = compact ? 380 : 470;
    const lay = layout(f, W, H, compact);
    const svg = el('svg', { viewBox: `-4 -4 ${W + 8} ${H + 8}`, class: compact ? 'funnel-svg compact' : 'funnel-svg', role: 'img',
      'aria-label': `Funnel: ${f.likes} likes sent, ${f.started} conversations you started, ${f.theyFirst} where they messaged first, ${f.noConv} likes with no conversation; ${f.under5} conversations under 5 messages and ${f.fivePlus} with 5 or more.` });
    const defs = el('defs', {}, svg);
    lay.links.forEach((l, i) => {
      const g = el('linearGradient', { id: `fg${i}`, gradientUnits: 'userSpaceOnUse', x1: l.x0, x2: l.x1, y1: 0, y2: 0 }, defs);
      el('stop', { offset: '0%', 'stop-color': l.c0 }, g);
      el('stop', { offset: '100%', 'stop-color': l.c1 }, g);
      const p = el('path', { d: l.d, fill: `url(#fg${i})`, 'fill-opacity': '0.5', class: 'funnel-link' }, svg);
      el('title', {}, p).textContent = `${l.value.toLocaleString()}`;
    });
    for (const n of lay.nodes) {
      const r = el('rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: 4, fill: n.color }, svg);
      el('title', {}, r).textContent = `${n.label}: ${n.value.toLocaleString()}`;
      if (compact) continue;
      const lp = n.lp;
      const t = el('text', { x: lp.x, y: lp.y, 'text-anchor': lp.anchor, class: 'funnel-label' }, svg);
      el('tspan', { x: lp.x, dy: '-0.2em' }, t).textContent = n.label;
      el('tspan', { x: lp.x, dy: '1.25em', class: 'funnel-value' }, t).textContent = n.value.toLocaleString();
      if (n.pct) el('tspan', { x: lp.x, dy: '1.2em', class: 'funnel-pct' }, t).textContent = n.pct;
    }
    host.replaceChildren(svg);
    if (compact) {
      // full-length percentages for the list
      const full = Object.fromEntries(layout(f, 1000, 470, false).nodes.map(n => [n.id, n.pct]));
      const order = ['likes', 'they', 'conv', 'none', 'short', 'long'];
      const list = document.createElement('div'); list.className = 'funnel-legend';
      for (const id of order) {
        const n = lay.nodes.find(x => x.id === id); if (!n) continue;
        const item = document.createElement('div'); item.className = 'fl-item';
        const sw = document.createElement('i'); sw.style.background = n.color;
        const txt = document.createElement('span'); txt.className = 'fl-text';
        const lab = document.createElement('span'); lab.className = 'fl-label'; lab.textContent = n.label;
        const val = document.createElement('b'); val.className = 'fl-value'; val.textContent = n.value.toLocaleString();
        txt.append(lab, val);
        if (full[id]) { const pc = document.createElement('span'); pc.className = 'fl-pct'; pc.textContent = full[id]; txt.append(pc); }
        item.append(sw, txt); list.append(item);
      }
      host.append(list);
    }
  }

  // Draw onto a canvas context in a w x h box at (x, y); colors for text come from the caller
  function drawCanvas(ctx, f, x, y, w, h, font, textColor, mutedColor) {
    const lay = layout(f, w, h);
    ctx.save();
    ctx.translate(x, y);
    for (const l of lay.links) {
      const g = ctx.createLinearGradient(l.x0, 0, l.x1, 0);
      g.addColorStop(0, l.c0); g.addColorStop(1, l.c1);
      ctx.globalAlpha = 0.5; ctx.fillStyle = g; ctx.fill(new Path2D(l.d)); ctx.globalAlpha = 1;
    }
    for (const n of lay.nodes) {
      ctx.fillStyle = n.color;
      const p = new Path2D(); const r = Math.min(4, n.h / 2, n.w / 2);
      p.moveTo(n.x + r, n.y); p.arcTo(n.x + n.w, n.y, n.x + n.w, n.y + n.h, r); p.arcTo(n.x + n.w, n.y + n.h, n.x, n.y + n.h, r);
      p.arcTo(n.x, n.y + n.h, n.x, n.y, r); p.arcTo(n.x, n.y, n.x + n.w, n.y, r); p.closePath();
      ctx.fill(p);
      const lp = n.lp;
      ctx.textAlign = lp.anchor === 'middle' ? 'center' : lp.anchor === 'end' ? 'right' : 'left';
      ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff';
      ctx.font = font(600, 13); ctx.strokeText(n.label, lp.x, lp.y - 3); ctx.fillStyle = mutedColor; ctx.fillText(n.label, lp.x, lp.y - 3);
      ctx.font = font(800, 17); ctx.strokeText(n.value.toLocaleString(), lp.x, lp.y + 16); ctx.fillStyle = textColor; ctx.fillText(n.value.toLocaleString(), lp.x, lp.y + 16);
      if (n.pct) { ctx.font = font(600, 12.5); ctx.strokeText(n.pct, lp.x, lp.y + 33); ctx.fillStyle = mutedColor; ctx.fillText(n.pct, lp.x, lp.y + 33); }
    }
    ctx.restore();
  }

  global.Funnel = { layout, renderSVG, drawCanvas, COLORS };
})(window);
