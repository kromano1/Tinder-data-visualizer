(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const FULL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const STOPWORDS = new Set(('a an the and or but so to of in on at for with is are was were be been am i im i\'m you your you\'re ' +
    'me my we it its it\'s this that what how do does did have has had not no yes just like can could would will ' +
    'u ur r there here they them he she his her if as by from up out about any some too very really').split(' '));

  // Every chart on the dashboard; the export dialog uses the same list.
  // Labels on every bar/point show a percentage: the rate itself, or that point's share of the total.
  const BASE_CHARTS = [
    { key: 'swipes', id: 'chSwipes', group: 'Swiping', title: 'Likes and passes per month', sub: 'Labels show the share of each month\'s swipes that were likes', wide: true },
    { key: 'likeRate', id: 'chLikeRate', group: 'Swiping', title: 'Your like rate per month', sub: 'Share of swipes that were right swipes' },
    { key: 'weekday', id: 'chWeekday', group: 'Swiping', title: 'Average swipes by weekday', sub: 'On days you swiped · labels show share of the week' },
    { key: 'super', id: 'chSuper', group: 'Swiping', title: 'Super Likes per month', sub: 'Labels show each month\'s share of your Super Likes', wide: true },
    { key: 'matches', id: 'chMatches', group: 'Matching', title: 'Matches per month', sub: 'Labels show each month\'s share of your matches' },
    { key: 'matchRate', id: 'chMatchRate', group: 'Matching', title: 'Match rate per month', sub: 'Matches divided by likes sent' },
    { key: 'messages', id: 'chMessages', group: 'Messaging', title: 'Messages sent and received per month', sub: 'Labels show each month\'s share of messages sent or received', wide: true },
    { key: 'hour', id: 'chHour', group: 'Messaging', title: 'When you send messages', sub: 'By hour, your local time · share of messages' },
    { key: 'convo', id: 'chConvo', group: 'Messaging', title: 'Conversation length', sub: 'Messages you sent per match · share of matches' },
    { key: 'opens', id: 'chOpens', group: 'App usage', title: 'App opens per month', sub: 'Labels show each month\'s share of app opens', wide: true },
  ];
  let CHARTS = BASE_CHARTS.slice();
  const CONVO_PAGE = 50;

  const ICONS = {
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/>',
    swipe: '<path d="M4 12h16M14 6l6 6-6 6"/>',
    percent: '<path d="M19 5L5 19M7 9a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z"/>',
    target: '<path d="M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8z"/>',
    phone: '<path d="M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>',
    clock: '<path d="M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8M10 17h4"/>',
    quote: '<path d="M6 17c2-1 3-3 3-6H5V6h5v5c0 4-2 6-4 7zM15 17c2-1 3-3 3-6h-4V6h5v5c0 4-2 6-4 7z"/>',
    flame: '<path d="M12 21c-3.9 0-6-2.6-6-5.6 0-3.4 3-5.4 3-8.4 2 1 3.5 3 3.5 5 1-1 1.5-2.3 1.5-3.5 2.2 1.7 4 4.3 4 6.9 0 3-2.1 5.6-6 5.6z"/>',
    ruler: '<path d="M3 16l13-13 5 5L8 21zM7 12l2 2M10 9l2 2M13 6l2 2"/>',
  };

  let data = null;
  let range = 'all';
  // Some exports list every match in the Messages section (unmessaged ones have an empty message list);
  // others only list matches you sent a message in.
  const isHinge = () => !!data && data.platform === 'hinge';
  const appName = () => isHinge() ? 'Hinge' : 'Tinder';
  // Stats Hinge's export doesn't contain (no passes, Super Likes or app opens)
  const HINGE_HIDE = new Set(['likeRate', 'super', 'opens']);
  const HINGE_META = {
    swipes: { title: 'Likes sent per month', sub: 'Labels show each month\'s share of your likes' },
    weekday: { title: 'Average likes by weekday', sub: 'On days you sent likes · labels show share of the week' },
    matchRate: { sub: 'Matches from the likes you sent each month' },
    messages: { title: 'Messages sent per month', sub: 'Labels show each month\'s share of your messages' },
  };
  // Hinge's newer CSV export: has skips and roses (so like rate works) but no match records or app opens
  const HINGE_CSV_HIDE = new Set(['matches', 'matchRate', 'opens']);
  const HINGE_CSV_META = {
    swipes: { title: 'Likes and skips per month', sub: 'Labels show the share of each month\'s profiles you liked' },
    likeRate: { sub: 'Share of profiles you liked instead of skipping' },
    weekday: { title: 'Average likes and skips by weekday', sub: 'On days you were active · labels show share of the week' },
    super: { title: 'Roses per month', sub: 'Labels show each month\'s share of your roses' },
  };
  const groupLabel = g => (isHinge() && g === 'Swiping') ? (data.hingeCsv ? 'Likes and skips' : 'Likes') : g;
  const listsAllMatches = () => !!data && data.conversations.some(c => !c.messages.length);
  let view = null;

  // ---------- Upload ----------
  const dropZone = $('dropZone');
  const fileInput = $('fileInput');

  fileInput.addEventListener('change', () => { if (fileInput.files.length) load(fileInput.files); });
  ['dragenter', 'dragover'].forEach(e => dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.add('dragging'); }));
  ['dragleave', 'drop'].forEach(e => dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.remove('dragging'); }));
  dropZone.addEventListener('drop', ev => { const f = ev.dataTransfer.files; if (f && f.length) load(f); });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => e.preventDefault());

  $('demoBtn').addEventListener('click', () => show({ ...TinderParse.normalize(TinderDemo.makeDemo()), platform: 'tinder' }, true));
  $('demoHingeBtn').addEventListener('click', () => show(TinderParse.detectAndNormalize(TinderDemo.makeHingeDemo()), true));
  $('resetBtn').addEventListener('click', () => {
    data = null; view = null;
    Charts.destroyAll();
    fileInput.value = '';
    $('dashView').hidden = true;
    $('uploadView').hidden = false;
    $('resetBtn').hidden = true;
    $('exportBtnTop').hidden = true;
    $('topNav').hidden = true;
    window.scrollTo(0, 0);
  });
  $('rangeSelect').addEventListener('change', e => {
    range = e.target.value;
    $('customRange').hidden = range !== 'custom';
    render();
  });
  for (const id of ['rangeFrom', 'rangeTo']) {
    $(id).addEventListener('change', () => { if (range === 'custom') render(); });
  }
  $('exportBtn').addEventListener('click', () => ExportReport.open());
  $('exportBtnTop').addEventListener('click', () => ExportReport.open());

  async function load(file) {
    const err = $('uploadError');
    err.hidden = true;
    dropZone.classList.add('loading');
    try {
      const list = [...file];
      const parsed = await TinderParse.readFile(list.length === 1 ? list[0] : list);
      parsed.fileInfo = list.length === 1 ? { name: list[0].name, size: list[0].size }
        : { name: `${list.length} files`, size: list.reduce((a, f) => a + f.size, 0) };
      show(parsed, false);
    } catch (e) {
      console.error(e);
      err.textContent = e.message || 'Something went wrong reading that file.';
      err.hidden = false;
    } finally {
      dropZone.classList.remove('loading');
    }
  }

  function show(parsed, isDemo) {
    const dates = Object.keys(parsed.days).sort();
    if (!dates.length) {
      $('uploadError').textContent = 'No activity was found in this file.';
      $('uploadError').hidden = false;
      return;
    }
    data = parsed;
    data.isDemo = isDemo;
    const years = [...new Set(dates.map(d => d.slice(0, 4)))];
    const sel = $('rangeSelect');
    sel.innerHTML = '<option value="all">Entire export</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option>' +
      '<option value="12m">Last 12 months</option>' +
      years.reverse().map(y => `<option value="${y}">${y}</option>`).join('') +
      '<option value="custom">Custom range…</option>';
    range = 'all';
    sel.value = 'all';
    // Custom range is limited to the dates in this export
    const f = $('rangeFrom'), t = $('rangeTo');
    f.min = t.min = dates[0]; f.max = t.max = dates[dates.length - 1];
    f.value = dates[0]; t.value = dates[dates.length - 1];
    $('customRange').hidden = true;
    $('topNav').hidden = false;
    // Hinge has likes, not swipes
    $('sec-swiping').textContent = groupLabel('Swiping');
    document.querySelector('#topNav a[href="#sec-swiping"]').textContent = isHinge() ? 'Likes' : 'Swiping';
    $('topDaysSub').textContent = isHinge() ? 'Days you sent the most likes' : 'Days with the most swipes';
    $('allSectionsLede').textContent = `Every other section of your data file, shown exactly as ${appName()} provided it.`;

    $('uploadView').hidden = true;
    $('dashView').hidden = false;
    $('resetBtn').hidden = false;
    $('exportBtnTop').hidden = false;
    $('dashEyebrow').textContent = (isDemo ? `Sample ${appName()} data` : `Your ${appName()}, in numbers`);
    buildExtraCharts();
    renderConversations();
    renderAllSections();
    exportOv = computeExportOverview();
    renderExportOverview();
    render();
    window.scrollTo(0, 0);
  }

  // ---------- Filtering ----------
  // Returns [from, to] (inclusive YYYY-MM-DD) for the selected period, or null for the entire export.
  // Relative ranges count back from the last day in the export, not from today.
  function bounds() {
    if (range === 'all') return null;
    const last = Object.keys(data.days).sort().pop();
    const back = (days, months) => {
      const d = new Date(last + 'T00:00:00');
      if (months) d.setMonth(d.getMonth() - months); else d.setDate(d.getDate() - days);
      d.setDate(d.getDate() + 1);
      return [localDateKey(d), last];
    };
    if (range === '30d') return back(30);
    if (range === '90d') return back(90);
    if (range === '12m') return back(0, 12);
    if (range === 'custom') {
      let a = $('rangeFrom').value || $('rangeFrom').min, b = $('rangeTo').value || $('rangeTo').max;
      if (a > b) [a, b] = [b, a];
      return [a, b];
    }
    return [range + '-01-01', range + '-12-31'];
  }
  let curBounds = null;
  function inRange(dateStr) {
    return !curBounds || (dateStr >= curBounds[0] && dateStr <= curBounds[1]);
  }

  function localDateKey(dt) {
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  // ---------- Compute everything for the current period ----------
  function compute() {
    curBounds = bounds();
    const days = Object.entries(data.days).filter(([d]) => inRange(d)).sort((a, b) => a[0] < b[0] ? -1 : 1);
    const totals = TinderParse.blankDay();
    for (const [, v] of days) for (const k in totals) totals[k] += v[k];

    const monthly = new Map();
    if (days.length) {
      const first = days[0][0].slice(0, 7), last = days[days.length - 1][0].slice(0, 7);
      let [y, m] = first.split('-').map(Number);
      while (`${y}-${String(m).padStart(2, '0')}` <= last) {
        monthly.set(`${y}-${String(m).padStart(2, '0')}`, TinderParse.blankDay());
        if (++m > 12) { m = 1; y++; }
      }
    }
    for (const [d, v] of days) { const b = monthly.get(d.slice(0, 7)); for (const k in b) b[k] += v[k]; }
    // Extra usage series, bucketed onto the same months
    const extraMonthly = {};
    for (const [k, series] of Object.entries(data.extras || {})) {
      const arr = new Map([...monthly.keys()].map(m => [m, 0]));
      for (const [d, val] of Object.entries(series)) if (inRange(d) && arr.has(d.slice(0, 7))) arr.set(d.slice(0, 7), arr.get(d.slice(0, 7)) + val);
      extraMonthly[k] = [...arr.values()];
    }
    const mKeys = [...monthly.keys()];
    const mLabels = mKeys.map(k => MONTHS[+k.slice(5) - 1] + ' ' + k.slice(2, 4));
    const mVals = [...monthly.values()];

    const convos = data.conversations.map(c => ({ ...c, messages: c.messages.filter(m => inRange(localDateKey(m.date))) }));
    const withMsgs = convos.filter(c => c.messages.length);
    const sentMsgs = withMsgs.flatMap(c => c.messages);

    const activeDays = days.filter(([, v]) => v.opens || v.likes || v.passes || (isHinge() && (v.sent || v.matches))).length;
    const swipes = totals.likes + totals.passes;
    const firstDay = days[0]?.[0], lastDay = days[days.length - 1]?.[0];
    const periodLabel = range === 'custom' && curBounds
      ? `${fmtDate(curBounds[0])} – ${fmtDate(curBounds[1])}`
      : ($('rangeSelect').selectedOptions[0]?.textContent || 'Entire export');

    // Most important stats: a big percentage with the real numbers underneath
    const spanDays = firstDay ? Math.round((new Date(lastDay) - new Date(firstDay)) / 86400000) + 1 : 0;
    const matchDays = days.filter(([, v]) => v.matches > 0).length;
    const msgTotal = totals.sent + totals.received;
    const questionsN = withMsgs.filter(c => c.messages[0].text.includes('?')).length;
    const likesRecvKey = Object.keys(extraMonthly).find(k => /^(likes?_received|received_likes|swipes_likes_received|likes_you)$/i.test(k));
    const likesRecv = likesRecvKey ? extraMonthly[likesRecvKey].reduce((a, b) => a + b, 0) : 0;
    // Every match-based figure uses all matches from the Usage section
    const M = totals.matches;
    const perMatch = totals.matches ? (totals.sent / totals.matches).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '–';
    let headline = [
      { label: 'Match rate', value: pct(M, totals.likes), note: `${n(M)} matches from ${n(totals.likes)} likes` },
      { label: 'Your like rate', value: pct(totals.likes, swipes), note: `${n(totals.likes)} of ${n(swipes)} swipes` },
      // Tinder's export has no "likes received" count today; show it only if a file actually includes one
      ...(likesRecvKey ? [{ label: 'Likes received', value: n(likesRecv), note: totals.likes ? `${pct(likesRecv, totals.likes)} of the likes you sent` : 'people who liked you' }] : []),
      // conversations with a message from you in the period, out of the period's matches (Usage)
      { label: 'Matches you messaged', value: pct(Math.min(withMsgs.length, totals.matches), totals.matches), note: `${n(Math.min(withMsgs.length, totals.matches))} of ${n(totals.matches)} matches` },
      // Usage.messages_sent compared with Usage.matches
      { label: 'Messages sent per match', value: perMatch, note: `${n(totals.sent)} sent · ${n(totals.matches)} matches` },
      { label: 'Messages sent by you', value: pct(totals.sent, msgTotal), note: `${n(totals.sent)} sent · ${n(totals.received)} received` },
    ];
    let kpis = [
      { label: 'Openers with a question', value: pct(questionsN, withMsgs.length), note: `${n(questionsN)} of ${n(withMsgs.length)} first messages`, icon: 'quote', c: 'c2' },
      { label: 'Active days', value: pct(activeDays, spanDays), note: `${n(activeDays)} of ${n(spanDays)} days · ${n(totals.opens)} app opens`, icon: 'calendar', c: 'c1' },
      { label: 'Days with a match', value: pct(matchDays, activeDays), note: `${n(matchDays)} of ${n(activeDays)} active days`, icon: 'heart', c: 'c3' },
      { label: 'Super Likes', value: pct(totals.superlikes, totals.likes), note: `${n(totals.superlikes)} of your ${n(totals.likes)} likes`, icon: 'star', c: 'c1' },
    ];

    // Weekday averages over days with swipes
    const wd = WEEKDAYS.map(() => ({ s: 0, c: 0 }));
    for (const [d, v] of days) {
      if (!(v.likes + v.passes)) continue;
      const i = (new Date(d + 'T12:00:00').getDay() + 6) % 7;
      wd[i].s += v.likes + v.passes; wd[i].c++;
    }
    const hours = new Array(24).fill(0);
    for (const m of sentMsgs) hours[m.date.getHours()]++;
    const buckets = [['0', 0, 0], ['1', 1, 1], ['2–5', 2, 5], ['6–10', 6, 10], ['11–25', 11, 25], ['26–50', 26, 50], ['51+', 51, Infinity]];

    const share = arr => { const t = arr.reduce((a, b) => a + (b || 0), 0); return arr.map(v => t ? (v || 0) / t : null); };
    const of = (a, b) => b ? a / b : null;
    const likeRate = mVals.map(v => of(v.likes, v.likes + v.passes));
    const matchRate = mVals.map(v => of(v.matches, v.likes));
    const wdAvg = wd.map(x => x.c ? Math.round(x.s / x.c) : 0);
    const convoCounts = buckets.map(([, lo, hi]) => convos.filter(c => c.messages.length >= lo && c.messages.length <= hi).length);

    const charts = {
      swipes: { type: 'bar', labels: mLabels, opts: { stacked: true }, pctNote: 'of month',
        datasets: [{ label: 'Likes', data: mVals.map(v => v.likes) }, { label: 'Passes', data: mVals.map(v => v.passes) }],
        pct: [likeRate, mVals.map(v => of(v.passes, v.likes + v.passes))] },
      likeRate: { type: 'line', labels: mLabels, opts: { percent: true }, datasets: [{ label: 'Your like rate', data: likeRate }], pct: [likeRate] },
      weekday: { type: 'bar', labels: WEEKDAYS, pctNote: 'of week', datasets: [{ label: 'Avg swipes', data: wdAvg }], pct: [share(wdAvg)] },
      super: { type: 'bar', labels: mLabels, pctNote: 'of total', datasets: [{ label: 'Super Likes', data: mVals.map(v => v.superlikes) }], pct: [share(mVals.map(v => v.superlikes))] },
      matches: { type: 'bar', labels: mLabels, pctNote: 'of total', datasets: [{ label: 'Matches', data: mVals.map(v => v.matches) }], pct: [share(mVals.map(v => v.matches))] },
      matchRate: { type: 'line', labels: mLabels, opts: { percent: true }, datasets: [{ label: 'Match rate', data: matchRate }], pct: [matchRate] },
      messages: { type: 'line', labels: mLabels, pctNote: 'of total',
        datasets: [{ label: 'Sent', data: mVals.map(v => v.sent) }, { label: 'Received', data: mVals.map(v => v.received) }],
        pct: [share(mVals.map(v => v.sent)), share(mVals.map(v => v.received))] },
      hour: { type: 'bar', labels: hours.map((_, h) => h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : (h - 12) + 'p'), pctNote: 'of messages',
        datasets: [{ label: 'Messages', data: hours }], pct: [share(hours)] },
      convo: { type: 'bar', labels: buckets.map(b => b[0]), opts: { xTitle: 'messages sent' }, pctNote: 'of matches',
        datasets: [{ label: 'Matches', data: convoCounts }], pct: [share(convoCounts)] },
      opens: { type: 'bar', labels: mLabels, pctNote: 'of total', datasets: [{ label: 'App opens', data: mVals.map(v => v.opens) }], pct: [share(mVals.map(v => v.opens))] },
    };
    for (const [k, arr] of Object.entries(extraMonthly)) {
      charts['x:' + k] = { type: 'bar', labels: mLabels, pctNote: 'of total', datasets: [{ label: pretty(k), data: arr }], pct: [share(arr)] };
    }

    // Opening words
    const counts = new Map();
    let questions = 0;
    for (const c of withMsgs) {
      const t = c.messages[0].text;
      if (t.includes('?')) questions++;
      const words = new Set(t.toLowerCase().replace(/[^\p{L}\p{N}'\s]/gu, ' ').split(/\s+/).filter(w => w.length > 1 && !STOPWORDS.has(w)));
      for (const w of words) counts.set(w, (counts.get(w) || 0) + 1);
    }
    const topWords = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24)
      .map(([w, c]) => [w, c, Charts.fmtPct(c / withMsgs.length)]);
    const avgLen = withMsgs.length ? Math.round(withMsgs.reduce((s, c) => s + c.messages[0].text.length, 0) / withMsgs.length) : 0;
    const openersNote = withMsgs.length ? `${pct(questions, withMsgs.length)} of your openers asked a question · average opener is ${avgLen} characters` : '';

    const topDays = days.map(([d, v]) => [d, v.likes + v.passes, v.matches]).filter(x => x[1])
      .sort((a, b) => b[1] - a[1]).slice(0, 6).map(([d, s, m]) => [fmtDate(d, true), n(s), n(m), pct(s, swipes)]);

    // ---------- Plain-English story + one-line takeaways ----------
    const fullM = i => mKeys[i] ? `${FULL_MONTHS[+mKeys[i].slice(5) - 1]} ${mKeys[i].slice(0, 4)}` : '';
    const peakIdx = arr => { let bi = -1, bv = -Infinity; arr.forEach((v, i) => { if (v != null && v > bv) { bv = v; bi = i; } }); return bv > 0 ? bi : -1; };
    const lowIdx = arr => { let bi = -1, bv = Infinity; arr.forEach((v, i) => { if (v != null && v < bv) { bv = v; bi = i; } }); return bi; };
    const hourName = h => h === 0 ? '12 am' : h < 12 ? `${h} am` : h === 12 ? '12 pm' : `${h - 12} pm`;
    const mMatches = mVals.map(v => v.matches);
    let story = [];
    let funnel = null;
    if (M && totals.likes) story.push({ icon: 'heart', c: 'c2', big: `1 in ${n(Math.max(1, Math.round(totals.likes / M)))}`, text: 'of your likes turned into a match' });
    if (swipes) story.push({ icon: 'swipe', c: 'c1', big: pct(totals.likes, swipes), text: `of profiles got a right swipe from you. You passed on the other ${pct(totals.passes, swipes)}.` });
    const wdTop = peakIdx(wdAvg);
    if (wdTop >= 0) story.push({ icon: 'calendar', c: 'c3', big: FULL_DAYS[wdTop] + 's', text: `are your busiest swiping days, with ${pct(wdAvg[wdTop], wdAvg.reduce((a, b) => a + b, 0))} of a typical week's swipes` });
    const bestM = peakIdx(mMatches);
    if (bestM >= 0) story.push({ icon: 'trophy', c: 'c2', big: fullM(bestM), text: `was your best month: ${n(mMatches[bestM])} matches, ${pct(mMatches[bestM], totals.matches)} of the total` });
    if (totals.matches && totals.sent) story.push({ icon: 'chat', c: 'c1', big: perMatch,
      text: `messages sent per match: ${n(totals.sent)} messages for ${n(totals.matches)} matches` });
    const hTop = peakIdx(hours);
    if (hTop >= 0) story.push({ icon: 'clock', c: 'c3', big: hourName(hTop), text: `is your favorite time to text: ${pct(hours[hTop], sentMsgs.length)} of your messages go out in that hour` });
    const busiest = days.reduce((b, d) => (d[1].likes + d[1].passes) > (b ? b[1].likes + b[1].passes : 0) ? d : b, null);
    if (busiest) story.push({ icon: 'flame', c: 'c2', big: n(busiest[1].likes + busiest[1].passes), text: `swipes on ${fmtDate(busiest[0], true)}, your busiest day ever` });
    if (topWords.length) story.push({ icon: 'quote', c: 'c1', big: `"${topWords[0][0]}"`, text: `is your go-to opener word, used in ${topWords[0][2]} of your first messages` });
    const longest = withMsgs.reduce((m, c) => Math.max(m, c.messages.length), 0);
    if (longest) story.push({ icon: 'ruler', c: 'c3', big: n(longest), text: `messages in your longest conversation. The average is ${n(Math.round(sentMsgs.length / withMsgs.length))}.` });
    else if (totals.opens) story.push({ icon: 'phone', c: 'c3', big: n(Math.round(totals.opens / Math.max(activeDays, 1))), text: 'app opens on a typical active day' });

    const i0 = arr => arr.some(v => v != null);
    const avgOf = arr => { const v = arr.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const tk = {};
    { const i = peakIdx(mVals.map(v => v.likes + v.passes)); tk.swipes = i >= 0 ? `You swiped most in ${fullM(i)} (${n(mVals[i].likes + mVals[i].passes)} swipes). Overall you liked ${pct(totals.likes, swipes)} of profiles.` : 'No swipes in this period.'; }
    { const i = peakIdx(likeRate), a = avgOf(likeRate); tk.likeRate = i >= 0 ? `You usually swiped right about ${Charts.fmtPct(a)} of the time, most often in ${fullM(i)} (${Charts.fmtPct(likeRate[i])}).` : 'No swipes in this period.'; }
    { const lo = lowIdx(wdAvg.map(v => v || null)); tk.weekday = wdTop >= 0 ? `${FULL_DAYS[wdTop]} is your busiest day${lo >= 0 && lo !== wdTop ? ` and ${FULL_DAYS[lo]} the quietest` : ''}.` : 'No swipes in this period.'; }
    { const arr = mVals.map(v => v.superlikes), i = peakIdx(arr); tk.super = i >= 0 ? `You used ${n(totals.superlikes)} Super Likes, the most in ${fullM(i)} (${n(arr[i])}).` : 'You didn\'t use any Super Likes in this period.'; }
    tk.matches = bestM >= 0 ? `Your best month was ${fullM(bestM)} with ${n(mMatches[bestM])} matches, ${pct(mMatches[bestM], totals.matches)} of the total.` : 'No matches in this period.';
    { const i = peakIdx(matchRate), a = avgOf(matchRate); tk.matchRate = i >= 0 ? `On average ${Charts.fmtPct(a)} of your likes matched each month. ${fullM(i)} was your luckiest at ${Charts.fmtPct(matchRate[i])}.` : 'No likes in this period.'; }
    { const i = peakIdx(mVals.map(v => v.sent + v.received)); tk.messages = i >= 0 ? `You sent ${n(totals.sent)} messages and received ${n(totals.received)}. ${fullM(i)} was your chattiest month.` : 'No messages in this period.'; }
    { const night = hours.slice(21).reduce((a, b) => a + b, 0) + hours.slice(0, 3).reduce((a, b) => a + b, 0); tk.hour = hTop >= 0 ? `You text most around ${hourName(hTop)}. ${pct(night, sentMsgs.length)} of your messages are sent between 9 pm and 3 am.` : 'No messages in this period.'; }
    { const none = convoCounts[0], longC = convoCounts.slice(4).reduce((a, b) => a + b, 0), tot = convoCounts.reduce((a, b) => a + b, 0); tk.convo = tot ? `${pct(none, tot)} of matches never got a message, and ${pct(longC, tot)} of conversations went past 10 messages.` : 'No matches in this period.'; }
    { const arr = mVals.map(v => v.opens), i = peakIdx(arr); tk.opens = i >= 0 ? `You opened the app ${n(totals.opens)} times, the most in ${fullM(i)} (${n(arr[i])}).` : 'No app opens in this period.'; }
    for (const [k, arr] of Object.entries(extraMonthly)) { const i = peakIdx(arr); tk['x:' + k] = i >= 0 ? `${n(arr.reduce((a, b) => a + b, 0))} in total, the most in ${fullM(i)} (${n(arr[i])}).` : 'Nothing in this period.'; }

    // ---------- Tinder funnel: likes -> matches -> matches you messaged -> how long your side ran ----------
    if (!isHinge()) {
      const messaged = Math.min(withMsgs.length, totals.matches);
      const topHrs = hours.map((c, h) => [h, c]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([h, c]) => [hourName(h), c]);
      funnel = {
        kind: 'tinder', likes: totals.likes, profiles: swipes, passes: totals.passes, superlikes: totals.superlikes,
        matches: totals.matches, noMatch: Math.max(0, totals.likes - totals.matches),
        messaged, notMessaged: Math.max(0, totals.matches - messaged),
        under5: withMsgs.filter(c => c.messages.length < 5).length, fivePlus: withMsgs.filter(c => c.messages.length >= 5).length,
        topHours: topHrs, hourTotal: sentMsgs.length,
      };
      // keep the length split consistent with "You messaged" if the Messages section has more chats than Usage has matches
      if (funnel.under5 + funnel.fivePlus > messaged) { const r = messaged / (funnel.under5 + funnel.fivePlus); funnel.fivePlus = Math.round(funnel.fivePlus * r); funnel.under5 = messaged - funnel.fivePlus; }
    }

    // ---------- Hinge: built from matches.json events instead of daily Usage counts ----------
    if (isHinge() && !data.hingeCsv) {
      const hs = (data.hinge || []).filter(e => e.first && inRange(localDateKey(e.first)));
      const sentLikes = hs.filter(e => e.like), likeMatch = sentLikes.filter(e => e.match);
      const withC = sentLikes.filter(e => e.commented), withoutC = sentLikes.filter(e => !e.commented);
      const rate = a => a.length ? a.filter(e => e.match).length / a.length : null;
      const matchesH = hs.filter(e => e.match), theyStarted = matchesH.filter(e => !e.like);
      const msgd = matchesH.filter(e => e.chats > 0), removed = matchesH.filter(e => e.block);
      const metAsked = matchesH.filter(e => e.weMet !== null), met = matchesH.filter(e => e.weMet === true);
      const perM = matchesH.length ? (totals.sent / matchesH.length).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '–';
      const commentBox = withC.length && withoutC.length;
      headline = [
        { label: 'Match rate', value: pct(likeMatch.length, sentLikes.length), note: `${n(likeMatch.length)} matches from ${n(sentLikes.length)} likes you sent` },
        commentBox ? { label: 'Likes with a comment', value: Charts.fmtPct(rate(withC)), note: `matched, vs ${Charts.fmtPct(rate(withoutC))} without a comment` } : null,
        { label: 'Matches they started', value: pct(theyStarted.length, matchesH.length), note: `${n(theyStarted.length)} of ${n(matchesH.length)} liked you first` },
        { label: 'Matches you messaged', value: pct(msgd.length, matchesH.length), note: `${n(msgd.length)} of ${n(matchesH.length)} matches` },
        { label: 'Messages sent per match', value: perM, note: `${n(totals.sent)} sent · ${n(matchesH.length)} matches` },
      ].filter(Boolean);
      kpis = [
        kpis[0],
        { label: 'Active days', value: pct(activeDays, spanDays), note: `${n(activeDays)} of ${n(spanDays)} days with a like, match or message`, icon: 'calendar', c: 'c1' },
        { label: 'Removed or unmatched', value: pct(removed.length, matchesH.length), note: `${n(removed.length)} of ${n(matchesH.length)} matches`, icon: 'heart', c: 'c3' },
        metAsked.length
          ? { label: 'We met', value: pct(met.length, matchesH.length), note: `${n(met.length)} of ${n(matchesH.length)} matches`, icon: 'star', c: 'c1' }
          : { label: 'Likes with a comment', value: pct(withC.length, sentLikes.length), note: `${n(withC.length)} of ${n(sentLikes.length)} likes you sent`, icon: 'star', c: 'c1' },
      ];
      // monthly match rate by the month you sent the like
      const lm = new Map(mKeys.map(k => [k, { l: 0, m: 0 }]));
      for (const e of sentLikes) { const b = lm.get(localDateKey(e.like).slice(0, 7)); if (b) { b.l++; if (e.match) b.m++; } }
      const mrH = [...lm.values()].map(b => b.l ? b.m / b.l : null);
      charts.swipes = { type: 'bar', labels: mLabels, pctNote: 'of total', datasets: [{ label: 'Likes', data: mVals.map(v => v.likes) }], pct: [share(mVals.map(v => v.likes))] };
      charts.weekday = { ...charts.weekday, datasets: [{ label: 'Avg likes', data: wdAvg }] };
      charts.matchRate = { type: 'line', labels: mLabels, opts: { percent: true }, datasets: [{ label: 'Match rate', data: mrH }], pct: [mrH] };
      charts.messages = { type: 'line', labels: mLabels, pctNote: 'of total', datasets: [{ label: 'Sent', data: mVals.map(v => v.sent) }], pct: [share(mVals.map(v => v.sent))] };
      // story: drop swipe-only cards, reword the rest for likes
      story = story.filter(st => st.icon !== 'swipe' && st.icon !== 'heart').map(st =>
        st.icon === 'calendar' ? { ...st, text: st.text.replace('swiping days', 'days for sending likes').replace("week's swipes", "week's likes") }
        : st.icon === 'flame' ? { ...st, text: st.text.replace('swipes on', 'likes sent on') } : st);
      const extra = [];
      if (likeMatch.length) extra.push({ icon: 'heart', c: 'c2', big: `1 in ${n(Math.max(1, Math.round(sentLikes.length / likeMatch.length)))}`, text: 'of the likes you sent turned into a match' });
      if (commentBox) extra.push({ icon: 'quote', c: 'c1', big: Charts.fmtPct(rate(withC)), text: `of your likes with a comment matched, vs ${Charts.fmtPct(rate(withoutC))} of likes without one` });
      if (matchesH.length) extra.push({ icon: 'spark', c: 'c3', big: pct(theyStarted.length, matchesH.length), text: 'of your matches started with them liking you first' });
      if (met.length) extra.push({ icon: 'star', c: 'c2', big: n(met.length), text: `match${met.length === 1 ? '' : 'es'} you told Hinge you met` });
      story = extra.concat(story).slice(0, 9);
      { const i = peakIdx(mVals.map(v => v.likes)); tk.swipes = i >= 0 ? `You sent the most likes in ${fullM(i)} (${n(mVals[i].likes)}), ${pct(mVals[i].likes, totals.likes)} of all your likes.` : 'No likes in this period.'; }
      { const i = peakIdx(mrH), a = avgOf(mrH); tk.matchRate = i >= 0 ? `On average ${Charts.fmtPct(a)} of the likes you sent each month matched. ${fullM(i)} was your best at ${Charts.fmtPct(mrH[i])}.` : 'No likes in this period.'; }
      { const i = peakIdx(mVals.map(v => v.sent)); tk.messages = i >= 0 ? `You sent ${n(totals.sent)} messages, the most in ${fullM(i)}. Hinge's export doesn't include messages you received.` : 'No messages in this period.'; }
      tk.weekday = tk.weekday.replace('No swipes', 'No likes');
      if (tk['x:likes_with_a_comment'] && commentBox) tk['x:likes_with_a_comment'] += ` Likes with a comment matched ${Charts.fmtPct(rate(withC))} of the time, vs ${Charts.fmtPct(rate(withoutC))} without.`;
    }

    // ---------- Hinge CSV export: likes, roses, skips, removes and both sides of chats, but no match records ----------
    if (data.hingeCsv) {
      const convIn = data.conversations.map(c => ({ ...c, thread: (c.thread || []).filter(m => inRange(localDateKey(m.date))) })).filter(c => c.thread.length);
      const startedByYou = convIn.filter(c => c.thread[0].dir === 'sent').length;
      const commentedN = (extraMonthly.likes_with_a_comment || []).reduce((a, b) => a + b, 0);
      const removesN = (extraMonthly.removes || []).reduce((a, b) => a + b, 0);
      const perConv = convIn.length ? (msgTotal / convIn.length).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '–';
      headline = [
        { label: 'Conversation rate', value: pct(startedByYou, totals.likes), note: `${n(startedByYou)} conversations you started from ${n(totals.likes)} likes` },
        { label: 'Your like rate', value: pct(totals.likes, swipes), note: `liked ${n(totals.likes)} of ${n(swipes)} profiles` },
        { label: 'Conversations', value: n(convIn.length), note: convIn.length ? `${n(convIn.length - startedByYou)} where they messaged first` : 'none in this period' },
        commentedN ? { label: 'Likes with a comment', value: pct(commentedN, totals.likes), note: `${n(commentedN)} of ${n(totals.likes)} likes` } : null,
        { label: 'Messages sent by you', value: pct(totals.sent, msgTotal), note: `${n(totals.sent)} sent · ${n(totals.received)} received` },
      ].filter(Boolean);
      // ---- funnel: likes -> conversations you started / they started -> how long they ran ----
      const likesIn = (data.likeLog || []).filter(l => inRange(localDateKey(l.d)));
      const theyFirst = convIn.length - startedByYou;
      const hourCount = new Array(24).fill(0);
      for (const l of likesIn) hourCount[l.d.getHours()]++;
      funnel = {
        kind: 'hinge', likes: likesIn.length, profiles: swipes, started: startedByYou, theyFirst, conv: convIn.length, noConv: Math.max(0, likesIn.length - startedByYou),
        under5: convIn.filter(c => c.thread.length < 5).length, fivePlus: convIn.filter(c => c.thread.length >= 5).length,
        withC: likesIn.filter(l => l.c && !l.rose).length, withoutC: likesIn.filter(l => !l.c && !l.rose).length, roses: likesIn.filter(l => l.rose).length,
        topHours: hourCount.map((c, h) => [h, c]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([h, c]) => [hourName(h), c]),
      };
      // keep the banner's comment share consistent with the funnel (likes only; roses are counted separately)
      const cBox = headline.find(x => x.label === 'Likes with a comment');
      if (cBox) { const t = funnel.withC + funnel.withoutC; cBox.value = pct(funnel.withC, t); cBox.note = `${n(funnel.withC)} of ${n(t)} likes`; }
      kpis = [
        kpis[0],
        { label: 'Active days', value: pct(activeDays, spanDays), note: `${n(activeDays)} of ${n(spanDays)} days`, icon: 'calendar', c: 'c1' },
        { label: 'Roses', value: pct(totals.superlikes, totals.likes), note: `${n(totals.superlikes)} of your ${n(totals.likes)} likes`, icon: 'star', c: 'c3' },
        { label: 'People you removed', value: n(removesN), note: convIn.length ? `vs ${n(convIn.length)} conversations` : 'in this period', icon: 'heart', c: 'c1' },
      ];
      charts.swipes = { ...charts.swipes, datasets: [charts.swipes.datasets[0], { ...charts.swipes.datasets[1], label: 'Skips' }] };
      charts.super = { ...charts.super, datasets: [{ ...charts.super.datasets[0], label: 'Roses' }] };
      story = story.filter(st => st.icon !== 'heart' && st.icon !== 'trophy').map(st =>
        st.icon === 'swipe' ? { ...st, text: `of profiles got a like from you. You skipped the other ${pct(totals.passes, swipes)}.` }
        : st.icon === 'calendar' ? { ...st, text: st.text.replace('swiping days', 'days on Hinge').replace("week's swipes", "week's likes and skips") }
        : st.icon === 'flame' ? { ...st, text: st.text.replace('swipes on', 'likes and skips on') }
        : st.icon === 'chat' ? null : st).filter(Boolean);
      const extra = [];
      if (convIn.length) extra.push({ icon: 'chat', c: 'c2', big: n(convIn.length), text: `conversations, and you sent the first message in ${pct(startedByYou, convIn.length)} of them` });
      if (msgTotal) extra.push({ icon: 'spark', c: 'c3', big: pct(totals.sent, msgTotal), text: `of all messages in your chats were sent by you (${n(totals.sent)} sent, ${n(totals.received)} received)` });
      if (totals.superlikes) extra.push({ icon: 'star', c: 'c1', big: n(totals.superlikes), text: `roses sent, ${pct(totals.superlikes, totals.likes)} of your likes` });
      story = story.slice(0, 1).concat(extra, story.slice(1)).slice(0, 9);
      { const i = peakIdx(mVals.map(v => v.likes + v.passes)); tk.swipes = i >= 0 ? `You were most active in ${fullM(i)} (${n(mVals[i].likes + mVals[i].passes)} likes and skips). Overall you liked ${pct(totals.likes, swipes)} of profiles.` : 'No likes or skips in this period.'; }
      tk.likeRate = tk.likeRate.replace('swiped right', 'liked a profile').replace('No swipes', 'No likes or skips');
      tk.weekday = tk.weekday.replace('No swipes', 'No likes or skips');
      { const arr = mVals.map(v => v.superlikes), i = peakIdx(arr); tk.super = i >= 0 ? `You sent ${n(totals.superlikes)} roses, the most in ${fullM(i)} (${n(arr[i])}).` : 'You didn\'t send any roses in this period.'; }
    }

    return {
      isDemo: data.isDemo,
      funnel,
      swipeWord: data.hingeCsv ? 'Likes + skips' : isHinge() ? 'Likes' : 'Swipes',
      story, takeaways: tk,
      periodLabel,
      sub: curBounds
        ? `${fmtDate(curBounds[0])} – ${fmtDate(curBounds[1])} · ${activeDays.toLocaleString()} active days`
        : (firstDay ? `${fmtDate(firstDay)} – ${fmtDate(lastDay)} · ${activeDays.toLocaleString()} active days` : 'No activity in this period'),
      title: data.isDemo ? 'Sample dashboard' : (range === 'all' ? 'Your entire export' : periodLabel),
      headline,
      profile: profileChips(),
      kpis, charts, exportOv,
      openers: { words: topWords, note: openersNote },
      topDays,
      table: { labels: mLabels, vals: mVals, extras: extraMonthly },
    };
  }

  // ---------- Paint the dashboard ----------
  function render() {
    view = compute();
    $('dashTitle').textContent = view.title;
    $('dashSub').textContent = view.sub;

    $('heroStats').dataset.count = view.headline.length;
    $('heroStats').replaceChildren(...view.headline.map(h => {
      const d = document.createElement('div'); d.className = 'hs';
      d.append(textEl('div', h.label, 'hs-label'), textEl('div', h.value, 'hs-big'), textEl('div', h.note, 'hs-note'));
      return d;
    }));

    $('profile').replaceChildren(...view.profile.map(([k, v]) => {
      const s = document.createElement('span'); s.className = 'chip';
      const b = document.createElement('b'); b.textContent = v;
      s.append(k + ': ', b);
      return s;
    }));

    $('kpis').innerHTML = view.kpis.map(k =>
      `<div class="card kpi"><div class="kpi-top"><span class="kpi-icon ${k.c}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k.icon]}</svg></span>` +
      `<span class="kpi-label">${esc(k.label)}</span></div><div class="kpi-value">${esc(k.value)}</div><div class="kpi-note">${esc(k.note)}</div></div>`).join('');

    renderFunnel(view.funnel);
    $('story').innerHTML = view.story.map((st, i) =>
      `<div class="story-card ${st.c}"><button class="icon-btn card-save" type="button" data-i="${i}" aria-label="Save this card as an image" title="Save as image"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span class="kpi-icon ${st.c}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[st.icon]}</svg></span>` +
      `<div class="story-big">${esc(st.big)}</div><p class="story-text">${esc(st.text)}</p></div>`).join('');
    $('storySection').hidden = !view.story.length;

    for (const c of CHARTS) {
      const fc = $(c.id)?.closest('figure')?.querySelector('figcaption');
      const cap = fc?.querySelector('.muted');
      if (cap) cap.textContent = c.sub;
      const h3 = fc?.querySelector('h3');
      if (h3) h3.textContent = c.title;
      if (fc) {
        let t = fc.querySelector('.takeaway');
        if (!t) { t = document.createElement('p'); t.className = 'takeaway'; fc.querySelector('h3').after(t); }
        t.textContent = view.takeaways[c.key] || '';
      }
      Charts.show(c.id, view.charts[c.key]);
    }

    // Opening words (DOM APIs, no inline style attributes, so the CSP can stay strict)
    const el = $('openerWords');
    el.replaceChildren();
    const words = view.openers.words;
    if (!words.length) {
      const p = document.createElement('p'); p.className = 'empty-note'; p.textContent = 'No messages in this period.'; el.append(p);
    } else {
      const max = words[0][1];
      for (const [w, c, p] of words) {
        const span = document.createElement('span');
        span.className = 'word';
        span.style.fontSize = (0.8 + 0.7 * c / max).toFixed(2) + 'rem';
        span.textContent = w;
        span.title = `Used in ${c} openers (${p})`;
        const small = document.createElement('small'); small.textContent = `${c} · ${p}`;
        span.append(small);
        el.append(span);
      }
      const note = document.createElement('p'); note.className = 'empty-note full'; note.textContent = view.openers.note;
      el.append(note);
    }

    $('topDays').innerHTML = `<thead><tr><th>Date</th><th>${view.swipeWord}</th><th>Share</th><th>Matches</th></tr></thead><tbody>` +
      (view.topDays.length ? view.topDays.map(r => `<tr><td>${esc(r[0])}</td><td>${r[1]}</td><td>${r[3]}</td><td>${r[2]}</td></tr>`).join('')
        : '<tr><td colspan="4">No swipes in this period.</td></tr>') + '</tbody>';

    const cols = isHinge() ? [['Likes', 'likes'], ['Matches', 'matches'], ['Sent', 'sent']]
      : [['Likes', 'likes'], ['Passes', 'passes'], ['Super Likes', 'superlikes'], ['Matches', 'matches'], ['Sent', 'sent'], ['Received', 'received'], ['Opens', 'opens']];
    const likeRateCol = !isHinge();
    const { labels, vals, extras } = view.table;
    const xk = Object.keys(extras);
    $('monthTable').innerHTML = `<thead><tr><th>Month</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}${xk.map(k => `<th>${esc(pretty(k))}</th>`).join('')}${likeRateCol ? '<th>Like rate</th>' : ''}<th>Match rate</th></tr></thead><tbody>` +
      vals.map((v, i) => `<tr><td>${labels[i]}</td>${cols.map(c => `<td>${n(v[c[1]])}</td>`).join('')}${xk.map(k => `<td>${n(extras[k][i])}</td>`).join('')}` +
        `${likeRateCol ? `<td>${pct(v.likes, v.likes + v.passes)}</td>` : ''}<td>${pct(v.matches, v.likes)}</td></tr>`).reverse().join('') +
      '</tbody>';
  }

  function profileChips() {
    if (isHinge()) return hingeChips();
    const u = data.user || {};
    const chips = [];
    if (u.birth_date) {
      const age = Math.floor((Date.now() - new Date(u.birth_date)) / 31557600000);
      if (age > 0 && age < 120) chips.push(['Age', String(age)]);
    }
    if (u.create_date) {
      const d = String(u.create_date).slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) chips.push(['Member since', fmtDate(d)]);
    }
    const g = { M: 'Man', F: 'Woman', M_F: 'Everyone' };
    if (u.gender) chips.push(['Gender', String(g[u.gender] || u.gender)]);
    if (u.interested_in) chips.push(['Interested in', String({ M: 'Men', F: 'Women', M_F: 'Everyone' }[u.interested_in] || u.interested_in)]);
    // Tinder stores "no upper limit" as a very large max age (e.g. 1000)
    if (u.age_filter_min && u.age_filter_max) chips.push(['Age filter', +u.age_filter_max >= 100 ? `${u.age_filter_min}+` : `${u.age_filter_min}–${u.age_filter_max}`]);
    if (u.city && u.city.name) chips.push(['City', String(u.city.name)]);
    return chips;
  }

  // Hinge user.json: { account, profile, preferences, location, devices }
  function hingeChips() {
    if (data.hingeCsv) {
      const u = data.user || {}, chips = [];
      if (u.age) chips.push(['Age', String(u.age)]);
      const su = u.signup_timestamp && String(u.signup_timestamp).slice(0, 10);
      if (su && /^\d{4}-\d{2}-\d{2}$/.test(su)) chips.push(['Member since', fmtDate(su)]);
      if (u.gender || u.gender_identity) chips.push(['Gender', String(u.gender_identity || u.gender)]);
      if (u.height) { const cm = +u.height; chips.push(['Height', cm > 100 ? `${Math.floor(Math.round(cm / 2.54) / 12)}′${Math.round(cm / 2.54) % 12}″ (${Math.round(cm)} cm)` : String(u.height)]); }
      if (u.dating_intention) chips.push(['Looking for', String(u.dating_intention)]);
      if (u.location_country_short) chips.push(['Country', String(u.location_country_short)]);
      return chips;
    }
    const u = data.user || {}, p = u.profile || {}, a = u.account || {}, loc = u.location || {};
    const chips = [];
    if (p.age) chips.push(['Age', String(p.age)]);
    const signup = a.signup_time && String(a.signup_time).slice(0, 10);
    if (signup && /^\d{4}-\d{2}-\d{2}$/.test(signup)) chips.push(['Member since', fmtDate(signup)]);
    if (p.gender) chips.push(['Gender', String(p.gender)]);
    if (p.height_centimeters) {
      const cm = +p.height_centimeters, inches = Math.round(cm / 2.54);
      chips.push(['Height', `${Math.floor(inches / 12)}′${inches % 12}″ (${Math.round(cm)} cm)`]);
    }
    if (p.dating_intention) chips.push(['Looking for', String(p.dating_intention)]);
    const place = loc.neighborhood || loc.cbsa;
    if (place) chips.push(['Area', String(place)]);
    return chips;
  }

  // ---------- Hinge funnel ----------
  // sentence parts: plain strings, or [text, className] for highlighted numbers
  function para(parts) {
    const p = document.createElement('p');
    for (const x of parts) {
      if (typeof x === 'string') p.append(x);
      else { const b = document.createElement('b'); b.className = x[1]; b.textContent = x[0]; p.append(b); }
    }
    return p;
  }
  function funnelSentences(f) {
    if (f.kind === 'tinder') {
      const one = f.matches ? Math.max(1, Math.round(f.likes / f.matches)) : 0;
      return {
        title: 'Your Tinder funnel',
        note: 'Likes and matches come from Usage. Messages come from the Messages section, which only lists matches that still exist, so "You messaged" can be a little low. Message lengths count the messages you sent.',
        top: [
          ['You sent ', [n(f.likes), 'c-likes'], ' likes and got ', [n(f.matches), 'c-conv'], ' matches',
            ...(f.likes ? [' (', [Charts.fmtPct(f.matches / f.likes), 'c-conv'], one ? `, about 1 in ${one}).` : ').'] : ['.'])],
          ['You messaged ', [n(f.messaged), 'c-they'], ' of them', ...(f.matches ? [' (', [Charts.fmtPct(f.messaged / f.matches), 'c-they'], ')'] : []),
            '; ', [n(f.notMessaged), 'c-they'], ' have no message from you in your export.'],
          ...(f.messaged ? [[[n(f.fivePlus), 'c-conv'], ' of those chats (', [Charts.fmtPct(f.fivePlus / f.messaged), 'c-conv'], ') reached 5 or more of your messages.']] : []),
        ],
        likes: [
          ['You liked ', [Charts.fmtPct(f.profiles ? f.likes / f.profiles : 0), 'c-likes'], ' of the profiles you saw (', [n(f.likes), 'c-likes'], ' likes, ', [n(f.passes), 'c-likes'], ' passes). You sent ',
            [n(f.superlikes), 'c-rose'], f.superlikes === 1 ? ' Super Like' : ' Super Likes', ...(f.likes ? [' (', [Charts.fmtPct(f.superlikes / f.likes), 'c-rose'], ' of your likes)'] : []), '.'],
        ],
        hoursTitle: 'Hours you sent the most messages', hoursUnit: 'messages',
        hours: f.topHours.map(([h, c]) => ({ hour: h, count: c, pct: f.hourTotal ? Charts.fmtPct(c / f.hourTotal) : '' })),
      };
    }
    const one = f.started ? Math.max(1, Math.round(f.likes / f.started)) : 0;
    return {
      title: 'Your Hinge funnel',
      note: 'Hinge\'s export doesn\'t link likes to conversations, so conversations are split by who sent the first message. "Conversation rate" is conversations you started ÷ likes you sent.',
      hoursTitle: 'Hours you sent the most likes', hoursUnit: 'likes',
      top: [
        ['You sent ', [n(f.likes), 'c-likes'], ' likes and started ', [n(f.started), 'c-conv'], ' conversations',
          ...(f.likes ? [' (', [Charts.fmtPct(f.started / f.likes), 'c-conv'], one ? `, about 1 in ${one}).` : ').'] : ['.'])],
        ['They sent the first message in ', [n(f.theyFirst), 'c-they'], ' more conversations',
          ...(f.conv ? [' (', [Charts.fmtPct(f.theyFirst / f.conv), 'c-they'], ' of all conversations).'] : ['.'])],
        ['In total, you had ', [n(f.conv), 'c-conv'], ' conversations',
          ...(f.conv ? ['; ', [n(f.fivePlus), 'c-conv'], ' (', [Charts.fmtPct(f.fivePlus / f.conv), 'c-conv'], ') reached 5 or more messages.'] : ['.'])],
      ],
      likes: [
        ['You sent ', [n(f.withC), 'c-likes'], ' likes with a comment', ...(f.withC + f.withoutC ? [' (', [Charts.fmtPct(f.withC / (f.withC + f.withoutC)), 'c-likes'], ')'] : []),
          ' and ', [n(f.withoutC), 'c-likes'], ' without one', ...(f.withC + f.withoutC ? [' (', [Charts.fmtPct(f.withoutC / (f.withC + f.withoutC)), 'c-likes'], ')'] : []),
          '. You also sent ', [n(f.roses), 'c-rose'], f.roses === 1 ? ' rose' : ' roses', ...(f.likes ? [' (', [Charts.fmtPct(f.roses / f.likes), 'c-rose'], ' of everything you sent)'] : []), '.'],
      ],
      hours: f.topHours.map(([h, c]) => ({ hour: h, count: c, pct: f.likes ? Charts.fmtPct(c / f.likes) : '' })),
    };
  }
  // header links only for sections that are showing
  function updateNav() {
    for (const a of document.querySelectorAll('#topNav a')) { const t = $(a.getAttribute('href').slice(1)); a.hidden = !!(t && t.closest('[hidden]')); }
  }
  function renderFunnel(f) {
    $('funnelSection').hidden = !f;
    updateNav();
    if (!f) return;
    const s = funnelSentences(f);
    $('sec-funnel').textContent = s.title;
    $('funnelNote').textContent = s.note;
    document.querySelector('#topNav a[href="#sec-funnel"]').textContent = 'Funnel';
    $('funnelText').replaceChildren(...s.top.map(para));
    $('funnelLikes').replaceChildren(...s.likes.map(para));
    // top hours as a compact row of three boxes
    const hours = $('funnelHours');
    hours.replaceChildren();
    hours.hidden = !s.hours.length;
    if (s.hours.length) {
      hours.append(textEl('p', s.hoursTitle, 'fh-title'));
      const row = document.createElement('div'); row.className = 'fh-row';
      s.hours.forEach((x, i) => {
        const d = document.createElement('div'); d.className = 'fh';
        d.append(textEl('span', `#${i + 1}`, 'fh-rank'), textEl('span', x.hour, 'fh-hour'), textEl('span', `${n(x.count)} ${s.hoursUnit}`, 'fh-count'));
        if (x.pct) d.append(textEl('span', x.pct, 'fh-pct'));
        row.append(d);
      });
      hours.append(row);
    }
    Funnel.renderSVG($('funnelChart'), f);
  }

  // ---------- Extra usage charts (any series Tinder adds that we don't chart by name) ----------
  function buildExtraCharts() {
    const host = $('moreCharts');
    host.replaceChildren();
    const keys = Object.keys(data.extras || {});
    const metas = keys.map((k, i) => ({ key: 'x:' + k, id: 'chX' + i, group: 'More activity', title: pretty(k) + ' per month', sub: 'Labels show each month\'s share of the total', wide: keys.length === 1 }));
    for (const m of metas) {
      const fig = document.createElement('figure');
      fig.className = 'card chart-card' + (m.wide ? ' wide' : '');
      const cap = document.createElement('figcaption');
      const h = document.createElement('h3'); h.textContent = m.title;
      const p = document.createElement('p'); p.className = 'muted'; p.textContent = m.sub;
      cap.append(h, p);
      const box = document.createElement('div'); box.className = 'chart-box';
      const cv = document.createElement('canvas'); cv.id = m.id;
      box.append(cv);
      fig.append(cap, box);
      host.append(fig);
    }
    $('moreSection').hidden = !metas.length;
    const h = isHinge();
    const hide = !h ? new Set() : data.hingeCsv ? HINGE_CSV_HIDE : HINGE_HIDE;
    const meta = data.hingeCsv ? HINGE_CSV_META : HINGE_META;
    for (const c of BASE_CHARTS) { const fig = $(c.id) && $(c.id).closest('figure'); if (fig) fig.hidden = hide.has(c.key); }
    // hide a whole section when every chart in it is hidden (e.g. App usage or Matching)
    for (const grid of document.querySelectorAll('#dashView .grid-2')) {
      if (grid.id === 'moreCharts') continue;
      const kids = [...grid.children];
      const empty = kids.length > 0 && kids.every(k => k.hidden);
      grid.hidden = empty;
      const h2 = grid.previousElementSibling;
      if (h2 && h2.classList.contains('section-title')) h2.hidden = empty;
    }
    updateNav();
    const base = h ? BASE_CHARTS.filter(c => !hide.has(c.key)).map(c => ({ ...c, ...(meta[c.key] || {}) })) : BASE_CHARTS;
    CHARTS = base.concat(metas);
  }

  // ---------- Conversations browser (all messages in the export) ----------
  let convoShown = CONVO_PAGE;
  function renderConversations() {
    convoShown = CONVO_PAGE;
    $('convoSearch').value = '';
    const all = data.conversations;
    const msgs = all.reduce((s, c) => s + c.messages.length, 0);
    const withMsgs = all.filter(c => c.messages.length).length;
    const longest = all.reduce((m, c) => Math.max(m, c.messages.length), 0);
    const ov = computeExportOverview();
    $('convoSummary').textContent = data.hingeCsv
      ? (all.length
        ? (() => { const msgsAll = all.reduce((a, c) => a + c.thread.length, 0), mine = all.reduce((a, c) => a + c.messages.length, 0), started = all.filter(c => c.startedByYou).length, longestT = all.reduce((m, c) => Math.max(m, c.thread.length), 0);
            return `${n(all.length)} conversations · you sent the first message in ${n(started)} (${pct(started, all.length)}) · ${n(mine)} messages sent, ${n(msgsAll - mine)} received · longest: ${n(longestT)} messages. This Hinge export includes both sides of each chat.`; })()
        : 'Your Hinge export has no conversations.')
      : isHinge()
      ? (all.length
        ? `${n(all.length)} matches in your Hinge export · ${n(withMsgs)} (${pct(withMsgs, all.length)}) with messages from you · ${n(msgs)} messages sent · longest: ${n(longest)} messages. Hinge's export only includes messages you sent.`
        : 'Your Hinge export has no matches.')
      : all.length && !ov.listsAll
      ? `${n(all.length)} conversations in the Messages section, each with at least one message from you · ${n(msgs)} messages sent · longest: ${n(longest)} messages. ` +
        `Tinder's Messages section leaves out matches you haven't messaged and matches that were unmatched or deleted. Usage counts ${n(ov.total)} matches in all. ` +
        `The export only includes messages you sent, so it can't show whether the other person wrote to you.`
      : all.length
      ? `${n(all.length)} matches in the Messages section · ${n(withMsgs)} (${pct(withMsgs, all.length)}) with messages from you · ${n(msgs)} messages sent · longest: ${n(longest)} messages.` +
        (ov.removed > 0 ? ` Usage counts ${n(ov.total)} matches in all; the other ${n(ov.removed)} were unmatched or their accounts were deleted, so Tinder leaves them out of Messages.` : '')
      : 'Your export has no conversations.';
    drawConvoList();
  }

  function drawConvoList() {
    const q = $('convoSearch').value.trim().toLowerCase();
    // Hinge CSV conversations carry both sides ("thread"); other formats only your messages
    const msgsOf = c => c.thread || c.messages;
    const totalMsgs = data.conversations.reduce((s, c) => s + msgsOf(c).length, 0);
    let list = data.conversations.filter(c => msgsOf(c).length || !q);
    if (q) list = list.filter(c => c.id.toLowerCase().includes(q) || msgsOf(c).some(m => m.text.toLowerCase().includes(q)));
    list = list.slice().sort((a, b) => msgsOf(b).length - msgsOf(a).length);
    const host = $('convoList');
    host.replaceChildren();
    if (!list.length) {
      const p = document.createElement('p'); p.className = 'empty-note'; p.textContent = q ? 'No messages match your search.' : 'No conversations.';
      host.append(p);
    }
    for (const c of list.slice(0, convoShown)) {
      const d = document.createElement('details'); d.className = 'convo';
      const s = document.createElement('summary');
      const name = document.createElement('b'); name.textContent = c.id || 'Match';
      const meta = document.createElement('span'); meta.className = 'convo-meta';
      const all = msgsOf(c), first = all[0], last = all[all.length - 1];
      meta.textContent = all.length
        ? `${n(all.length)} messages (${pct(all.length, totalMsgs)} of all) · ${fmtDT(first.date, false)} – ${fmtDT(last.date, false)}`
        : 'No messages from you';
      s.append(name, meta);
      d.append(s);
      d.addEventListener('toggle', () => {
        if (!d.open || d.dataset.filled) return;
        d.dataset.filled = '1';
        const ul = document.createElement('ul'); ul.className = 'msgs';
        for (const m of msgsOf(c)) {
          const li = document.createElement('li');
          const t = document.createElement('time');
          t.textContent = (c.thread ? (m.dir === 'received' ? 'Them · ' : 'You · ') : '') + fmtDT(m.date, true);
          if (m.dir === 'received') li.classList.add('them');
          const KIND = { gif: 'GIF', sticker: 'sticker', song: 'song', tombstone: 'deleted message', swipe_note: 'swipe note' };
          const p = document.createElement('p');
          p.textContent = m.text || `(${KIND[m.kind] || (m.kind ? m.kind.replace(/_/g, ' ') : 'no text')})`;
          if (!m.text) p.className = 'msg-kind';
          if (q && m.text.toLowerCase().includes(q)) li.classList.add('hit');
          li.append(t, p); ul.append(li);
        }
        d.append(ul);
      });
      host.append(d);
    }
    $('convoMore').hidden = list.length <= convoShown;
    $('convoMore').textContent = `Show more conversations (${n(list.length - convoShown)} more)`;
  }
  let searchTimer;
  $('convoSearch').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { convoShown = CONVO_PAGE; drawConvoList(); }, 200); });
  $('convoMore').addEventListener('click', () => { convoShown += CONVO_PAGE; drawConvoList(); });

  // ---------- About this export (always the whole file, ignores the period filter) ----------
  let exportOv = null;
  // About this export for Hinge's newer CSV export (no match records)
  function hingeCsvOverview({ first, last, spanText, activeDays, secs, sum }) {
    const st = data.csvStats || {};
    const convs = data.conversations, started = convs.filter(c => c.startedByYou).length, theyStarted = convs.length - started;
    const sent = sum('sent'), recv = sum('received'), likes = sum('likes'), skips = sum('passes');
    const su = data.user && data.user.signup_timestamp && String(data.user.signup_timestamp).slice(0, 10);
    const stats = [
      { label: 'Data covers', value: first ? `${fmtDate(first)} – ${fmtDate(last)}` : '–', note: first ? `${spanText} · ${n(activeDays)} active days` : '', small: true },
      su && /^\d{4}-\d{2}-\d{2}$/.test(su) ? { label: 'Account created', value: fmtDate(su), note: 'from user.csv', small: true } : null,
      data.fileInfo ? { label: 'File', value: data.fileInfo.name, note: fmtBytes(data.fileInfo.size), small: true } : null,
      { label: 'Likes you sent', value: n(likes), note: `${pct(likes, likes + skips)} of profiles · ${n(st.roses || 0)} roses` },
      { label: 'Skips', value: n(skips), note: `${pct(skips, likes + skips)} of profiles` },
      { label: 'Likes with a comment', value: n(st.commented || 0), note: likes ? `${pct(st.commented || 0, likes)} of your likes` : '' },
      { label: 'Conversations', value: n(convs.length), note: convs.length ? `${pct(started, convs.length)} started by you` : '' },
      { label: 'Messages you sent', value: n(sent), note: `${pct(sent, sent + recv)} of all messages` },
      { label: 'Messages received', value: n(recv), note: `${pct(recv, sent + recv)} of all messages` },
      { label: 'People you removed', value: n(st.blocks || 0), note: 'from match_blocks' },
      st.media ? { label: 'Photos and videos', value: n(st.media), note: 'active in user_media' } : null,
      st.prompts ? { label: 'Prompts', value: n(st.prompts), note: 'active prompt answers' } : null,
    ].filter(Boolean);
    const note = `Hinge's newer export doesn't include match records, so match rate can't be calculated. It does include both sides of every chat: of your ${n(convs.length)} conversations, you sent the first message in ${n(started)} and they did in ${n(theyStarted)}.`;
    return { total: convs.length, inFile: convs.length, removed: 0, stats, note, listsAll: true, barTitle: 'Who sent the first message',
      sectionNames: ['user', 'match_likes', 'match_skips', 'match_roses', 'match_blocks', 'chat_message', ...Object.keys(secs)].map(k => k.replace(/_/g, ' ')),
      bar: convs.length ? [{ label: 'You messaged first', value: started, pct: started / convs.length }, { label: 'They messaged first', value: theyStarted, pct: theyStarted / convs.length }] : [] };
  }

  // About this export for a Hinge file (matches.json events + user.json, media.json, prompts.json …)
  function hingeOverview({ first, last, spanText, activeDays, secs, sum }) {
    const H = data.hinge || [];
    const likes = H.filter(e => e.like), matches = H.filter(e => e.match);
    const likeMatched = likes.filter(e => e.match).length, they = matches.filter(e => !e.like).length;
    const msgd = matches.filter(e => e.chats > 0).length, noMsg = matches.length - msgd;
    const removedH = matches.filter(e => e.block).length, met = matches.filter(e => e.weMet === true).length;
    const asked = matches.some(e => e.weMet !== null);
    const acct = (data.user && data.user.account) || {};
    const signup = acct.signup_time && String(acct.signup_time).slice(0, 10);
    const count = re => { const k = Object.keys(secs).find(x => re.test(x)); return k && Array.isArray(secs[k]) ? secs[k].length : null; };
    const media = count(/^media$/i), prompts = count(/^prompts$/i);
    const total = matches.length;
    const stats = [
      { label: 'Data covers', value: first ? `${fmtDate(first)} – ${fmtDate(last)}` : '–', note: first ? `${spanText} · ${n(activeDays)} active days` : '', small: true },
      signup && /^\d{4}-\d{2}-\d{2}$/.test(signup) ? { label: 'Account created', value: fmtDate(signup), note: 'from your profile', small: true } : null,
      data.fileInfo ? { label: 'File', value: data.fileInfo.name, note: fmtBytes(data.fileInfo.size), small: true } : null,
      { label: 'Likes you sent', value: n(likes.length), note: likes.length ? `${pct(likeMatched, likes.length)} became matches` : '' },
      { label: 'Matches', value: n(total), note: total ? `${pct(they, total)} liked you first` : '' },
      { label: 'Matches you messaged', value: n(msgd), note: total ? `${pct(msgd, total)} of all matches` : '' },
      { label: 'Matched but no message', value: n(noMsg), note: total ? `${pct(noMsg, total)} of all matches` : '' },
      { label: 'Removed or unmatched', value: n(removedH), note: total ? `${pct(removedH, total)} of all matches` : '' },
      asked ? { label: 'We met', value: n(met), note: total ? `${pct(met, total)} of all matches` : '' } : null,
      { label: 'Messages you sent', value: n(sum('sent')), note: 'messages received aren\'t in the export' },
      media != null ? { label: 'Photos and videos', value: n(media), note: 'listed in media.json' } : null,
      prompts != null ? { label: 'Prompts', value: n(prompts), note: 'listed in prompts.json' } : null,
    ].filter(Boolean);
    const note = total
      ? `You've sent a message to ${n(msgd)} of your ${n(total)} Hinge matches. ${n(likeMatched)} matches came from likes you sent and ${n(they)} from people who liked you first. Hinge's export only includes messages you sent.`
      : 'Your Hinge export has no matches.';
    return { total, inFile: total, removed: 0, stats, note, listsAll: true,
      sectionNames: ['matches', 'user', ...Object.keys(secs)].map(k => k.replace(/_/g, ' ')),
      bar: total ? [{ label: 'Matches you messaged', value: msgd, pct: msgd / total }, { label: 'Matched but no message', value: noMsg, pct: noMsg / total }] : [] };
  }

  function computeExportOverview() {
    const dates = Object.keys(data.days).sort();
    const sum = k => Object.values(data.days).reduce((s, d) => s + d[k], 0);
    const total = sum('matches');
    const inFile = data.conversations.length;
    const removed = Math.max(0, total - inFile);
    const withMsgs = data.conversations.filter(c => c.messages.length).length;
    const msgsInFile = data.conversations.reduce((s, c) => s + c.messages.length, 0);
    const first = dates[0], last = dates[dates.length - 1];
    const spanDays = first ? Math.round((new Date(last) - new Date(first)) / 86400000) + 1 : 0;
    const activeDays = Object.values(data.days).filter(v => v.opens || v.likes || v.passes || (isHinge() && (v.sent || v.matches))).length;
    const u = data.user || {};
    const created = u.create_date && /^\d{4}-\d{2}-\d{2}/.test(String(u.create_date)) ? String(u.create_date).slice(0, 10) : null;
    const secs = data.sections || {};
    const findKey = re => Object.keys(secs).find(k => re.test(k));
    const photosKey = findKey(/^photos$/i);
    const photos = photosKey && Array.isArray(secs[photosKey]) ? secs[photosKey].length : null;
    const purchKey = findKey(/^purchases$/i);
    let purchases = null;
    if (purchKey && secs[purchKey] && typeof secs[purchKey] === 'object') {
      const pv = secs[purchKey];
      purchases = Array.isArray(pv) ? pv.length : Object.values(pv).reduce((s, v) => s + (Array.isArray(v) ? v.length : 0), 0);
    }
    const spanText = spanDays >= 730 ? `${(spanDays / 365.25).toFixed(1)} years` : spanDays >= 60 ? `${Math.round(spanDays / 30.44)} months` : `${spanDays} days`;
    const listsAll = data.conversations.some(c => !c.messages.length);
    // Matches with no message from you in the export (unmessaged, plus any unmatched/deleted ones Tinder drops)
    const noMsg = Math.max(0, total - withMsgs);
    const sentU = sum('sent'), recvU = sum('received');
    let stats = [
      { label: 'Data covers', value: first ? `${fmtDate(first)} – ${fmtDate(last)}` : '–', note: first ? `${spanText} · ${n(activeDays)} active days` : '', small: true },
      created ? { label: 'Account created', value: fmtDate(created), note: 'from your profile' , small: true } : null,
      data.fileInfo ? { label: 'File', value: data.fileInfo.name, note: fmtBytes(data.fileInfo.size), small: true } : null,
      { label: 'Matches', value: n(total), note: 'all matches, from Usage' },
      { label: 'Matches you messaged', value: n(withMsgs), note: total ? `${pct(withMsgs, total)} of all matches` : '' },
      { label: 'Matched but no message', value: n(noMsg), note: total ? `${pct(noMsg, total)} of all matches` : '' },
      { label: 'Messages you sent', value: n(sentU), note: `${pct(sentU, sentU + recvU)} of all messages` },
      { label: 'Messages received', value: n(recvU), note: `${pct(recvU, sentU + recvU)} of all messages` },
      photos != null ? { label: 'Photos', value: n(photos), note: 'listed in the file' } : null,
      purchases != null ? { label: 'Purchases', value: n(purchases), note: 'subscriptions and add-ons' } : null,
    ].filter(Boolean);
    if (data.hingeCsv) return hingeCsvOverview({ first, last, spanText, activeDays, secs, sum });
    if (isHinge()) return hingeOverview({ dates, first, last, spanText, activeDays, secs, sum });
    const sectionNames = ['Usage', 'Messages', 'User', ...Object.keys(secs)];
    const note = total
      ? `You've sent a message to ${n(withMsgs)} of your ${n(total)} matches. The other ${n(noMsg)} have no message from you in your export: matches you haven't written to yet` +
        (removed > 0 || !listsAll ? ', plus any that were unmatched or deleted, since Tinder removes those from the Messages section.' : '.')
      : 'Usage has no matches.';
    return { total, inFile, removed, stats, sectionNames, note, listsAll,
      bar: total ? [{ label: 'Matches you messaged', value: Math.min(withMsgs, total), pct: Math.min(withMsgs, total) / total },
        { label: 'Matched but no message', value: noMsg, pct: noMsg / total }] : [] };
  }

  function renderExportOverview() {
    const ov = exportOv;
    $('ovGrid').replaceChildren(...ov.stats.map(s => {
      const d = document.createElement('div'); d.className = 'ov-stat' + (s.small ? ' small' : '');
      d.append(textEl('div', s.label, 'kpi-label'), textEl('div', s.value, 'ov-value'), textEl('div', s.note || '', 'kpi-note'));
      return d;
    }));
    $('ovMatchNote').textContent = ov.note;
    $('ovBarTitle').textContent = ov.barTitle || 'Where your matches went';
    const colors = ['var(--series-1)', 'var(--series-2)'];
    const bar = $('ovBar');
    bar.replaceChildren(...ov.bar.filter(b => b.value > 0).map((b, i) => {
      const seg = document.createElement('div'); seg.className = 'ov-seg';
      seg.style.width = (b.pct * 100).toFixed(2) + '%';
      seg.style.background = colors[ov.bar.indexOf(b)];
      seg.title = `${b.label}: ${n(b.value)} (${pct(b.value, ov.total)})`;
      if (b.pct >= 0.12) seg.textContent = pct(b.value, ov.total);
      return seg;
    }));
    bar.hidden = !ov.bar.length;
    $('ovLegend').replaceChildren(...ov.bar.map((b, i) => {
      const span = document.createElement('span');
      const sw = document.createElement('i'); sw.style.background = colors[i];
      span.append(sw, `${b.label}: ${n(b.value)} (${pct(b.value, ov.total)})`);
      return span;
    }));
    $('ovSections').replaceChildren(...ov.sectionNames.map(s => textEl('span', pretty(s), 'kv-chip')));
    $('usageCheckTitle').textContent = data.hingeCsv ? 'Event check: every row in your Hinge activity files'
      : isHinge() ? 'Event check: every like, match and message in matches.json' : 'Usage check: every daily count in your file';
    $('usageCheckNote').textContent = data.hingeCsv
      ? 'Row counts straight from the CSV files (match_likes, match_skips, chat_message …), before any period filter. "Unreadable entries" are rows whose timestamp couldn\'t be read.'
      : isHinge()
      ? 'Counts straight from matches.json, before any period filter. "chats" counts messages you sent; "we_met" counts matches where Hinge asked whether you met.'
      : 'Totals straight from the Usage section, before any period filter. If a number here is lower than you expect, the swipes aren\'t in your export; if it\'s higher than the dashboard shows, check the period filter.';
    const rep = data.usageReport || [];
    const tbl = $('usageCheck');
    tbl.replaceChildren();
    const head = document.createElement('tr');
    for (const h of ['Field', 'Total', 'Days', 'First day', 'Last day', 'Unreadable entries']) head.append(textEl('th', h));
    const thead = document.createElement('thead'); thead.append(head);
    const tbody = document.createElement('tbody');
    for (const r of rep) {
      const tr = document.createElement('tr');
      tr.append(textEl('td', r.key), textEl('td', n(r.total)), textEl('td', n(r.days)),
        textEl('td', r.first ? fmtDate(r.first) : '–'), textEl('td', r.last ? fmtDate(r.last) : '–'), textEl('td', r.skipped ? n(r.skipped) : '0'));
      tbody.append(tr);
    }
    tbl.append(thead, tbody);
  }

  function fmtBytes(b) {
    if (!b && b !== 0) return '';
    return b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
  }

  // ---------- Every other section of the export, rendered generically ----------
  function renderAllSections() {
    const host = $('allSections');
    host.replaceChildren();
    const secs = [['Profile', data.user], ...Object.entries(data.sections || {})];
    for (const [name, val] of secs) {
      if (val == null || (typeof val === 'object' && !Object.keys(val).length)) continue;
      const card = document.createElement('details'); card.className = 'card data-section';
      if (name === 'Profile') card.open = true;
      const sum = document.createElement('summary');
      const h = document.createElement('h3'); h.textContent = pretty(name);
      const cnt = document.createElement('span'); cnt.className = 'convo-meta';
      cnt.textContent = Array.isArray(val) ? `${n(val.length)} items` : (typeof val === 'object' ? `${n(Object.keys(val).length)} fields` : '');
      sum.append(h, cnt);
      card.append(sum, renderValue(val, 0));
      host.append(card);
    }
    if (!host.children.length) {
      const p = document.createElement('p'); p.className = 'empty-note'; p.textContent = 'Your export has no other sections.';
      host.append(p);
    }
  }

  const MAX_ITEMS = 300;
  // Turn Tinder's small nested objects into plain text so nested data doesn't drift to the right:
  // {name, displayed} -> "Chef", {name, choices} -> "Pets: Dog", {title:{name}, company:{name}} -> "Title: Chef · Company: …"
  function simplify(v, depth) {
    if (depth < 1 || !v || typeof v !== 'object' || Array.isArray(v)) return v;
    const keys = Object.keys(v);
    if (keys.some(k => SENSITIVE.test(k))) return v;
    if ('name' in v && (v.name == null || typeof v.name !== 'object')) {
      if (Array.isArray(v.choices)) {
        const ch = v.choices.map(c => c && typeof c === 'object' ? (c.name ?? '') : c).filter(c => c !== '' && c != null);
        return `${v.name}: ${ch.join(', ') || '–'}`;
      }
      if (keys.every(k => /^(name|displayed|id|visibility|region|type)$/.test(k))) {
        const extra = v.region ? `, ${v.region}` : '';
        return `${v.name}${extra}${v.displayed === false ? ' (not shown on profile)' : ''}`;
      }
    }
    const parts = keys.map(k => [k, simplify(v[k], depth + 1)]);
    if (keys.length <= 4 && parts.every(([, x]) => x == null || typeof x !== 'object')) {
      return parts.filter(([, x]) => x != null && x !== '').map(([k, x]) => `${pretty(k)}: ${prettyScalar(x)}`).join(' · ') || '–';
    }
    return v;
  }

  function renderValue(v, depth) {
    v = simplify(v, depth);
    if (v == null || v === '') return textEl('span', '–', 'kv-empty');
    if (typeof v !== 'object') return textEl('span', prettyScalar(v), 'kv-val');
    if (depth > 6) return textEl('span', JSON.stringify(v).slice(0, 500), 'kv-val');
    if (Array.isArray(v)) {
      if (!v.length) return textEl('span', 'none', 'kv-empty');
      if (v.every(x => x == null || typeof x !== 'object')) {
        const wrap = document.createElement('div'); wrap.className = 'kv-chips';
        for (const x of v.slice(0, MAX_ITEMS)) wrap.append(textEl('span', prettyScalar(x), 'kv-chip'));
        if (v.length > MAX_ITEMS) wrap.append(textEl('span', `+${n(v.length - MAX_ITEMS)} more`, 'kv-empty'));
        return wrap;
      }
      const ol = document.createElement('ol'); ol.className = 'kv-list';
      for (const x of v.slice(0, MAX_ITEMS)) { const li = document.createElement('li'); li.append(renderValue(x, depth + 1)); ol.append(li); }
      if (v.length > MAX_ITEMS) ol.append(textEl('li', `+${n(v.length - MAX_ITEMS)} more items`, 'kv-empty'));
      return ol;
    }
    const dl = document.createElement('dl'); dl.className = 'kv';
    const entries = Object.entries(v);
    for (const [k, x] of entries.slice(0, MAX_ITEMS)) {
      dl.append(textEl('dt', pretty(k)));
      const dd = document.createElement('dd');
      // 'name' is only personal at the top level of a section (nested names are cities, jobs, artists…)
      if ((SENSITIVE.test(k) || (depth === 0 && /^name$/i.test(k))) && x != null && x !== '') dd.append(hiddenValue(x, depth));
      else if (/^age_filter_max$/i.test(k) && +x >= 100) dd.append(textEl('span', `No upper limit (stored as ${n(x)})`, 'kv-val'));
      else dd.append(renderValue(x, depth + 1));
      dl.append(dd);
    }
    if (entries.length > MAX_ITEMS) dl.append(textEl('dd', `+${n(entries.length - MAX_ITEMS)} more fields`, 'kv-empty'));
    return dl;
  }
  // Personal identifiers Tinder includes in exports are hidden until the viewer asks to see them,
  // so a screenshot of the page doesn't expose them by accident.
  const SENSITIVE = /^(email|e_mail|phone|phone_id|phone_number|full_name|first_name|last_name|username|latitude|longitude|lat|lon|lng|ip_address|ip|advertising_id|idfa|idfv|device_id|pos|coords|travel_pos|uid|partner_uid|share_id)$/i;
  function hiddenValue(x, depth) {
    const wrap = document.createElement('span'); wrap.className = 'sensitive';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'link reveal'; b.textContent = 'Hidden · show';
    b.addEventListener('click', () => { wrap.replaceChildren(renderValue(x, depth + 1)); }, { once: true });
    wrap.append(b);
    return wrap;
  }
  function textEl(tag, txt, cls) { const e = document.createElement(tag); e.textContent = txt; if (cls) e.className = cls; return e; }
  function prettyScalar(x) {
    if (typeof x === 'boolean') return x ? 'Yes' : 'No';
    if (typeof x === 'number') return x.toLocaleString();
    const s = String(x);
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) { const d = new Date(s); if (!isNaN(d)) return d.toLocaleString(); }
    return s;
  }
  function pretty(k) {
    const s = String(k).replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function fmtDT(d, withTime) {
    return d.toLocaleString(undefined, withTime ? { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } : { year: 'numeric', month: 'short', day: 'numeric' });
  }

  // ---------- Helpers ----------
  function n(x) { return Number(x || 0).toLocaleString(); }
  function pct(a, b) {
    if (!b) return '–';
    const p = a / b * 100;
    return (p < 10 ? p.toFixed(1) : Math.round(p)) + '%';
  }
  function fmtDate(d, withWeekday) {
    const dt = new Date(d + 'T12:00:00');
    return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', ...(withWeekday ? { weekday: 'short' } : {}) });
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (data) render(); });

  // ---------- Highlight the section currently on screen in the header nav ----------
  const navLinks = [...document.querySelectorAll('#topNav a')];
  let navTick = false;
  function updateActiveNav() {
    navTick = false;
    if ($('dashView').hidden) return;
    const line = window.innerHeight / 3;
    let cur = null;
    for (const a of navLinks) {
      const t = document.getElementById(a.getAttribute('href').slice(1));
      if (t && t.offsetParent && t.getBoundingClientRect().top < line) cur = a;
    }
    for (const a of navLinks) a.classList.toggle('active', a === cur);
    // keep the active link visible in the scrollable phone nav without moving the page
    const nav = $('topNav');
    if (cur && nav.scrollWidth > nav.clientWidth) {
      const l = cur.offsetLeft - nav.offsetLeft, r = l + cur.offsetWidth;
      if (l < nav.scrollLeft) nav.scrollLeft = l - 8;
      else if (r > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = r - nav.clientWidth + 8;
    }
  }
  window.addEventListener('scroll', () => { if (!navTick) { navTick = true; requestAnimationFrame(updateActiveNav); } }, { passive: true });

  // ---------- Theme: automatic -> light -> dark ----------
  const THEME_KEY = 'swipestats.theme';
  function applyTheme(t) {
    const root = document.documentElement;
    if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme;
    const label = t === 'light' ? 'light' : t === 'dark' ? 'dark' : 'automatic';
    const b = $('themeBtn'); b.dataset.mode = label; b.setAttribute('aria-label', 'Theme: ' + label); b.title = 'Theme: ' + label;
  }
  let theme = 'auto';
  try { theme = localStorage.getItem(THEME_KEY) || 'auto'; } catch (e) { /* storage unavailable */ }
  applyTheme(theme);
  $('themeBtn').addEventListener('click', () => {
    theme = theme === 'auto' ? 'light' : theme === 'light' ? 'dark' : 'auto';
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* storage unavailable */ }
    applyTheme(theme);
    if (data) render();
  });

  $('story').addEventListener('click', e => {
    const b = e.target.closest('.card-save');
    if (b && view) ExportReport.saveStoryCard(view.story[+b.dataset.i], +b.dataset.i);
  });

  window.SwipeApp = { getView: () => view, get CHARTS() { return CHARTS; }, ICONS, groupLabel, funnelSentences };
})();
