/* AutoFUN - baukasten.js: tile 6 "Fahrzeug-Werkstatt". Build any vehicle out of 172 parts (bauteile.js), then take it for a ride.
   Workshop (s.phase 'bau'): eleven round buttons left and right = boxes of parts (they show what is mounted right now),
     a tray of cards below (tap = the robot arm mounts the part, tap again = show what it can do, swipe or arrows = more),
     dice = everything by chance, shelf = the last eight vehicles, green arrow = go. Tapping the vehicle itself opens the box
     of the part under the finger. Whoever does nothing gets shown: hand, then the robot mounts parts alone.
   Ride (s.phase 'fahrt', state s.d): drives by itself, nothing can go wrong. Buttons = the mounted parts, each does its trick;
     star = all at once; a tap on the picture = jump, in the air = somersault. Eight worlds of WELT units each, a gate in
     between; the track is made up on the way (HIND). Twelve stars = big party.
   Ground = boden(d, x): gentle waves plus the shapes of the features in d.hind.
   Kept: 'bau-fahrzeug' (last one), 'bau-garage' (last eight), 'bau-welt' (where the next ride starts).
   Demo names: garage, fahrt, alles, a world (wiese stadt strand meer dino schnee suess mond), a feature (see HIND). */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal, B = AF.bau, TAU = Math.PI * 2, L = M.LINIE;
    var sin = Math.sin, cos = Math.cos, abs = Math.abs;
    var BASIS = 705, WELT = 6500, SK = 0.72, SB = 1.15, SLOTS = ['aufbau', 'dach', 'front', 'antrieb', 'hupe'], STERNE = 12;
    var LINKS = ['rumpf', 'raeder', 'kabine', 'aufbau', 'dach'], RECHTS = ['front', 'antrieb', 'farbe', 'muster', 'fahrer', 'hupe'];
    var FRAGE = {
        rumpf: 'Was für ein Auto soll es sein?', raeder: 'Welche Räder?', kabine: 'Wo sitzt der Fahrer?', aufbau: 'Was kommt hinten drauf?', dach: 'Was kommt aufs Dach?',
        front: 'Was kommt nach vorne?', antrieb: 'Was macht es schnell?', farbe: 'Welche Farbe?', muster: 'Welches Muster?', fahrer: 'Wer soll fahren?', hupe: 'Wie soll es hupen?'
    };
    var FACHFARBE = { rumpf: '#e63946', raeder: '#495a86', kabine: '#f77f00', aufbau: '#f4a300', dach: '#2a9d8f', front: '#c2410c', antrieb: '#7c3aed', farbe: '#ec4899', muster: '#0891b2', fahrer: '#65a30d', hupe: '#dc2626' };
    var EINBAU = { rumpf: 'klong', raeder: 'schrauber', kabine: 'tuer', aufbau: 'schrauber', dach: 'schnapp', front: 'ratsche', antrieb: 'schrauber', farbe: 'spray', muster: 'spray', fahrer: 'sprung' };
    var RUFT = { katze: 'miau', hund: 'wuff', frosch: 'quak', roboter: 'funk', alien: 'funk', einhorn: 'stern', dino: 'happs' };
    var DAUERTON = { sirene: 1, hubschrauber: 1, hydraulik: 1, musik: 1 };
    var VORLAGEN = [
        { rumpf: 'wanne', raeder: 'donut', kabine: 'schnecke', aufbau: 'pool', dach: 'schirm', front: 'nase', antrieb: 'blasen', farbe: '#4cc9f0', muster: 'punkte', fahrer: 'frosch', hupe: 'quak' },
        { rumpf: 'dino', raeder: 'monster', kabine: 'burg', aufbau: 'giraffe', dach: 'krone', front: 'maul', antrieb: 'schwanz', farbe: '#52b788', muster: 'schuppen', fahrer: 'dino', hupe: 'elefant' },
        { rumpf: 'rakete', raeder: 'stern', kabine: 'kuppel', aufbau: 'konfetti', dach: 'schuessel', front: 'magnet', antrieb: 'rakete', farbe: '#f1f3f5', muster: 'weltall', fahrer: 'astronaut', hupe: 'boing' },
        { rumpf: 'riese', raeder: 'trecker', kabine: 'lkw', aufbau: 'wasser', dach: 'blaulicht', front: 'stange', antrieb: 'auspuff', farbe: '#e63946', muster: 'keins', fahrer: 'feuerwehr', hupe: 'lkw' },
        { rumpf: 'banane', raeder: 'fuesse', kabine: 'cabrio', aufbau: 'eis', dach: 'propeller', front: 'bart', antrieb: 'segel', farbe: '#ffc300', muster: 'keins', fahrer: 'pirat', hupe: 'lachen' },
        { rumpf: 'wolke', raeder: 'bonbon', kabine: 'pilz', aufbau: 'karussell', dach: 'ballons', front: 'horn', antrieb: 'regenbogen', farbe: 'regenbogen', muster: 'keins', fahrer: 'einhorn', hupe: 'fanfare' },
        { rumpf: 'pritsche', raeder: 'kette', kabine: 'bagger', aufbau: 'bagger', dach: 'rundum', front: 'schaufel', antrieb: 'dosen', farbe: '#f77f00', muster: 'streifen', fahrer: 'bau', hupe: 'troet' },
        { rumpf: 'schuh', raeder: 'federn', kabine: 'aquarium', aufbau: 'boxen', dach: 'disco', front: 'kuss', antrieb: 'falter', farbe: '#9b5de5', muster: 'sterne', fahrer: 'panda', hupe: 'pups' }
    ];
    var ANFANG = { rumpf: 'pritsche', raeder: 'normal', kabine: 'lkw', aufbau: 'baelle', dach: 'fahne', front: 'stange', antrieb: 'auspuff', farbe: '#e63946', muster: 'keins', fahrer: 'kind', hupe: 'troet' };

    function heil(f) { var g = {}; B.FAECHER.forEach(function (k) { g[k] = B.teil(k, f && f[k]).id; }); return g; }
    function sag(t, v) { AF.stimme.sag(t, v ? { vorrang: true } : undefined); }
    function ton(n, o) { AF.ton.spiel(n, o); }
    function nz(n) { var x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }       // same number, same chance

    // ====================== the tricks of the parts (workshop and ride) ======================
    // particles are given in units of the vehicle and end up in the world of s.fx
    function duese(s) {
        var q = s.pos, co = cos(q.w), si = sin(q.w), k = q.s;
        return {
            spritz: function (typ, x, y, n, o) {
                o = Object.assign({}, o); var vx = (o.vx || 0) * k, vy = (o.vy || 0) * k;
                o.vx = vx * co - vy * si + (s.phase === 'fahrt' ? s.d.v * 0.7 : 0); o.vy = vx * si + vy * co; o.r = (o.r || 1) * AF.klemm(k, 0.8, 1.1);
                s.fx.spritz(typ, q.x + (x * co - y * si) * k, q.y + (x * si + y * co) * k, n, o);
            }
        };
    }
    function trick(s, slot, leise) {
        var teil = B.teil(slot, s.f[slot]);
        if (s.phase === 'fahrt' && s.d.halt && !s.d.halt.weg) { tierWeg(s, s.d.halt); }       // whatever the child presses: the way is free
        if (slot === 'hupe') {
            s.a.hupe = 0; s.hupt = 0.5; ton(teil.ton, Object.assign({ abstand: 250 }, teil.opt));
            var p = B.anker(s.f, 'dach'); duese(s).spritz('note', p.x + 70, p.y, 3, { vy: -120, streu: 130 });
            return;
        }
        var a = teil.aktion, l = s.lauf[slot]; if (!a) { return; }
        if (l && l.t < a.d * 0.45) { return; }
        if (l && l.schleife) { l.schleife.stop(); }
        s.lauf[slot] = l = { t: 0, a: a, ton: 0, fx: 0 };
        if (DAUERTON[a.ton]) { l.schleife = AF.ton.schleife(a.ton, a.ton === 'sirene' ? { art: s.f.fahrer === 'polizei' || /^#(2563eb|4cc9f0|343a50)$/.test(s.f.farbe) ? 'polizei' : 'feuerwehr' } : { stueck: AF.ganz(0, 3), laut: leise ? 0.7 : 1 }); l.schleife.setze('wert', 0.7); }
        if (s.phase === 'fahrt') { kraft(s, a); AF.nutzung.ereignis('baukasten', 'trick', 'ausgelöst'); }
        else if (a.kraft) { s.hub.v = a.kraft === 'vor' ? -120 : -420; }
    }
    function tricksSchritt(s, dt) {
        if (s.hupt > 0) { s.hupt -= dt; s.a.hupe = 0.5 - s.hupt; if (s.hupt <= 0) { s.a.hupe = null; } }
        Object.keys(s.lauf).forEach(function (slot) {
            var l = s.lauf[slot], a = l.a, p;
            l.t += dt; s.a[slot] = l.t; l.ton -= dt; l.fx -= dt;
            if (!l.schleife && l.ton <= 0) { l.ton = a.takt ? Math.max(0.09, a.takt) : 99; ton(a.ton, { abstand: 60 }); }
            if (a.fx && l.fx <= 0) { l.fx = 0.1; p = B.anker(s.f, slot); a.fx(duese(s), p.x, p.y, dt, l.t); }
            if (l.t >= a.d) { if (l.schleife) { l.schleife.stop(0.2); } delete s.lauf[slot]; s.a[slot] = null; }
        });
    }
    function tricksAus(s) { Object.keys(s.lauf).forEach(function (k) { if (s.lauf[k].schleife) { s.lauf[k].schleife.stop(); } }); s.lauf = {}; s.a = {}; s.hupt = 0; }
    function zustand(s, mehr) { return Object.assign({ t: s.t, v: 0, rad: s.radw, a: s.a, neu: s.neu, schwing: s.wipp.x, hopp: 0, druck: 0, f: s.f, jubel: Object.keys(s.lauf).length > 0 }, mehr); }

    // ====================== workshop ======================
    function masse(s) {
        var w = s.w, k = s.L = { faecher: [] };
        LINKS.forEach(function (id, i) { k.faecher.push({ id: id, x: 78, y: 207 + i * 122, r: 55 }); });
        RECHTS.forEach(function (id, i) { k.faecher.push({ id: id, x: w - 78, y: 75 + i * 122, r: 55 }); });
        k.buehne = { x: w / 2, y: 632 };
        k.los = { x: w - 112, y: 884, r: 92 };
        k.wuerfel = { x: 226, y: 692, r: 56 }; k.garage = { x: w - 226, y: 692, r: 56 };
        k.ta = { x: 14, b: w - 14 - 224, y: 776, h: 212 };
        k.pfeil = 84; k.feld = k.ta.b - 2 * k.pfeil - 16; k.n = Math.floor(k.feld / 168); k.kb = k.feld / k.n;
        k.kx = k.ta.x + k.pfeil + 8;
    }
    function seiten(s) { return Math.ceil(B.TEILE[s.fach].length / s.L.n); }
    function maxRoll(s) { return Math.max(0, B.TEILE[s.fach].length - s.L.n) * s.L.kb; }
    function fachAuf(s, id, still) {
        s.fach = id; s.besucht[id] = 1;
        var i = B.TEILE[id].map(function (t) { return t.id; }).indexOf(s.f[id]);
        s.roll = s.rollZiel = AF.klemm(Math.floor(i / s.L.n) * s.L.n * s.L.kb, 0, maxRoll(s)); s.karteAuf = s.t;
        if (!still) { sag(FRAGE[id], true); }
    }
    function karteBei(s, x, y) {
        var k = s.L; if (y < k.ta.y || x < k.kx || x > k.kx + k.feld) { return -1; }
        var i = Math.floor((x - k.kx + s.roll) / k.kb); return i >= 0 && i < B.TEILE[s.fach].length ? i : -1;
    }
    function karteMitte(s, i) { return { x: s.L.kx + (i + 0.5) * s.L.kb - s.roll, y: s.L.ta.y + s.L.ta.h / 2 }; }
    function nimm(s, fach, id, von, still) {
        if (s.flug) { sitzt(s); }
        if (s.f[fach] === id) { trick(s, fach); if (!still) { sag(B.teil(fach, id).sag); } if (!B.teil(fach, id).aktion) { s.hub.v = -300; ton(fach === 'fahrer' && RUFT[id] || 'boing'); } return; }
        s.flug = { fach: fach, id: id, x0: von.x, y0: von.y, t: 0 };
        s.gebaut++; ton('whoosh');
        if (!still) { sag(B.teil(fach, id).sag, true); }
    }
    function platz(s, fach) { var a = B.anker(s.f, fach), b = s.L.buehne; if (fach === 'farbe' || fach === 'muster') { return { x: b.x, y: b.y - 120 }; } return { x: b.x + a.x * SB, y: b.y + (a.y - (fach === 'raeder' || fach === 'rumpf' ? 0 : 40)) * SB }; }
    function sitzt(s) {                    // the flying part has arrived
        var fl = s.flug, p = platz(s, fl.fach), i; s.flug = null;
        if (s.lauf[fl.fach]) { if (s.lauf[fl.fach].schleife) { s.lauf[fl.fach].schleife.stop(); } delete s.lauf[fl.fach]; s.a[fl.fach] = null; }
        s.f[fl.fach] = fl.id; s.neu[fl.fach] = 0; s.arm.bleib = 0.55; s.wipp.v += AF.zz(-0.8, 0.8); s.hub.v = -170;
        AF.merk('bau-fahrzeug', s.f);
        if (fl.fach === 'hupe') { trick(s, 'hupe'); } else { ton(EINBAU[fl.fach]); }
        if (fl.fach === 'fahrer' && RUFT[fl.id]) { ton(RUFT[fl.id]); }
        if (fl.fach === 'farbe' || fl.fach === 'muster') {
            var farbe = /^#/.test(s.f.farbe) ? s.f.farbe : null;
            for (i = 0; i < 9; i++) { s.fx.spritz('schaum', p.x - 260 + i * 65, p.y + AF.zz(-60, 80), 3, { streu: 130, farbe: farbe || 'hsl(' + i * 40 + ',90%,65%)', r: 1.6 }); }
            s.fx.spritz('glitzer', p.x, p.y, 16, { flaeche: 230 });
        } else { s.fx.spritz('funke', p.x, p.y, 16, { streu: 420 }); s.fx.spritz('stern', p.x, p.y, 7, { streu: 330 }); }
        if (B.teil(fl.fach, fl.id).aktion) { s.zeigNach = { t: 0.55, slot: fl.fach }; }
    }
    function wuerfeln(s) {
        s.wurf = { t: 0, n: 0, f: B.zufall() }; s.gebaut += 3; ton('trommel'); sag('Überraschung! Was wird das für ein Auto?', true);
        AF.nutzung.ereignis('baukasten', 'wuerfel', 'gewürfelt');
    }
    function garageAuf(s) {
        var g = AF.lies('bau-garage', []).map(heil), alle = g.concat(VORLAGEN).slice(0, 8), k = AF.leinwand().width / s.w, cv = document.createElement('canvas'), c;
        var b = (s.w - 190) / 4, h = 395, x0 = 150, y0 = 170;
        cv.width = Math.round(s.w * k); cv.height = Math.round(1000 * k); c = cv.getContext('2d'); c.scale(k, k); c.lineJoin = c.lineCap = 'round';
        c.fillStyle = 'rgba(30,27,75,.88)'; c.fillRect(0, 0, s.w, 1000);
        s.regal = { t: 0, bild: cv, feld: alle.map(function (f, i) { return { f: f, x: x0 + (i % 4) * b, y: y0 + Math.floor(i / 4) * h, b: b - 22, h: h - 22 }; }) };
        s.regal.feld.forEach(function (q, i) {
            M.box(c, q.x, q.y, q.b, q.h, 26, ['#ffe8a3', '#c9f0d4', '#cfe6ff', '#ffd5e5'][(i + (i > 3 ? 2 : 0)) % 4], 7);
            c.save(); M.rr(c, q.x + 4, q.y + 4, q.b - 8, q.h - 8, 22); c.clip(); c.fillStyle = 'rgba(43,45,66,.18)'; c.fillRect(q.x, q.y + q.h - 50, q.b, 50);
            B.male(c, q.f, q.x + q.b * 0.52, q.y + q.h - 32, Math.min(0.62, q.b / 540), { t: 1 + i, rad: 0, a: {} }); c.restore();
        });
        ton('tor'); sag('Das ist deine Garage! Such dir ein Auto aus!', true);
    }
    function los(s) {
        if (s.tor) { return; }
        if (s.flug) { sitzt(s); }
        var g = AF.lies('bau-garage', []), j = JSON.stringify(s.f); g = g.filter(function (x) { return JSON.stringify(heil(x)) !== j; }); g.unshift(s.f); AF.merk('bau-garage', g.slice(0, 8));
        AF.nutzung.ereignis('baukasten', 'auto', 'gebaut');
        s.raus = 0.001; ton('motorstart'); sag('Los geht die Probefahrt!', true);
    }
    function torZu(s, dann) { s.tor = { t: 0, dann: dann }; ton('tor'); }

    function hintergrund(s) {
        var k = AF.leinwand().width / s.w, cv = document.createElement('canvas'), c, w = s.w, i, x;
        cv.width = AF.leinwand().width; cv.height = AF.leinwand().height; c = cv.getContext('2d'); c.scale(k, k); c.lineJoin = c.lineCap = 'round';
        var g = c.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#ffe2ad'); g.addColorStop(1, '#ffc97a'); c.fillStyle = g; c.fillRect(0, 0, w, 1000);
        c.strokeStyle = 'rgba(160,90,20,.14)'; c.lineWidth = 4; for (i = 1; i < 8; i++) { c.beginPath(); c.moveTo(0, i * 80); c.lineTo(w, i * 80); c.stroke(); } for (i = 0; i < 8; i++) { for (x = (i % 2) * 90; x < w; x += 180) { c.beginPath(); c.moveTo(x, i * 80); c.lineTo(x, i * 80 + 80); c.stroke(); } }
        // window with a view, tool wall, paint shelf
        M.box(c, w / 2 - 190, 60, 380, 250, 18, '#ffffff', 7); c.save(); M.rr(c, w / 2 - 174, 76, 348, 218, 10); c.clip(); c.fillStyle = '#9fdcff'; c.fillRect(0, 0, w, 320); c.translate(w / 2 - 174, 76); M.sonne(c, 290, 50, 26, 0); M.wolke(c, 90, 70, 0.6, 1); c.fillStyle = '#8bd17c'; c.beginPath(); c.arc(90, 330, 170, 0, TAU); c.arc(300, 360, 180, 0, TAU); c.fill(); c.restore(); M.linie(c, w / 2, 62, w / 2, 306, '#ffffff', 12); M.linie(c, w / 2 - 184, 185, w / 2 + 184, 185, '#ffffff', 12);
        var tx = w / 2 - 400;
        M.box(c, tx - 90, 80, 250, 190, 12, '#c98d4b', 6); [0, 1, 2, 3].forEach(function (n) { var X = tx - 55 + n * 58; c.save(); c.translate(X, 110); if (n === 0) { M.box(c, -6, 0, 12, 110, 5, '#e63946', 5); M.box(c, -24, -8, 48, 26, 5, '#adb5bd', 5); } if (n === 1) { M.box(c, -8, 20, 16, 100, 6, '#ced4da', 5); c.beginPath(); c.arc(0, 12, 21, -0.7, Math.PI + 0.7); c.lineWidth = 20; c.strokeStyle = L; c.stroke(); c.lineWidth = 10; c.strokeStyle = '#ced4da'; c.stroke(); } if (n === 2) { M.box(c, -5, 40, 10, 80, 2, '#ced4da', 4); M.box(c, -12, -6, 24, 54, 8, '#ffc300', 5); } if (n === 3) { M.box(c, -9, 60, 18, 60, 6, '#2a9d8f', 5); M.poly(c, [-9, 60, -16, 0, 16, 0, 9, 60], '#e9ecef', 5); } c.restore(); });
        var sx = w / 2 + 235; M.box(c, sx, 182, 260, 16, 4, '#a0673a', 5); M.box(c, sx, 292, 260, 16, 4, '#a0673a', 5);
        ['#e63946', '#ffc300', '#52b788', '#2563eb', '#9b5de5', '#ff70a6', '#f77f00', '#4cc9f0'].forEach(function (f, n) { var X = sx + 12 + (n % 4) * 62, Y = n < 4 ? 122 : 232; M.box(c, X, Y, 50, 60, 6, '#e9ecef', 5); c.fillStyle = f; c.fillRect(X + 4, Y + 18, 42, 26); M.box(c, X - 3, Y - 6, 56, 13, 4, f, 4); });
        // floor
        c.fillStyle = '#b8c0cc'; c.fillRect(0, 560, w, 460); c.fillStyle = '#a5aebb'; for (i = 0; i < 9; i++) { for (x = 0; x < 16; x++) { if ((i + x) % 2) { c.fillRect(x * 120, 560 + i * 50, 120, 50); } } } M.linie(c, 0, 560, w, 560, L, 7);
        s.bild = cv;
    }
    function knopfTeil(c, fach, id, x, y, r, farbe, z, wach) {
        var k = wach ? 1 + 0.07 * sin(z.t * 9) : 1; c.save(); c.translate(x, y); c.scale(k, k);
        var yy = M.knopf(c, 0, 0, r, farbe, false); M.kreis(c, 0, yy, r * 0.8, '#fff8e7', 0);
        c.save(); c.beginPath(); c.arc(0, yy, r * 0.94, 0, TAU); c.clip(); B.passend(c, fach, id, 0, yy, r * 1.28, r * 1.2, z); c.restore(); c.restore();
    }
    function ruhig(s, mehr) { return Object.assign({ t: s.t, v: 0.25, rad: s.t * 1.4, a: {}, f: Object.assign({}, s.f, { muster: 'keins' }) }, mehr); }
    function maleArm(s, c) {
        var a = s.arm, bx = s.w / 2, by = -30, l = 380, dx = a.x - bx, dy = a.y - by, d = AF.klemm(Math.sqrt(dx * dx + dy * dy), 60, l * 1.98), w = Math.atan2(dy, dx), k = Math.acos(d / (2 * l));
        var ex = bx + cos(w + k) * l, ey = by + sin(w + k) * l;
        if (a.y < -150) { return; }
        [[bx, by, ex, ey, 40], [ex, ey, a.x, a.y - 30, 32]].forEach(function (q) { M.linie(c, q[0], q[1], q[2], q[3], L, q[4] + 12); M.linie(c, q[0], q[1], q[2], q[3], '#ff9f1c', q[4]); });
        M.kreis(c, ex, ey, 25, '#495057', 6); M.kreis(c, ex, ey, 10, '#ffd23f', 0);
        var z = s.flug ? 0.25 : 0.7; c.save(); c.translate(a.x, a.y - 30); M.box(c, -26, -12, 52, 26, 8, '#6c757d', 6); [-1, 1].forEach(function (n) { c.save(); c.translate(n * 20, 12); c.rotate(-n * z); M.box(c, -7, 0, 14, 44, 6, '#adb5bd', 5); c.restore(); }); c.restore();
    }
    function maleBau(s, c) {
        var k = s.L, b = k.buehne, w = s.w, i, t = s.t, z = ruhig(s);
        c.drawImage(s.bild, 0, 0, w, 1000);
        // lift with turning lights
        M.ellipse(c, b.x, b.y + 26, 372, 40, '#6c757d', 7); M.ellipse(c, b.x, b.y + 12, 360, 34, '#ffd23f', 7); M.ellipse(c, b.x, b.y + 10, 300, 24, '#4a4e69', 0);
        for (i = 0; i < 9; i++) { M.kreis(c, b.x - 330 + i * 82, b.y + 38 + 12 * (1 - Math.pow((i - 4) / 4, 2)), 7, (Math.floor(t * 3) + i) % 3 ? '#8d99ae' : '#ffffff', 0); }
        var dx = s.raus ? 1700 * s.raus * s.raus : 0, f = s.f;
        s.pos = { x: b.x + dx, y: b.y + s.hub.y, s: SB, w: s.raus ? -0.05 : 0 };
        B.male(c, f, s.pos.x, s.pos.y, SB, zustand(s, { winkel: s.pos.w, v: s.raus ? 1 : 0, hopp: sin(t * 3) }));
        maleArm(s, c);
        if (s.flug) { var fl = s.flug, g = Math.min(1, 0.85 + fl.t); B.passend(c, fl.fach, fl.id, fl.x, fl.y, 200 * g, 180 * g, Object.assign(ruhig(s), { f: Object.assign({}, f, fl.fach === 'farbe' ? {} : { muster: 'keins' }) })); }
        s.fx.male(c);
        // boxes
        k.faecher.forEach(function (q) {
            var an = q.id === s.fach, wach = !s.besucht[q.id] && sin(t * 1.3 + q.y) > 0.93;
            if (an) { M.kreis(c, q.x, q.y + 6, q.r + 13, '#ffffff', 5); }
            knopfTeil(c, q.id, f[q.id], q.x, q.y, q.r, FACHFARBE[q.id], q.id === 'muster' ? z : z, wach);
        });
        // dice and shelf
        c.save(); c.translate(k.wuerfel.x, k.wuerfel.y - 4); c.rotate(s.wurf ? s.t * 14 : sin(t * 1.7) * 0.12); M.box(c, -48, -48, 96, 96, 18, '#ffffff', 7); [[-24, -24], [24, 24], [0, 0], [-24, 24], [24, -24]].forEach(function (q, n) { M.kreis(c, q[0], q[1], 10, ['#e63946', '#2563eb', '#ffc300', '#52b788', '#9b5de5'][n], 0); }); c.restore();
        M.box(c, k.garage.x - 58, k.garage.y - 36, 116, 86, 8, '#cfe6ff', 7); M.poly(c, [k.garage.x - 72, k.garage.y - 32, k.garage.x, k.garage.y - 74, k.garage.x + 72, k.garage.y - 32], '#e63946', 7); M.box(c, k.garage.x - 40, k.garage.y - 14, 80, 62, 4, '#4a4e69', 5); M.box(c, k.garage.x - 24, k.garage.y + 14, 48, 20, 6, '#ffd23f', 4); M.box(c, k.garage.x - 10, k.garage.y + 2, 24, 16, 5, '#ffd23f', 4); M.kreis(c, k.garage.x - 13, k.garage.y + 36, 7, L, 0); M.kreis(c, k.garage.x + 13, k.garage.y + 36, 7, L, 0);
        // tray
        M.box(c, k.ta.x, k.ta.y, k.ta.b, k.ta.h, 28, M.ton(FACHFARBE[s.fach], -0.1), 7);
        c.save(); M.rr(c, k.kx - 6, k.ta.y + 8, k.feld + 12, k.ta.h - 16, 16); c.clip();
        var liste = B.TEILE[s.fach], j0 = Math.max(0, Math.floor(s.roll / k.kb)), auf = s.t - s.karteAuf;
        for (i = j0; i < liste.length && i <= j0 + k.n; i++) {
            var m = karteMitte(s, i), drin = f[s.fach] === liste[i].id, p = AF.ease.feder(AF.klemm((auf - (i - j0) * 0.05) / 0.45, 0, 1)), dr = s.druck === i ? 0.93 : 1;
            c.save(); c.translate(m.x, m.y); c.scale(Math.max(0.01, p * dr), Math.max(0.01, p * dr));
            M.box(c, -k.kb / 2 + 7, -88, k.kb - 14, 176, 22, drin ? '#fff3b0' : '#ffffff', drin ? 10 : 5);
            var zz = ruhig(s); if (s.fach === 'muster') { zz.f.muster = liste[i].id; }
            B.passend(c, s.fach, liste[i].id, 0, 0, k.kb - 40, 146, zz);
            if (drin) { M.kreis(c, k.kb / 2 - 26, -70, 19, '#2a9d8f', 4); c.beginPath(); c.moveTo(k.kb / 2 - 35, -70); c.lineTo(k.kb / 2 - 28, -62); c.lineTo(k.kb / 2 - 17, -78); c.lineWidth = 6; c.strokeStyle = '#ffffff'; c.stroke(); }
            c.restore();
        }
        c.restore();
        [[k.ta.x + 8, -1, s.rollZiel > 5], [k.ta.x + k.ta.b - k.pfeil - 8, 1, s.rollZiel < maxRoll(s) - 5]].forEach(function (q) { if (q[2]) { M.box(c, q[0] + 3, k.ta.y + 16, k.pfeil - 6, k.ta.h - 32, 20, '#ffffff', 6); M.icon(c, q[1] < 0 ? 'pfeilL' : 'pfeilR', q[0] + k.pfeil / 2 + q[1] * 4 * sin(t * 4), k.ta.y + k.ta.h / 2, 74, FACHFARBE[s.fach]); } });
        // go
        var gr = 1 + (s.gebaut > 2 ? 0.05 * sin(t * 5) : 0); c.save(); c.translate(k.los.x, k.los.y); c.scale(gr, gr); var ly = M.knopf(c, 0, 0, k.los.r, '#22c55e', false); M.poly(c, [-28, ly - 44, 48, ly, -28, ly + 44], '#ffffff', 7); c.restore();
        if (s.hand) { M.hand(c, s.hand.x + 17, s.hand.y + 40, 1, t); }
        if (s.regal) { c.globalAlpha = Math.min(1, s.regal.t * 5); c.drawImage(s.regal.bild, 0, 0, w, 1000); c.globalAlpha = 1; }
    }
    function schrittBau(s, dt) {
        var k = s.L, a = s.arm, fl = s.flug, p, i;
        s.roll = AF.hin(s.roll, s.rollZiel, dt, s.schieb ? 40 : 10);
        Object.keys(s.neu).forEach(function (n) { s.neu[n] += dt; if (s.neu[n] > 1) { delete s.neu[n]; } });
        s.hub.v += 1500 * dt; s.hub.y += s.hub.v * dt; if (s.hub.y > 0) { s.hub.y = 0; if (s.hub.v > 260) { ton('sprung', { laut: 0.5 }); } s.hub.v = 0; }
        a.bleib -= dt;
        var zx = s.w / 2 + 60, zy = -260;
        if (fl) {
            fl.t += dt; p = platz(s, fl.fach); i = AF.ease.sanft(AF.klemm(fl.t / 0.42, 0, 1));
            fl.x = AF.misch(fl.x0, p.x, i); fl.y = AF.misch(fl.y0, p.y, i) - sin(i * Math.PI) * 190; zx = fl.x; zy = fl.y - 70; a.wo = p;
            if (fl.t >= 0.42) { sitzt(s); }
        } else if (a.bleib > 0) { zx = a.wo.x + sin(s.t * 40) * 6; zy = a.wo.y - 60; if (Math.random() < dt * 30) { s.fx.spritz('funke', a.wo.x, a.wo.y, 2, { streu: 300 }); } }
        a.x = AF.hin(a.x, zx, dt, fl ? 22 : 7); a.y = AF.hin(a.y, zy, dt, fl ? 22 : 7);
        if (s.zeigNach && (s.zeigNach.t -= dt) <= 0) { var sl = s.zeigNach.slot; s.zeigNach = null; if (!s.raus) { trick(s, sl, true); } }
        if (s.wurf) {                   // one part after the other rattles in
            var u = s.wurf; u.t -= dt;
            if (u.t <= 0) {
                var fach = B.FAECHER[u.n++]; u.t = 0.13;
                if (fach) { s.f[fach] = u.f[fach]; s.neu[fach] = 0; s.hub.v = -140; ton(u.n % 2 ? 'schnapp' : 'plopp'); p = platz(s, fach); s.fx.spritz('stern', p.x, p.y, 4, { streu: 260 }); }
                else { s.wurf = null; AF.merk('bau-fahrzeug', s.f); s.fx.spritz('konfetti', s.w / 2, 260, 40, { streu: 420, vy: -200 }); ton('erfolg'); trick(s, 'hupe'); fachAuf(s, s.fach, true); sag(AF.wahl(['So ein lustiges Auto!', 'Das ist ja ein verrücktes Auto!', 'So eins hat keiner!']), true); s.zeigNach = { t: 0.8, slot: AF.wahl(['aufbau', 'dach', 'front', 'antrieb']) }; }
            }
        }
        if (s.raus) { s.raus += dt; s.radw += dt * 22; if (Math.random() < dt * 40) { s.fx.spritz('rauch', s.pos.x - 240, k.buehne.y - 30, 1, { vx: -120, streu: 40, r: 0.7 }); } if (s.raus > 0.75 && !s.tor) { torZu(s, function () { s.raus = 0; fahrtStart(s); }); } }
        if (s.regal) { s.regal.t += dt; }
        // help: hand after 7 s, after 15 s the robot builds alone (three parts), then the hand shows the way out
        s.ruhe += dt; s.hand = null;
        if (s.regal) { if (s.ruhe > 25) { s.regal = null; s.ruhe = 0; } return; }
        if (s.raus || s.tor) { return; }
        if (s.ruhe > 7) {
            if (s.gebaut > 6 || s.selbst > 2) { s.hand = k.los; }
            else { i = Math.round(s.roll / k.kb) + (Math.floor(s.t / 3) % k.n); s.hand = karteMitte(s, Math.min(i, B.TEILE[s.fach].length - 1)); }
        }
        if (s.ruhe > 15 && s.selbst < 3) {
            s.selbst++; s.ruhe = 8; var neuFach = B.FAECHER.filter(function (n) { return !s.besucht[n]; })[0] || AF.wahl(B.FAECHER); fachAuf(s, neuFach, true);
            i = AF.ganz(0, B.TEILE[neuFach].length - 1); if (B.TEILE[neuFach][i].id === s.f[neuFach]) { i = (i + 1) % B.TEILE[neuFach].length; }
            s.rollZiel = s.roll = AF.klemm((i - 1) * k.kb, 0, maxRoll(s)); nimm(s, neuFach, B.TEILE[neuFach][i].id, karteMitte(s, i));
        }
    }
    function fahrzeugTipp(s, p) {        // which part is under the finger?
        var b = s.L.buehne, x = (p.x - b.x) / SB, y = (p.y - b.y) / SB, f = s.f, r = B.teil('rumpf', f.rumpf), h = B.hoehe(f), kd = B.teil('kabine', f.kabine);
        if (x < -330 || x > 340 || y > 10 || y < -540) { return null; }
        if (y > -95 && (abs(x - 122) < 58 || abs(x + 122) < 58)) { return 'raeder'; }
        if (x > r.fx - 12) { return 'front'; } if (x < r.hx + 6) { return 'antrieb'; }
        if (x > 15) { return y < r.kab - kd.h - h ? 'dach' : y < r.kab - h ? 'kabine' : 'rumpf'; }
        return y < r.deck - h ? 'aufbau' : 'rumpf';
    }
    function runterBau(s, p) {
        var k = s.L, i; s.ruhe = 0; s.selbst = 0;
        if (s.raus || s.tor || s.wurf) { s.fx.spritz('stern', p.x, p.y, 4, { streu: 200 }); ton('tipp'); return; }
        if (s.regal) {
            if (s.regal.t < 0.35) { return; }
            var q = s.regal.feld.filter(function (g) { return p.x > g.x && p.x < g.x + g.b && p.y > g.y && p.y < g.y + g.h; })[0]; s.regal = null;
            if (q) { s.f = heil(q.f); AF.merk('bau-fahrzeug', s.f); tricksAus(s); fachAuf(s, s.fach, true); s.gebaut += 3; s.hub.y = -330; s.hub.v = 0; B.FAECHER.forEach(function (n) { s.neu[n] = -0.05 - Math.random() * 0.2; }); s.fx.spritz('konfetti', s.w / 2, 330, 26, { streu: 380 }); ton('erfolg'); s.zeigNach = { t: 0.9, slot: 'hupe' }; sag('Da ist es ja wieder!', true); } else { ton('klick'); }
            return;
        }
        if (AF.abst(p.x, p.y, k.los.x, k.los.y) < k.los.r + 12) { los(s); return; }
        if (AF.abst(p.x, p.y, k.wuerfel.x, k.wuerfel.y) < 70) { wuerfeln(s); return; }
        if (AF.abst(p.x, p.y, k.garage.x, k.garage.y) < 74) { garageAuf(s); return; }
        for (i = 0; i < k.faecher.length; i++) { if (AF.abst(p.x, p.y, k.faecher[i].x, k.faecher[i].y) < 62) { ton('plopp'); fachAuf(s, k.faecher[i].id); return; } }
        if (p.y > k.ta.y - 6 && p.x < k.ta.x + k.ta.b) {
            if (p.x < k.kx - 4 || p.x > k.kx + k.feld + 4) { var ri = p.x < k.kx ? -1 : 1, neu = AF.klemm(s.rollZiel + ri * k.n * k.kb, 0, maxRoll(s)); ton(neu === s.rollZiel ? 'klick' : 'whoosh'); s.rollZiel = neu; return; }
            s.schieb = { id: p.id, x: p.x, r: s.rollZiel, weg: 0 }; s.druck = karteBei(s, p.x, p.y); ton('tipp'); return;
        }
        var fach = fahrzeugTipp(s, p);
        if (fach) { fachAuf(s, fach, true); if (fach === 'kabine') { trick(s, 'hupe'); s.hub.v = -240; } else if (B.teil(fach, s.f[fach]).aktion) { trick(s, fach); } else { s.hub.v = -420; ton('boing'); } s.fx.spritz('stern', p.x, p.y, 5, { streu: 220 }); sag(B.teil(fach, s.f[fach]).sag); return; }
        s.fx.spritz('stern', p.x, p.y, 5, { streu: 200 }); ton('plopp');
    }

    // ====================== ride: worlds ======================
    function wellen(c, w, y, h, farbe, n, p) { c.beginPath(); c.moveTo(0, 740); for (var x = 0; x <= w + 12; x += 12) { c.lineTo(x, y - h * (0.5 + 0.35 * sin(x / w * TAU * n + p) + 0.15 * sin(x / w * TAU * n * 2 + p * 2))); } c.lineTo(w + 12, 740); c.closePath(); c.fillStyle = farbe; c.fill(); }
    function himmel(c, w, a, b) { var g = c.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, 740); }
    function palme(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-26, -110, 16, -210); c.lineWidth = 34; c.strokeStyle = L; c.stroke(); c.lineWidth = 23; c.strokeStyle = '#a9713f'; c.stroke(); [-2.9, -2.3, -1.2, -0.5, 0.15].forEach(function (a) { c.save(); c.translate(16, -212); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(60, -44, 124, 14); c.quadraticCurveTo(60, 4, 0, 0); c.closePath(); M.fuell(c, '#43aa5b', 6); c.restore(); }); [[6, -200], [28, -196]].forEach(function (p) { M.kreis(c, p[0], p[1], 11, '#6b4423', 5); }); c.restore(); }
    function tanne(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); M.box(c, -11, -40, 22, 42, 3, '#8d5a34', 6); [[0, 92], [-58, 74], [-108, 54]].forEach(function (q) { M.poly(c, [-q[1], q[0] - 32, 0, q[0] - 130, q[1], q[0] - 32], '#2f8f6b', 6); M.poly(c, [-q[1] * 0.36, q[0] - 94, 0, q[0] - 130, q[1] * 0.36, q[0] - 94], '#ffffff', 0); }); c.restore(); }
    function lutscher(c, x, y, s, f) { c.save(); c.translate(x, y); c.scale(s, s); M.linie(c, 0, 0, 0, -120, L, 19); M.linie(c, 0, 0, 0, -120, '#ffffff', 10); M.kreis(c, 0, -170, 58, f, 7); c.beginPath(); for (var a = 0; a < 15; a += 0.3) { c.lineTo(cos(a) * a * 3.5, -170 + sin(a) * a * 3.5); } c.lineWidth = 9; c.strokeStyle = '#ffffff'; c.stroke(); c.restore(); }
    function koralle(c, x, y, s, f) { c.save(); c.translate(x, y); c.scale(s, s); [[L, 34], [f, 22]].forEach(function (q) { c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -120); c.moveTo(0, -40); c.quadraticCurveTo(46, -46, 48, -104); c.moveTo(0, -64); c.quadraticCurveTo(-42, -70, -44, -130); c.lineWidth = q[1]; c.strokeStyle = q[0]; c.stroke(); }); c.restore(); }
    function fisch(c, x, y, s, f, ri) { c.save(); c.translate(x, y); c.scale(s * ri, s); M.poly(c, [-26, 0, -58, -24, -58, 24], f, 5); M.ellipse(c, 0, 0, 38, 24, f, 5); M.kreis(c, 18, -5, 5, L, 0); c.restore(); }
    // tier = who stands at the road, stapel = what is piled up, g = gravity
    var WELTEN = [
        { id: 'wiese', sag: 'Wir fahren über die Wiese!', g: 2100, boden: '#7a5230', kante: '#6cc551', weg: '#8d96a5', strich: '#ffffff', nass: '#9c6b3f', staub: 'staub', tier: 'hase', stapel: 'heu',
            fern: function (c, w) { himmel(c, w, '#5ec2ff', '#d8f3ff'); M.sonne(c, w * 0.78, 130, 52, 0); M.wolke(c, w * 0.2, 150, 1); M.wolke(c, w * 0.52, 90, 0.7); wellen(c, w, 640, 190, '#b7e4a8', 2, 1); wellen(c, w, 690, 150, '#96d486', 3, 0); },
            nah: function (c, w) { wellen(c, w, 745, 110, '#7cc96b', 2, 2); [0.1, 0.34, 0.55, 0.9].forEach(function (x, i) { M.baum(c, w * x, 690 + (i % 2) * 14, 0.62, i % 3); }); M.haus(c, w * 0.66, 690, 150, 110, {}); },
            deko: function (c, x, y, n, t) { if (n % 3 === 0) { M.baum(c, x, y, 0.95, n % 2); } else if (n % 3 === 1) { M.busch(c, x, y, 1); } else { [0, 34, 70].forEach(function (d, i) { M.blume(c, x + d, y, 1.2, ['#ff70a6', '#ffd23f', '#ffffff'][i]); }); } } },
        { id: 'stadt', sag: 'Wir fahren durch die Stadt!', g: 2100, boden: '#6b7280', kante: '#c9ced6', weg: '#4b5563', strich: '#ffffff', nass: '#4cc9f0', staub: 'staub', tier: 'hund', stapel: 'karton',
            fern: function (c, w) { himmel(c, w, '#7cc8f5', '#ffe9c9'); M.wolke(c, w * 0.3, 110, 0.9); M.wolke(c, w * 0.75, 170, 0.7); for (var i = 0; i < 14; i++) { var h = 170 + nz(i) * 250; c.fillStyle = ['#a9c4dd', '#b9cfe4', '#9db9d4'][i % 3]; c.fillRect(i * w / 14, 740 - h, w / 14 - 6, h); c.fillStyle = 'rgba(255,255,220,.65)'; for (var j = 0; j < 7; j++) { for (var k = 0; k < 3; k++) { if (nz(i * 40 + j * 5 + k) > 0.45 && 740 - h + 24 + j * 40 < 720) { c.fillRect(i * w / 14 + 14 + k * 24, 740 - h + 24 + j * 40, 13, 19); } } } } },
            nah: function (c, w) { ['#ffb4a2', '#ffd6a5', '#bde0c8', '#cdb4db', '#a8dadc', '#ffe5a0'].forEach(function (f, i) { M.haus(c, i * w / 6 + 8, 736, w / 6 - 24, 210 + (i % 3) * 42, { farbe: f, dach: ['#c0392b', '#577590', '#a0522d'][i % 3] }); }); },
            deko: function (c, x, y, n, t) { if (n % 3 === 0) { M.ampel(c, x, y, 0.95, ['gruen', 'rot', 'gelb'][Math.floor(t + n) % 3]); } else if (n % 3 === 1) { M.hydrant(c, x, y, 1.1); } else { M.person(c, x, y, 0.95, ['mann', 'frau', 'oma', 'kind', 'opa', 'kind2'][n % 6], { winken: 1, t: t + n }); } } },
        { id: 'strand', sag: 'Hurra, der Strand!', g: 2100, boden: '#e0b060', kante: '#f6d98c', weg: '#edc77a', strich: '#ffffff', nass: '#3ab7e8', staub: 'staub', tier: 'katze', stapel: 'ball',
            fern: function (c, w) { himmel(c, w, '#4cc2ff', '#e8fbff'); M.sonne(c, w * 0.25, 130, 60, 0); c.fillStyle = '#2f9fd8'; c.fillRect(0, 500, w, 240); c.fillStyle = 'rgba(255,255,255,.4)'; for (var i = 0; i < 26; i++) { c.fillRect(nz(i) * (w - 90), 515 + nz(i + 50) * 170, 50 + nz(i + 9) * 40, 5); } M.poly(c, [w * 0.6, 500, w * 0.6, 380, w * 0.6 + 74, 480], '#ffffff', 5); M.poly(c, [w * 0.6 - 60, 500, w * 0.6 + 90, 500, w * 0.6 + 60, 534, w * 0.6 - 34, 534], '#e63946', 5); },
            nah: function (c, w) { wellen(c, w, 740, 62, '#f2d48f', 2, 0); [0.12, 0.47, 0.82].forEach(function (x, i) { palme(c, w * x, 706, 0.9 + i * 0.1); }); },
            deko: function (c, x, y, n, t) { if (n % 3 === 0) { palme(c, x, y + 4, 1.25); } else if (n % 3 === 1) { c.save(); c.translate(x, y); c.scale(1.2, 1.2); B.teil('dach', 'schirm').male(c, { t: t, a: {} }); c.restore(); } else { M.poly(c, [x - 52, y, x - 44, y - 54, x + 44, y - 54, x + 52, y], '#e9bf72', 6); M.poly(c, [x - 26, y - 52, x - 20, y - 98, x + 20, y - 98, x + 26, y - 52], '#e9bf72', 6); M.linie(c, x, y - 98, x, y - 132, L, 5); M.poly(c, [x, y - 132, x + 30, y - 121, x, y - 110], '#e63946', 4); } } },
        { id: 'meer', sag: 'Wir sind unter Wasser!', g: 900, boden: '#c79a56', kante: '#ecd08d', weg: '#dcb973', strich: '#fff3c9', nass: '#2b7fb8', staub: 'blase', tier: 'frosch', stapel: 'muschel', wasser: true,
            fern: function (c, w) { himmel(c, w, '#2fb5e8', '#0b5f9e'); c.fillStyle = 'rgba(255,255,255,.13)'; for (var i = 0; i < 6; i++) { var x = i * w / 6 + 30; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 70, 0); c.lineTo(x + 20, 740); c.lineTo(x - 100 < 0 ? 0 : x - 100, 740); c.fill(); } wellen(c, w, 720, 170, '#1a6fa8', 2, 1); },
            nah: function (c, w) { wellen(c, w, 745, 90, '#2580b3', 3, 0); [0.08, 0.3, 0.52, 0.76, 0.93].forEach(function (x, i) { koralle(c, w * x, 720, 0.9 + (i % 2) * 0.4, ['#ff7f7f', '#ffb347', '#c77dff', '#ff8fab', '#7ae582'][i]); }); },
            deko: function (c, x, y, n, t) { if (n % 3 === 0) { koralle(c, x, y, 1.4, ['#ff5d8f', '#ffd23f', '#9b5de5'][n % 9 / 3]); } else if (n % 3 === 1) { for (var i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x + i * 26, y); c.quadraticCurveTo(x + i * 26 + sin(t * 2 + i + n) * 34, y - 90, x + i * 26 + sin(t * 2 + i + n) * 22, y - 170 - i * 14); c.lineWidth = 17; c.strokeStyle = '#2d8a4e'; c.stroke(); } } fisch(c, x + sin(t * 0.8 + n) * 90, 230 + nz(n) * 270, 1, ['#ffb703', '#ff5d8f', '#9ef01a'][n % 3], cos(t * 0.8 + n) > 0 ? 1 : -1); } },
        { id: 'dino', sag: 'Hier wohnen die Dinos!', g: 2100, boden: '#6b4226', kante: '#3f8f4f', weg: '#a5754a', strich: '#d9b38c', nass: '#7b4b26', staub: 'staub', tier: 'dino', stapel: 'nuss',
            fern: function (c, w) { himmel(c, w, '#ffb36b', '#ffeec2'); M.kreis(c, w * 0.2, 190, 70, '#fff1b0', 0); M.poly(c, [w * 0.45, 740, w * 0.6, 270, w * 0.68, 270, w * 0.86, 740], '#8a5a52', 0); M.poly(c, [w * 0.592, 300, w * 0.6, 270, w * 0.68, 270, w * 0.692, 306, w * 0.66, 340, w * 0.64, 306, w * 0.615, 350], '#ff5d2e', 0); M.wolke(c, w * 0.63, 210, 0.9, 1, '#e8cfc4'); wellen(c, w, 720, 130, '#7aa85e', 3, 1); },
            nah: function (c, w) { wellen(c, w, 745, 100, '#4f9458', 2, 0); [0.15, 0.6, 0.88].forEach(function (x) { palme(c, w * x, 712, 1.1); }); c.save(); c.translate(w * 0.38, 700); M.ellipse(c, 0, -60, 90, 52, '#6ba3c7', 6); c.beginPath(); c.moveTo(56, -86); c.quadraticCurveTo(120, -130, 116, -250); c.lineWidth = 46; c.strokeStyle = L; c.stroke(); c.lineWidth = 34; c.strokeStyle = '#6ba3c7'; c.stroke(); M.ellipse(c, 132, -262, 38, 25, '#6ba3c7', 6); M.kreis(c, 140, -270, 6, L, 0); [-50, 46].forEach(function (x) { M.box(c, x - 17, -40, 34, 46, 8, '#5b92b5', 6); }); c.restore(); },
            deko: function (c, x, y, n) { if (n % 3 === 0) { palme(c, x, y + 4, 1.4); } else if (n % 3 === 1) { M.ellipse(c, x, y - 34, 32, 42, '#fff3d6', 6); [[-10, -46, 7], [12, -30, 9], [-6, -16, 6]].forEach(function (q) { M.kreis(c, x + q[0], y + q[1], q[2], '#8ccf9a', 0); }); M.ellipse(c, x, y, 58, 15, '#a9713f', 6); } else { M.busch(c, x, y, 1.4, '#3f8f4f'); } } },
        { id: 'schnee', sag: 'Hier gibt es Schnee und Eis!', g: 2100, boden: '#8fb7d6', kante: '#ffffff', weg: '#cfe6f5', strich: '#ffffff', nass: '#7cc7ee', staub: 'schaum', tier: 'eisbaer', stapel: 'schnee', flocken: true,
            fern: function (c, w) { himmel(c, w, '#8fc7ee', '#f2f9ff'); [[0.06, 0.2, 0.36, 330], [0.3, 0.5, 0.7, 250], [0.62, 0.8, 0.98, 350]].forEach(function (q) { M.poly(c, [w * q[0], 740, w * q[1], q[3], w * q[2], 740], '#a9c6df', 0); var d = (q[1] - q[0]) * w * 0.28, h = (740 - q[3]) * 0.28; M.poly(c, [w * q[1] - d, q[3] + h, w * q[1], q[3], w * q[1] + d, q[3] + h, w * q[1] + d * 0.3, q[3] + h * 0.8, w * q[1] - d * 0.2, q[3] + h * 1.15], '#ffffff', 0); }); wellen(c, w, 720, 90, '#dff0fb', 2, 1); },
            nah: function (c, w) { wellen(c, w, 745, 80, '#ffffff', 2, 0); [0.08, 0.27, 0.45, 0.7, 0.9].forEach(function (x, i) { tanne(c, w * x, 716, 0.8 + (i % 2) * 0.25); }); },
            deko: function (c, x, y, n, t) { if (n % 3 === 0) { tanne(c, x, y + 6, 1.3); } else if (n % 3 === 1) { M.kreis(c, x, y - 40, 46, '#ffffff', 6); M.kreis(c, x, y - 108, 34, '#ffffff', 6); M.kreis(c, x - 11, y - 116, 4.5, L, 0); M.kreis(c, x + 11, y - 116, 4.5, L, 0); M.poly(c, [x, y - 108, x - 36, y - 102, x, y - 98], '#f77f00', 4); M.box(c, x - 25, y - 176, 50, 38, 4, '#343a50', 5); M.linie(c, x - 38, y - 139, x + 38, y - 139, L, 9); [-52, -34].forEach(function (d) { M.kreis(c, x, y + d, 4.5, L, 0); }); } else { M.box(c, x - 40, y - 34, 80, 36, 16, '#ffffff', 5); } } },
        { id: 'suess', sag: 'Das ist das Bonbonland!', g: 1700, boden: '#8a4b2a', kante: '#ff9ecb', weg: '#c77f4e', strich: '#fff1dc', nass: '#5f3218', staub: 'schaum', tier: 'einhorn', stapel: 'bonbon',
            fern: function (c, w) { himmel(c, w, '#ffb3d9', '#fff3c9'); c.lineWidth = 26; ['#ff8fab', '#ffd166', '#a0e7a0', '#8ecdf5', '#c5a3ff'].forEach(function (f, i) { c.beginPath(); c.arc(w * 0.5, 760, 560 - i * 26, Math.PI, TAU); c.strokeStyle = f; c.stroke(); }); M.wolke(c, w * 0.16, 150, 1, 1, '#ffe3f1'); M.wolke(c, w * 0.85, 120, 0.9, 1, '#e3f1ff'); wellen(c, w, 715, 140, '#ffc8e0', 3, 0); },
            nah: function (c, w) { wellen(c, w, 745, 92, '#b8f0d0', 2, 1); [0.1, 0.36, 0.62, 0.88].forEach(function (x, i) { lutscher(c, w * x, 716, 0.95, ['#ff5d8f', '#4cc9f0', '#ffb703', '#9b5de5'][i]); }); },
            deko: function (c, x, y, n, t) { if (n % 3 === 0) { lutscher(c, x, y, 1.25, ['#ff5d8f', '#52b788', '#4cc9f0'][n % 9 / 3]); } else if (n % 3 === 1) { c.save(); c.translate(x, y); c.scale(0.95, 0.95); B.teil('aufbau', 'eis').male(c, { t: t, v: 0, a: {} }); c.restore(); } else { [[L, 32], ['#ffffff', 21]].forEach(function (q) { c.beginPath(); c.moveTo(x - 20, y); c.lineTo(x - 20, y - 100); c.arc(x + 8, y - 100, 28, Math.PI, 0); c.lineWidth = q[1]; c.strokeStyle = q[0]; c.stroke(); }); for (var i = 0; i < 4; i++) { M.linie(c, x - 28, y - 14 - i * 26, x - 12, y - 24 - i * 26, '#e63946', 8); } } } },
        { id: 'mond', sag: 'Wir sind auf dem Mond! Hier springt man ganz hoch!', g: 620, boden: '#6d7285', kante: '#c3c8d6', weg: '#9aa0b3', strich: '#dfe3ee', nass: '#5a5f73', staub: 'rauch', tier: 'alien', stapel: 'planet',
            fern: function (c, w) { himmel(c, w, '#0b0b2e', '#2b2560'); for (var i = 0; i < 90; i++) { M.kreis(c, nz(i) * w, nz(i + 200) * 620, 1.5 + nz(i + 7) * 3, '#ffffff', 0); } M.kreis(c, w * 0.24, 210, 88, '#3a86d8', 0); c.save(); c.beginPath(); c.arc(w * 0.24, 210, 88, 0, TAU); c.clip(); M.ellipse(c, w * 0.24 - 30, 180, 44, 30, '#6cc551', 0, 0.4); M.ellipse(c, w * 0.24 + 42, 246, 40, 26, '#6cc551', 0, -0.4); M.ellipse(c, w * 0.24, 140, 60, 11, '#ffffff', 0); c.restore(); M.kreis(c, w * 0.72, 150, 46, '#f4a261', 0); M.ellipse(c, w * 0.72, 150, 88, 15, 'rgba(255,220,150,.85)', 0, -0.25); wellen(c, w, 720, 110, '#4c4f6b', 3, 0); },
            nah: function (c, w) { wellen(c, w, 745, 70, '#787d94', 2, 1); [0.2, 0.55, 0.8].forEach(function (x) { M.ellipse(c, w * x, 716, 60, 14, '#5f647a', 0); }); c.save(); c.translate(w * 0.4, 706); M.poly(c, [-40, 0, -26, -60, 26, -60, 40, 0], '#e9ecef', 6); M.poly(c, [-26, -60, 0, -170, 26, -60], '#e63946', 6); M.kreis(c, 0, -86, 13, '#bde0fe', 5); c.restore(); },
            deko: function (c, x, y, n, t) { if (n % 3 === 0) { M.ellipse(c, x, y - 6, 66, 24, '#878ca3', 6); M.ellipse(c, x, y - 12, 44, 13, '#5a5f73', 0); } else if (n % 3 === 1) { [[-26, 60], [4, 96], [32, 50]].forEach(function (q, i) { M.poly(c, [x + q[0] - 17, y, x + q[0] - 12, y - q[1], x + q[0], y - q[1] - 24, x + q[0] + 12, y - q[1], x + q[0] + 17, y], ['#c77dff', '#4cc9f0', '#ff8fab'][i], 6); }); } else { M.linie(c, x, y, x, y - 150, L, 11); M.linie(c, x, y, x, y - 150, '#e9ecef', 5); M.poly(c, [x, y - 150, x + 76, y - 138, x, y - 92], '#ffd23f', 5); M.stern(c, x + 26, y - 124, 14, '#e63946', 0); } } }
    ];
    var FELL = { hase: '#f1f3f5', hund: '#c68642', katze: '#f4a261', frosch: '#6cc551', dino: '#52b788', eisbaer: '#f8fbff', einhorn: '#ffffff', alien: '#9ef01a' };
    function tierGanz(c, art, x, y, s, t, hopp) {
        c.save(); c.translate(x, y - (hopp || 0)); c.scale(s, s); var a = hopp ? 0.9 : 0.15; [-13, 13].forEach(function (d) { M.box(c, d - 9, -20, 18, 22, 7, FELL[art], 5); });
        [-1, 1].forEach(function (k) { c.save(); c.translate(k * 24, -58); c.rotate(-k * (0.5 + a * 1.6 + sin(t * 9) * a * 0.4)); M.box(c, -6, 0, 12, 34, 6, FELL[art], 5); c.restore(); });
        M.ellipse(c, 0, -44, 29, 34, FELL[art], 5); B.kopf(c, { t: t, f: { fahrer: art } }, 0, -96, 32); c.restore();
    }
    function maleDing(c, art, r, farbe) {
        switch (art) {
        case 'heu': M.box(c, -r, -r * 0.8, r * 2, r * 1.6, 9, '#f0c24b', 6); [-0.4, 0.4].forEach(function (k) { M.linie(c, k * r, -r * 0.75, k * r, r * 0.75, '#b07d1a', 5); }); break;
        case 'karton': M.box(c, -r, -r, r * 2, r * 2, 5, '#d9a066', 6); c.fillStyle = '#f1d6b0'; c.fillRect(-9, -r + 3, 18, r * 2 - 6); break;
        case 'ball': M.kreis(c, 0, 0, r, '#ffffff', 6); [farbe, '#ffd23f', '#4cc9f0'].forEach(function (f, i) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r - 3, i * TAU / 3, i * TAU / 3 + 1.05); c.closePath(); c.fillStyle = f; c.fill(); }); break;
        case 'muschel': c.beginPath(); c.moveTo(0, r * 0.8); c.arc(0, 0, r, 2.6, 0.54); c.closePath(); M.fuell(c, farbe, 6); [-0.5, 0, 0.5].forEach(function (k) { M.linie(c, 0, r * 0.7, k * r * 1.2, -r * 0.7, 'rgba(255,255,255,.7)', 5); }); break;
        case 'nuss': M.kreis(c, 0, 0, r, '#7a4a25', 6); [[-0.3, -0.3], [0.3, -0.3], [0, 0.2]].forEach(function (p) { M.kreis(c, p[0] * r, p[1] * r, r * 0.13, '#3a2310', 0); }); break;
        case 'schnee': M.kreis(c, 0, 0, r, '#ffffff', 6); M.kreis(c, -r * 0.2, r * 0.25, r * 0.5, 'rgba(160,200,230,.35)', 0); break;
        case 'bonbon': M.poly(c, [-r * 0.7, 0, -r * 1.35, -r * 0.6, -r * 1.35, r * 0.6], farbe, 5); M.poly(c, [r * 0.7, 0, r * 1.35, -r * 0.6, r * 1.35, r * 0.6], farbe, 5); M.kreis(c, 0, 0, r * 0.86, farbe, 6); c.beginPath(); c.arc(0, 0, r * 0.5, 0, 4); c.lineWidth = 7; c.strokeStyle = '#ffffff'; c.stroke(); break;
        default: M.kreis(c, 0, 0, r, farbe, 6); M.ellipse(c, 0, 0, r * 1.45, r * 0.3, 'rgba(255,240,190,.85)', 4, -0.3);
        }
    }
    var ZEUG = ['#ff5d8f', '#f77f00', '#52b788', '#9b5de5', '#e63946', '#2563eb'];
    function weltNr(d, x) { return (d.start + Math.max(0, Math.floor(x / WELT))) % WELTEN.length; }
    function weltBild(s, nr) {
        if (s.welten[nr]) { return s.welten[nr]; }
        var k = Math.min(1.1, AF.leinwand().width / s.w), w = Math.round(s.w), e = [0, 1].map(function (n) {
            var cv = document.createElement('canvas'), c; cv.width = Math.round(w * k); cv.height = Math.round(740 * k); c = cv.getContext('2d', { alpha: n === 1 }); c.scale(cv.width / w, k); c.lineJoin = c.lineCap = 'round'; WELTEN[nr][n ? 'nah' : 'fern'](c, w); return cv;
        });
        s.welten[nr] = e; return e;
    }

    // ====================== ride: the track ======================
    // l = length, form(u, o) = height added to the ground (minus = up) for u 0..1
    var HIND = {
        schanze: { l: 480, form: function (u) { return -150 * u * u; } },
        huegel: { l: 900, form: function (u) { return -120 * sin(u * Math.PI) * sin(u * Math.PI); } },
        senke: { l: 460, form: function (u) { return 44 * Math.min(1, sin(u * Math.PI) * 2.4); } },
        wellen: { l: 760, form: function (u) { var q = sin(u * Math.PI * 4); return -38 * q * q; } },
        trampolin: { l: 200 }, kisten: { l: 260 }, looping: { l: 760 }, turbo: { l: 420 }, tier: { l: 160 }, fontaene: { l: 160 }, bogen: { l: 760 }
    };
    var R = 262;
    function boden(d, x) {
        var y = BASIS + 10 * sin(x * 0.0021) + 7 * sin(x * 0.0053), i, h, u;
        for (i = 0; i < d.hind.length; i++) { h = d.hind[i]; if (HIND[h.typ].form) { u = (x - h.x) / HIND[h.typ].l; if (u > 0 && u < 1) { y += HIND[h.typ].form(u); } } }
        return y;
    }
    function stern(d, x, y) { d.sterne.push({ x: x, y: y, t: Math.random() * 3 }); }
    function hinzu(s, typ, x) {
        var d = s.d, h = { typ: typ, x: x, t: 0 }, i, g = WELTEN[weltNr(d, x)]; d.hind.push(h);
        if (typ === 'schanze') { for (i = 0; i < 4; i++) { stern(d, x + 520 + i * 95, BASIS - 330 - sin((i + 0.5) / 4 * Math.PI) * 60); } }
        if (typ === 'huegel') { [350, 450, 550].forEach(function (q) { stern(d, x + q, BASIS - 240); }); }
        if (typ === 'senke') { stern(d, x + 230, BASIS - 90); }
        if (typ === 'trampolin') { for (i = 0; i < 3; i++) { stern(d, x + 190 + i * 110, BASIS - 420 - sin((i + 0.5) / 3 * Math.PI) * 70); } }
        if (typ === 'looping') { h.cx = x + 380; stern(d, h.cx, BASIS - R); stern(d, h.cx - 60, BASIS - R); stern(d, h.cx + 60, BASIS - R); }
        if (typ === 'bogen') { for (i = 0; i < 5; i++) { stern(d, x + 60 + i * 150, BASIS - 120 - sin(i / 4 * Math.PI) * 190); } }
        if (typ === 'fontaene') { stern(d, x + 330, BASIS - 420); stern(d, x + 480, BASIS - 440); }
        if (typ === 'kisten') { [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1], [1, 2]].forEach(function (q, n) { d.zeug.push({ x: x + 60 + q[0] * 74, y: -34 - q[1] * 66, art: g.stapel, farbe: ZEUG[n], r: 34, w: 0, frei: false, t: 0 }); }); }
        if (typ === 'tier') { h.art = g.tier; }
        return h;
    }
    function vorausbauen(s) {
        var d = s.d;
        while (d.naechst < d.x + s.w * 1.7) {
            var rest = WELT - (d.naechst % WELT);
            if (!d.sack.length) { d.sack = AF.mische(Object.keys(HIND)); if (d.sack[0] === d.letzter) { d.sack.push(d.sack.shift()); } }
            var typ = d.sack[0], l = HIND[typ].l;
            if (rest < l + 620) { d.naechst += rest + 620; continue; }
            d.sack.shift(); d.letzter = typ; hinzu(s, typ, d.naechst); d.naechst += l + (typ === 'trampolin' || typ === 'schanze' || typ === 'fontaene' ? 900 : 520) + AF.zz(0, 220);
        }
    }
    function fahrtStart(s, welt) {
        var nr = welt != null ? welt : AF.lies('bau-welt', 0) % WELTEN.length;
        tricksAus(s); s.phase = 'fahrt'; s.ruhe = 0; s.hand = null; s.welten = {}; s.fx.leer(); s.wipp.x = s.wipp.v = 0; s.neu = {};
        s.d = { x: 300, y: BASIS, vy: 0, v: 120, w: 0, luft: false, steig: 0, kam: 0, kamy: 0, rad: 0, turbo: 0, flug: 0, loop: null, salto: null, druck: 0, halt: null, start: nr, tore: 0, hind: [], sterne: [], zeug: [], sack: [], letzter: '', naechst: 1500, anzahl: 0, meter: 0, extra: 0, zeigen: AF.ganz(0, 4), geholfen: 0 };
        s.d.motor = AF.ton.schleife('motor', { art: s.f.raeder === 'kette' ? 'bagger' : s.f.raeder === 'trecker' ? 'traktor' : s.f.rumpf === 'riese' ? 'lkw' : 'auto', gas: 0.3, laut: 0.65 });
        weltBild(s, nr); vorausbauen(s); AF.nutzung.aktiv('baukasten', 'probefahrt'); sag(WELTEN[nr].sag);
    }
    function heimfahrt(s) {
        if (s.tor) { return; }
        AF.merk('bau-welt', (s.d.start + Math.floor(s.d.x / WELT) + 1) % WELTEN.length); sag('Zurück in die Werkstatt!', true);
        torZu(s, function () { if (s.d.motor) { s.d.motor.stop(); } tricksAus(s); s.fx.leer(); s.d = null; s.welten = {}; s.phase = 'bau'; s.gebaut = 0; s.ruhe = 0; s.selbst = 0; s.hub.y = -260; s.hub.v = 0; AF.nutzung.aktiv('baukasten', 'werkstatt'); });
    }
    function kraft(s, a) {
        var d = s.d;
        if (a.kraft === 'vor') { d.turbo = Math.max(d.turbo, a.d); }
        if (a.kraft === 'flug' && !d.loop) { d.flug = Math.max(d.flug, a.d); if (!d.luft) { d.luft = true; } d.salto = null; }
        if (a.kraft === 'hoch') { spring(s, -980); }
    }
    function spring(s, vy) {
        var d = s.d; if (d.loop || d.flug > 0) { return; }
        if (d.luft) { if (!d.salto) { d.salto = { t: 0, T: AF.klemm(0.5 + (BASIS - d.y) / 900, 0.55, 1.1), n: -1 }; ton('rolle'); } return; }
        d.vy = vy * (g0(d) < 1000 ? 0.75 : 1); d.luft = true; ton('sprung');
    }
    function g0(d) { return WELTEN[weltNr(d, d.x)].g; }
    function schrittFahrt(s, dt) {
        var d = s.d, wl = WELTEN[weltNr(d, d.x)], i, h, y, q, vorher = d.x;
        // speed
        d.turbo = Math.max(0, d.turbo - dt); d.halt = null;
        for (i = 0; i < d.hind.length; i++) { h = d.hind[i]; if (h.typ === 'tier' && !h.weg && h.x - d.x > 60 && h.x - d.x < 620 && !d.luft) { d.halt = h; } }
        var ziel = d.halt ? Math.max(0, (d.halt.x - d.x - 335) * 1.7) : d.turbo > 0 ? 980 : s.f.rumpf === 'renner' ? 500 : 430;
        d.v = AF.hin(d.v, ziel, dt, d.halt ? 5 : d.turbo > 0 ? 3.2 : 1.7);
        if (d.motor) { d.motor.setze('gas', d.v / 950); }
        d.rad += d.v * dt / (42 * SK);
        if (d.loop) {
            var lo = d.loop; lo.a += Math.max(d.v, 820) / R * dt; d.x = lo.cx + R * sin(lo.a) - 15 * sin(lo.a); d.y = lo.y - (R - 15) + (R - 15) * cos(lo.a); d.w = -lo.a;
            if (Math.random() < dt * 40) { s.fx.spritz('glitzer', d.x, d.y, 1, { flaeche: 60 }); }
            if (lo.a >= TAU) { d.loop = null; d.x = lo.cx + 6; d.y = boden(d, d.x); d.w = 0; d.luft = false; d.steig = 0; d.turbo = Math.max(d.turbo, 0.7); ton('jubel'); s.fx.spritz('konfetti', d.x, d.y - 200, 30, { vx: 400, streu: 400 }); }
        } else {
            d.x += d.v * dt; y = boden(d, d.x);
            if (d.flug > 0) { d.flug -= dt; d.y = AF.hin(d.y, y - 290 + sin(s.t * 3) * 22, dt, 2.6); d.vy = 0; d.w = AF.hin(d.w, -0.1 + sin(s.t * 2) * 0.07, dt, 5); if (d.flug <= 0) { d.vy = 0; } }
            else if (d.luft) {
                d.vy += wl.g * dt * (s.f.dach === 'schirm' && d.vy > 0 ? 0.55 : 1); d.y += d.vy * dt;
                if (d.salto) { d.salto.t += dt; q = AF.klemm(d.salto.t / d.salto.T, 0, 1); d.w = AF.ease.sanft(q) * TAU * d.salto.n; if (q >= 1) { d.salto = null; d.w = 0; } } else { d.w = AF.hin(d.w, AF.klemm(d.vy / 2400, -0.4, 0.4), dt, 4); }
                if (d.y >= y && d.vy >= 0) {
                    var wucht = d.vy, feder = B.teil('raeder', s.f.raeder).federn || s.f.raeder === 'ball' ? 0.5 : 0.24;
                    d.y = y; d.salto = null; d.w = 0; d.steig = 0; d.druck = 1; s.wipp.v += AF.zz(-1.6, 1.6);
                    s.fx.spritz(wl.staub, d.x - 90, y - 8, 7, { vx: -60, streu: 150, r: 0.5 }); s.fx.spritz(wl.staub, d.x + 90, y - 8, 7, { vx: d.v * 0.6, streu: 150, r: 0.5 });
                    if (wucht > 520) { d.vy = -wucht * feder; ton('boing'); } else { d.luft = false; d.vy = 0; ton('sprung', { laut: 0.5 }); }
                }
            } else {
                if (y > d.y + 24) { d.luft = true; d.vy = Math.min(d.steig * 1.5, -640 - Math.max(0, d.v - 430) * 0.5); ton('whoosh'); sag(AF.wahl(['Hui!', 'Juhu, wir fliegen!', 'Hoppla!'])); }
                else { d.steig = AF.klemm((y - d.y) / Math.max(dt, 0.001), -700, 700); d.y = y; q = Math.atan2(AF.klemm(boden(d, d.x + 72) - y, -80, 60) - AF.klemm(boden(d, d.x - 72) - y, -60, 80), 144); d.w = AF.hin(d.w, q, dt, 14); }
            }
        }
        d.druck = Math.max(0, d.druck - dt * 3.5); d.meter += Math.max(0, d.x - vorher);
        // features
        for (i = d.hind.length - 1; i >= 0; i--) {
            h = d.hind[i]; h.t += dt; var o = d.x - h.x;
            if (h.typ === 'trampolin' && !h.ab && o > 90 && o < 220 && !d.luft && !d.loop) { h.ab = h.t; d.luft = true; d.vy = wl.g < 1000 ? -900 : -1420; d.salto = { t: 0, T: 2 * -d.vy / wl.g * 0.92, n: AF.wahl([-1, -1, -2]) }; ton('boing'); ton('rolle'); s.fx.spritz('stern', d.x, d.y, 10, { vy: -300, streu: 300 }); sag('Salto!'); }
            if (h.typ === 'looping' && !h.ab && d.x > h.cx && o < 480) { h.ab = 1; if (!d.luft && !d.loop) { d.loop = { cx: h.cx, y: boden(d, h.cx), a: 0 }; ton('rolle'); ton('duese'); sag('Ein Looping!'); } }
            if (h.typ === 'turbo' && !h.ab && o > 0 && o < 420 && !d.luft) { h.ab = 1; d.turbo = Math.max(d.turbo, 1.3); ton('duese'); s.fx.spritz('funke', d.x - 140, d.y - 30, 14, { vx: -300, streu: 200 }); }
            if (h.typ === 'fontaene' && !h.ab && o > 60 && o < 260 && !d.loop) { h.ab = h.t; d.flug = Math.max(d.flug, 1.5); d.luft = true; d.salto = null; ton('platsch'); ton('zisch'); }
            if (h.typ === 'fontaene' && h.ab && h.t - h.ab < 1.6 && Math.random() < dt * 60) { s.fx.spritz('wasser', h.x + 80 + AF.zz(-40, 40), BASIS - 20, 4, { vy: -900, streu: 120, r: 1.5 }); }
            if (h.typ === 'senke' && o > 70 && o < 400 && !d.luft) { h.tr = (h.tr || 0) - dt; if (h.tr <= 0) { h.tr = 0.12; if (!h.ab) { h.ab = 1; ton('platsch'); sag('Platsch!'); } else { ton('spritzer', { laut: 0.6 }); } [-88, 88].forEach(function (k) { s.fx.spritz('wasser', d.x + k, d.y - 6, 5, { vx: d.v * 0.3, vy: -420, streu: 230, farbe: wl.nass, r: 1.4 }); }); } }
            if (h.typ === 'wellen' && o > 0 && o < 760 && !d.luft) { var nr = Math.floor(o / 190); if (nr !== h.nr) { h.nr = nr; ton('plopp'); } }
            if (h.typ === 'tier') {
                if (d.halt === h && d.v < 60) { h.wart = (h.wart || 0) + dt; if (!h.gesagt) { h.gesagt = 1; sag('Da steht jemand auf der Straße! Hup mal!', true); } if (h.wart > 6) { ton('lachen'); h.weg = 0.01; } }
                if (!h.weg && (o > -140 && d.luft || (s.hupt > 0 && o > -900 && o < 0))) { tierWeg(s, h); }
                if (h.weg) { h.weg += dt; }
            }
            if (h.x + HIND[h.typ].l < d.x - s.w * 0.75) { d.hind.splice(i, 1); }
        }
        // piles: everything the vehicle touches flies away
        for (i = d.zeug.length - 1; i >= 0; i--) {
            var z = d.zeug[i];
            if (!z.frei) { if (d.x + 215 * SK > z.x - z.r && d.y > BASIS - 260 && d.x < z.x + 100) { z.frei = true; z.y += boden(d, z.x); z.vx = d.v * AF.zz(0.7, 1.5) + 140; z.vy = -AF.zz(420, 1080); z.vw = AF.zz(-9, 9); ton({ karton: 'schnapp', nuss: 'klong', ball: 'boing', muschel: 'klick' }[z.art] || 'plopp', { abstand: 50 }); s.fx.spritz('stern', z.x, z.y, 2, { streu: 240 }); if (!d.krach || s.t - d.krach > 3) { d.krach = s.t; sag('Rums!'); } } }
            else { z.t += dt; z.vy += wl.g * dt; z.x += z.vx * dt; z.y += z.vy * dt; z.w += z.vw * dt; var bd = boden(d, z.x) - z.r; if (z.y > bd && z.vy > 0 && z.t < 2.5) { z.y = bd; z.vy *= -0.55; z.vx *= 0.8; } }
            if (z.t > 4 || z.x < d.x - s.w) { d.zeug.splice(i, 1); }
        }
        // stars
        var mag = s.lauf.front && s.lauf.front.a.magnet;
        for (i = d.sterne.length - 1; i >= 0; i--) {
            var st = d.sterne[i]; st.t += dt;
            if (mag && AF.abst(st.x, st.y, d.x + 150, d.y - 90) < 900) { st.x = AF.hin(st.x, d.x + 170, dt, 6); st.y = AF.hin(st.y, d.y - 90, dt, 6); }
            if (abs(st.x - d.x) < 175 && st.y > d.y - 400 && st.y < d.y + 60) { d.sterne.splice(i, 1); sterneDazu(s, st); } else if (st.x < d.x - s.w * 0.7) { d.sterne.splice(i, 1); }
        }
        // gates between the worlds
        if (Math.floor(d.x / WELT) > d.tore) {
            d.tore++; var nw = WELTEN[weltNr(d, d.x)]; ton('fanfare'); s.fx.spritz('konfetti', d.x + 80, 300, 46, { vx: d.v, streu: 380 }); sag(nw.sag, true); AF.merk('bau-welt', weltNr(d, d.x)); AF.nutzung.ereignis('baukasten', 'welt-' + nw.id, 'erreicht');
            Object.keys(s.welten).forEach(function (k) { if (+k !== weltNr(d, d.x) && +k !== weltNr(d, d.x - WELT)) { delete s.welten[k]; } });
        }
        if (d.x % WELT > WELT * 0.5) { weltBild(s, weltNr(d, d.x + WELT)); }        // paint the next world ahead of time
        vorausbauen(s);
        if (d.turbo > 0 && Math.random() < dt * 30) { s.fx.spritz('stern', d.x - 170, d.y - 60, 1, { vx: -100, streu: 90, r: 0.7 }); }
        if (wl.wasser && Math.random() < dt * 9) { s.fx.spritz('blase', d.kam + Math.random() * s.w, 760, 1, { vy: -160, streu: 40 }); }
        d.kam = AF.hin(d.kam, d.x - s.w * 0.33 - d.v * 0.08, dt, 9); if (d.kam < d.x - s.w * 0.6 || d.kam > d.x - 120) { d.kam = d.x - s.w * 0.33; }
        d.kamy = AF.hin(d.kamy, Math.max(0, 470 - (d.y - (d.loop ? 0 : 60))), dt, 4);
        // help: hand on a button after 7 s, after 11 s the part shows its trick by itself
        s.ruhe += dt; s.hand = null; var kn = knoepfe(s);
        if (d.halt && d.v < 60) { s.hand = kn[4]; } else if (s.ruhe > 7) { s.hand = kn[d.zeigen % 4]; if (s.ruhe > 11) { trick(s, SLOTS[d.zeigen % 4]); d.zeigen++; s.ruhe = 3; } }
    }
    function tierWeg(s, h) { h.weg = 0.01; ton('lachen'); if (h.wart) { sag('Danke!'); } AF.nutzung.ereignis('baukasten', 'tier', 'weggehupt'); s.fx.spritz('herz', h.x, BASIS - 120, 5, { streu: 120 }); }
    function sterneDazu(s, st) {
        var d = s.d; d.anzahl++; ton('ding', { f: 880 * Math.pow(2, (d.anzahl % STERNE) / 12), abstand: 30 }); s.fx.spritz('stern', st.x, st.y, 7, { vx: d.v * 0.6, streu: 260 }); d.blink = s.t;
        if (d.anzahl % STERNE === 0) {
            AF.nutzung.ereignis('baukasten', 'sterne', 'zwölf gesammelt'); AF.feier({ gross: true }); ton('fanfare'); alles(s);
        }
    }
    function alles(s) { ['aufbau', 'dach', 'front', 'antrieb', 'hupe'].forEach(function (k) { trick(s, k); }); s.fx.spritz('konfetti', s.pos.x, s.pos.y - 200, 36, { vx: s.d ? s.d.v : 0, vy: -420, streu: 420 }); }
    function knoepfe(s) {
        var a = Math.min(214, (s.w - 60) / 6); return SLOTS.concat('alles').map(function (k, i) { return { id: k, x: s.w / 2 + (i - 2.5) * a, y: 902, r: 74 }; });
    }
    function maleFahrt(s, c) {
        var d = s.d, w = s.w, t = s.t, x, i, n, ky = d.kamy, x0 = d.kam, wechsel = (Math.floor(x0 / WELT) + 1) * WELT;
        // one endless layer out of two copies; one pixel less at the edges, or the seam shows as a thin line
        function schicht(b, o, y) { c.drawImage(b, 1, 0, b.width - 2, b.height, -o, y, w + 2, 740); c.drawImage(b, 1, 0, b.width - 2, b.height, w - o, y, w + 2, 740); }
        function streifen(von, bis, nr) {             // one world between two world x
            var wl = WELTEN[nr], b = weltBild(s, nr), a = von - x0, e = bis - x0, o;
            c.save(); c.beginPath(); c.rect(a, 0, e - a, 1000); c.clip();
            c.fillStyle = { wiese: '#5ec2ff', stadt: '#7cc8f5', strand: '#4cc2ff', meer: '#2fb5e8', dino: '#ffb36b', schnee: '#8fc7ee', suess: '#ffb3d9', mond: '#0b0b2e' }[wl.id]; c.fillRect(a, 0, e - a, 300);
            o = (x0 * 0.1 + w) % w; schicht(b[0], o, ky * 0.2);
            var tief = { wiese: '#7cc96b', stadt: '#8d96a5', strand: '#f2d48f', meer: '#2580b3', dino: '#4f9458', schnee: '#ffffff', suess: '#b8f0d0', mond: '#787d94' }[wl.id];
            if (ky > 1) { c.fillStyle = tief; c.fillRect(a, 737 + ky * 0.2, e - a, 300); }
            o = (x0 * 0.35 + w) % w; schicht(b[1], o, ky * 0.5);
            if (ky > 1) { c.fillStyle = tief; c.fillRect(a, 737 + ky * 0.5, e - a, 300); }
            c.translate(-x0, ky);
            for (n = Math.floor((x0 - 200) / 270); n * 270 < x0 + w + 200; n++) { x = n * 270 + nz(n) * 90; if (x > von - 120 && x < bis + 120) { if (n % 4 === 2) { tierGanz(c, wl.tier, x, boden(d, x) - 22, 1, t + n, Object.keys(s.lauf).length || s.hupt > 0 ? abs(sin(t * 6 + n)) * 60 : 0); } else { wl.deko(c, x, boden(d, x) - 22, n, t); } } }
            // road
            c.beginPath(); c.moveTo(x0 - 10, 1400); for (x = x0 - 10; x <= x0 + w + 16; x += 16) { c.lineTo(x, boden(d, x) - 26); } c.lineTo(x0 + w + 16, 1400); c.closePath(); c.fillStyle = wl.kante; c.fill(); c.lineWidth = 6; c.strokeStyle = L; c.stroke();
            c.beginPath(); c.moveTo(x0 - 10, 1400); for (x = x0 - 10; x <= x0 + w + 16; x += 16) { c.lineTo(x, boden(d, x) - 10); } c.lineTo(x0 + w + 16, 1400); c.closePath(); c.fillStyle = wl.weg; c.fill();
            c.beginPath(); c.moveTo(x0 - 10, 1400); for (x = x0 - 10; x <= x0 + w + 16; x += 16) { c.lineTo(x, boden(d, x) + 46); } c.lineTo(x0 + w + 16, 1400); c.closePath(); c.fillStyle = wl.boden; c.fill(); c.lineWidth = 5; c.stroke();
            c.lineWidth = 7; c.strokeStyle = wl.strich; for (n = Math.floor(x0 / 130); n * 130 < x0 + w; n++) { x = n * 130; c.beginPath(); c.moveTo(x, boden(d, x) + 18); c.lineTo(x + 62, boden(d, x + 62) + 18); c.stroke(); }
            for (n = Math.floor(x0 / 90); n * 90 < x0 + w; n++) { M.ellipse(c, n * 90 + nz(n) * 60, boden(d, n * 90) + 90 + nz(n + 77) * 190, 13 + nz(n + 5) * 16, 9 + nz(n + 8) * 9, M.ton(wl.boden, n % 2 ? 0.16 : -0.14), 0); }
            c.restore();
        }
        if (wechsel < x0 + w) { streifen(x0, wechsel, weltNr(d, x0)); streifen(wechsel, x0 + w, weltNr(d, wechsel + 1)); } else { streifen(x0, x0 + w, weltNr(d, x0 + 1)); }
        c.save(); c.translate(-x0, ky);
        d.hind.forEach(function (h) { if (h.x < x0 + w + 100 && h.x + HIND[h.typ].l > x0 - 100) { maleHind(s, c, h); } });
        d.zeug.forEach(function (z) { c.save(); c.translate(z.x, z.frei ? z.y : z.y + boden(d, z.x)); c.rotate(z.w); maleDing(c, z.art, z.r, z.farbe); c.restore(); });
        if (abs(wechsel - x0 - w / 2) < w) { maleTor(c, wechsel, boden(d, wechsel), t); }
        d.sterne.forEach(function (st) { if (st.x > x0 - 40 && st.x < x0 + w + 40) { M.stern(c, st.x, st.y + sin(st.t * 3) * 8, 34, '#ffd23f', 6, 5, 0.5, sin(st.t * 2) * 0.25); } });
        if (d.luft) { M.schatten(c, d.x, boden(d, d.x) + 4, 150, 0.2); }
        var rt = B.teil('raeder', s.f.raeder), hop = rt.hoppel ? abs(sin(d.rad * 42 / rt.r * (rt.ecken || 4) / 2)) * rt.hoppel * Math.min(1, d.v / 200) : 0;
        s.pos = { x: d.x, y: d.y, s: SK, w: d.w };
        B.male(c, s.f, d.x, d.y, SK, zustand(s, { winkel: d.w, v: AF.klemm(d.v / 900, 0, 1), rad: d.rad, federn: -hop + d.druck * 12 + sin(s.t * 23) * Math.min(1.6, d.v / 300), druck: d.druck, hopp: d.luft ? 5 : 0, jubel: d.luft || Object.keys(s.lauf).length > 0 }));
        s.fx.male(c); c.restore();
        var wl = WELTEN[weltNr(d, d.x)];
        [[x0, Math.min(wechsel, x0 + w)], [wechsel, x0 + w]].forEach(function (q) { if (q[1] > q[0] && WELTEN[weltNr(d, q[0] + 1)].wasser) { c.fillStyle = 'rgba(20,110,180,.16)'; c.fillRect(q[0] - x0, 0, q[1] - q[0], 1000); } });
        if (wl.flocken) { for (i = 0; i < 40; i++) { M.kreis(c, ((nz(i) * w - x0 * (0.4 + nz(i + 3) * 0.5) + t * 20) % w + w) % w, (nz(i + 60) * 800 + t * (70 + nz(i) * 70)) % 800, 4 + nz(i + 9) * 5, '#ffffff', 0); } }
        if (d.turbo > 0) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 7; for (i = 0; i < 9; i++) { x = w - ((t * 2300 + i * 377) % (w + 400)); c.beginPath(); c.moveTo(x, 150 + i * 62); c.lineTo(x + 190, 150 + i * 62); c.stroke(); } }
        // star meter
        var voll = d.anzahl % STERNE, sx = w / 2 - (STERNE - 1) * 24; M.box(c, sx - 40, 14, STERNE * 48 + 32, 62, 31, 'rgba(30,27,75,.62)', 0);
        for (i = 0; i < STERNE; i++) { M.stern(c, sx + i * 48, 46, i < voll ? 21 + (i === voll - 1 ? 14 * Math.max(0, 1 - (t - (d.blink || 0)) * 2.5) : 0) : 15, i < voll ? '#ffd23f' : 'rgba(255,255,255,.28)', i < voll ? 4 : 0); }
        // buttons: the mounted parts
        var z = ruhig(s, { v: 0.6 });
        knoepfe(s).forEach(function (k) {
            var an = k.id === 'hupe' ? s.hupt > 0 : !!s.lauf[k.id];
            if (k.id !== 'alles') { if (an) { M.kreis(c, k.x, k.y, k.r + 13, '#fff3b0', 0); } knopfTeil(c, k.id, s.f[k.id], k.x, k.y, k.r, FACHFARBE[k.id], z, an); return; }
            var g = 1 + 0.05 * sin(t * 4); c.save(); c.translate(k.x, k.y); c.scale(g, g); var yy = M.knopf(c, 0, 0, k.r, '#8b5cf6', false); for (i = 0; i < 6; i++) { M.stern(c, cos(i * TAU / 6 + t) * 47, yy + sin(i * TAU / 6 + t) * 47, 12, ZEUG[i], 0); } M.stern(c, 0, yy, 36, '#ffd23f', 6, 5, 0.5, sin(t * 3) * 0.2); c.restore();
        });
        // back to the workshop: spanner
        c.save(); c.translate(w - 78, 78); var y2 = M.knopf(c, 0, 0, 56, '#f77f00', false); c.translate(0, y2); c.rotate(0.75); [[L, 0], ['#ffffff', 1]].forEach(function (q) { c.beginPath(); c.arc(0, -22, 15, -1.05, Math.PI + 1.05); c.lineWidth = q[1] ? 11 : 20; c.strokeStyle = q[0]; c.stroke(); c.beginPath(); c.moveTo(0, -4); c.lineTo(0, 34); c.lineWidth = q[1] ? 13 : 22; c.stroke(); }); c.restore();
        if (s.hand) { M.hand(c, s.hand.x + 17, s.hand.y + 30, 1, t); }
    }
    function maleTor(c, x, y, t) {
        [-1, 1].forEach(function (k) { M.box(c, x + k * 250 - 17, y - 440, 34, 436, 8, '#ffffff', 7); for (var i = 0; i < 6; i++) { c.fillStyle = '#e63946'; c.fillRect(x + k * 250 - 14, y - 420 + i * 70, 28, 34); } });
        M.box(c, x - 290, y - 520, 580, 96, 24, '#ffd23f', 8); for (var i = 0; i < 9; i++) { M.stern(c, x - 232 + i * 58, y - 471, 20 + sin(t * 5 + i) * 4, ZEUG[i % 6], 4); }
        for (i = 0; i < 12; i++) { M.poly(c, [x - 246 + i * 41, y - 424, x - 212 + i * 41, y - 424, x - 229 + i * 41 + sin(t * 4 + i) * 5, y - 382], ZEUG[(i + 2) % 6], 5); }
    }
    function maleHind(s, c, h) {
        var d = s.d, l = HIND[h.typ].l, x = h.x, y = boden(d, x), i, t = s.t, wl = WELTEN[weltNr(d, x)];
        switch (h.typ) {
        case 'schanze': c.beginPath(); c.moveTo(x, boden(d, x) + 4); for (i = 0; i <= 12; i++) { c.lineTo(x + i * l / 12 * 0.998, boden(d, x + i * l / 12 * 0.998)); } c.lineTo(x + l, BASIS + 24); c.closePath(); M.fuell(c, '#ff9f1c', 7); for (i = 5; i < 12; i += 2) { M.linie(c, x + i * l / 12, boden(d, x + i * l / 12) + 8, x + i * l / 12, BASIS + 16, '#ffffff', 13); } break;
        case 'senke': c.beginPath(); c.moveTo(x + 40, y + 6); for (i = 0; i <= 14; i++) { c.lineTo(x + 40 + i * (l - 80) / 14, y + 8 + sin(t * 4 + i) * 3); } for (i = 14; i >= 0; i--) { c.lineTo(x + 40 + i * (l - 80) / 14, boden(d, x + 40 + i * (l - 80) / 14) + 34); } c.closePath(); M.fuell(c, wl.nass, 5); break;
        case 'trampolin': var ab = h.ab && h.t - h.ab < 0.5 ? sin((h.t - h.ab) * 25) * 22 * (1 - (h.t - h.ab) * 2) : 0; [x + 40, x + 210].forEach(function (q) { M.linie(c, q, y + 10, q, y - 20, L, 13); }); c.beginPath(); c.moveTo(x + 24, y - 22); c.quadraticCurveTo(x + 125, y - 22 + ab * 2 + 6, x + 226, y - 22); c.lineWidth = 30; c.strokeStyle = L; c.stroke(); c.lineWidth = 18; c.strokeStyle = '#ff4d8d'; c.stroke(); for (i = 0; i < 3; i++) { var py = y - 90 - i * 40 - (t * 60 % 40); M.poly(c, [x + 97, py + 20, x + 125, py - 6, x + 153, py + 20, x + 125, py + 8], '#ffd23f', 5); } break;
        case 'looping': var cy = boden(d, h.cx) - R; c.beginPath(); c.arc(h.cx, cy, R + 12, 0, TAU); c.lineWidth = 36; c.strokeStyle = L; c.stroke(); for (i = 0; i < 28; i++) { c.beginPath(); c.arc(h.cx, cy, R + 12, i * TAU / 28, (i + 1.04) * TAU / 28); c.lineWidth = 23; c.strokeStyle = 'hsl(' + ((i * 360 / 28 + t * 90) % 360) + ',88%,62%)'; c.stroke(); } break;
        case 'turbo': for (i = 0; i < 4; i++) { var qx = x + 40 + i * 95, an = (Math.floor(t * 8) - i) % 4 === 0; c.beginPath(); c.moveTo(qx, y - 4); c.lineTo(qx + 38, y + 18); c.lineTo(qx, y + 40); c.lineWidth = 19; c.strokeStyle = L; c.stroke(); c.lineWidth = 11; c.strokeStyle = an ? '#fff3b0' : '#ffb703'; c.stroke(); } break;
        case 'fontaene': M.ellipse(c, x + 80, y + 12, 74, 17, '#4cc9f0', 6); if (h.ab && h.t - h.ab < 1.7) { var ho = Math.max(30, y - d.y); c.fillStyle = 'rgba(120,215,255,.75)'; c.beginPath(); c.moveTo(x + 34, y + 12); c.lineTo(x + 50, y - ho); c.lineTo(x + 50 + Math.min(170, d.x - x), y - ho); c.lineTo(x + 126, y + 12); c.fill(); } else { for (i = 0; i < 3; i++) { M.kreis(c, x + 55 + i * 25, y - 10 - abs(sin(t * 4 + i)) * 40, 9, '#a5e3ff', 4); } } break;
        case 'tier': var g = h.weg ? Math.min(1, h.weg / 0.8) : 0; if (g < 1) { tierGanz(c, h.art, x + g * 150, y + 16 - g * 40, 1.35 - g * 0.3, t, g > 0 ? sin(g * Math.PI) * 230 : h.wart ? abs(sin(t * 5)) * 14 : 0); if (h.wart && !h.weg) { M.kreis(c, x + 70, y - 215, 44, '#ffffff', 6); M.icon(c, 'hupe', x + 68, y - 215, 38 + 4 * sin(t * 6), '#e63946'); } } break;
        }
    }

    // ====================== scene ======================
    AF.bauWelten = WELTEN;
    AF.spiel('baukasten', {
        name: 'Bau dir ein Auto!',
        start: function (s) {
            s.f = heil(AF.lies('bau-fahrzeug', ANFANG)); s.fx = AF.fx.neu(); s.phase = 'bau'; s.a = {}; s.lauf = {}; s.neu = {}; s.hupt = 0; s.radw = 0; s.wipp = { x: 0, v: 0 }; s.hub = { y: -300, v: 0 };
            s.arm = { x: s.w / 2, y: -260, bleib: 0, wo: { x: 0, y: 0 } }; s.besucht = {}; s.gebaut = 0; s.selbst = 0; s.ruhe = 0; s.roll = s.rollZiel = 0; s.welten = {}; s.druck = -1; s.pos = { x: s.w / 2, y: 632, s: SB, w: 0 };
            masse(s); hintergrund(s); fachAuf(s, 'rumpf', true); sag('Bau dir ein Auto! Ganz wie du willst!'); AF.nutzung.aktiv('baukasten', 'werkstatt');
        },
        groesse: function (s) { masse(s); hintergrund(s); s.regal = null; s.welten = {}; fachAuf(s, s.fach, true); },
        ende: function (s) { tricksAus(s); if (s.d && s.d.motor) { s.d.motor.stop(); } },
        schritt: function (s, dt) {
            s.wipp.v += (-s.wipp.x * 120 - s.wipp.v * 7) * dt; s.wipp.x = AF.klemm(s.wipp.x + s.wipp.v * dt, -0.12, 0.12);
            if (s.tor) { s.tor.t += dt; if (s.tor.dann && s.tor.t > 0.55) { var fn = s.tor.dann; s.tor.dann = null; fn(); } if (s.tor.t > 1.2) { s.tor = null; } }
            if (s.phase === 'bau') { schrittBau(s, dt); } else { schrittFahrt(s, dt); }
            if (s.phase === 'fahrt') { s.pos = { x: s.d.x, y: s.d.y, s: SK, w: s.d.w }; }
            tricksSchritt(s, dt); s.fx.schritt(dt);
        },
        male: function (s, c) {
            if (s.phase === 'bau') { maleBau(s, c); } else { maleFahrt(s, c); }
            if (s.tor) {                      // roller door between workshop and ride
                var u = s.tor.t < 0.5 ? AF.ease.raus(s.tor.t / 0.5) : s.tor.t < 0.65 ? 1 : 1 - AF.ease.rein(AF.klemm((s.tor.t - 0.65) / 0.5, 0, 1)), h = 1010 * u, i;
                c.fillStyle = '#f4a300'; c.fillRect(0, 0, s.w, h); c.lineWidth = 6; c.strokeStyle = 'rgba(43,45,66,.35)'; for (i = h % 62; i < h; i += 62) { c.beginPath(); c.moveTo(0, i); c.lineTo(s.w, i); c.stroke(); }
                c.save(); c.beginPath(); c.rect(0, h - 70, s.w, 62); c.clip(); c.fillStyle = L; c.fillRect(0, h - 70, s.w, 62); c.fillStyle = '#ffd23f'; for (i = -60; i < s.w; i += 90) { c.beginPath(); c.moveTo(i, h - 8); c.lineTo(i + 45, h - 8); c.lineTo(i + 105, h - 70); c.lineTo(i + 60, h - 70); c.fill(); } c.restore();
                c.save(); c.translate(s.w / 2, h - 440); M.kreis(c, 0, 0, 130, '#ffffff', 8); c.rotate(s.t * 3); var ra = B.teil('raeder', s.f.raeder).zeichne ? s.f.raeder : 'monster', rr = B.teil('raeder', ra).r; c.scale(98 / rr, 98 / rr); c.translate(0, rr); B.rad(c, ra, { t: s.t, rad: 0, v: 0 }); c.restore();
            }
        },
        runter: function (s, p) {
            if (s.phase === 'bau') { runterBau(s, p); return; }
            s.ruhe = 0; if (s.tor) { return; }
            var i, k = knoepfe(s);
            if (AF.abst(p.x, p.y, s.w - 78, 78) < 74) { heimfahrt(s); return; }
            for (i = 0; i < k.length; i++) { if (AF.abst(p.x, p.y, k[i].x, k[i].y) < k[i].r + 16) { if (k[i].id === 'alles') { alles(s); sag('Alles auf einmal!'); } else { trick(s, k[i].id); } return; } }
            if (s.d.halt) { tierWeg(s, s.d.halt); }
            spring(s, -860); s.fx.spritz('stern', p.x + s.d.kam, p.y - s.d.kamy, 5, { vx: s.d.v, streu: 200 });
        },
        zieh: function (s, p) {
            if (s.phase !== 'bau' || !s.schieb || s.schieb.id !== p.id) { return; }
            s.schieb.weg = Math.max(s.schieb.weg, abs(p.x - s.schieb.x)); if (s.schieb.weg > 34) { s.druck = -1; s.rollZiel = AF.klemm(s.schieb.r - (p.x - s.schieb.x), 0, maxRoll(s)); }
        },
        hoch: function (s, p) {
            if (s.phase !== 'bau' || !s.schieb || s.schieb.id !== p.id) { return; }
            var q = s.schieb, i = s.druck; s.schieb = null; s.druck = -1;
            if (q.weg <= 34 && i >= 0 && !s.raus && !s.tor && !s.wurf && !s.regal) { nimm(s, s.fach, B.TEILE[s.fach][i].id, karteMitte(s, i)); return; }
            s.rollZiel = AF.klemm(Math.round((s.rollZiel + (p.x < q.x ? 1 : -1) * s.L.kb * 0.35) / s.L.kb) * s.L.kb, 0, maxRoll(s));
        },
        demo: function (s, name) {
            s.f = heil(VORLAGEN[AF.param('auto') ? +AF.param('auto') : 1]);
            if (name === 'garage') { garageAuf(s); return; }
            if (B.TEILE[name]) { fachAuf(s, name, true); return; }
            if (name === 'bau') { fachAuf(s, 'aufbau', true); return; }
            var nr = WELTEN.map(function (q) { return q.id; }).indexOf(name); fahrtStart(s, nr >= 0 ? nr : 0);
            if (HIND[name]) { s.d.hind = []; s.d.sterne = []; s.d.zeug = []; hinzu(s, name, 1100); s.d.naechst = 3200; }
            if (name === 'alles') { alles(s); }
        },
        kachel: {
            platz: 6, farbe: '#9b5de5',
            male: function (c, w, h, t) {
                // the vehicle on the tile gets a new part every 1.3 s
                var K = this._k || (this._k = { f: heil(VORLAGEN[1]), n: 0, neu: {}, ab: 0 }), n = Math.floor(t / 1.3), fach;
                if (n !== K.n) { K.n = n; fach = ['rumpf', 'aufbau', 'raeder', 'farbe', 'kabine', 'dach', 'muster', 'front', 'fahrer', 'antrieb'][n % 10]; K.f[fach] = AF.wahl(B.TEILE[fach]).id; K.neu = {}; K.neu[fach] = 0; K.ab = t; }
                Object.keys(K.neu).forEach(function (k) { K.neu[k] = t - K.ab; });
                c.fillStyle = '#ffd99a'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,90,20,.16)'; c.lineWidth = 3; for (var y = 40; y < h; y += 44) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
                c.fillStyle = '#a5aebb'; c.fillRect(0, h * 0.78, w, h); M.linie(c, 0, h * 0.78, w, h * 0.78, L, 5);
                c.save(); c.translate(w - 46, 46); c.rotate(t * 0.8); B.rad(c, 'zahnrad', { t: t, rad: 0, v: 0 }); c.restore();
                M.ellipse(c, w / 2, h * 0.88, w * 0.42, 17, '#ffd23f', 5);
                var sk = Math.min(w / 640, h / 560); B.male(c, K.f, w * 0.49, h * 0.88 - abs(sin(t * 3)) * 4, sk, { t: t, v: 0.3, rad: t * 2, a: {}, neu: K.neu });
            }
        }
    });
})();
