(() => {
  'use strict';

  const DATA_URL = '../data.json';
  const MEDIA_INDEX_URL = 'media_index.json';
  const MEDIA_BASE_URL = 'https://cloud.nas-casa.win/public.php/dav/files/AWscjSK3c2pXoRG/';
  const ASSET_BASE = '..';
  const ADMIN_TOKEN = '1m-beers-recap-2026';
  const VISITS_KEY = 'beers_recap_visits';
  const DONATE_URL = 'https://buy.stripe.com/dRm8wHbyFdS90ss1Fe6EU00?client_reference_id=web_recap';
  const RECAP_YEAR = 2026;
  const API_BASE = 'https://api.nas-casa.win';
  const DEV_API_OVERRIDE = (() => {
    const raw = new URLSearchParams(location.search).get('api');
    return raw && /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, '') : null;
  })();
  const DEV_POPUP_FORCE = new URLSearchParams(location.search).get('popup') === '1';
  const BEER_OPTIONS = ['Stout', 'IPA', 'Lager', 'Weiss', 'Sour', 'Belgian', 'Other'];
  const SURVEY_QUESTIONS = [
    { id: 'xmas_beer', type: 'single', emoji: '🎄', title: "What's in your glass at Christmas dinner?", options: BEER_OPTIONS, other: true },
    { id: 'nye_toast', type: 'single', emoji: '🥂', title: "New Year's Eve toast?", options: BEER_OPTIONS, other: true },
    { id: 'fav_style', type: 'multiple', max: 2, emoji: '🍺', title: 'Your all-time style?', options: BEER_OPTIONS, other: true },
    {
      id: 'strength', type: 'single', emoji: '💪', title: 'Preferred strength?', other: true,
      options: ['Alcohol-free', 'Session (<4%)', 'Standard (4–6%)', 'Strong (6–9%)', 'Imperial (9%+)', 'Other'],
    },
    { id: 'temperature', type: 'single', emoji: '❄️', title: 'Best served?', options: ['Ice cold', 'Cold', 'Cellar', 'Room temp', 'Other'], other: true },
    {
      id: 'brewery', type: 'single', emoji: '🏭', title: 'Favourite brewery?', other: true,
      options: ['Local craft', 'Belgian', 'German', 'British', 'American craft', 'Italian craft', 'Other'],
      otherLabel: 'Name the brewery (optional)',
    },
    { id: 'beer_of_life', type: 'text', emoji: '⭐', title: 'The beer of your life?' },
    { id: 'place', type: 'single', emoji: '📍', title: 'Where do you drink most?', options: ['Bar', 'Home', 'Pub', 'Parties', 'Outdoors', 'Other'], other: true },
    { id: 'pairing', type: 'single', emoji: '🍕', title: 'Best food pairing?', options: ['Pizza', 'Meat', 'Fish', 'Cheese', 'Dessert', 'Nothing', 'Other'], other: true },
    { id: 'luis', type: 'single', emoji: '👋', title: 'Bring Luis back?', options: ['Yes', 'No', 'Neutral', "I don't know who Luis is", 'Other'], other: true },
    { id: 'ryan', type: 'single', emoji: '🏃', title: "Were you at Ryan's Marathon?", options: ['Yes', 'No', 'What marathon?', 'Other'], other: true },
    { id: 'eta_1m', type: 'date', emoji: '🎯', title: 'When will we hit 1,000,000 beers?', other: true, otherLabel: 'Why that date? (optional)' },
    { id: 'shoutout', type: 'text', emoji: '📣', title: 'Anything you want the group to know?' },
  ];
  const MEDIA_PAGE = 24;
  const PINT_PRICE_EUR = 5.5;
  const MIN_PER_DAY = 1440;
  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const BADGE_DESC = {
    'First Sip': 'Your first beer of the year.',
    Regular: '50 beers in one year. Getting serious.',
    Centurion: '100 beers in a single year.',
    'Double Century': '200 beers in a single year.',
    'Half-K Legend': '500 beers. Legendary status.',
    'The 1000 Club': '1,000 beers in one year.',
    'First Down': 'Your first video down.',
    'Action Hero': '5 video downs in a year.',
    'Down Machine': '15 video downs in a year.',
    Paparazzo: '30 or more uploads in a year.',
    Influencer: '100 or more uploads in a year.',
    'Night Owl': 'A beer between midnight and 05:59.',
    'Breakfast Champ': 'A beer between 06:00 and 09:59.',
    'Lunch Break Legend': 'A beer between 11:00 and 13:59.',
    'Weekend Warrior': 'Over 60% of your uploads on Saturday or Sunday.',
    'Loyal Liver (30+ days)': 'Beers on at least 30 different days.',
  };

  const el = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
  const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', {
    maximumFractionDigits: d, minimumFractionDigits: d,
  });
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmtTime = (t) => {
    const d = dateOf(t);
    return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
  };
  const dateOf = (t) => new Date(t * 60000);
  const dayOf = (t) => Math.floor(t / MIN_PER_DAY);
  const hourOf = (t) => Math.floor((t % MIN_PER_DAY) / 60);
  const weekdayOf = (day) => (day + 3) % 7;
  const yearOf = (t) => dateOf(t).getUTCFullYear();
  const monthKey = (t) => {
    const d = dateOf(t);
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
  };
  const fmtDay = (day) => {
    const d = dateOf(day * MIN_PER_DAY);
    return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  };

  let DATA = null;
  let MEDIA_INDEX = {};
  let state = { user: null, idx: null, year: RECAP_YEAR };
  let survey = null;
  let surveyReturnTimer = null;
  let toastTimer = null;

  function parseData(raw) {
    const r = raw.rows;
    const rows = r.t.map((t, i) => ({
      id: r.id[i], t, day: dayOf(t), u: r.u[i], video: r.v[i] === 1,
      beers: r.b[i], score: r.s[i], punti: r.p[i], file: r.f[i],
    }));
    rows.sort((a, b) => a.t - b.t || a.id - b.id);
    return {
      rows,
      users: raw.users.map((u) => ({ ...u })),
      potd: raw.potd || {},
      generatedAt: raw.generated_at || 0,
      officialTotal: raw.official_total || 0,
    };
  }

  async function loadData() {
    const res = await fetch(`${DATA_URL}?ts=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json();
    if (!raw || !raw.rows || !Array.isArray(raw.rows.t) || !Array.isArray(raw.users)) {
      throw new Error('unexpected data format');
    }
    DATA = parseData(raw);
  }

  async function loadMediaIndex() {
    try {
      const res = await fetch(`${MEDIA_INDEX_URL}?ts=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const raw = await res.json();
      MEDIA_INDEX = raw && typeof raw === 'object' ? raw : {};
    } catch (err) {
      MEDIA_INDEX = {};
    }
  }

  function leaderboard(rows) {
    const byUser = new Map();
    for (const r of rows) {
      let e = byUser.get(r.u);
      if (!e) {
        e = { u: r.u, score: 0, uploads: 0, downs: 0, pints: 0, rank: 0 };
        byUser.set(r.u, e);
      }
      e.score += r.score;
      e.uploads++;
      if (r.video) e.downs++;
      else e.pints += r.beers;
    }
    const lb = [...byUser.values()].sort(
      (a, b) => b.score - a.score || DATA.users[a.u].name.localeCompare(DATA.users[b.u].name),
    );
    lb.forEach((e, i) => { e.rank = i + 1; });
    return lb;
  }

  function computeBadges(userRows) {
    const out = [];
    if (!userRows.length) return out;
    const total = userRows.reduce((s, r) => s + r.beers, 0);
    const videos = userRows.filter((r) => r.video).length;
    const beerBadges = [
      [1, '🍺 First Sip'], [50, '🍻 Regular'], [100, '💯 Centurion'],
      [200, '🏆 Double Century'], [500, '👑 Half-K Legend'], [1000, '💎 The 1000 Club'],
    ];
    const videoBadges = [[1, '🎬 First Down'], [5, '🎥 Action Hero'], [15, '🤙 Down Machine']];
    for (const [thr, b] of beerBadges) if (total >= thr) out.push(b);
    for (const [thr, b] of videoBadges) if (videos >= thr) out.push(b);
    if (userRows.length >= 30) out.push('📸 Paparazzo');
    if (userRows.length >= 100) out.push('📷 Influencer');
    const hours = userRows.map((r) => hourOf(r.t));
    if (hours.some((h) => h <= 5)) out.push('🌙 Night Owl');
    if (hours.some((h) => h >= 6 && h <= 9)) out.push('🌅 Breakfast Champ');
    if (hours.some((h) => h >= 11 && h <= 13)) out.push('🍔 Lunch Break Legend');
    if (userRows.length > 5 && userRows.filter((r) => weekdayOf(r.day) >= 5).length / userRows.length > 0.6) {
      out.push('🎉 Weekend Warrior');
    }
    if (new Set(userRows.map((r) => r.day)).size >= 30) out.push('📅 Loyal Liver (30+ days)');
    return out;
  }

  function compute(idx, year) {
    const user = DATA.users[idx];
    const rowsY = DATA.rows.filter((r) => yearOf(r.t) === year);
    const userRows = rowsY.filter((r) => r.u === idx);
    const allUserRows = DATA.rows.filter((r) => r.u === idx);

    const beers = userRows.reduce((s, r) => s + r.beers, 0);
    const score = userRows.reduce((s, r) => s + r.score, 0);
    const uploads = userRows.length;
    const photos = userRows.filter((r) => !r.video && r.beers > 0).length;
    const downs = userRows.filter((r) => r.video).length;
    const photoUploads = userRows.filter((r) => !r.video).length;
    const approvalRate = photoUploads ? photos / photoUploads * 100 : 0;
    const avgPerUpload = uploads ? beers / uploads : 0;

    const activeDaySet = new Set(userRows.filter((r) => r.beers > 0).map((r) => r.day));
    const activeDays = activeDaySet.size;
    const activeMonths = new Set(userRows.filter((r) => r.beers > 0).map((r) => monthKey(r.t))).size;
    const avgPerActiveDay = activeDays ? beers / activeDays : 0;
    const avgPerMonth = activeMonths ? beers / activeMonths : 0;

    const groupBeersY = rowsY.reduce((s, r) => s + r.beers, 0);
    const contributionPct = groupBeersY ? beers / groupBeersY * 100 : 0;

    const lb = leaderboard(rowsY);
    const myPos = lb.findIndex((e) => e.u === idx);
    const rankGlobal = myPos >= 0 ? lb[myPos].rank : 0;
    const nationLb = lb.filter((e) => DATA.users[e.u].nation === user.nation);
    const nationPos = nationLb.findIndex((e) => e.u === idx);
    const rankNation = nationPos >= 0 ? nationPos + 1 : 0;
    const nationTotal = nationLb.length;
    const nextEntry = myPos > 0 ? lb[myPos - 1] : null;
    const gap = nextEntry ? Math.max(0, nextEntry.score - score) : 0;

    const byDay = new Map();
    for (const r of userRows) {
      const e = byDay.get(r.day) || { day: r.day, score: 0, beers: 0 };
      e.score += r.score;
      e.beers += r.beers;
      byDay.set(r.day, e);
    }
    let bestDay = null;
    let bestBeersDay = null;
    for (const e of byDay.values()) {
      if (!bestDay || e.score > bestDay.score) bestDay = e;
      if (!bestBeersDay || e.beers > bestBeersDay.beers) bestBeersDay = e;
    }

    const heat = Array.from({ length: 7 }, () => new Array(24).fill(0));
    for (const r of userRows) heat[weekdayOf(r.day)][hourOf(r.t)] += r.beers;
    let peak = { dow: 0, hour: 0, value: 0 };
    for (let d = 0; d < 7; d++) {
      for (let h = 0; h < 24; h++) {
        if (heat[d][h] > peak.value) peak = { dow: d, hour: h, value: heat[d][h] };
      }
    }

    const hourCount = new Array(24).fill(0);
    for (const r of userRows) if (r.beers > 0) hourCount[hourOf(r.t)]++;
    const favHour = hourCount.indexOf(Math.max(...hourCount));
    const weekendBeers = userRows.filter((r) => weekdayOf(r.day) >= 5).reduce((s, r) => s + r.beers, 0);
    const weekendShare = beers ? weekendBeers / beers * 100 : 0;

    const days = [...activeDaySet].sort((a, b) => a - b);
    let bestStreak = 0;
    let lastRun = 0;
    let lastActiveDay = null;
    if (days.length) {
      let run = 1;
      bestStreak = 1;
      for (let i = 1; i < days.length; i++) {
        run = days[i] - days[i - 1] === 1 ? run + 1 : 1;
        if (run > bestStreak) bestStreak = run;
      }
      lastRun = run;
      lastActiveDay = days[days.length - 1];
    }
    const refDay = rowsY.length ? dayOf(rowsY[rowsY.length - 1].t) : 0;
    const currentStreak = lastActiveDay !== null && refDay - lastActiveDay <= 1 ? lastRun : 0;

    const firstT = allUserRows.length ? allUserRows[0].t : 0;
    const lastUserT = allUserRows.length ? allUserRows[allUserRows.length - 1].t : firstT;
    const lastT = DATA.rows.length ? DATA.rows[DATA.rows.length - 1].t : firstT;
    const tenureMonths = Math.max(0, Math.round((dayOf(lastT) - dayOf(firstT)) / 30.4375));
    const tenureLabel = tenureMonths >= 12
      ? `${Math.floor(tenureMonths / 12)} yr ${tenureMonths % 12} mo`
      : `${tenureMonths} mo`;
    const spanDays = dayOf(lastUserT) - dayOf(firstT) + 1;

    const monthBuckets = Array.from({ length: 12 }, () => ({ beers: 0, score: 0, days: new Set() }));
    for (const r of userRows) {
      const mo = dateOf(r.t).getUTCMonth();
      monthBuckets[mo].beers += r.beers;
      monthBuckets[mo].score += r.score;
      if (r.beers > 0) monthBuckets[mo].days.add(r.day);
    }
    const monthly = monthBuckets.map((x) => ({ beers: x.beers, score: x.score, days: x.days.size }));
    let bestMonth = 0;
    monthly.forEach((x, i) => { if (x.beers > monthly[bestMonth].beers) bestMonth = i; });
    const recentUploads = [...userRows]
      .sort((a, b) => b.t - a.t)
      .slice(0, 8)
      .map((r) => ({ t: r.t, video: r.video, score: r.score, beers: r.beers }));
    const userMedia = [...userRows]
      .sort((a, b) => a.t - b.t)
      .map((r) => {
        const name = MEDIA_INDEX[String(r.file).trim()];
        if (!name) return null;
        return {
          t: r.t,
          score: r.score,
          type: String(name).endsWith('.mp4') ? 'video' : 'photo',
          url: `${MEDIA_BASE_URL}${encodeURIComponent(name)}`,
        };
      })
      .filter(Boolean);
    const liters = beers * 0.568;
    const fun = {
      liters,
      bathtubs: liters / 150,
      kcal: beers * 215,
      money: beers * PINT_PRICE_EUR,
    };

    const myPotd = Object.entries(DATA.potd)
      .filter(([day, p]) => p.user === user.name && Number(String(day).slice(0, 4)) === year)
      .map(([day, p]) => ({ day, ...p }))
      .sort((a, b) => a.day.localeCompare(b.day));

    return {
      user, idx, year, beers, score, uploads, photos, downs, photoUploads,
      approvalRate, avgPerUpload, activeDays, activeMonths, avgPerActiveDay, avgPerMonth,
      contributionPct, rankGlobal, rankNation, nationTotal, nextEntry, gap, lbSize: lb.length,
      bestDay, bestBeersDay, heat, peak, favHour, weekendShare,
      bestStreak, currentStreak, firstBeer: fmtDay(dayOf(firstT)),
      lastBeer: fmtDay(dayOf(lastUserT)), spanDays, tenureLabel,
      monthly, bestMonth, recentUploads, userMedia,
      fun, badges: computeBadges(userRows), potd: myPotd,
    };
  }

  function potdUrl(image) {
    const img = String(image || '');
    if (/^https?:\/\//i.test(img)) return img;
    return `${ASSET_BASE}/${img.replace(/^\.?\//, '')}`;
  }

  function heatHtml(m) {
    const max = Math.max(1, ...m.heat.flat());
    let out = '<div class="heat-grid"><div></div><div class="heat-hour">';
    for (let h = 0; h < 24; h++) out += `<span>${h % 3 === 0 ? pad2(h) : ''}</span>`;
    out += '</div>';
    for (let d = 0; d < 7; d++) {
      out += `<div class="heat-day">${WEEKDAYS[d]}</div>`;
      for (let h = 0; h < 24; h++) {
        const v = m.heat[d][h];
        const a = v ? 0.08 + 0.92 * (v / max) : 0.045;
        const isPeak = m.peak.value > 0 && d === m.peak.dow && h === m.peak.hour;
        const style = v
          ? `background:rgba(255,165,0,${a.toFixed(2)})${isPeak ? ';outline:2px solid #fff7e8;outline-offset:-2px' : ''}`
          : 'background:rgba(255,255,255,0.045)';
        out += `<button type="button" class="heat-cell" data-d="${d}" data-h="${h}" style="${style}" title="${WEEKDAYS[d]} ${pad2(h)}:00 · ${v} beers"></button>`;
      }
    }
    out += '</div>';
    return out;
  }

  function heroHtml(m) {
    return `
      <div class="kicker reveal">🍻 ${m.year} · YEAR IN BEER</div>
      <div class="who reveal">This year belonged to <b>${esc(m.user.flag)} ${esc(m.user.name)}</b></div>
      <div class="hero-big reveal" data-count="${m.beers}">${fmt(m.beers)}</div>
      <div class="hero-unit reveal">BEERS</div>
      <div class="hero-stats reveal">
        <div class="hero-stat"><b data-count="${m.score}">${fmt(m.score)}</b><span>points scored</span></div>
        <div class="hero-stat"><b>#${m.rankGlobal || '—'}</b><span>global rank</span></div>
        <div class="hero-stat"><b>${fmt(m.contributionPct, 1)}%</b><span>of all beers</span></div>
      </div>
      <div class="scroll-cue reveal">↓ Scroll to relive it</div>`;
  }

  function bestShotHtml(m) {
    const latest = m.potd[m.potd.length - 1];
    return `
      <div class="kicker reveal">01 · YOUR BEST SHOT</div>
      <h2 class="reveal" id="best-shot-title">The <em>golden</em> days</h2>
      <p class="subtitle reveal">When the photos kept coming and the score went through the roof.</p>
      <div class="grid g3 reveal">
        <div class="card"><div class="label">Best day by points</div><div class="value amber">${fmt(m.bestDay.score)} pts</div><div class="note">${m.bestDay.day ? fmtDay(m.bestDay.day) : '—'} · ${m.bestDay.beers} beers</div></div>
        <div class="card"><div class="label">Biggest beer day</div><div class="value amber">${fmt(m.bestBeersDay.beers)}</div><div class="note">${m.bestBeersDay.day ? fmtDay(m.bestBeersDay.day) : '—'} · ${m.bestBeersDay.score} pts</div></div>
        <div class="card"><div class="label">Picture of the Day</div><div class="value">${m.potd.length || '—'}</div><div class="note">${m.potd.length ? 'your photos made the cut' : 'none this year — next time!'}</div></div>
      </div>
      ${latest ? `<div class="potd-frame reveal"><img src="${esc(potdUrl(latest.image))}" alt="Picture of the day by ${esc(m.user.name)}" loading="lazy" /><div class="potd-cap">📸 ${esc(latest.day)} · Picture of the Day</div></div>` : ''}`;
  }

  function whenHtml(m) {
    return `
      <div class="kicker reveal">02 · WHEN YOU DRINK MOST</div>
      <h2 class="reveal" id="when-title">Your <em>drinking clock</em></h2>
      <p class="subtitle reveal">Every square is a beer — weekday against hour of day. Your brightest square is outlined.</p>
      <div class="heat-wrap reveal">${heatHtml(m)}<div class="heat-legend"><span>quiet</span><span class="sw"></span><span>busy</span></div></div>
      <p class="chart-caption reveal" id="heat-caption">Tap a square to see how many beers landed there.</p>
      <div class="stat-strip reveal" style="margin-top:18px">
        <div class="card"><div class="label">Peak window</div><div class="value amber">${m.peak.value ? `${pad2(m.peak.hour)}:00` : '—'}</div><div class="note">${m.peak.value ? `${WEEKDAYS[m.peak.dow]} · ${m.peak.value} beers` : 'no data'}</div></div>
        <div class="card"><div class="label">Favourite hour</div><div class="value">${m.beers ? `${pad2(m.favHour)}:00` : '—'}</div><div class="note">most of your beers</div></div>
        <div class="card"><div class="label">Weekend share</div><div class="value">${fmt(m.weekendShare, 0)}%</div><div class="note">of your beers on Sat &amp; Sun</div></div>
      </div>`;
  }

  function consistencyHtml(m) {
    return `
      <div class="kicker reveal">03 · CONSISTENCY</div>
      <h2 class="reveal" id="consistency-title">You showed <em>up</em></h2>
      <p class="subtitle reveal">Good nights are one thing. Coming back for more is another.</p>
      <div class="grid g3 reveal">
        <div class="card"><div class="label">Active days</div><div class="value amber">${fmt(m.activeDays)}</div><div class="note">days with at least one beer</div></div>
        <div class="card"><div class="label">Longest streak</div><div class="value amber">${m.bestStreak}</div><div class="note">consecutive days</div></div>
        <div class="card"><div class="label">Current streak</div><div class="value">${m.currentStreak}</div><div class="note">still going at year's end</div></div>
        <div class="card"><div class="label">First beer</div><div class="value" style="font-size:clamp(20px,3vw,30px)">${m.firstBeer}</div><div class="note">since your first beer · ${m.tenureLabel}</div></div>
        <div class="card"><div class="label">Last beer</div><div class="value" style="font-size:clamp(20px,3vw,30px)">${m.lastBeer}</div><div class="note">your most recent beer</div></div>
        <div class="card"><div class="label">Days spanned</div><div class="value amber">${fmt(m.spanDays)}</div><div class="note">from first to last beer</div></div>
      </div>`;
  }

  function styleHtml(m) {
    return `
      <div class="kicker reveal">04 · YOUR STYLE</div>
      <h2 class="reveal" id="style-title">How you <em>play</em></h2>
      <p class="subtitle reveal">Photos, videos and the AI that judged them.</p>
      <div class="grid g4 reveal">
        <div class="card"><div class="big-emoji">📸</div><div class="value">${fmt(m.photos)}</div><div class="label">photos approved</div></div>
        <div class="card"><div class="big-emoji">🎬</div><div class="value">${fmt(m.downs)}</div><div class="label">video downs</div></div>
        <div class="card"><div class="big-emoji">🍺</div><div class="value">${fmt(m.avgPerUpload, 1)}</div><div class="label">beers per upload</div></div>
        <div class="card"><div class="big-emoji">🤖</div><div class="value">${fmt(m.approvalRate, 0)}%</div><div class="label">AI approval rate</div></div>
      </div>`;
  }

  function groupHtml(m) {
    const next = m.nextEntry;
    const chase = next
      ? `Only <span class="highlight-note">${fmt(m.gap + 1)} pts</span> to overtake <b>${esc(DATA.users[next.u].name)}</b> for #${next.rank}.`
      : '👑 Undisputed #1. Bow down.';
    return `
      <div class="kicker reveal">05 · IN THE GROUP</div>
      <h2 class="reveal" id="group-title">Where you <em>rank</em></h2>
      <p class="subtitle reveal">${esc(m.user.flag)} ${esc(m.user.name)} among ${fmt(m.lbSize)} drinkers who posted this year.</p>
      <div class="grid g2 reveal">
        <div class="card" style="text-align:center">
          <div class="rank-badge">#${m.rankGlobal || '—'}</div>
          <div class="label">global rank</div>
          <div class="note">#${m.rankNation || '—'} in ${esc(m.user.nation)} · ${fmt(m.nationTotal)} drinkers</div>
        </div>
        <div class="card" style="text-align:center">
          <div class="value amber">${fmt(m.contributionPct, 2)}%</div>
          <div class="label">of the group's beers</div>
          <div class="progress"><div style="width:${Math.min(100, m.contributionPct * 8).toFixed(1)}%"></div></div>
        </div>
      </div>
      <p class="subtitle reveal" style="margin:22px 0 0">${chase}</p>`;
  }

  function numbersHtml(m) {
    const maxMonth = Math.max(1, ...m.monthly.map((x) => x.beers));
    return `
      <div class="kicker reveal">06 · BY THE NUMBERS</div>
      <h2 class="reveal" id="numbers-title">The <em>math</em> behind the mayhem</h2>
      <p class="subtitle reveal">Averages use active days and active months, so dry spells don't skew the story.</p>
      <div class="grid numbers-grid reveal">
        <div class="card fact"><div class="emoji">📅</div><div class="value">${fmt(m.avgPerActiveDay, 1)}</div><div class="label">beers per active day</div></div>
        <div class="card fact"><div class="emoji">🗓️</div><div class="value">${fmt(m.avgPerMonth, 1)}</div><div class="label">beers per active month</div></div>
        <div class="card fact"><div class="emoji">💧</div><div class="value">${fmt(m.fun.liters, 1)} L</div><div class="label">beer, in litres</div></div>
        <div class="card fact"><div class="emoji">🛁</div><div class="value">${fmt(m.fun.bathtubs, 2)}</div><div class="label">bathtubs filled</div></div>
        <div class="card fact"><div class="emoji">🔥</div><div class="value">${fmt(m.fun.kcal)}</div><div class="label">kilocalories</div></div>
        <div class="card fact"><div class="emoji">💶</div><div class="value">€${fmt(m.fun.money, 0)}</div><div class="label">spent at the bar</div></div>
      </div>
      <div class="month-chart reveal">
        ${m.monthly.map((x, i) => `
          <button class="month-bar${i === m.bestMonth ? ' top' : ''}" type="button" data-i="${i}" title="${MONTHS[i]}: ${x.beers} beers">
            <span class="bar" style="height:${Math.max(3, x.beers / maxMonth * 100)}%"></span>
            <span class="mlabel">${MONTHS[i][0]}</span>
          </button>`).join('')}
      </div>
      <p class="chart-caption reveal" id="month-caption">Your best month: <b>${MONTHS[m.bestMonth]}</b> with ${fmt(m.monthly[m.bestMonth].beers)} beers · tap a month for details.</p>`;
  }

  function cardsHtml(m) {
    let cards = [];
    for (const badge of m.badges.slice(0, 12)) {
      const parts = badge.split(' ');
      const emoji = parts.shift();
      const title = parts.join(' ');
      cards.push({
        emoji,
        title,
        desc: BADGE_DESC[title] || `Unlocked in ${m.year}.`,
      });
    }
    cards.push({ emoji: '🍺', title: `${fmt(m.beers)} Beers`, desc: `Your total contribution in ${m.year}.` });
    cards.push({ emoji: '⭐', title: `${fmt(m.score)} Points`, desc: 'Your leaderboard score for the year.' });
    cards.push({ emoji: '🔥', title: `${m.bestStreak}-day streak`, desc: 'Your longest run of consecutive beer days.' });
    cards = cards.slice(0, 14);
    return `
      <div class="kicker reveal">07 · CARD COLLECTION</div>
      <h2 class="reveal" id="cards-title">Your <em>trophies</em></h2>
      <p class="subtitle reveal">Tap a card to flip it. You earned every one of these.</p>
      <div class="card-deck reveal">
        ${cards.map((c) => `
          <div class="flip-card" tabindex="0" role="button" aria-label="Flip card: ${esc(c.title)}">
            <div class="flip-inner">
              <div class="flip-face front"><div class="femoji">${esc(c.emoji)}</div><div class="ftitle">${esc(c.title)}</div><div class="fhint">Tap to flip</div></div>
              <div class="flip-face back"><div class="femoji">${esc(c.emoji)}</div><div class="ftitle">${esc(c.title)}</div><div class="fdesc">${esc(c.desc)}</div></div>
            </div>
          </div>`).join('')}
      </div>`;
  }

  function mediaTileHtml(x) {
    const day = fmtDay(dayOf(x.t));
    return x.type === 'video'
      ? `<div class="media-tile video"><video controls preload="none" playsinline src="${esc(x.url)}"></video><div class="potd-cap">🎬 ${day} · ${x.score} pts</div></div>`
      : `<div class="media-tile"><img src="${esc(x.url)}" alt="Your photo, ${day}" loading="lazy" /><div class="potd-cap">📸 ${day} · ${x.score} pts</div></div>`;
  }

  function bindMediaErrors(root) {
    if (!root) return;
    root.querySelectorAll('.media-tile img, .media-tile video').forEach((node) => {
      if (node.dataset.errBound) return;
      node.dataset.errBound = '1';
      node.addEventListener('error', () => {
        const box = node.closest('.media-tile');
        if (box) box.hidden = true;
      });
    });
  }

  function bindMediaMore(m) {
    const list = el('media-list');
    const btn = el('media-more');
    if (!list || !btn) return;
    let shown = Math.min(MEDIA_PAGE, m.userMedia.length);
    btn.addEventListener('click', () => {
      const next = m.userMedia.slice(shown, shown + MEDIA_PAGE);
      list.insertAdjacentHTML('beforeend', next.map(mediaTileHtml).join(''));
      track('show_all_click');
      bindMediaErrors(list);
      shown += next.length;
      const remaining = m.userMedia.length - shown;
      if (remaining <= 0) btn.hidden = true;
      else btn.textContent = `Show all (${fmt(remaining)} more)`;
    });
  }

  function mediaHtml(m) {
    const items = m.userMedia;
    return `
      <div class="kicker reveal">08 · YOUR MEDIA</div>
      <h2 class="reveal" id="media-title">Your <em>shots</em></h2>
      <p class="subtitle reveal">${fmt(m.userMedia.length)} of your uploads have media available.</p>
      ${items.length
        ? `<div class="media-list reveal" id="media-list">${items.slice(0, MEDIA_PAGE).map(mediaTileHtml).join('')}</div>
           ${items.length > MEDIA_PAGE
             ? `<div class="media-more-wrap"><button class="btn" id="media-more" type="button">Show all (${fmt(items.length - MEDIA_PAGE)} more)</button></div>`
             : ''}`
        : '<p class="subtitle reveal">No media available for your uploads.</p>'}
      <div class="upload-list reveal">
        ${m.recentUploads.map((u) => `
          <div class="upload-row">
            <span class="uemoji">${u.video ? '🎬' : '📸'}</span>
            <span class="when">${fmtDay(dayOf(u.t))} · ${fmtTime(u.t)} · ${u.video ? 'video' : 'photo'}</span>
            <span class="pts">${u.score} pts</span>
          </div>`).join('')}
      </div>
      <p class="subtitle reveal" style="margin-top:18px">Media are served from a public share — only sanitized copies are exposed.</p>`;
  }

  function outroHtml(m) {
    const dashboardUrl = isRecapChristmas() ? '../index.html?theme=christmas' : '../index.html';
    return `
      <div class="kicker reveal">09 · THE END</div>
      <h2 class="reveal" id="outro-title">What a <em>year</em>, ${esc(m.user.name)}.</h2>
      <p class="subtitle reveal">${fmt(m.beers)} beers and counting. Here's to another round.</p>
       <div class="outro-actions reveal">
         <button class="btn primary" id="copy-link" type="button">🔗 Copy your recap link</button>
         <a class="btn" href="${dashboardUrl}">📊 Open the dashboard</a>
         ${surveyWrapButton()}
       </div>
      <div class="donate-cta reveal">
        <span>🍻 Enjoyed the ride? Keep the counter running.</span>
        <a class="btn primary" href="${DONATE_URL}" target="_blank" rel="noopener noreferrer">Buy the dev a pint</a>
      </div>
      <p class="small reveal">🍻 Drink responsibly. · Data from the 1M Beers public tracker.</p>`;
  }

  function emptyHtml(m) {
    return `
      <div class="kicker reveal">🍻 ${m.year} · YEAR IN BEER</div>
      <h2 class="reveal" id="hero-title">No beers in <em>${m.year}</em></h2>
      <p class="subtitle reveal">${esc(m.user.flag)} ${esc(m.user.name)} didn't post any approved beers that year.</p>
       <div class="empty-year reveal">
         <a class="btn" href="./">← Select your nickname</a>
         ${surveyWrapButton()}
       </div>`;
  }

  function apiBase() {
    return DEV_API_OVERRIDE || API_BASE;
  }

  function seasonYear() {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: 'numeric' })
        .formatToParts(new Date()).map((p) => [p.type, p.value]),
    );
    const year = Number(parts.year);
    return Number(parts.month) === 1 ? year - 1 : year;
  }

  function surveyVisible() {
    return isRecapChristmas();
  }

  function getSurveyToken(season) {
    const key = `beers_survey_token_${season}`;
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    try {
      let token = localStorage.getItem(key);
      if (!token || !uuidRe.test(token)) {
        token = window.crypto && crypto.randomUUID
          ? crypto.randomUUID()
          : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
              const r = Math.random() * 16 | 0;
              return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
            });
        localStorage.setItem(key, token);
      }
      return token;
    } catch (err) {
      return null;
    }
  }

  async function apiFetch(path, options) {
    const opts = options || {};
    const method = opts.method || 'GET';
    const headers = { ...(opts.headers || {}) };
    if (method !== 'GET' && method !== 'HEAD') headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${apiBase()}${path}`, { ...opts, method, headers, signal: controller.signal });
      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try {
          const body = await res.json();
          if (body && body.error) msg = body.error;
        } catch (e) { /* non-JSON error body */ }
        throw new Error(msg);
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function surveyWrapButton() {
    if (!surveyVisible()) return '';
    return '<button class="btn primary survey-outro-cta" id="survey-open" type="button"><span class="survey-outro-gift">🎁</span> Unwrap the group survey</button>';
  }

  function bindSurveyOpen() {
    const btn = el('survey-open');
    if (!btn) return;
    btn.addEventListener('click', () => {
      track('survey_open');
      const section = el('survey');
      if (!section) return;
      section.hidden = false;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
  }

  function closeSurveyPopup() {
    const modal = el('survey-modal');
    if (modal) modal.hidden = true;
  }

  function showSurveyPopup() {
    const modal = el('survey-modal');
    if (!modal || !modal.hidden) return;
    modal.hidden = false;
    track('survey_popup_view');
    const openBtn = el('survey-modal-open');
    if (openBtn) openBtn.focus();
  }

  function bindSurveyPopup() {
    const modal = el('survey-modal');
    if (!modal) return;
    modal.querySelectorAll('[data-close-popup]').forEach((node) => {
      node.addEventListener('click', closeSurveyPopup);
    });
    const openBtn = el('survey-modal-open');
    if (openBtn) openBtn.addEventListener('click', () => {
      closeSurveyPopup();
      track('survey_open');
      const section = el('survey');
      if (!section) return;
      section.hidden = false;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) closeSurveyPopup();
    });
  }

  function watchForSurveyPopup() {
    const force = DEV_POPUP_FORCE;
    const season = survey ? survey.season : seasonYear();
    const key = `beers_survey_popup_${season}`;
    let seen = false;
    try { seen = sessionStorage.getItem(key) === '1' && !force; } catch (err) { /* ignore */ }
    if (seen || !survey) return;
    const outro = el('outro');
    const anchor = outro && !outro.hidden ? outro : el('hero');
    if (!anchor) return;
    const reveal = () => {
      showSurveyPopup();
      try { sessionStorage.setItem(key, '1'); } catch (err) { /* ignore */ }
    };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          io.disconnect();
          reveal();
        }
      }, { rootMargin: '0px 0px -15% 0px' });
      io.observe(anchor);
    } else {
      const onScroll = () => {
        if (anchor.getBoundingClientRect().top < window.innerHeight * 0.85) {
          window.removeEventListener('scroll', onScroll);
          reveal();
        }
      };
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  }

  function renderSurvey(html) {
    const section = el('survey');
    if (!section) return;
    section.innerHTML = html;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (window.gsap && window.ScrollTrigger && !reduce && window.innerWidth >= 640) {
      const items = section.querySelectorAll('.survey-anim');
      if (items.length) {
        gsap.from(items, {
          y: 26, opacity: 0, duration: 0.65, stagger: 0.08, ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }
      ScrollTrigger.refresh();
    }
  }

  function surveyKicker() {
    return '<div class="kicker">🎁 10 · THE GROUP SURVEY</div>';
  }

  function surveyCountHtml(n) {
    return `<div class="survey-count">👥 <b>${fmt(n)}</b> ${n === 1 ? 'person has' : 'people have'} answered so far</div>`;
  }

  function showSurveyError(msg) {
    const node = el('survey-error');
    if (!node) return;
    node.textContent = msg;
    node.hidden = false;
  }

  function hideSurveyError() {
    const node = el('survey-error');
    if (node) {
      node.textContent = '';
      node.hidden = true;
    }
  }

  async function renderSurveySection() {
    const section = el('survey');
    if (!section) return;
    if (!surveyVisible()) {
      section.hidden = true;
      return;
    }
    section.hidden = false;
    const season = seasonYear() || RECAP_YEAR;
    const token = getSurveyToken(season);
    survey = { season, token, status: null, answers: {}, index: 0 };
    renderSurvey(`${surveyKicker()}<div class="survey-card survey-anim"><p class="subtitle">Opening the envelope…</p></div>`);

    try {
      survey.status = await apiFetch(`/status?season=${encodeURIComponent(season)}`);
    } catch (err) {
      renderSurvey(`${surveyKicker()}<div class="survey-card survey-anim"><h2 id="survey-title">The survey is <em>offline</em>.</h2><p class="survey-hint">Could not reach the survey service at ${esc(apiBase())} (${esc(err.message)}). Check that the API is running, then retry.</p><div class="survey-actions"><button class="btn" id="survey-retry" type="button">Retry</button></div></div>`);
      const retry = el('survey-retry');
      if (retry) retry.addEventListener('click', renderSurveySection);
      return;
    }

    if (!token) {
      renderSurvey(`${surveyKicker()}<div class="survey-card survey-anim"><h2 id="survey-title">Anonymous storage <em>unavailable</em>.</h2><p class="survey-hint">This browser is blocking local storage, so a private survey token cannot be created. Enable it and reload to take part.</p></div>`);
      return;
    }
    watchForSurveyPopup();

    if (survey.status.phase === 'open') {
      try {
        const me = await apiFetch(`/me?season=${encodeURIComponent(season)}&token=${encodeURIComponent(token)}`);
        if (me.answered) {
          survey.answers = me.answers && typeof me.answers === 'object' ? me.answers : {};
          renderAlreadyAnswered();
        } else {
          renderSurveyIntro();
        }
      } catch (err) {
        renderSurveyIntro();
      }
      return;
    }

    if (survey.status.results_available) {
      showDashboardResults();
      return;
    }

    renderSurvey(`${surveyKicker()}<div class="survey-card survey-anim"><h2 id="survey-title">Coming <em>December 24</em>.</h2><p class="survey-hint">The anonymous group survey opens on Christmas Eve. Results land on 7 January — until then, only the live participant count is visible.</p>${surveyCountHtml(survey.status.responses || 0)}</div>`);
  }

  function renderSurveyIntro() {
    const n = survey.status.responses || 0;
    renderSurvey(`${surveyKicker()}<div class="survey-card survey-anim">
      <h2 id="survey-title">One last thing, <em>off the record.</em></h2>
      <p class="survey-hint">13 quick questions about beer and the group (${survey.season} edition). No name, no phone number — just a random anonymous token on this device. You can edit your answers any time while the survey is open.</p>
      ${surveyCountHtml(n)}
      <div class="survey-actions"><button class="btn primary" id="survey-start" type="button">Start the survey →</button></div>
      <p class="survey-note">Full results are published on 7 January. Until then you'll only see the live count.</p>
    </div>`);
    const start = el('survey-start');
    if (start) start.addEventListener('click', () => {
      survey.index = 0;
      renderQuestion(0);
    });
  }

  function renderAlreadyAnswered() {
    const n = survey.status.responses || 0;
    renderSurvey(`${surveyKicker()}<div class="survey-card survey-anim">
      <h2 id="survey-title">You're <em>already in.</em></h2>
      <p class="survey-hint">Your anonymous answers are saved under a random token on this device. You can change them while the survey is open.</p>
      ${surveyCountHtml(n)}
      <div class="survey-actions">
        <button class="btn primary" id="survey-edit" type="button">Edit my answers</button>
        <button class="btn" id="survey-review" type="button">View my answers</button>
      </div>
    </div>`);
    bindEditButton();
    bindReviewButton();
  }

  function bindEditButton() {
    const btn = el('survey-edit');
    if (!btn) return;
    btn.addEventListener('click', () => {
      clearInterval(surveyReturnTimer);
      track('survey_edit');
      survey.index = 0;
      renderQuestion(0);
    });
  }

  function bindReviewButton() {
    const btn = el('survey-review');
    if (!btn) return;
    btn.addEventListener('click', () => {
      clearInterval(surveyReturnTimer);
      renderAnswersReview();
    });
  }

  function renderQuestion(i) {
    const q = SURVEY_QUESTIONS[i];
    if (!q) return;
    survey.index = i;
    const value = survey.answers[q.id];
    const other = survey.answers[`${q.id}_other`] || '';
    const pct = ((i + 1) / SURVEY_QUESTIONS.length * 100).toFixed(1);
    let inputHtml = '';

    if (q.type === 'single' || q.type === 'multiple') {
      const selected = q.type === 'multiple'
        ? (Array.isArray(value) ? value : [])
        : (value ? [value] : []);
      inputHtml = `<div class="survey-options">${q.options.map((o) => {
        const on = selected.includes(o);
        return `<button class="survey-opt${on ? ' selected' : ''}" type="button" data-opt="${esc(o)}" aria-pressed="${on}">${esc(o)}${on ? '<span class="tick">✓</span>' : ''}</button>`;
      }).join('')}</div>`;
    } else if (q.type === 'text') {
      inputHtml = `<label class="survey-field"><span>Your answer</span><textarea class="survey-text" maxlength="280" placeholder="Type your answer…">${esc(value || '')}</textarea></label>`;
    } else if (q.type === 'date') {
      inputHtml = `<label class="survey-field"><span>Pick a date</span><input class="survey-date" type="date" value="${esc(value || '')}" /></label>`;
    }
    if (q.other) {
      inputHtml += `<label class="survey-field"><span>${esc(q.otherLabel || 'Other (write your own)')} (optional)</span><input class="survey-other" type="text" maxlength="280" placeholder="Write your own…" value="${esc(other)}" /></label>`;
    }

    const hint = q.type === 'multiple'
      ? `Pick up to ${q.max || 2}.`
      : q.other && q.options
        ? 'Pick one, or write your own below.'
        : q.type === 'date'
          ? 'Your best guess — the live ETA is computed from the tracker.'
          : 'A few words are enough.';

    renderSurvey(`<div class="survey-card survey-anim">
      <div class="survey-progress"><span>Question ${i + 1} of ${SURVEY_QUESTIONS.length}</span><div class="survey-progress-track"><div style="width:${pct}%"></div></div></div>
      <div class="survey-emoji">${q.emoji}</div>
      <h2 id="survey-title">${esc(q.title)}</h2>
      <p class="survey-hint">${hint}</p>
      ${inputHtml}
      <p class="survey-error" id="survey-error" hidden></p>
      <div class="survey-actions">
        ${i > 0 ? '<button class="btn" id="survey-back" type="button">← Back</button>' : ''}
        <span class="spacer"></span>
        <button class="btn primary" id="survey-next" type="button">${i === SURVEY_QUESTIONS.length - 1 ? 'Submit ✓' : 'Next →'}</button>
      </div>
    </div>`);

    const sec = el('survey');
    sec.querySelectorAll('.survey-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        hideSurveyError();
        if (q.type === 'single') {
          sec.querySelectorAll('.survey-opt').forEach((o) => {
            o.classList.remove('selected');
            o.innerHTML = esc(o.dataset.opt);
          });
          btn.classList.add('selected');
          btn.innerHTML = `${esc(btn.dataset.opt)}<span class="tick">✓</span>`;
          return;
        }
        if (btn.classList.contains('selected')) {
          btn.classList.remove('selected');
          btn.innerHTML = esc(btn.dataset.opt);
          return;
        }
        if (sec.querySelectorAll('.survey-opt.selected').length >= (q.max || 2)) {
          showSurveyError(`Pick at most ${q.max || 2}.`);
          return;
        }
        btn.classList.add('selected');
        btn.innerHTML = `${esc(btn.dataset.opt)}<span class="tick">✓</span>`;
      });
    });

    const back = el('survey-back');
    if (back) back.addEventListener('click', () => {
      collectQuestion(i);
      renderQuestion(i - 1);
    });
    const next = el('survey-next');
    if (next) next.addEventListener('click', () => {
      collectQuestion(i);
      const err = validateQuestion(i);
      if (err) {
        showSurveyError(err);
        return;
      }
      if (i === SURVEY_QUESTIONS.length - 1) submitSurvey();
      else renderQuestion(i + 1);
    });
  }

  function collectQuestion(i) {
    const q = SURVEY_QUESTIONS[i];
    const sec = el('survey');
    if (!sec) return;
    if (q.type === 'single' || q.type === 'multiple') {
      const chosen = [...sec.querySelectorAll('.survey-opt.selected')].map((b) => b.dataset.opt);
      if (!chosen.length) delete survey.answers[q.id];
      else if (q.type === 'single') survey.answers[q.id] = chosen[0];
      else survey.answers[q.id] = chosen.slice(0, q.max || 2);
    } else if (q.type === 'text') {
      const node = sec.querySelector('.survey-text');
      const v = node ? node.value.trim().slice(0, 280) : '';
      if (v) survey.answers[q.id] = v;
      else delete survey.answers[q.id];
    } else if (q.type === 'date') {
      const node = sec.querySelector('.survey-date');
      const v = node ? node.value : '';
      if (v) survey.answers[q.id] = v;
      else delete survey.answers[q.id];
    }
    if (q.other) {
      const node = sec.querySelector('.survey-other');
      const v = node ? node.value.trim().slice(0, 280) : '';
      if (v) survey.answers[`${q.id}_other`] = v;
      else delete survey.answers[`${q.id}_other`];
    }
  }

  function validateQuestion(i) {
    const q = SURVEY_QUESTIONS[i];
    const a = survey.answers;
    if (q.type === 'date') return a[q.id] ? null : 'Pick a date to continue.';
    if (q.type === 'text') return a[q.id] ? null : 'Write a short answer to continue.';
    const chosen = q.type === 'multiple'
      ? Array.isArray(a[q.id]) && a[q.id].length > 0
      : !!a[q.id];
    return chosen || (q.other && a[`${q.id}_other`])
      ? null
      : 'Pick an option, or write your own below.';
  }

  async function submitSurvey() {
    const btn = el('survey-next');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Sending…';
    }
    const answers = {};
    for (const q of SURVEY_QUESTIONS) {
      const v = survey.answers[q.id];
      if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)) answers[q.id] = v;
      if (q.other) {
        const o = survey.answers[`${q.id}_other`];
        if (typeof o === 'string' && o.trim()) answers[`${q.id}_other`] = o.trim().slice(0, 280);
      }
    }
    try {
      const res = await apiFetch('/responses', {
        method: 'POST',
        body: JSON.stringify({ season: survey.season, token: survey.token, answers }),
      });
      survey.status = { ...survey.status, responses: res.responses, phase: res.phase || 'open' };
      track('survey_submit');
      burstConfetti();
      renderThanks();
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Submit ✓';
      }
      showSurveyError(`Could not save your answers: ${err.message}. Please try again.`);
    }
  }

  function surveyDashboardUrl() {
    return isRecapChristmas() ? '../index.html?theme=christmas' : '../index.html';
  }

  function scheduleDashboardReturn() {
    if (survey.status.results_available) return;
    clearInterval(surveyReturnTimer);
    let left = 15;
    const text = el('survey-countdown-text');
    surveyReturnTimer = setInterval(() => {
      left -= 1;
      if (text) text.textContent = `Taking you back to the dashboard in ${left}s…`;
      if (left <= 0) {
        clearInterval(surveyReturnTimer);
        track('survey_dashboard_return');
        location.href = surveyDashboardUrl();
      }
    }, 1000);
  }

  function renderThanks() {
    const n = survey.status.responses || 0;
    const resultsLink = survey.status.results_available
      ? `<a class="btn" href="../index.html?tab=survey${isRecapChristmas() ? '&theme=christmas' : ''}">See group results</a>`
      : '';
    renderSurvey(`${surveyKicker()}<div class="survey-card survey-anim">
      <div class="survey-emoji">🎉</div>
      <h2 id="survey-title">Answers <em>poured.</em></h2>
      <p class="survey-hint">Thank you — completely anonymously. You can still edit your answers until the survey closes on 6 January.</p>
      ${surveyCountHtml(n)}
      <div class="survey-actions">
        <a class="btn primary" id="survey-dashboard" href="${surveyDashboardUrl()}">← Back to the dashboard</a>
        <button class="btn" id="survey-review" type="button">View my answers</button>
        ${resultsLink}
      </div>
      <p class="survey-note" id="survey-countdown"><span id="survey-countdown-text">Taking you back to the dashboard in 15s…</span> <button class="link-btn" id="survey-stay" type="button">Stay here</button></p>
      <p class="survey-note">Full results are published on 7 January. Until then, only the live count is visible.</p>
    </div>`);
    bindReviewButton();
    const stay = el('survey-stay');
    if (stay) stay.addEventListener('click', () => {
      clearInterval(surveyReturnTimer);
      const box = el('survey-countdown');
      if (box) box.textContent = 'You can return to the dashboard any time with the button above.';
    });
    scheduleDashboardReturn();
  }

  function renderAnswersReview() {
    const rows = SURVEY_QUESTIONS.map((q) => {
      let v = survey.answers[q.id];
      if (Array.isArray(v)) v = v.join(', ');
      const extra = survey.answers[`${q.id}_other`];
      const text = [v, extra].filter(Boolean).map((x) => esc(x)).join(' — ')
        || '<span style="opacity:.6">skipped</span>';
      return `<div class="review-row"><span class="rv-q">${esc(q.title)}</span>${text}</div>`;
    }).join('');
    renderSurvey(`${surveyKicker()}<div class="survey-card survey-anim">
      <h2 id="survey-title">Your <em>answers.</em></h2>
      <p class="survey-hint">Stored under a random anonymous token on this device only — never your nickname or phone number.</p>
      <div class="review-list">${rows}</div>
      <div class="survey-actions">
        <button class="btn primary" id="survey-edit" type="button">Edit my answers</button>
        <button class="btn" id="survey-close-review" type="button">Done</button>
      </div>
    </div>`);
    bindEditButton();
    const done = el('survey-close-review');
    if (done) done.addEventListener('click', () => {
      if (survey.status && survey.status.results_available) showDashboardResults();
      else renderAlreadyAnswered();
    });
  }

  function showDashboardResults() {
    const url = `../index.html?tab=survey${isRecapChristmas() ? '&theme=christmas' : ''}`;
    renderSurvey(`${surveyKicker()}<div class="survey-card survey-anim">
      <div class="survey-emoji">📊</div>
      <h2 id="survey-title">The results are <em>in.</em></h2>
      <p class="survey-hint">The ${survey.season} group survey is closed. The group's beer DNA, the 1M guesses and everything you said are now live in the dashboard.</p>
      <div class="survey-actions"><a class="btn primary" href="${url}">See the group results →</a></div>
      <p class="survey-note">The recap ends on 7 January — the results live in the dashboard from that day on.</p>
    </div>`);
  }

  function burstConfetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const wrap = document.createElement('div');
    wrap.className = 'confetti';
    const bits = ['🎉', '🍺', '✨', '🎄', '🥂', '⭐'];
    for (let i = 0; i < 36; i++) {
      const bit = document.createElement('i');
      bit.textContent = bits[i % bits.length];
      bit.style.left = `${(Math.random() * 100).toFixed(2)}%`;
      bit.style.animationDelay = `${(Math.random() * 0.7).toFixed(2)}s`;
      bit.style.animationDuration = `${(2 + Math.random() * 1.4).toFixed(2)}s`;
      wrap.appendChild(bit);
    }
    document.body.appendChild(wrap);
    setTimeout(() => { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, 4200);
  }

  function inChristmasSeason(date = new Date()) {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', month: 'numeric', day: 'numeric' })
        .formatToParts(date).map((p) => [p.type, p.value]),
    );
    const month = Number(parts.month);
    const day = Number(parts.day);
    return (month === 12 && day >= 25) || (month === 1 && day <= 7);
  }

  function isRecapChristmas() {
    const theme = new URLSearchParams(location.search).get('theme');
    if (theme === 'christmas') return true;
    if (theme === 'default') return false;
    return inChristmasSeason();
  }

  function readVisits() {
    try {
      const raw = localStorage.getItem(VISITS_KEY);
      const visits = raw ? JSON.parse(raw) : [];
      return Array.isArray(visits) ? visits : [];
    } catch (err) {
      return [];
    }
  }

  function logVisit(name, year) {
    try {
      const visits = readVisits();
      visits.push({ name, year, at: Date.now() });
      localStorage.setItem(VISITS_KEY, JSON.stringify(visits.slice(-2000)));
    } catch (err) {
      return;
    }
  }

  function buildAdmin() {
    const grouped = new Map();
    for (const v of readVisits()) {
      grouped.set(v.name, (grouped.get(v.name) || 0) + 1);
    }
    const rows = [...grouped.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const people = rows.length;
    el('admin-body').innerHTML = `
      <p class="admin-summary">👥 <b>${fmt(people)}</b> ${people === 1 ? 'person has' : 'people have'} opened the recap</p>
      ${rows.length
        ? `<div class="admin-table">${rows.map(([name, count]) => `
            <div class="admin-row">
              <span class="pname">${esc(name)}</span>
              <span class="pcount">${fmt(count)}×</span>
            </div>`).join('')}</div>`
        : '<p class="admin-empty">No visits recorded in this browser yet.</p>'}`;
  }

  function setScreen(name) {
    for (const id of ['loading', 'error', 'picker', 'recap', 'admin']) el(id).hidden = id !== name;
  }

  function track(name, data) {
    if (window.umami && typeof window.umami.track === 'function') window.umami.track(name, data);
  }

  function toast(msg) {
    const t = el('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function updateUrl(user) {
    const p = new URLSearchParams();
    if (user) p.set('user', user);
    const theme = new URLSearchParams(location.search).get('theme');
    if (theme === 'christmas' || theme === 'default') p.set('theme', theme);
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }

  function buildPicker(message) {
    const lb = leaderboard(DATA.rows);
    const items = lb.map((e) => ({
      name: DATA.users[e.u].name, flag: DATA.users[e.u].flag, score: e.score,
    }));
    el('picker').querySelector('.picker-lead').textContent =
      message || 'Select your nickname.';
    el('user-search').value = '';
    el('user-search').dataset.items = JSON.stringify(items);
    renderPickerItems(items);
  }

  function renderPickerItems(items) {
    el('picker-count').textContent = `${fmt(items.length)} drinkers`;
    el('picker-grid').innerHTML = items.length
      ? items.map((it) => `
          <button class="picker-item" type="button" data-name="${esc(it.name)}">
            <span class="pflag">${esc(it.flag)}</span>
            <span class="pname">${esc(it.name)}</span>
            <span class="pscore">${fmt(it.score)}</span>
          </button>`).join('')
      : '<p class="picker-empty">No matching drinkers.</p>';
  }

  function filterPicker() {
    const q = el('user-search').value.trim().toLowerCase();
    const items = JSON.parse(el('user-search').dataset.items || '[]');
    renderPickerItems(q ? items.filter((it) => it.name.toLowerCase().includes(q)) : items);
  }

  function navigateToUser(name) {
    const idx = DATA.users.findIndex((u) => u.name === name);
    if (idx < 0) return;
    state.user = DATA.users[idx].name;
    state.idx = idx;
    logVisit(state.user, state.year);
    updateUrl(state.user);
    render();
  }

  function bindCards() {
    document.querySelectorAll('#cards .flip-card').forEach((card) => {
      const flip = () => card.classList.toggle('flipped');
      card.addEventListener('click', flip);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          flip();
        }
      });
    });
  }

  function bindHeat(m) {
    const caption = el('heat-caption');
    document.querySelectorAll('#when .heat-cell').forEach((cell) => {
      const show = () => {
        const d = Number(cell.dataset.d);
        const h = Number(cell.dataset.h);
        const v = m.heat[d][h];
        const peak = d === m.peak.dow && h === m.peak.hour && m.peak.value > 0;
        caption.innerHTML = `<b>${WEEKDAYS[d]} ${pad2(h)}:00</b> · ${v} ${v === 1 ? 'beer' : 'beers'}${peak ? ' · your peak window' : ''}`;
        track('heat_cell_click');
      };
      cell.addEventListener('click', show);
      cell.addEventListener('mouseenter', show);
    });
  }

  function bindMonths(m) {
    const caption = el('month-caption');
    document.querySelectorAll('#numbers .month-bar').forEach((bar) => {
      const show = () => {
        const i = Number(bar.dataset.i);
        const x = m.monthly[i];
        caption.innerHTML = `<b>${MONTHS[i]}</b> · ${fmt(x.beers)} beers · ${fmt(x.score)} pts · ${x.days} active days`;
        document.querySelectorAll('#numbers .month-bar').forEach((o) => o.classList.remove('active'));
        bar.classList.add('active');
        track('month_click');
      };
      bar.addEventListener('mouseenter', show);
      bar.addEventListener('click', show);
    });
  }

  async function copyLink() {
    const p = new URLSearchParams();
    if (state.user) p.set('user', state.user);
    const theme = new URLSearchParams(location.search).get('theme');
    if (theme === 'christmas' || theme === 'default') p.set('theme', theme);
    const url = `${location.origin}${location.pathname}${p.toString() ? `?${p}` : ''}`;
    track('copy_link');
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied!');
    } catch (err) {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? 'Link copied!' : 'Copy failed — use the address bar.');
    }
  }

  function initAnimations() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = window.innerWidth < 640;
    if (!window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.getAll().forEach((t) => t.kill());
    if (reduce || small) return;
    document.querySelectorAll('#recap .section').forEach((sec) => {
      const items = sec.querySelectorAll('.reveal');
      if (!items.length) return;
      gsap.from(items, {
        y: 42, opacity: 0, duration: 0.9, stagger: 0.09, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: sec, start: 'top 80%' },
      });
    });
    gsap.from('#hero .hero-big', {
      scale: 0.82, opacity: 0, duration: 1.1, ease: 'back.out(1.5)',
      clearProps: 'transform,opacity',
    });
    document.querySelectorAll('#hero [data-count]').forEach((node) => {
      const target = Number(node.dataset.count) || 0;
      const counter = { v: 0 };
      gsap.to(counter, {
        v: target, duration: 1.4, ease: 'power2.out',
        onUpdate: () => { node.textContent = fmt(Math.round(counter.v)); },
      });
    });
    const deck = document.querySelector('#cards .card-deck');
    if (deck) {
      gsap.from(deck, {
        y: 70, opacity: 0, duration: 0.9, ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: '#cards', start: 'top 72%' },
      });
    }
    ScrollTrigger.refresh();
  }

  function render() {
    const m = compute(state.idx, state.year);
    track('recap_open');
    document.querySelectorAll('#recap .section').forEach((s) => { s.hidden = false; });
    if (!m.uploads) {
      document.querySelectorAll('#recap .section').forEach((s) => { if (s.id !== 'hero') s.hidden = true; });
      el('hero').innerHTML = emptyHtml(m);
      bindSurveyOpen();
      setScreen('recap');
      renderSurveySection();
      return;
    }
    el('hero').innerHTML = heroHtml(m);
    el('best-shot').innerHTML = bestShotHtml(m);
    el('when').innerHTML = whenHtml(m);
    bindHeat(m);
    el('consistency').innerHTML = consistencyHtml(m);
    el('style').innerHTML = styleHtml(m);
    el('group').innerHTML = groupHtml(m);
    el('numbers').innerHTML = numbersHtml(m);
    bindMonths(m);
    el('cards').innerHTML = cardsHtml(m);
    el('media').innerHTML = mediaHtml(m);
    bindMediaErrors(el('media-list'));
    bindMediaMore(m);
    el('outro').innerHTML = outroHtml(m);
    const copy = el('copy-link');
    if (copy) copy.addEventListener('click', copyLink);
    bindSurveyOpen();
    bindCards();
    setScreen('recap');
    initAnimations();
    renderSurveySection();
  }

  async function init() {
    setScreen('loading');
    try {
      await loadData();
    } catch (err) {
      el('error-msg').textContent = `Could not load data (${err.message}). Check your connection and try again.`;
      setScreen('error');
      return;
    }
    await loadMediaIndex();
    const params = new URLSearchParams(location.search);
    const xmas = isRecapChristmas();
    document.body.classList.toggle('xmas', xmas);
    document.documentElement.classList.toggle('theme-christmas', xmas);
    el('xmas-badge').hidden = !xmas;
    el('xmas-ribbon').hidden = !xmas;
    if (params.get('admin') === ADMIN_TOKEN && inChristmasSeason()) {
      buildAdmin();
      setScreen('admin');
      return;
    }
    const requestedUser = params.get('user');
    state.year = RECAP_YEAR;
    if (requestedUser === null) {
      buildPicker();
      setScreen('picker');
      return;
    }
    const idx = DATA.users.findIndex((u) => u.name === requestedUser);
    if (idx < 0) {
      buildPicker(`"${requestedUser}" wasn't found. Select your nickname.`);
      setScreen('picker');
      return;
    }
    state.user = DATA.users[idx].name;
    state.idx = idx;
    logVisit(state.user, state.year);
    updateUrl(state.user);
    render();
  }

  function bindGlobalEvents() {
    el('retry-btn').addEventListener('click', init);
    el('user-search').addEventListener('input', filterPicker);
    bindSurveyPopup();
    el('picker-grid').addEventListener('click', (e) => {
      const item = e.target.closest('.picker-item');
      if (item) navigateToUser(item.dataset.name);
    });
  }

  bindGlobalEvents();
  init();
})();
