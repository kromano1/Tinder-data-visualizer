/* "Your funnel": a flow chart from likes sent to matches/conversations and how long they ran (Tinder or Hinge).
   One layout feeds both the on-page SVG and the canvas used for PDF/JPEG exports. */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  // fills are fixed so the chart reads the same in light/dark mode and in exports
  const COLORS = {
    likes: '#2a78d6', they: '#7b5cf0', conv: '#1baf7a', none: '#d03b3b', short: '#6fcf9f', long: '#0b8a4a',
  };

  // Columns of nodes and the flows between them, for Tinder (likes → matches → messaged → length)
  // or Hinge's CSV export (likes / they messaged first → conversations → length).
  function spec(f, compact) {
    const P = (a, b) => (b ? fmtPct(a / b) : '');
    const N = (id, label, value, color, long, short) => ({ id, label, value, color, pct: compact ? short : long });
    if (f.kind === 'tinder') {
      return {
        columns: [
          [N('likes', 'Likes sent', f.likes, COLORS.likes, f.profiles ? `${P(f.likes, f.profiles)} of profiles` : '', f.profiles ? `${P(f.likes, f.profiles)} liked` : '')],
          [N('match', 'Match', f.matches, COLORS.conv, `${P(f.matches, f.likes)} of likes`, P(f.matches, f.likes)),
           N('nomatch', 'No match', f.noMatch, COLORS.none, `${P(f.noMatch, f.likes)} of likes`, P(f.noMatch, f.likes))],
          [N('msg', 'You messaged', f.messaged, COLORS.they, `${P(f.messaged, f.matches)} of matches`, P(f.messaged, f.matches)),
           N('nomsg', 'No message', f.notMessaged, '#b9b6ad', `${P(f.notMessaged, f.matches)} of matches`, P(f.notMessaged, f.matches))],
          [N('short', 'Under 5 messages', f.under5, COLORS.short, `${P(f.under5, f.messaged)} of chats`, P(f.under5, f.messaged)),
           N('long', '5+ messages', f.fivePlus, COLORS.long, `${P(f.fivePlus, f.messaged)} of chats`, P(f.fivePlus, f.messaged))],
        ],
        links: [['likes', 'match', f.matches], ['likes', 'nomatch', f.noMatch], ['match', 'msg', f.messaged], ['match', 'nomsg', f.notMessaged],
          ['msg', 'short', f.under5], ['msg', 'long', f.fivePlus]],
        aria: `Funnel: ${f.likes} likes sent, ${f.matches} matches, ${f.noMatch} likes without a match; you messaged ${f.messaged} matches and not ${f.notMessaged}; ${f.under5} chats under 5 of your messages and ${f.fivePlus} with 5 or more.`,
      };
    }
    return {
      columns: [
        [N('they', 'They messaged first', f.theyFirst, COLORS.they, f.theyFirst ? `${P(f.theyFirst, f.conv)} of conversations` : '', f.theyFirst ? P(f.theyFirst, f.conv) : ''),
         N('likes', 'Likes sent', f.likes, COLORS.likes, f.profiles ? `${P(f.likes, f.profiles)} of profiles` : '', f.profiles ? `${P(f.likes, f.profiles)} liked` : '')],
        [N('conv', 'Conversation', f.conv, COLORS.conv, f.conv ? `you started ${P(f.started, f.conv)}` : '', f.conv ? `${P(f.started, f.conv)} yours` : ''),
         N('none', 'No conversation', f.noConv, COLORS.none, `${P(f.noConv, f.likes)} of likes`, P(f.noConv, f.likes))],
        [N('short', 'Under 5 messages', f.under5, COLORS.short, `${P(f.under5, f.conv)} of conversations`, P(f.under5, f.conv)),
         N('long', '5+ messages', f.fivePlus, COLORS.long, `${P(f.fivePlus, f.conv)} of conversations`, P(f.fivePlus, f.conv))],
      ],
      links: [['they', 'conv', f.theyFirst], ['likes', 'conv', f.started], ['likes', 'none', f.noConv], ['conv', 'short', f.under5], ['conv', 'long', f.fivePlus]],
      aria: `Funnel: ${f.likes} likes sent, ${f.started} conversations you started, ${f.theyFirst} where they messaged first, ${f.noConv} likes with no conversation; ${f.under5} conversations under 5 messages and ${f.fivePlus} with 5 or more.`,
    };
  }

  function layout(f, W, H, compact) {
    const sp = spec(f, compact);
    const top = 30, bottom = 10, gap = 22, nodeW = 14;
    // on wide layouts labels for the outer columns sit in side margins, off the coloured flows
    const GL = compact ? 0 : 175, GR = compact ? 0 : 175;
    const cols = sp.columns.map(c => c.filter(n => n.value > 0));
    const maxTotal = Math.max(1, ...cols.map(c => c.reduce((a, n) => a + n.value, 0)));
    const maxN = Math.max(1, ...cols.map(c => c.length));
    // small flows get a minimum thickness so later stages stay visible; percentages carry the exact shares
    const MINH = 16;
    let k = (H - top - bottom - gap * (maxN - 1)) / maxTotal;
    const h = v => (v > 0 ? Math.max(MINH, v * k) : 0);
    const linkList = sp.links.filter(([a, b, v]) => v > 0);
    const nodeH = n => Math.max(h(n.value),
      linkList.filter(l => l[0] === n.id).reduce((a, l) => a + h(l[2]), 0),
      linkList.filter(l => l[1] === n.id).reduce((a, l) => a + h(l[2]), 0));
    const colH = c => c.reduce((a, n) => a + nodeH(n), 0) + gap * (c.length - 1);
    for (let i = 0; i < 30 && Math.max(...cols.map(colH)) > H - top - bottom; i++) k *= 0.95;
    const last = cols.length - 1;
    const nodes = {};
    cols.forEach((col, ci) => {
      const x = GL + (last ? ci * (W - GL - GR - nodeW) / last : 0);
      const side = ci === 0 ? (compact ? 'right' : 'left') : ci === last ? (compact ? 'left' : 'right') : 'right';
      let y = top;
      for (const n of col) { const nh = nodeH(n); nodes[n.id] = { ...n, x, y, w: nodeW, h: nh, side, outY: 0, inY: 0 }; y += nh + gap; }
    });
    // flows: each node's outgoing and incoming bands stack in the order the links are listed
    const links = [];
    for (const [from, to, value] of sp.links) {
      const a = nodes[from], b = nodes[to];
      if (!(value > 0) || !a || !b) continue;
      const hh = h(value), sy = a.y + a.outY, ty = b.y + b.inY;
      a.outY += hh; b.inY += hh;
      const xs = a.x + a.w, xt = b.x, mx = (xs + xt) / 2;
      const d = `M${xs},${sy} C${mx},${sy} ${mx},${ty} ${xt},${ty} L${xt},${ty + hh} C${mx},${ty + hh} ${mx},${sy + hh} ${xs},${sy + hh} Z`;
      links.push({ from, to, value, d, x0: xs, x1: xt, c0: a.color, c1: b.color });
    }
    const list = Object.values(nodes);
    // place labels, then push apart labels in the same column so they never overlap
    for (const n of list) n.lp = labelPos(n);
    const byCol = {};
    for (const n of list) (byCol[n.x] ||= []).push(n);
    const spaceColumn = col => {
      col.sort((a, b) => a.lp.y - b.lp.y);
      for (let i = 1; i < col.length; i++) col[i].lp.y = Math.max(col[i].lp.y, col[i - 1].lp.y + LABEL_GAP);
    };
    Object.values(byCol).forEach(spaceColumn);
    // labels from different columns: estimate their boxes and move the right-hand one down if they touch
    const box = n => {
      const w = Math.max(n.label.length * 8.2, n.value.toLocaleString().length * 11.5, (n.pct || '').length * 7.6);
      const x0 = n.lp.anchor === 'end' ? n.lp.x - w : n.lp.anchor === 'middle' ? n.lp.x - w / 2 : n.lp.x;
      return { x0, x1: x0 + w, y0: n.lp.y - 16, y1: n.lp.y + (n.pct ? 42 : 24) };
    };
    for (let pass = 0; pass < 3; pass++) {
      for (const a of list) for (const b of list) {
        if (a.x >= b.x) continue;
        const A = box(a), B = box(b);
        if (A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1) { b.lp.y = A.y1 + 18; spaceColumn(byCol[b.x]); }
      }
    }
    return { nodes: list, links, W, H, aria: sp.aria, order: sp.columns.flat().map(n => n.id) };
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
    const svg = el('svg', { viewBox: `-4 -4 ${W + 8} ${H + 8}`, class: compact ? 'funnel-svg compact' : 'funnel-svg', role: 'img', 'aria-label': lay.aria });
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
      // list in reading order: Likes first, then each column top to bottom
      const order = lay.order.slice().sort((a, b) => (a === 'likes' ? -1 : b === 'likes' ? 1 : 0));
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
