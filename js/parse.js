/* Reads a Tinder (data.json) or Hinge (matches.json + user.json …) export and normalizes both
   into the same shape: daily counts, conversations, profile and every other section. */
(function (global) {
  'use strict';

  const MAX_JSON = 500 * 1024 * 1024;   // per JSON file inside the export (zip-bomb guard)
  const MAX_FILE = 1024 * 1024 * 1024;  // whole upload; Hinge zips include photos and videos

  async function readFile(file) {
    if (file.size > MAX_FILE) throw new Error('That file is too large (over 1 GB). Drop just data.json (Tinder) or matches.json (Hinge) instead.');
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.zip') || file.type === 'application/zip') return readZip(file);
    if (file.size > MAX_JSON) throw new Error('That file is too large to open (over 500 MB).');
    const raw = parseJSON(await file.text());
    return detectAndNormalize({ [name || 'file.json']: raw });
  }

  async function readZip(file) {
    if (!global.JSZip) throw new Error('Could not load the zip reader. Unzip the file and drop data.json (Tinder) or matches.json (Hinge) instead.');
    const zip = await global.JSZip.loadAsync(file);
    const jsonEntries = Object.values(zip.files).filter(f => !f.dir && /\.json$/i.test(f.name) && !/(^|\/)__MACOSX\//.test(f.name));
    if (!jsonEntries.length) throw new Error('No data.json (Tinder) or matches.json (Hinge) was found inside that zip file.');
    const files = {};
    for (const entry of jsonEntries) {
      // _data.uncompressedSize is JSZip's record of the entry size; check it before inflating
      const size = entry._data && entry._data.uncompressedSize;
      if (size > MAX_JSON) throw new Error(`${entry.name} inside that zip is too large to open.`);
      const base = entry.name.split('/').pop().toLowerCase();
      try { files[base] = JSON.parse(await entry.async('string')); } catch (e) { /* skip unreadable JSON */ }
    }
    return detectAndNormalize(files);
  }

  function parseJSON(text) {
    try { return JSON.parse(text); } catch (e) {
      throw new Error('That file is not valid JSON. Pick data.json from a Tinder export or matches.json from a Hinge export.');
    }
  }

  const isTinder = v => v && typeof v === 'object' && !Array.isArray(v) && (v.Usage || v.usage);
  const isHingeMatches = v => Array.isArray(v) && v.some(e => e && typeof e === 'object' && ('like' in e || 'match' in e || 'chats' in e || 'block' in e || 'we_met' in e));

  // files: { lowercased file name -> parsed JSON }
  function detectAndNormalize(files) {
    const names = Object.keys(files);
    const tinderKey = names.find(k => k === 'data.json' && isTinder(files[k])) || names.find(k => isTinder(files[k]));
    if (tinderKey) return { ...normalize(files[tinderKey]), platform: 'tinder' };
    const hingeKey = names.find(k => k === 'matches.json' && isHingeMatches(files[k])) || names.find(k => isHingeMatches(files[k]));
    if (hingeKey) return normalizeHinge(files, hingeKey);
    throw new Error('This doesn\'t look like a Tinder or Hinge export. Drop the export zip, Tinder\'s data.json or Hinge\'s matches.json.');
  }

  // ---------- Hinge ----------
  // matches.json: one entry per person, with optional arrays like[], match[], chats[], block[], we_met[].
  // Hinge timestamps have no time zone ("2023-04-02 18:03:15"); they're treated as UTC.
  function hingeDate(t) {
    if (t == null || t === '') return null;
    let s = String(t).trim();
    if (/^\d{4}-\d{2}-\d{2} \d/.test(s)) s = s.replace(' ', 'T');
    if (/^\d{4}-\d{2}-\d{2}T[\d:.]+$/.test(s)) s += 'Z';
    const d = new Date(s);
    return isNaN(d) ? null : d;
  }
  const arr = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? [v] : []);
  const utcDay = d => d.toISOString().slice(0, 10);

  function normalizeHinge(files, matchesKey) {
    const entries = files[matchesKey].filter(e => e && typeof e === 'object');
    const days = {};
    const extras = { likes_with_a_comment: {}, matches_they_started: {}, removes: {} };
    const bump = (obj, d, k, by = 1) => { if (!d) return; const day = utcDay(d); if (k) (obj[day] ||= blankDay())[k] += by; else obj[day] = (obj[day] || 0) + by; };
    const ev = { like: [], match: [], chats: [], block: [], we_met: [] };
    const hinge = [];
    const conversations = [];
    let idx = 0;
    for (const e of entries) {
      idx++;
      const likes = arr(e.like), matches = arr(e.match), chats = arr(e.chats), blocks = arr(e.block), met = arr(e.we_met);
      const likeD = likes.map(l => hingeDate(l && l.timestamp)).filter(Boolean);
      const matchD = matches.map(m => hingeDate(m && m.timestamp)).filter(Boolean);
      const blockD = blocks.map(b => hingeDate(b && b.timestamp)).filter(Boolean);
      for (const d of likeD) bump(days, d, 'likes');
      for (const d of matchD) bump(days, d, 'matches');
      const commented = likes.some(l => l && typeof l.comment === 'string' && l.comment.trim()) ||
        likes.some(l => Array.isArray(l && l.like) && l.like.some(x => x && typeof x.comment === 'string' && x.comment.trim()));
      if (commented && likeD[0]) bump(extras.likes_with_a_comment, likeD[0]);
      if (matchD[0] && !likes.length) bump(extras.matches_they_started, matchD[0]);
      for (const d of blockD) bump(extras.removes, d);
      const msgs = chats.map(c => ({
        text: decodeEntities(String((c && (c.body ?? c.message)) ?? '')),
        date: hingeDate(c && c.timestamp),
        kind: c && c.type && !c.body ? String(c.type).toLowerCase() : '',
      })).filter(m => m.date).sort((a, b) => a.date - b.date);
      for (const m of msgs) bump(days, m.date, 'sent');
      ev.like.push(...likeD); ev.match.push(...matchD); ev.chats.push(...msgs.map(m => m.date)); ev.block.push(...blockD);
      ev.we_met.push(...met.map(x => hingeDate(x && x.timestamp)).filter(Boolean));
      const weMet = met.length ? met.some(x => x && (x.did_meet_subject === true || x.did_meet_subject === 'Yes')) : null;
      hinge.push({ like: likeD[0] || null, commented, match: matchD[0] || null, block: blockD[0] || null, chats: msgs.length, weMet,
        first: [likeD[0], matchD[0], msgs[0] && msgs[0].date].filter(Boolean).sort((a, b) => a - b)[0] || null });
      if (matchD.length) conversations.push({ id: `Match ${conversations.length + 1}`, messages: msgs, matchDate: matchD[0] });
    }
    for (const k of Object.keys(extras)) if (!Object.keys(extras[k]).length) delete extras[k];

    const usageReport = Object.entries(ev).map(([key, dates]) => {
      const keys = dates.map(utcDay).sort();
      return { key, total: dates.length, days: new Set(keys).size, first: keys[0] || null, last: keys[keys.length - 1] || null, skipped: 0 };
    });

    const user = files['user.json'] && typeof files['user.json'] === 'object' ? files['user.json'] : {};
    const sections = {};
    for (const [k, v] of Object.entries(files)) {
      if (k === matchesKey || k === 'user.json') continue;
      sections[k.replace(/\.json$/, '')] = v;
    }
    return { platform: 'hinge', days, extras, conversations, user, sections, usageReport, hinge };
  }

  // Map of our metric name -> possible keys in Usage
  const USAGE_KEYS = {
    opens: ['app_opens'],
    likes: ['swipes_likes', 'likes'],
    passes: ['swipes_passes', 'passes'],
    superlikes: ['superlikes', 'swipes_superlikes'],
    matches: ['matches'],
    sent: ['messages_sent'],
    received: ['messages_received'],
  };

  function pickSeries(usage, keys) {
    for (const k of keys) if (usage[k] && typeof usage[k] === 'object') return usage[k];
    return {};
  }

  // Usage dates are normally "YYYY-MM-DD" or ISO timestamps; accept a few other shapes rather than dropping them.
  function dayKey(k) {
    const s = String(k).trim();
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) return valid(m[1], m[2], m[3]);
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);           // MM/DD/YYYY
    if (m) return valid(m[3], m[1], m[2]);
    if (/^\d{10}$|^\d{13}$/.test(s)) {                                  // Unix seconds / milliseconds
      const d = new Date(s.length === 10 ? +s * 1000 : +s);
      return isNaN(d) ? null : d.toISOString().slice(0, 10);
    }
    const t = Date.parse(s);
    return isNaN(t) ? null : new Date(t).toISOString().slice(0, 10);
  }
  function valid(y, mo, d) {
    const k = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const t = new Date(k + 'T00:00:00Z');
    return !isNaN(t) && t.toISOString().slice(0, 10) === k ? k : null;
  }

  function normalize(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('Unrecognized file format.');
    const usage = raw.Usage || raw.usage;
    if (!usage) throw new Error('This file does not look like a Tinder data export (no "Usage" section found).');

    // Build a day-indexed map: { 'YYYY-MM-DD': { opens, likes, ... } }
    const days = {};
    const usedKeys = new Set();
    // What the file contains, field by field, so people can check nothing was dropped
    const usageReport = [];
    const report = (key, series) => {
      const r = { key, total: 0, days: 0, first: null, last: null, skipped: 0 };
      for (const [date, val] of Object.entries(series)) {
        const d = dayKey(date), n = Number(val);
        if (!d || !isFinite(n)) { r.skipped++; continue; }
        r.total += n; r.days++;
        if (!r.first || d < r.first) r.first = d;
        if (!r.last || d > r.last) r.last = d;
      }
      return r;
    };
    for (const [metric, keys] of Object.entries(USAGE_KEYS)) {
      for (const k of keys) if (usage[k] && typeof usage[k] === 'object') { usedKeys.add(k); usageReport.push(report(k, usage[k])); break; }
      const series = pickSeries(usage, keys);
      for (const [date, val] of Object.entries(series)) {
        const d = dayKey(date);
        const n = Number(val);
        if (!d || !isFinite(n)) continue;
        (days[d] ||= blankDay())[metric] += n;
      }
    }

    // Any other date-keyed series in Usage (newer exports add things like boosts or super likes received)
    const extras = {};
    for (const [k, series] of Object.entries(usage)) {
      if (usedKeys.has(k) || !series || typeof series !== 'object' || Array.isArray(series)) continue;
      const clean = {};
      for (const [date, val] of Object.entries(series)) {
        const d = dayKey(date);
        if (d && val !== '' && val !== null && isFinite(Number(val))) clean[d] = (clean[d] || 0) + Number(val);
      }
      if (Object.keys(clean).length) { extras[k] = clean; usageReport.push(report(k, series)); }
    }

    const conversations = (raw.Messages || raw.messages || []).map(m => {
      const msgs = (m.messages || []).map(x => ({
        text: decodeEntities(String(x.message ?? '')),
        date: parseDate(x.sent_date),
        // non-text messages: GIFs carry a fixed_height URL; type can be e.g. 'gif', 'sticker', 'song', 'tombstone'
        kind: x.fixed_height ? 'gif' : (x.type != null ? String(x.type).toLowerCase() : ''),
      })).filter(x => x.date);
      msgs.sort((a, b) => a.date - b.date);
      return { id: String(m.match_id || ''), messages: msgs };
    });

    const user = raw.User || raw.user || {};
    // Keep every other top-level section so the dashboard can show all of it
    const sections = {};
    for (const [k, v] of Object.entries(raw)) {
      if (!/^(usage|messages|user)$/i.test(k)) sections[k] = v;
    }
    return { days, extras, conversations, user, sections, usageReport };
  }

  function blankDay() {
    return { opens: 0, likes: 0, passes: 0, superlikes: 0, matches: 0, sent: 0, received: 0 };
  }

  function parseDate(s) {
    if (!s) return null;
    const d = new Date(s);
    return isNaN(d) ? null : d;
  }

  const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&rsquo;': '’', '&lsquo;': '‘', '&ldquo;': '“', '&rdquo;': '”' };
  function decodeEntities(s) {
    return s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, code) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return isNaN(n) ? m : String.fromCodePoint(n);
      }
      return ENT[m.toLowerCase()] ?? m;
    });
  }

  global.TinderParse = { readFile, normalize, normalizeHinge, detectAndNormalize, blankDay };
})(window);
