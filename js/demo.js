/* Generates a realistic-looking fake export so people can try the site. */
(function (global) {
  'use strict';

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeDemo() {
    const r = rng(42);
    const usage = { app_opens: {}, swipes_likes: {}, swipes_passes: {}, superlikes: {}, matches: {}, messages_sent: {}, messages_received: {} };
    const end = new Date();
    const start = new Date(end); start.setMonth(start.getMonth() - 26);
    const openers = [
      'Hey! How was your weekend?', 'Hi there, love your dog 🐶', 'Okay important question: pineapple on pizza?',
      'Hey, that hiking photo looks amazing, where was it?', 'Hi! What are you reading lately?',
      'Hey how is your week going?', 'Two truths and a lie, go', 'Hey! Best taco spot in town?',
      'Hi :) you seem fun', 'Hey, coffee or tea person?'];
    const replies = ['haha yes', 'that sounds great', 'what are you up to this weekend?', 'no way!', 'I have been there too',
      'want to grab a drink sometime?', 'lol', 'that is hilarious', 'how about Thursday?', 'sounds good to me'];
    const messages = [];
    let matchNo = 0;

    // Activity waves: active bursts and quiet breaks
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      const month = d.getMonth();
      const phase = Math.sin((d - start) / (1000 * 3600 * 24 * 60));
      const active = phase > -0.4 && r() > 0.25;
      if (!active) continue;
      const weekend = d.getDay() === 0 || d.getDay() >= 5 ? 1.5 : 1;
      const level = (0.6 + phase * 0.5) * weekend * (month === 0 ? 1.4 : 1);
      const opens = Math.round((2 + r() * 8) * level);
      const likes = Math.round((5 + r() * 40) * level);
      const passes = Math.round((10 + r() * 70) * level);
      const matches = Array.from({ length: likes }).reduce(a => a + (r() < 0.045 ? 1 : 0), 0);
      usage.app_opens[key] = opens;
      usage.swipes_likes[key] = likes;
      usage.swipes_passes[key] = passes;
      if (r() < 0.08) usage.superlikes[key] = 1;
      if (matches) usage.matches[key] = matches;

      for (let i = 0; i < matches; i++) {
        matchNo++;
        const convo = [];
        if (r() > 0.35) {
          const len = Math.max(1, Math.floor(Math.pow(r(), 2.2) * 40));
          const t = new Date(d);
          t.setHours(Math.floor(r() < 0.7 ? 18 + r() * 6 : 8 + r() * 10), Math.floor(r() * 60));
          for (let j = 0; j < len && t < end; j++) {
            const text = j === 0 ? openers[Math.floor(r() * openers.length)] : replies[Math.floor(r() * replies.length)];
            convo.push({ to: matchNo, from: 'You', message: text, sent_date: t.toUTCString() });
            const tk = t.toISOString().slice(0, 10);
            usage.messages_sent[tk] = (usage.messages_sent[tk] || 0) + 1;
            if (r() > 0.3) usage.messages_received[tk] = (usage.messages_received[tk] || 0) + 1 + Math.floor(r() * 2);
            t.setMinutes(t.getMinutes() + Math.floor(r() * 600));
          }
        }
        // Real exports leave out matches that were later unmatched or deleted
        if (r() > 0.22) messages.push({ match_id: 'Match ' + matchNo, messages: convo });
      }
    }

    return {
      User: {
        birth_date: '1995-06-15T00:00:00.000Z',
        create_date: start.toISOString(),
        gender: 'M',
        interested_in: 'F',
        gender_filter: 'F',
        age_filter_min: 23,
        age_filter_max: 33,
        bio: 'Coffee snob, weekend hiker, terrible at trivia but I keep showing up.',
        city: { name: 'Sample City', region: 'Sample State' },
        jobs: [{ title: { displayed: true, name: 'Designer' }, company: { displayed: true, name: 'Example Studio' } }],
        schools: [{ displayed: true, name: 'Example University' }],
        user_interests: ['Hiking', 'Coffee', 'Live music', 'Cooking', 'Dogs'],
        education: 'Bachelors',
        instagram: false,
        spotify: true,
      },
      Spotify: {
        spotify_connected: true,
        spotify_top_artists: [{ name: 'Example Band' }, { name: 'Sample Singer' }, { name: 'The Placeholders' }],
        spotify_theme_track: { name: 'Example Song', artist: 'Example Band' },
      },
      Purchases: {
        subscription: [{ product_type: 'Plus', create_date: start.toISOString(), expire_date: end.toISOString(), terms: 1 }],
        consumable: [{ product_type: 'Boost', create_date: start.toISOString(), amount: 1 }],
      },
      Photos: ['photo_1.jpg', 'photo_2.jpg', 'photo_3.jpg', 'photo_4.jpg'],
      Usage: usage,
      Messages: messages,
    };
  }

  // Hinge-style export: matches.json (one entry per person) plus user.json, media.json and prompts.json
  function makeHingeDemo() {
    const r = rng(7);
    const end = new Date();
    const start = new Date(end); start.setMonth(start.getMonth() - 24);
    const ts = d => d.toISOString().slice(0, 19).replace('T', ' ');
    const later = (d, maxH) => { const t = new Date(d); t.setMinutes(t.getMinutes() + Math.floor(5 + r() * maxH * 60)); return t < end ? t : null; };
    const openers = ['Okay your hiking prompt sold me, where was that?', 'Hi! Best taco spot in town?', 'Two truths and a lie, go',
      'Hey! What are you reading right now?', 'Your dog is adorable, what is their name?', 'Coffee or tea person?', 'Hey how was your weekend?'];
    const replies = ['haha yes', 'that sounds amazing', 'what are you up to this weekend?', 'no way', 'want to grab a drink sometime?', 'how about Thursday?', 'lol'];
    const comments = ['Love this photo!', 'Okay I need your pasta recipe', 'Big fan of your prompt answer', 'That trip looks incredible'];
    const matches = [];
    const addChats = (entry, matchAt) => {
      if (r() < 0.38) return;
      const len = Math.max(1, Math.floor(Math.pow(r(), 2) * 30));
      let t = later(matchAt, 30);
      entry.chats = [];
      for (let j = 0; j < len && t; j++) {
        entry.chats.push({ body: j === 0 ? openers[Math.floor(r() * openers.length)] : replies[Math.floor(r() * replies.length)], timestamp: ts(t) });
        t = later(t, 20);
      }
      if (r() < 0.07 && entry.chats.length > 6) entry.we_met = [{ timestamp: ts(later(t || matchAt, 200) || matchAt), did_meet_subject: 'Yes', was_my_type: r() < 0.6 }];
    };
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const phase = Math.sin((d - start) / (1000 * 3600 * 24 * 55));
      if (phase < -0.35 || r() < 0.3) continue;
      const nLikes = Math.round((1 + r() * 7) * (0.7 + phase * 0.4));
      for (let i = 0; i < nLikes; i++) {
        const at = new Date(d); at.setHours(Math.floor(9 + r() * 14), Math.floor(r() * 60));
        if (at > end) continue;
        const withComment = r() < 0.22;
        const entry = { like: [{ timestamp: ts(at), like: [{ timestamp: ts(at), ...(withComment ? { comment: comments[Math.floor(r() * comments.length)] } : {}) }] }] };
        if (withComment) entry.like[0].comment = entry.like[0].like[0].comment;
        if (r() < (withComment ? 0.27 : 0.15)) {
          const m = later(at, 48);
          if (m) { entry.match = [{ timestamp: ts(m) }]; addChats(entry, m); if (r() < 0.22) entry.block = [{ timestamp: ts(later(m, 400) || m), block_type: 'remove' }]; }
        }
        matches.push(entry);
      }
      // people who liked you first and you liked back
      if (r() < 0.35) {
        const m = new Date(d); m.setHours(Math.floor(10 + r() * 12), Math.floor(r() * 60));
        if (m <= end) { const entry = { match: [{ timestamp: ts(m) }] }; addChats(entry, m); matches.push(entry); }
      }
    }
    return {
      'matches.json': matches,
      'user.json': {
        account: { signup_time: ts(start), last_seen: ts(end) },
        profile: { first_name: 'Sample', age: 30, height_centimeters: 175, gender: 'Man', dating_intention: 'Long-term relationship',
          job_title: 'Designer', languages_spoken: ['English', 'Spanish'], pets: ['Dog'], drinking: 'Sometimes', smoking: 'No', smoking_displayed: false },
        preferences: { age_min: 26, age_max: 35, age_dealbreaker: false, height_dealbreaker: false },
        location: { neighborhood: 'Sample Heights', cbsa: 'Sample City Metro', latitude: 40.0, longitude: -75.0 },
      },
      'media.json': [1, 2, 3, 4, 5, 6].map(i => ({ type: 'photo', url: `photo_${i}.jpg`, prompt: null })),
      'prompts.json': [
        { prompt: 'A shower thought I recently had', text: 'Every pizza is a personal pizza if you believe in yourself.' },
        { prompt: 'Typical Sunday', text: 'Farmers market, long walk, overambitious cooking project.' },
        { prompt: 'I go crazy for', text: 'Good tacos and bad puns.' },
      ],
    };
  }

  global.TinderDemo = { makeDemo, makeHingeDemo };
})(window);
