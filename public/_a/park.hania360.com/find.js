// HaniaPark: find the car. Full screen: a 3D map (MapLibre, OpenFreeMap: both free) that turns with you, the
// walking line from you to the car, a big arrow that points at the car as you turn the phone, the distance and the
// minutes on foot, "warmer / colder" with a short buzz each time you get closer, the floor and the photo of the spot,
// and a celebration when you reach the car. Loaded only when opened: ParkFind.open({ car, onLeave }).
(function () {
  'use strict';
  var STYLE = 'https://tiles.openfreemap.org/styles/liberty', LIB = '/vendor/maplibre/maplibre-gl.mjs', CSS = '/vendor/maplibre/maplibre-gl.css';
  var REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var F = null, MLP = null;

  function m(a, b) { var R = 6371000, x = (b.lat - a.lat) * Math.PI / 180, y = (b.lon - a.lon) * Math.PI / 180, h = Math.sin(x / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
  function brg(a, b) { var f1 = a.lat * Math.PI / 180, f2 = b.lat * Math.PI / 180, dl = (b.lon - a.lon) * Math.PI / 180; return (Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) * 180 / Math.PI + 360) % 360; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function webgl() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  function css() {
    if (document.getElementById('pf-css')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CSS; document.head.appendChild(l);
    var s = document.createElement('style'); s.id = 'pf-css';
    s.textContent = [
      '.pf{position:fixed;inset:0;z-index:3000;background:#0C1428;color:#fff;font:16px/1.4 Rubik,Assistant,"Arial Hebrew",sans-serif;overscroll-behavior:contain}',
      '.pf-map{position:absolute;inset:0}',
      '.pf-top{position:absolute;top:0;inset-inline:0;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 0;display:flex;gap:10px;align-items:flex-start;z-index:3;pointer-events:none}',
      '.pf-top>*{pointer-events:auto}',
      '.pf-x{flex:none;width:44px;height:44px;border-radius:12px;border:2px solid #fff;background:#1446C8;color:#fff;font:800 20px Rubik,sans-serif;cursor:pointer}',
      /* the big sign: arrow, distance, minutes */
      '.pf-sign{flex:1;display:flex;gap:12px;align-items:center;background:#1446C8;border:3px solid #fff;border-radius:18px;padding:10px 14px;box-shadow:0 10px 30px #0008}',
      '.pf-arrow{flex:none;width:84px;height:84px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:inset 0 0 0 4px #FFB703}',
      '.pf-arrow svg{width:58px;height:58px;transition:transform .25s linear}',
      '.pf-d{font:800 40px/1 Rubik,sans-serif;letter-spacing:-.01em}',
      '.pf-d small{font-size:18px;font-weight:700;margin-inline-start:3px}',
      '.pf-sub{font-size:14px;opacity:.92;margin-top:4px}',
      '.pf-trend{display:inline-block;margin-top:6px;padding:3px 10px;border-radius:999px;background:#ffffff26;font-weight:700;font-size:14px}',
      '.pf-trend.hot{background:#FFB703;color:#0C1428}',
      '.pf-bot{position:absolute;bottom:0;inset-inline:0;padding:0 12px calc(env(safe-area-inset-bottom,0px) + 12px);z-index:3;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none}',
      '.pf-bot>*{pointer-events:auto;width:100%;max-width:520px}',
      '.pf-card{background:#fff;color:#0C1428;border-radius:18px;padding:12px;display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:center;box-shadow:0 10px 30px #0008}',
      '.pf-floor{min-width:70px;height:70px;border-radius:14px;background:#1446C8;color:#fff;display:grid;place-items:center;text-align:center;font:800 13px/1.1 Rubik,sans-serif;padding:4px}',
      '.pf-floor b{display:block;font-size:30px;line-height:1}',
      '.pf-photo{width:70px;height:70px;border-radius:14px;object-fit:cover;cursor:zoom-in;border:3px solid #FFB703}',
      '.pf-info b{font:800 17px Rubik,sans-serif}',
      '.pf-info p{margin:2px 0 0;font-size:14px;color:#3D4A66}',
      '.pf-row{display:flex;gap:8px}',
      '.pf-row>*{flex:1;text-align:center;border:0;border-radius:14px;padding:12px;font:800 15px Rubik,sans-serif;cursor:pointer;text-decoration:none}',
      '.pf-go{background:#FFB703;color:#0C1428}',
      '.pf-ghost{background:#ffffffe6;color:#1446C8}',
      '.pf-note{background:#0C1428e6;border-radius:12px;padding:8px 12px;font-size:14px;text-align:center}',
      '.pf-car{width:46px;height:46px;border-radius:12px;background:#1446C8 center/cover;border:3px solid #fff;display:grid;place-items:center;font:800 24px Rubik,sans-serif;color:#fff;box-shadow:0 0 0 0 #FFB70399;animation:pfpulse 1.8s infinite}',
      '@keyframes pfpulse{0%{box-shadow:0 0 0 0 #FFB703aa}70%{box-shadow:0 0 0 22px #FFB70300}100%{box-shadow:0 0 0 0 #FFB70300}}',
      '.pf-me{width:22px;height:22px;border-radius:50%;background:#FFB703;border:3px solid #fff;box-shadow:0 2px 8px #0008;position:relative}',
      '.pf-me i{position:absolute;left:50%;bottom:50%;width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-bottom:38px solid #FFB70355;transform-origin:50% 100%;margin-left:-14px}',
      '.pf-big{position:absolute;inset:0;z-index:5;background:#000e;display:grid;place-items:center;padding:20px}',
      '.pf-big img{max-width:100%;max-height:88vh;border-radius:14px}',
      '.pf-win{position:absolute;inset:0;z-index:6;display:grid;place-items:center;background:#0C1428cc;text-align:center;padding:24px}',
      '.pf-win h2{font:800 34px Rubik,sans-serif;margin:0 0 6px}',
      '.pf-win canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
      '.pf-win .in{position:relative;display:grid;gap:12px;max-width:360px;width:100%}',
      '.pf button:focus-visible,.pf a:focus-visible{outline:3px solid #FFB703;outline-offset:2px}',
      '@media (prefers-reduced-motion:reduce){.pf-car{animation:none}.pf-arrow svg{transition:none}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function open(opts) {
    if (F) close();
    var car = opts.car; if (!car) return;
    css();
    var el = document.createElement('div'); el.className = 'pf'; el.dir = 'rtl'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'מציאת הרכב');
    var floor = car.floor ? '<div class="pf-floor"><span>קומה<b><bdi dir="ltr">' + esc(car.floor) + '</bdi></b></span></div>' : '';
    var walk = 'https://www.google.com/maps/dir/?api=1&destination=' + car.lat + ',' + car.lon + '&travelmode=walking';
    el.innerHTML = '<div class="pf-map"></div>'
      + '<div class="pf-top"><button class="pf-x" aria-label="סגירה">✕</button><div class="pf-sign" role="status" aria-live="polite"><div class="pf-arrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 21 12 16 4 21Z" fill="#1446C8"/></svg></div><div><div class="pf-d">—</div><div class="pf-sub">מחפשים את המיקום שלך…</div><span class="pf-trend" hidden></span></div></div></div>'
      + '<div class="pf-bot">'
      + '<div class="pf-note" data-k="compass" hidden><button class="pf-go" style="border:0;border-radius:10px;padding:8px 14px;font:800 14px Rubik,sans-serif;cursor:pointer">🧭 הפעלת המצפן</button> כדי שהחץ יסתובב עם הטלפון</div>'
      + ((floor || car.photo || car.spot || car.note) ? '<div class="pf-card">' + (floor || (car.photo ? '<img class="pf-photo" alt="התמונה שצילמת ליד הרכב" src="' + esc(car.photo) + '">' : '<div class="pf-floor"><b>P</b></div>'))
        + '<div class="pf-info"><b>' + esc([car.spot, car.note].filter(Boolean).join(', ') || 'הרכב שלך') + '</b>'
        + (floor && car.photo ? '<p><button class="pf-ghost" data-a="photo" style="border:1px solid #1446C8;border-radius:10px;padding:5px 10px;font:700 13px Rubik,sans-serif;cursor:pointer">📷 התמונה מהחניה</button></p>' : '')
        + '<p data-k="since"></p></div></div>' : '')
      + '<div class="pf-row"><a class="pf-ghost" href="' + walk + '" target="_blank" rel="noopener">🚶 ניווט ברגל</a><button class="pf-go" data-a="found">מצאתי! 🚗</button></div></div>';
    document.body.appendChild(el);
    F = { el: el, car: car, opts: opts, me: null, heading: null, hist: [], trail: [], map: null, best: null, won: false, timers: [], prev: document.body.style.overflow, ret: document.activeElement };
    document.body.style.overflow = 'hidden';
    try { history.pushState({ pf: 1 }, '', '#find'); F.pushed = true; } catch (e) {}
    el.querySelector('.pf-x').onclick = function () { close(); };
    el.querySelector('[data-a="found"]').onclick = function () { win(true); };
    var pb = el.querySelector('.pf-photo, [data-a="photo"]'); if (pb && car.photo) pb.onclick = function () { var b = document.createElement('div'); b.className = 'pf-big'; b.innerHTML = '<img alt="התמונה שצילמת ליד הרכב" src="' + esc(car.photo) + '">'; b.onclick = function () { b.remove(); }; el.appendChild(b); };
    var since = el.querySelector('[data-k="since"]'); if (since) since.textContent = 'חנית ב־' + new Date(car.at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    F.key = function (e) { if (e.key === 'Escape') close(); }; document.addEventListener('keydown', F.key);
    el.querySelector('.pf-x').focus();
    watch(); compass(); wake();
    if (webgl()) mapIn(); else note('המפה התלת־ממדית לא נתמכת במכשיר הזה. החץ והמרחק עובדים.');
  }
  function note(t) { var n = document.createElement('div'); n.className = 'pf-note'; n.textContent = t; F.el.querySelector('.pf-bot').prepend(n); }

  function close() {
    if (!F) return;
    if (F.watch != null) navigator.geolocation.clearWatch(F.watch);
    removeEventListener('deviceorientationabsolute', onOri); removeEventListener('deviceorientation', onOri);
    F.timers.forEach(clearInterval); cancelAnimationFrame(F.raf);
    try { if (F.lock) F.lock.release(); } catch (e) {}
    try { if (F.map) F.map.remove(); } catch (e) {}
    document.removeEventListener('keydown', F.key);
    F.el.remove(); document.body.style.overflow = F.prev || '';
    var pushed = F.pushed, ret = F.ret; F = null;
    if (pushed && location.hash === '#find') try { history.back(); } catch (e) {}
    if (ret && ret.focus) try { ret.focus(); } catch (e) {}
  }
  addEventListener('popstate', function () { if (F && location.hash !== '#find') { F.pushed = false; close(); } });

  /* ---------- where am I, which way am I facing ---------- */
  function watch() {
    if (!navigator.geolocation) { sub('בטלפון הזה אין מיקום'); return; }
    F.watch = navigator.geolocation.watchPosition(function (p) {
      if (!F) return;
      F.me = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy || 0 };
      if (p.coords.heading != null && !isNaN(p.coords.heading) && (p.coords.speed || 0) > 0.8 && F.heading == null) F.gpsHeading = p.coords.heading;
      F.trail.push([F.me.lon, F.me.lat]); if (F.trail.length > 400) F.trail.shift();
      update(true);
    }, function () { sub('אין גישה למיקום. אפשר לנווט עם הכפתור למטה.'); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
  function onOri(e) {
    if (!F) return;
    var h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null ? 360 - e.alpha : null;
    if (h == null) return;
    var sc = screen.orientation && screen.orientation.angle || 0; F.heading = (h + sc + 360) % 360; update(false);
  }
  function compass() {
    var D = window.DeviceOrientationEvent;
    addEventListener('deviceorientationabsolute', onOri); addEventListener('deviceorientation', onOri);
    if (D && typeof D.requestPermission === 'function') {
      var n = F.el.querySelector('[data-k="compass"]'); setTimeout(function () { if (F && F.heading == null) n.hidden = false; }, 1500);
      n.querySelector('button').onclick = function () { D.requestPermission().then(function (r) { if (r === 'granted') n.hidden = true; }).catch(function () {}); };
    }
  }
  function wake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (F) F.lock = l; else l.release(); }).catch(function () {}); } catch (e) {} }
  function sub(t) { var n = F && F.el.querySelector('.pf-sub'); if (n) n.textContent = t; }

  function update(fromGps) {
    if (!F || !F.me) return;
    var c = F.car, me = F.me, d = m(me, c), b = brg(me, c), head = F.heading != null ? F.heading : F.gpsHeading;
    var near = Math.max(18, Math.min(45, (me.acc || 0) + (c.acc || 0) * 0.5));
    // the sign
    var rot = head != null ? b - head : b - (F.map ? F.map.getBearing() : 0);
    var svg = F.el.querySelector('.pf-arrow svg'); F.rot = F.rot == null ? rot : F.rot + ((((rot - F.rot) % 360) + 540) % 360 - 180); svg.style.transform = 'rotate(' + F.rot + 'deg)';
    F.el.querySelector('.pf-d').innerHTML = d < 1000 ? Math.round(d) + '<small>מ׳</small>' : (d / 1000).toFixed(1) + '<small>ק״מ</small>';
    var mins = Math.max(1, Math.round(d * 1.25 / 80));
    sub(d <= near ? 'אתם ממש ליד הרכב 👀' : (d < 2500 ? 'כ־' + mins + ' דק׳ הליכה' : 'רחוק מדי להליכה: Waze או תחבורה') + (head == null ? ', החץ לפי צפון המפה' : ''));
    if (fromGps) {
      // warmer or colder: the last 8 seconds of distances
      var now = Date.now(); F.hist.push([now, d]); F.hist = F.hist.filter(function (x) { return now - x[0] < 9000; });
      var t = F.el.querySelector('.pf-trend'), dd = F.hist.length > 1 ? F.hist[0][1] - d : 0;
      if (Math.abs(dd) > 4) { t.hidden = false; t.className = 'pf-trend' + (dd > 0 ? ' hot' : ''); t.textContent = dd > 0 ? '🔥 מתחממים' : '❄️ מתרחקים'; } else t.hidden = true;
      // a short buzz every time you are 15 m closer than ever before
      if (F.best == null) F.best = d; else if (d < F.best - 15) { F.best = d; buzz(25); }
      if (d <= near && !F.won) win(false);
    }
    drawMap(d, head);
  }

  /* ---------- the map ---------- */
  function mapIn() {
    if (!MLP) MLP = import(LIB).catch(function (e) { MLP = null; throw e; });
    MLP.then(function (ml) {
      if (!F) return;
      var c = F.car, map = new ml.Map({ container: F.el.querySelector('.pf-map'), style: STYLE, center: [c.lon, c.lat], zoom: 17.3, pitch: 55, maxPitch: 70, attributionControl: { compact: true }, fadeDuration: 0 });
      F.ml = ml; F.map = map;
      map.on('style.load', function () {
        if (!F) return;
        var E = { type: 'FeatureCollection', features: [] };
        ['pf-trail', 'pf-line'].forEach(function (id) { map.addSource(id, { type: 'geojson', data: E }); });
        map.addLayer({ id: 'pf-trail', type: 'line', source: 'pf-trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFB703', 'line-width': 4, 'line-opacity': 0.55 } });
        map.addLayer({ id: 'pf-line-c', type: 'line', source: 'pf-line', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 9, 'line-opacity': 0.9 } });
        map.addLayer({ id: 'pf-line', type: 'line', source: 'pf-line', layout: { 'line-cap': 'butt' }, paint: { 'line-color': '#1446C8', 'line-width': 5, 'line-dasharray': [0, 2, 2] } });
        var ce = document.createElement('div'); ce.className = 'pf-car'; ce.setAttribute('aria-label', 'הרכב');
        if (c.photo) ce.style.backgroundImage = 'url("' + c.photo + '")'; else ce.textContent = 'P';
        new ml.Marker({ element: ce }).setLngLat([c.lon, c.lat]).addTo(map);
        var mee = document.createElement('div'); mee.innerHTML = '<div class="pf-me"><i></i></div>'; F.meEl = mee;
        F.meMark = new ml.Marker({ element: mee }).setLngLat([c.lon, c.lat]); F.meIn = false;
        // the walking line moves towards the car
        if (!REDUCE) { var step = 0, seq = [[0, 2, 2], [0.5, 2, 1.5], [1, 2, 1], [1.5, 2, 0.5], [2, 2, 0], [0, 0.5, 2, 1.5], [0, 1, 2, 1], [0, 1.5, 2, 0.5]]; F.timers.push(setInterval(function () { if (F && F.map && F.map.getLayer('pf-line')) F.map.setPaintProperty('pf-line', 'line-dasharray', seq[step = (step + 1) % seq.length]); }, 90)); }
        map.on('dragstart', function (e) { if (e.originalEvent && F) F.free = true; });
        update(false);
      });
    }, function () { note('המפה לא נטענה כרגע. החץ והמרחק עובדים.'); });
  }
  function drawMap(d, head) {
    var map = F.map; if (!map || !map.getSource || !map.getSource('pf-line')) return;
    var me = F.me, c = F.car;
    if (!F.meIn) { F.meMark.setLngLat([me.lon, me.lat]).addTo(map); F.meIn = true; } else F.meMark.setLngLat([me.lon, me.lat]);
    var cone = F.meEl.querySelector('i'); cone.style.display = head != null ? '' : 'none'; if (head != null) cone.style.transform = 'rotate(' + (head - map.getBearing()) + 'deg)';
    map.getSource('pf-line').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[me.lon, me.lat], [c.lon, c.lat]] } });
    map.getSource('pf-trail').setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: F.trail.length > 1 ? F.trail : [[me.lon, me.lat], [me.lon, me.lat]] } });
    if (F.free) return;
    var now = Date.now(); if (F.camAt && now - F.camAt < 700) return; F.camAt = now;
    var pad = { top: 150, bottom: 200, left: 40, right: 40 };
    if (d > 60) {
      var b = new F.ml.LngLatBounds([me.lon, me.lat], [me.lon, me.lat]); b.extend([c.lon, c.lat]);
      var cam = map.cameraForBounds(b, { padding: pad, maxZoom: 18.5, bearing: head != null ? head : map.getBearing() });
      if (cam) map.easeTo({ center: cam.center, zoom: Math.min(cam.zoom, 18.5), bearing: head != null ? head : map.getBearing(), pitch: 55, duration: REDUCE ? 0 : 650 });
    } else map.easeTo({ center: [(me.lon + c.lon) / 2, (me.lat + c.lat) / 2], zoom: 19, bearing: head != null ? head : map.getBearing(), pitch: 60, duration: REDUCE ? 0 : 650 });
  }

  /* ---------- found it ---------- */
  function win(manual) {
    if (!F || F.won) return; F.won = true;
    buzz([90, 60, 90, 60, 220]);
    var w = document.createElement('div'); w.className = 'pf-win'; w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-label', 'הגעתם לרכב');
    w.innerHTML = '<canvas aria-hidden="true"></canvas><div class="in"><h2>' + (manual ? 'מצאתם! 🚗' : 'הרכב כאן! 🎉') + '</h2><p>' + (F.car.floor ? 'קומה <bdi dir="ltr">' + esc(F.car.floor) + '</bdi>. ' : '') + 'נסיעה טובה.</p>'
      + (F.opts.onLeave ? '<button class="pf-go pf-row" style="display:block;border:0;border-radius:14px;padding:14px;font:800 17px Rubik,sans-serif;cursor:pointer" data-a="leave">סיום החניה ויציאה לדרך</button>' : '')
      + '<button class="pf-ghost" style="border:0;border-radius:14px;padding:12px;font:800 15px Rubik,sans-serif;cursor:pointer" data-a="stay">עוד לא, להמשיך לחפש</button></div>';
    F.el.appendChild(w);
    var lv = w.querySelector('[data-a="leave"]'); if (lv) lv.onclick = function () { var cb = F.opts.onLeave; close(); cb(); };
    w.querySelector('[data-a="stay"]').onclick = function () { w.remove(); if (F) { F.won = false; F.best = null; } };
    (lv || w.querySelector('button')).focus();
    if (!REDUCE) confetti(w.querySelector('canvas'));
  }
  function confetti(cv) {
    var g = cv.getContext('2d'), W = cv.width = innerWidth * (devicePixelRatio || 1), H = cv.height = innerHeight * (devicePixelRatio || 1), cols = ['#FFB703', '#1446C8', '#FFFFFF', '#2BB673', '#E63946'];
    var P = Array.from({ length: 140 }, function () { return { x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.45, vx: (Math.random() - 0.5) * W * 0.018, vy: -Math.random() * H * 0.022 - H * 0.006, r: Math.random() * 6 + 4, a: Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)] }; });
    var t0 = performance.now(), step = function (now) {
      if (!F || !cv.isConnected) return; g.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.vy += H * 0.0006; p.x += p.vx; p.y += p.vy; p.a += 0.15; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); });
      if (now - t0 < 4000) F.raf = requestAnimationFrame(step);
    };
    F.raf = requestAnimationFrame(step);
  }

  window.ParkFind = { open: open, close: close, _t: { m: m, brg: brg } };
})();
