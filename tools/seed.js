// SYNTHETIC sample data for local screenshots only. Never shipped (served by tools/serve.mjs).
(function () {
  var sc = window.__SEED || 'day';
  var theme = new URLSearchParams(location.search).get('theme') || 'auto';
  if (sc === 'fresh') { localStorage.removeItem('wellness.v1'); return; }
  var DAY = 86400000, now = Date.now();
  var rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(7);
  function key(d) { d = new Date(d); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var routines = [
    { id: 'r1', name: 'Push A', items: [{ exId: 'bench', sets: 4, reps: 5 }, { exId: 'incline-db', sets: 3, reps: 8 }, { exId: 'lat-raise', sets: 3, reps: 12 }, { exId: 'pushdown', sets: 3, reps: 10 }], lastUsed: now - 2 * DAY },
    { id: 'r2', name: 'Pull A', items: [{ exId: 'pullup', sets: 4, reps: 6 }, { exId: 'bb-row', sets: 3, reps: 8 }, { exId: 'face-pull', sets: 3, reps: 15 }, { exId: 'db-curl', sets: 3, reps: 10 }], lastUsed: now - 3 * DAY },
    { id: 'r3', name: 'Legs', items: [{ exId: 'squat', sets: 4, reps: 5 }, { exId: 'rdl', sets: 3, reps: 8 }, { exId: 'leg-ext', sets: 3, reps: 12 }, { exId: 'calf-raise', sets: 4, reps: 10 }], lastUsed: now - 4 * DAY },
  ];
  var base = { bench: 165, 'incline-db': 55, 'lat-raise': 20, pushdown: 50, pullup: 0, 'bb-row': 135, 'face-pull': 40, 'db-curl': 25, squat: 205, rdl: 165, 'leg-ext': 90, 'calf-raise': 150 };
  var workouts = [];
  for (var d = 56; d >= 1; d--) {
    var r = routines[d % 3];
    if (d % 7 === 0) continue;
    var t = new Date(now - d * DAY); t.setHours(17, 30, 0, 0);
    var prog = (56 - d) / 56;
    workouts.push({ id: 'w' + d, routineId: r.id, name: r.name, start: t.getTime(), end: t.getTime() + 62 * 60000,
      entries: r.items.map(function (it) {
        var w0 = base[it.exId] * (1 + prog * 0.09);
        var sets = [];
        for (var i = 0; i < it.sets; i++) sets.push({ w: Math.round(w0 / 5) * 5, r: it.reps - (i > 1 ? 1 : 0), done: true, t: t.getTime() + i * 180000, pr: (d === 5 && it.exId === 'bench' && i === 0) || (d === 12 && it.exId === 'squat' && i === 0) });
        return { exId: it.exId, sets: sets };
      }) });
  }
  var foodLog = {};
  var foods = [
    ['Greek yogurt, plain', 'Fage', 150, 15, 6, 4, 'breakfast'], ['Oats, rolled', '', 300, 10, 54, 5, 'breakfast'], ['Banana', '', 105, 1, 27, 0, 'breakfast'],
    ['Chicken burrito bowl', 'Dining hall', 690, 46, 72, 22, 'lunch'], ['Protein shake', 'Optimum Nutrition', 120, 24, 3, 1, 'snacks'],
    ['Salmon, baked', '', 420, 40, 0, 26, 'dinner'], ['White rice, cooked', '', 340, 7, 75, 1, 'dinner'], ['Broccoli', '', 55, 4, 11, 1, 'dinner'],
  ];
  for (var i2 = 40; i2 >= 0; i2--) {
    var k = key(now - i2 * DAY), list = [];
    foods.forEach(function (f, j) {
      if (i2 === 0 && (f[6] === 'dinner' || f[6] === 'snacks')) return;
      var m = Math.round((0.85 + rnd() * (i2 % 6 === 0 ? 0.6 : 0.35)) * 2) / 2;
      var tt = new Date(now - i2 * DAY); tt.setHours(f[6] === 'breakfast' ? 8 : f[6] === 'lunch' ? 12 : f[6] === 'snacks' ? 16 : 19, 10, 0, 0);
      list.push({ id: 'e' + i2 + '-' + j, meal: f[6], foodId: 'demo:' + j, name: f[0], brand: f[1], mode: 'serv', qty: m, kcal: f[2] * m, p: f[3] * m, c: f[4] * m, f: f[5] * m, t: tt.getTime(),
        food: { id: 'demo:' + j, name: f[0], brand: f[1], servingLabel: '1 serving', servingGrams: null, per100: null, perServing: { kcal: f[2], p: f[3], c: f[4], f: f[5] }, source: 'custom' } });
    });
    foodLog[k] = list;
  }
  var weights = [];
  for (var i3 = 60; i3 >= 0; i3 -= (i3 % 3 === 0 ? 1 : 2)) weights.push({ date: key(now - i3 * DAY), lb: +(163 + (60 - i3) * 0.045 + (rnd() - 0.5) * 1.6).toFixed(1) });
  var state = {
    version: 1,
    settings: { theme: theme, model: 'claude-opus-5-5', lastBackup: now - 20 * DAY, onboarded: true },
    profile: { sex: 'm', age: 18, heightIn: 70, weightLb: 165.6, activity: 'mod', goal: 'bulk' },
    targets: { kcal: 2950, p: 150, c: 405, f: 80, custom: false },
    customExercises: [], routines: routines, workouts: workouts, activeWorkoutId: null,
    foods: { custom: [], favorites: [], recents: foods.slice(0, 6).map(function (f, j) { return { id: 'demo:' + j, name: f[0], brand: f[1], servingLabel: '1 serving', perServing: { kcal: f[2], p: f[3], c: f[4], f: f[5] }, per100: null, source: 'custom' }; }) },
    foodLog: foodLog, weights: weights, unseenPRs: ['w5:0:0'],
  };
  if (sc === 'workout') {
    var st = now - 34 * 60000;
    var r1 = routines[0];
    state.workouts.push({ id: 'live', routineId: 'r1', name: 'Push A', start: st, end: null, entries: r1.items.map(function (it, ei) {
      var sets = [];
      for (var i = 0; i < it.sets; i++) {
        var last = workouts.filter(function (w) { return w.routineId === 'r1'; }).pop().entries[ei].sets;
        var p = last[Math.min(i, last.length - 1)];
        var done = ei === 0 && i < 2;
        sets.push({ w: p.w + (ei === 0 ? 5 : 0), r: p.r, done: done, t: done ? st + i * 200000 : undefined, pr: done && i === 0 });
      }
      return { exId: it.exId, sets: sets };
    }) });
    state.activeWorkoutId = 'live';
    state.unseenPRs = ['live:0:0'];
  }
  if (sc === 'empty') { state.workouts = []; state.foodLog = {}; state.weights = []; state.routines = []; state.foods.recents = []; state.unseenPRs = []; }
  localStorage.setItem('wellness.v1', JSON.stringify(state));
  if (new URLSearchParams(location.search).get('fakekey')) localStorage.setItem('wellness.apikey', 'sk-ant-dev-placeholder');
})();
// ?click=sel1|sel2 taps elements in order after load (dev screenshots of sheets/states).
(function () {
  var q = new URLSearchParams(location.search).get('click');
  if (!q) return;
  var sels = q.split('|');
  function find(sel) {
    if (sel.indexOf('text=') === 0) {
      var t = sel.slice(5);
      return Array.prototype.find.call(document.querySelectorAll('button'), function (b) { return b.textContent.trim().indexOf(t) === 0; });
    }
    return document.querySelector(sel);
  }
  var st = document.createElement("style");
  st.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}";
  document.head.appendChild(st);
  document.addEventListener("DOMContentLoaded", function () {
    sels.forEach(function (sel) { var el = find(sel); if (el) el.click(); });
    var typed = new URLSearchParams(location.search).get('type');
    if (typed) {
      var inp = document.querySelector('.sheet input[type=search]');
      if (inp) { inp.value = typed; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    var waitMs = new URLSearchParams(location.search).get('wait') || (typed ? 4000 : 0);
    if (waitMs) { var wait = new Image(); wait.src = '/__delay.gif?ms=' + waitMs; wait.style.display = 'none'; document.body.appendChild(wait); }
  });
})();
// ?mockphoto=1 (dev only): fake a picked photo and a canned Claude reply, so the photo review
// screen can be tested end to end without a camera or spending API credit.
(function () {
  if (!new URLSearchParams(location.search).get('mockphoto')) return;
  localStorage.setItem('wellness.apikey', 'sk-ant-dev-placeholder-' + 'x'.repeat(60));
  var reply = { items: [
    { name: 'Chelow (saffron rice)', grams: 250, confidence: 'high', kcal: 400, protein_g: 7.5, carbs_g: 75, fat_g: 8.8 },
    { name: 'Kabab koobideh', grams: 200, confidence: 'medium', kcal: 520, protein_g: 36, carbs_g: 4, fat_g: 40 },
    { name: 'Grilled tomato', grams: 80, confidence: 'low', kcal: 20, protein_g: 0.7, carbs_g: 3.1, fat_g: 0.2 },
  ], note: 'Butter on the rice is hard to see; adjust if you used a lot.' };
  var realFetch = window.fetch;
  window.fetch = function (url, init) {
    var u = String(url && url.url || url);
    if (u.indexOf('api.anthropic.com') !== -1) {
      return new Promise(function (r) { setTimeout(r, 400); }).then(function () {
        return new Response(JSON.stringify({ id: 'msg_dev', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
          content: [{ type: 'text', text: JSON.stringify(reply) }], stop_reason: 'end_turn', stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { 'Content-Type': 'application/json', 'request-id': 'req_dev' } });
      });
    }
    return realFetch.apply(this, arguments);
  };
  var realClick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this.type !== 'file') return realClick.apply(this, arguments);
    var input = this, c = document.createElement('canvas');
    c.width = 640; c.height = 480;
    var g = c.getContext('2d'); g.fillStyle = '#d9b26a'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#7a3b1e'; g.fillRect(380, 140, 200, 60);
    c.toBlob(function (b) {
      var dt = new DataTransfer(); dt.items.add(new File([b], 'meal.jpg', { type: 'image/jpeg' }));
      input.files = dt.files; input.dispatchEvent(new Event('change'));
    }, 'image/jpeg');
  };
})();
