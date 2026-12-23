/* AutoFUN - waschanlage.js: tile 3 "Waschanlage & Werkstatt".
   A very dirty vehicle drives in. Ten big tools along the bottom, each with its own touch feel:
   Schlauch (water loosens the mud), Schwamm (foam), Bürste (scrub), Dusche (rinse the foam), Föhn (dry),
   Glanz (polish) - then the workshop: Räder (put the missing wheel on), Farbe (spray-paint), Sticker, Flagge (drive out).
   The next tool pulses, any tool works any time, nothing fails.

   Layers: the vehicle is drawn live; dirt, film, foam, water drops, polish and paint are offscreen canvases in the
   vehicle's own pixel grid (Q px per world unit), clipped to its silhouette (AF.fz.bild). Coverage is measured on a
   64 px wide copy every 0.25 s.

   Paint lands on the paintwork only: a body mask per vehicle (drawn with two key colours, the changed pixels) plus the
   fixed-colour body parts of FESTFARBEN (white ambulance / police, yellow tipper body ...), which get coloured masks.
   The helicopter flies in, loses a rotor blade on landing and gets a new one in the workshop (instead of a wheel).

   Vehicle order: &typ=<vehicle> (first one) or &folge=kranken,hubschrauber,... (in this order, used by the test).
   Demo switches (index.html?spiel=waschanlage&demo=<name>[&typ=<vehicle>]):
     dreckig   vehicle standing, all dirty           schaum   foam half done, sponge in the hand
     nass      rinsed, dripping, dryer in the hand   trocken  dry, polishing with sparkles
     werkstatt workshop look, lift up                reifen   workshop, a new wheel rolling in
     lack      workshop, spray painting halfway      sticker  painted, stickers on, sticker tray open
     fertig    driving out with the celebration */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal;
    var TAU = Math.PI * 2;
    var Q = 0.7;                 // layer pixels per world unit
    var BODEN = 790;             // floor line = ground of the vehicle
    var REST = 0.28, VOLL = 0.5;  // a step counts as done with this much dirt left / this much covered: the rest sparkles away
    var LIFT = -58;              // lift height in the workshop

    var STUFEN = [
        { id: 'schlauch', farbe: '#4cc9f0', sag: 'Schlauch!', weiter: 'Super! Jetzt einseifen!' },
        { id: 'schwamm', farbe: '#ffd23f', sag: 'Schwamm!', weiter: 'Schön schaumig! Jetzt schrubben!' },
        { id: 'buerste', farbe: '#f15bb5', sag: 'Bürste!', weiter: 'Und jetzt abduschen!' },
        { id: 'dusche', farbe: '#48cae4', sag: 'Dusche!', weiter: 'Klitschnass! Föhn ihn trocken!' },
        { id: 'foehn', farbe: '#b388eb', sag: 'Föhn!', weiter: 'Jetzt noch polieren!' },
        { id: 'glanz', farbe: '#ffb703', sag: 'Polieren!', weiter: 'Wie das glänzt! Ab in die Werkstatt!' },
        { id: 'reifen', farbe: '#adb5bd', sag: 'Räder!', weiter: 'Welche Farbe soll er haben?' },
        { id: 'lack', farbe: '#ff6b6b', sag: 'Farbe!', weiter: 'Jetzt Sticker drauf!' },
        { id: 'sticker', farbe: '#2ec4b6', sag: 'Sticker!', weiter: 'Fertig? Tipp auf die Flagge!' },
        { id: 'fahne', farbe: '#80ed99', sag: 'Fertig!', weiter: '' }
    ];
    var HINWEIS = ['Nimm den Schlauch!', 'Nimm den Schwamm!', 'Nimm die Bürste!', 'Nimm die Dusche!', 'Nimm den Föhn!',
        'Jetzt polieren!', 'Tipp auf das Loch!', 'Nimm eine Farbe!', 'Klebe Sticker drauf!', 'Tipp auf die Flagge!'];
    var FARBEN = [['#e63946', 'Rot'], ['#1d4ed8', 'Blau'], ['#ffd23f', 'Gelb'], ['#43aa8b', 'Grün'],
        ['#f77f00', 'Orange'], ['#9b5de5', 'Lila'], ['#f15bb5', 'Rosa'], ['#4cc9f0', 'Hellblau']];
    var STICKER = ['stern', 'herz', 'flamme', 'blitz', 'sonne', 'streifen', 'blume', 'eins'];
    var WERKZEUG_WASCH = 6;      // tools 0..5 belong to the wash bay, 6..9 to the workshop

    // vehicles that can come in (every kind with wheels or a rotor)
    var KUNDEN = [
        { typ: 'feuerwehr' }, { typ: 'polizei' }, { typ: 'bagger' }, { typ: 'kipper' }, { typ: 'traktor' },
        { typ: 'muell' }, { typ: 'betonmischer' }, { typ: 'auto', form: 0 }, { typ: 'auto', form: 1 }, { typ: 'auto', form: 2 },
        { typ: 'bus' }, { typ: 'abschlepp' }, { typ: 'radlader' }, { typ: 'leiter' }, { typ: 'kranken' },
        { typ: 'hubschrauber', art: 'polizei' }, { typ: 'hubschrauber', art: 'rettung' }
    ];
    // wheels in vehicle units (x, y, r, rim colour) - matches fahrzeuge.js
    var RAEDER = {
        feuerwehr: [[160, -40, 40], [-135, -40, 40], [-45, -40, 40]], leiter: [[180, -40, 40], [-150, -40, 40], [-60, -40, 40]],
        polizei: [[108, -32, 32], [-108, -32, 32]], bagger: [[-122, -37, 28, '#8d99ae'], [122, -37, 28, '#8d99ae']],
        kipper: [[175, -38, 38], [-95, -38, 38], [-170, -38, 38]], abschlepp: [[165, -38, 38], [-140, -38, 38]],
        radlader: [[120, -56, 56, '#ffd166'], [-120, -56, 56, '#ffd166']], betonmischer: [[180, -38, 38], [-110, -38, 38], [-180, -38, 38]],
        muell: [[180, -38, 38], [-130, -38, 38]], bus: [[180, -36, 36], [-170, -36, 36]], kranken: [[140, -34, 34], [-125, -34, 34]],
        traktor: [[-60, -74, 74, '#ffd166'], [110, -42, 42, '#ffd166']]
    };
    function raeder(f) {
        if (f.typ === 'auto') { var a = f.z.form === 2 ? 110 : 100; return [[a, -30, 30], [-a, -30, 30]]; }
        return RAEDER[f.typ] || [];
    }
    // body parts in fixed colours that the spray can paints too (the rest of the body follows z.farbe):
    // 'voll' = takes the chosen colour, 'hell' = a light shade of it (white parts of two-tone vehicles)
    var FESTFARBEN = {
        kranken: [['#ffffff', 'voll']], polizei: [['#f1f5f9', 'hell']], hubschrauber: [['#f1f5f9', 'hell'], ['#ffffff', 'hell']],
        kipper: [['#ffc300', 'voll']], bagger: [['#ffc300', 'voll']]
    };
    var ROTOR = { x: 10, y: -176, r: 34 };     // helicopter: missing rotor blade instead of a wheel
    var BLAULICHT = { feuerwehr: 'feuerwehr', leiter: 'feuerwehr', polizei: 'polizei', kranken: 'kranken', hubschrauber: 'polizei' };
    var HUPE = { auto: 'auto', bus: 'bus', traktor: 'bagger', bagger: 'bagger', radlader: 'bagger' };
    var MOTOR = { auto: 'auto', bus: 'bus', traktor: 'traktor', bagger: 'bagger', radlader: 'bagger', polizei: 'auto' };

    // ---------------------------------------------------------------- layers
    function leinwand(w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
    function ctx(cv) { return cv.getContext('2d'); }

    function neuesFz(s, wunsch) {
        var d = wunsch || AF.wahl(KUNDEN.filter(function (k) { return !s.fz || k.typ !== s.fz.typ; }));
        var z = { fahrer: true, korb: true, rotor: 0 };
        if (d.form != null) { z.form = d.form; }
        if (d.art) { z.art = d.art; }
        if (d.typ === 'auto') { z.farbe = AF.wahl(AF.fz.AUTOFARBEN); }
        var m = AF.fz.mass[d.typ];
        var V = Math.min((s.w - 380) / (m.r - m.l), 450 / -m.o, 1.75);
        var maskZ = { fahrer: true, korb: true, form: z.form, art: z.art, rotor: 0 };
        var b = AF.fz.bild(d.typ, V * Q, maskZ, 6);
        var W = b.canvas.width, H = b.canvas.height;
        var f = { typ: d.typ, z: z, m: m, V: V, maske: b.canvas, gx: b.x, gy: b.y, W: W, H: H, X: 0, Y: BODEN, maskZ: maskZ };
        // alpha of the silhouette for hit tests
        f.alpha = new Uint8Array(W * H);
        var daten = ctx(b.canvas).getImageData(0, 0, W, H).data, i;
        for (i = 0; i < W * H; i++) { f.alpha[i] = daten[i * 4 + 3]; }
        // small copy for coverage
        var kw = 64, kh = Math.max(8, Math.round(64 * H / W));
        var kc = leinwand(kw, kh), kx = kc.getContext('2d', { willReadFrequently: true });
        kx.drawImage(b.canvas, 0, 0, kw, kh);
        var kd = kx.getImageData(0, 0, kw, kh).data, km = new Uint8Array(kw * kh), kn = 0;
        for (i = 0; i < kw * kh; i++) { if (kd[i * 4 + 3] > 100) { km[i] = 1; kn++; } }
        f.klein = { cv: kc, c: kx, w: kw, h: kh, maske: km, anzahl: Math.max(1, kn) };
        // layers
        ['dick', 'fein', 'schaum', 'nass', 'glanz', 'lack', 'tmp'].forEach(function (n) { f[n] = leinwand(W, H); });
        f.leer = { dick: false, fein: false, schaum: true, nass: true, glanz: true, lack: true };
        f.schmutzig = {};             // layers that need clipping to the silhouette
        lackMasken(f);
        maleDreck(f);
        if (f.typ === 'hubschrauber') {   // no dirt on the rotor blades (one falls off on landing)
            var rb = f.gy + (ROTOR.y + 16) * V * Q;
            ctx(f.dick).clearRect(0, 0, W, rb); ctx(f.fein).clearRect(0, 0, W, rb);
        }
        f.dickStart = Math.max(0.05, anteil(f, f.dick));
        f.feinStart = Math.max(0.05, anteil(f, f.fein));
        f.schaumSpitze = 0; f.nassSpitze = 0;
        f.wert = { dick: 1, fein: 1, schaum: 0, nass: 0, glanz: 0, lack: 0 };
        // missing wheels (1 or 2)
        var r = raeder(f), n = r.length > 2 && Math.random() < 0.5 ? 2 : 1, wahl = AF.mische(r.map(function (x, j) { return j; })).slice(0, n);
        f.loecher = wahl.map(function (j) { return { x: r[j][0], y: r[j][1], r: r[j][2], felge: r[j][3], fertig: false, anim: -1, rolle: f.typ === 'bagger' }; });
        if (f.typ === 'hubschrauber') { f.loecher = [{ x: ROTOR.x, y: ROTOR.y, r: ROTOR.r, fertig: false, anim: -1, rotor: true }]; }
        // a missing wheel is a real gap: no dirt, foam or paint floats there
        f.loecher.forEach(function (l) {
            if (l.rotor || l.rolle) { return; }
            [f.maske, f.dick, f.fein].forEach(function (cv) {
                var c = ctx(cv); c.save(); c.globalCompositeOperation = 'destination-out';
                c.beginPath(); c.arc(f.gx + l.x * V * Q, f.gy + l.y * V * Q, l.r * V * Q * 1.05, 0, TAU); c.fill(); c.restore();
            });
        });
        f.lackFarbe = null; f.festLack = null;
        // funny things stuck on it
        f.extras = [];
        for (i = 0; i < 4; i++) { var pt = zufallsPunkt(f, 0.15, 0.85); if (pt) { f.extras.push({ art: 'blatt', x: pt.x, y: pt.y, dreh: AF.zz(0, TAU), farbe: AF.wahl(['#6cc551', '#f4a261', '#e9c46a', '#e76f51']) }); } }
        var dach = dachPunkt(f, AF.zz(0.25, 0.6), f.typ === 'hubschrauber' ? Math.ceil(f.gy + (ROTOR.y + 14) * V * Q) : 0);
        if (dach) { f.extras.push({ art: s.lustig % 2 ? 'nest' : 'socke', x: dach.x, y: dach.y, dreh: s.lustig % 2 ? 0 : AF.zz(-0.4, 0.4) }); }
        s.lustig = (s.lustig || 0) + 1;
        f.sticker = [];
        s.fz = f;
        if (AF.nutzung) { AF.nutzung.aktiv('waesche', f.typ, AF.fz.NAME[f.typ] || f.typ); }
        s.fertig = STUFEN.map(function () { return false; });
        s.ort = 'wasch'; s.werkzeug = -1; s.glaenzt = false; s.lackWisch = 0; s.lackFill = null;
        s.letzteStufe = -1;
        return f;
    }
    // paintable body: drawn once with two key colours, the pixels that change are the paintwork (no glass, no tyres,
    // no outline); plus the fixed-colour body parts of FESTFARBEN. Built at twice the layer resolution (Q2).
    var Q2 = Q * 2;
    function lackMasken(f) {
        function bildMit(farbe) { var z = {}; for (var k in f.maskZ) { z[k] = f.maskZ[k]; } z.farbe = farbe; return AF.fz.bild(f.typ, f.V * Q2, z, 12); }
        var a = bildMit('#ff00ff'), b = bildMit('#00ff00');
        var W2 = a.canvas.width, H2 = a.canvas.height;
        var da = ctx(a.canvas).getImageData(0, 0, W2, H2).data, db = ctx(b.canvas).getImageData(0, 0, W2, H2).data;
        var fest = (FESTFARBEN[f.typ] || []).map(function (e) { var h = e[0].replace('#', ''); return { r: parseInt(h.substr(0, 2), 16), g: parseInt(h.substr(2, 2), 16), b: parseInt(h.substr(4, 2), 16), art: e[1] }; });
        var koerper = leinwand(W2, H2), voll = leinwand(W2, H2), hell = leinwand(W2, H2);
        var ik = ctx(koerper).createImageData(W2, H2), iv = ctx(voll).createImageData(W2, H2), ih = ctx(hell).createImageData(W2, H2);
        var nDiff = 0, nFest = 0, i, j;
        for (i = 0; i < W2 * H2; i++) {
            var o = i * 4;
            if (da[o + 3] < 200) { continue; }
            var diff = Math.abs(da[o] - db[o]) + Math.abs(da[o + 1] - db[o + 1]) + Math.abs(da[o + 2] - db[o + 2]);
            var ziel = null;
            if (diff > 60) { ziel = ik; nDiff++; }
            else {
                for (j = 0; j < fest.length; j++) {
                    var e = fest[j];
                    if (Math.abs(da[o] - e.r) + Math.abs(da[o + 1] - e.g) + Math.abs(da[o + 2] - e.b) < 14) { ziel = e.art === 'voll' ? iv : ih; nFest++; break; }
                }
            }
            if (ziel) {
                ziel.data[o] = ziel.data[o + 1] = ziel.data[o + 2] = 255; ziel.data[o + 3] = 255;
                if (ziel !== ik) { ik.data[o] = ik.data[o + 1] = ik.data[o + 2] = 255; ik.data[o + 3] = 255; }
            }
        }
        ctx(koerper).putImageData(ik, 0, 0); ctx(voll).putImageData(iv, 0, 0); ctx(hell).putImageData(ih, 0, 0);
        f.hatFarbe = nDiff > 200;            // z.farbe changes something visible
        f.festVoll = voll; f.festHell = hell; f.hatFest = nFest > 200; f.W2 = W2; f.H2 = H2;
        // the same body mask at layer resolution (clip for the spray layer, sticker test, coverage)
        f.koerper = leinwand(f.W, f.H);
        ctx(f.koerper).drawImage(koerper, 0, 0, W2 / 2, H2 / 2);
        var kd = ctx(f.koerper).getImageData(0, 0, f.W, f.H).data;
        f.koerperAlpha = new Uint8Array(f.W * f.H);
        for (i = 0; i < f.W * f.H; i++) { f.koerperAlpha[i] = kd[i * 4 + 3]; }
        var kw = 64, kh = Math.max(8, Math.round(64 * f.H / f.W)), kc = leinwand(kw, kh), kx = kc.getContext('2d', { willReadFrequently: true });
        kx.drawImage(f.koerper, 0, 0, kw, kh);
        var sd = kx.getImageData(0, 0, kw, kh).data, km = new Uint8Array(kw * kh), kn = 0;
        for (i = 0; i < kw * kh; i++) { if (sd[i * 4 + 3] > 100) { km[i] = 1; kn++; } }
        f.kleinKoerper = { cv: kc, c: kx, w: kw, h: kh, maske: km, anzahl: Math.max(1, kn) };
    }
    // a mask filled with a colour (for the fixed-colour parts after painting)
    function eingefaerbt(maske, farbe) {
        var cv = leinwand(maske.width, maske.height), c = ctx(cv);
        c.drawImage(maske, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = farbe; c.fillRect(0, 0, cv.width, cv.height);
        return cv;
    }
    // world <-> layer pixels; yB = ground line of the vehicle right now (lift, bounce, flight)
    function yB(s) { return s.fz.Y + s.lift + s.wipp + s.flug; }
    function lx(s, wx) { return s.fz.gx + (wx - s.fz.X) * Q; }
    function ly(s, wy) { return s.fz.gy + (wy - yB(s)) * Q; }
    function aufFz(s, wx, wy) {
        var f = s.fz; if (!f) { return false; }
        var x = Math.round(lx(s, wx)), y = Math.round(ly(s, wy));
        if (x < 0 || y < 0 || x >= f.W || y >= f.H) { return false; }
        return f.alpha[y * f.W + x] > 60;
    }
    function aufKoerper(s, wx, wy) {
        var f = s.fz; if (!f) { return false; }
        var x = Math.round(lx(s, wx)), y = Math.round(ly(s, wy));
        if (x < 0 || y < 0 || x >= f.W || y >= f.H) { return false; }
        return f.koerperAlpha[y * f.W + x] > 60;
    }
    // a sticker sticks on the paintwork and stays inside the outline (centre on the body, its edge on the vehicle)
    function stickerPasst(s, wx, wy) {
        if (!aufKoerper(s, wx, wy)) { return false; }
        var r = 22;
        return aufFz(s, wx - r, wy) && aufFz(s, wx + r, wy) && aufFz(s, wx, wy - r) && aufFz(s, wx, wy + r);
    }
    function koerperPunkt(f) {
        for (var k = 0; k < 200; k++) {
            var x = Math.floor(Math.random() * f.W), y = Math.floor(f.H * AF.zz(0.15, 0.85));
            if (f.koerperAlpha[y * f.W + x] > 200) { return { x: (x - f.gx) / (f.V * Q), y: (y - f.gy) / (f.V * Q), px: x, py: y }; }
        }
        return zufallsPunkt(f, 0.25, 0.7);
    }
    // random point on the silhouette, in vehicle units; yA..yB = band of the height (0 top .. 1 bottom)
    function zufallsPunkt(f, yA, yB) {
        for (var k = 0; k < 80; k++) {
            var x = Math.floor(Math.random() * f.W), y = Math.floor(f.H * AF.zz(yA, yB));
            if (f.alpha[y * f.W + x] > 200) { return { x: (x - f.gx) / (f.V * Q), y: (y - f.gy) / (f.V * Q), px: x, py: y }; }
        }
        return null;
    }
    function dachPunkt(f, anteilX, abY) {
        var x = Math.floor(f.W * anteilX), y;
        for (y = abY || 0; y < f.H; y++) { if (f.alpha[y * f.W + x] > 200) { return { x: (x - f.gx) / (f.V * Q), y: (y - f.gy) / (f.V * Q) + 4 / f.V }; } }
        return null;
    }
    function clipMaske(f, cv) {
        var c = ctx(cv); c.save(); c.globalCompositeOperation = 'destination-in'; c.drawImage(cv === f.lack ? f.koerper : f.maske, 0, 0); c.restore();
    }
    function maleDreck(f) {
        var c = ctx(f.dick), W = f.W, H = f.H, basis = W / 20, i, k;
        var braun = ['#7a4a22', '#8d5524', '#6b4423', '#9c6b3c', '#5e3b1c'];
        for (i = 0; i < 46; i++) {
            var p = zufallsPunkt(f, 0.02, 0.98); if (!p) { continue; }
            c.fillStyle = AF.wahl(braun);
            var rr = basis * AF.zz(0.5, 1.25);
            for (k = 0; k < 5; k++) { c.beginPath(); c.arc(p.px + AF.zz(-1, 1) * rr * 0.8, p.py + AF.zz(-1, 1) * rr * 0.6, rr * AF.zz(0.35, 0.75), 0, TAU); c.fill(); }
            if (Math.random() < 0.4) { c.fillRect(p.px - rr * 0.12, p.py, rr * 0.24, rr * AF.zz(1, 2.4)); c.beginPath(); c.arc(p.px, p.py + rr * 2, rr * 0.2, 0, TAU); c.fill(); }
        }
        for (i = 0; i < 90; i++) {                  // splashes near the wheels
            var q = zufallsPunkt(f, 0.55, 1); if (!q) { continue; }
            c.fillStyle = AF.wahl(braun); c.beginPath(); c.arc(q.px, q.py, basis * AF.zz(0.12, 0.42), 0, TAU); c.fill();
        }
        clipMaske(f, f.dick);
        var g = ctx(f.fein);
        g.fillStyle = 'rgba(120,86,50,.5)'; g.fillRect(0, 0, W, H);
        g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = basis * 0.25;
        for (i = 0; i < 14; i++) { var y = AF.zz(0, H); g.beginPath(); g.moveTo(AF.zz(0, W * 0.3), y); g.quadraticCurveTo(W / 2, y + AF.zz(-30, 30), AF.zz(W * 0.7, W), y + AF.zz(-20, 20)); g.stroke(); }
        clipMaske(f, f.fein);
    }
    function anteil(f, cv) {
        var k = cv === f.lack ? f.kleinKoerper : f.klein; k.c.clearRect(0, 0, k.w, k.h); k.c.drawImage(cv, 0, 0, k.w, k.h);
        var d = k.c.getImageData(0, 0, k.w, k.h).data, n = 0;
        for (var i = 0; i < k.maske.length; i++) { if (k.maske[i] && d[i * 4 + 3] > 40) { n++; } }
        return n / k.anzahl;
    }
    // soft eraser stamp
    function radier(cv, x, y, r, staerke) {
        var c = ctx(cv); c.save(); c.globalCompositeOperation = 'destination-out';
        var g = c.createRadialGradient(x, y, r * 0.2, x, y, r);
        g.addColorStop(0, 'rgba(0,0,0,' + staerke + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
    }
    function schaumStempel(cv, x, y, r) {
        var c = ctx(cv), k;
        for (k = 0; k < 5; k++) {
            var ox = x + AF.zz(-1, 1) * r * 0.6, oy = y + AF.zz(-1, 1) * r * 0.6, rr = r * AF.zz(0.35, 0.62);
            c.fillStyle = Math.random() < 0.7 ? '#ffffff' : '#eaf6ff'; c.beginPath(); c.arc(ox, oy, rr, 0, TAU); c.fill();
            c.strokeStyle = 'rgba(140,185,220,.55)'; c.lineWidth = 1.5;
            c.beginPath(); c.arc(ox + AF.zz(-0.5, 0.5) * rr, oy + AF.zz(-0.5, 0.5) * rr, rr * AF.zz(0.15, 0.3), 0, TAU); c.stroke();
        }
    }
    function tropfenStempel(cv, x, y, gr) {
        var c = ctx(cv);
        c.fillStyle = 'rgba(200,236,255,.92)'; c.strokeStyle = 'rgba(50,130,200,.7)'; c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(x, y, gr * 0.7, gr, 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(x - gr * 0.25, y - gr * 0.35, gr * 0.25, 0, TAU); c.fill();
    }
    function farbStempel(cv, x, y, r, farbe) {
        var c = ctx(cv), k;
        c.fillStyle = farbe; c.beginPath(); c.arc(x, y, r * 0.8, 0, TAU); c.fill();
        for (k = 0; k < 10; k++) { var a = Math.random() * TAU, d = r * AF.zz(0.75, 1.1); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * AF.zz(0.05, 0.14), 0, TAU); c.fill(); }
    }
    function nassVoll(f) {
        for (var i = 0; i < 230; i++) { var p = zufallsPunkt(f, 0, 1); if (p) { tropfenStempel(f.nass, p.px, p.py, AF.zz(3, 7)); } }
        clipMaske(f, f.nass); f.leer.nass = false;
    }
    function schaumVoll(f) {
        for (var i = 0; i < 70; i++) { var p = zufallsPunkt(f, 0, 1); if (p) { schaumStempel(f.schaum, p.px, p.py, f.W / 14); } }
        clipMaske(f, f.schaum); f.leer.schaum = false;
    }
    function leeren(f, n) { ctx(f[n]).clearRect(0, 0, f.W, f.H); f.leer[n] = true; }

    // ---------------------------------------------------------------- layout
    function layout(s) {
        var anzahl = STUFEN.length, abst = Math.min(134, (s.w - 70) / anzahl), r = Math.min(56, abst * 0.43);
        s.knoepfe = STUFEN.map(function (st, i) { return { x: s.w / 2 + (i - (anzahl - 1) / 2) * abst, y: 924, r: r, i: i }; });
        s.palette = [];
        for (var i = 0; i < 8; i++) { s.palette.push({ x: s.w - 76, y: 190 + i * 82, r: 37 }); }
        s.cx = (140 + s.w - 150) / 2;
        s.hg = { wasch: hintergrund(s, 'wasch'), werk: hintergrund(s, 'werk') };
    }
    function zielX(s) { var f = s.fz; return s.cx - (f.m.l + f.m.r) / 2 * f.V; }

    // pre-rendered backgrounds (static parts only)
    function hintergrund(s, art) {
        var k = Math.max(0.5, AF.leinwand() ? AF.leinwand().width / s.w : 1);
        var cv = leinwand(Math.ceil(s.w * k), Math.ceil(AF.H * k)), c = ctx(cv);
        c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round';
        var w = s.w, x, y;
        if (art === 'wasch') {
            var g = c.createLinearGradient(0, 0, 0, BODEN);
            g.addColorStop(0, '#9be7ff'); g.addColorStop(1, '#d8f6ff');
            c.fillStyle = g; c.fillRect(0, 0, w, BODEN);
            c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3;
            for (x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, BODEN); c.stroke(); }
            for (y = 0; y < BODEN; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
            // a band of darker tiles
            c.fillStyle = 'rgba(76,201,240,.35)'; c.fillRect(0, 560, w, 64);
            // gantry
            M.box(c, 150, 168, w - 300, 34, 14, '#ff6b6b');
            for (x = 190; x < w - 180; x += 110) { M.box(c, x, 198, 26, 22, 6, '#adb5bd', 4); }
            M.box(c, 132, 160, 40, BODEN - 160, 14, '#ff6b6b'); M.box(c, w - 172, 160, 40, BODEN - 160, 14, '#ff6b6b');
            // sign: a car with bubbles
            M.box(c, w - 250, 26, 200, 116, 22, '#ffffff', 6);
            AF.fz.male(c, 'auto', w - 150, 122, 0.36, { farbe: '#4cc9f0', fahrer: false });
            [[w - 205, 64, 14], [w - 180, 46, 9], [w - 110, 52, 12], [w - 88, 74, 8], [w - 140, 40, 7]].forEach(function (b) {
                c.beginPath(); c.arc(b[0], b[1], b[2], 0, TAU); c.fillStyle = 'rgba(190,235,255,.8)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#4cc9f0'; c.stroke();
            });
        } else {
            c.fillStyle = '#f6e7cf'; c.fillRect(0, 0, w, BODEN);
            // bricks lower wall
            c.fillStyle = '#d8794a'; c.fillRect(0, 470, w, BODEN - 470);
            c.strokeStyle = '#b85c32'; c.lineWidth = 4;
            for (y = 470; y < BODEN; y += 40) {
                c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
                for (x = ((y / 40) % 2) * 45; x < w; x += 90) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 40); c.stroke(); }
            }
            // pegboard with tools
            M.box(c, 190, 190, 360, 230, 14, '#c89b6d', 6);
            c.fillStyle = '#9c7048';
            for (x = 215; x < 540; x += 30) { for (y = 212; y < 410; y += 30) { c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); } }
            maleSchluessel(c, 250, 300, 1); maleHammer(c, 340, 300); maleSchluessel(c, 430, 290, 0.8); maleSchraubendreher(c, 500, 300);
            // window
            M.box(c, w / 2 - 110, 150, 220, 170, 16, '#bde0fe', 6);
            M.sonne(c, w / 2 + 40, 210, 26, 0, false);
            M.wolke(c, w / 2 - 40, 250, 0.4, 1);
            M.linie(c, w / 2, 150, w / 2, 320, M.LINIE, 6); M.linie(c, w / 2 - 110, 235, w / 2 + 110, 235, M.LINIE, 6);
            // tyre stack and toolbox on the right
            [0, 1, 2].forEach(function (i) { M.ellipse(c, w - 250, BODEN - 30 - i * 44, 62, 24, '#343a40', 6); M.ellipse(c, w - 250, BODEN - 34 - i * 44, 30, 10, '#6c757d', 4); });
            M.box(c, w - 470, 150, 200, 110, 20, '#ffffff', 6);
            maleSchluessel(c, w - 370, 205, 1.2);
        }
        // floor
        c.fillStyle = art === 'wasch' ? '#a9b4c2' : '#9aa0a6'; c.fillRect(0, BODEN, w, AF.H - BODEN);
        c.fillStyle = art === 'wasch' ? '#94a1b1' : '#8a9096';
        for (x = 0; x < w; x += 120) { c.fillRect(x, BODEN, 4, 70); }
        c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(0, BODEN, w, 8);
        if (art === 'wasch') {
            M.box(c, s.cx - 90, BODEN + 18, 180, 26, 8, '#6c757d', 4);
            c.strokeStyle = '#495057'; c.lineWidth = 4;
            for (x = s.cx - 76; x < s.cx + 80; x += 20) { c.beginPath(); c.moveTo(x, BODEN + 22); c.lineTo(x, BODEN + 40); c.stroke(); }
            c.fillStyle = 'rgba(255,255,255,.35)';
            c.beginPath(); c.ellipse(s.cx - 300, BODEN + 40, 90, 12, 0, 0, TAU); c.fill();
            c.beginPath(); c.ellipse(s.cx + 330, BODEN + 34, 60, 9, 0, 0, TAU); c.fill();
        } else {
            for (x = s.cx - 420, y = 0; x < s.cx + 420; x += 44, y++) { c.fillStyle = y % 2 ? '#ffc300' : '#2b2d42'; c.beginPath(); c.moveTo(x, BODEN + 50); c.lineTo(x + 22, BODEN + 50); c.lineTo(x + 44, BODEN + 30); c.lineTo(x + 22, BODEN + 30); c.fill(); }
        }
        // tool tray
        M.box(c, 10, 852, w - 20, 160, 36, art === 'wasch' ? '#1d6fa5' : '#6d4c3d', 6);
        return cv;
    }
    function maleSchluessel(c, x, y, s) {
        c.save(); c.translate(x, y); c.rotate(-0.6); c.scale(s, s);
        M.box(c, -8, -10, 16, 90, 6, '#adb5bd', 4);
        // open jaw: a ring with a gap at the top
        c.beginPath(); c.arc(0, -22, 24, -Math.PI / 2 + 0.5, Math.PI * 1.5 - 0.5); c.lineTo(-8, -30); c.lineTo(8, -30); c.closePath();
        M.fuell(c, '#adb5bd', 4);
        c.restore();
    }
    function maleHammer(c, x, y) {
        c.save(); c.translate(x, y); c.rotate(0.3);
        M.box(c, -6, -40, 12, 100, 5, '#a0673a', 4); M.box(c, -30, -58, 60, 24, 6, '#6c757d', 4);
        c.restore();
    }
    function maleSchraubendreher(c, x, y) {
        c.save(); c.translate(x, y); c.rotate(-0.25);
        M.box(c, -10, -50, 20, 46, 8, '#e63946', 4); M.box(c, -3, -6, 6, 56, 2, '#adb5bd', 3);
        c.restore();
    }

    // ---------------------------------------------------------------- tool icons
    function icon(c, id, x, y, g) {
        c.save(); c.translate(x, y); c.scale(g / 40, g / 40);
        switch (id) {
        case 'schlauch':
            c.beginPath(); c.arc(-10, 8, 16, 0, TAU); c.lineWidth = 9; c.strokeStyle = M.LINIE; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#2a9d8f'; c.stroke();
            M.box(c, 2, -14, 26, 14, 4, '#ffd23f', 4);
            c.beginPath(); c.moveTo(30, -24); c.bezierCurveTo(40, -10, 40, 2, 30, 2); c.bezierCurveTo(20, 2, 20, -10, 30, -24); M.fuell(c, '#4cc9f0', 3); break;
        case 'schwamm':
            M.box(c, -26, -18, 52, 36, 10, '#ffd23f', 4);
            [[-12, -5, 4], [6, 4, 5], [14, -8, 3], [-4, 8, 3]].forEach(function (b) { M.kreis(c, b[0], b[1], b[2], '#e9b824', 0); });
            M.kreis(c, 20, -24, 9, 'rgba(255,255,255,.9)', 3); M.kreis(c, 30, -34, 5, 'rgba(255,255,255,.9)', 2.5); break;
        case 'buerste':
            M.box(c, -30, -4, 60, 18, 6, '#a0673a', 4);
            c.fillStyle = '#4361ee'; for (var i = -26; i <= 22; i += 8) { M.box(c, i, 12, 6, 18, 2, '#4361ee', 2); }
            M.box(c, -6, -26, 12, 24, 4, '#a0673a', 4); break;
        case 'dusche':
            M.box(c, -4, -34, 8, 20, 3, '#868e96', 3);
            c.beginPath(); c.moveTo(-26, -6); c.quadraticCurveTo(0, -26, 26, -6); c.closePath(); M.fuell(c, '#adb5bd', 4);
            c.strokeStyle = '#4cc9f0'; c.lineWidth = 5;
            [-16, -6, 4, 14].forEach(function (d) { c.beginPath(); c.moveTo(d, 2); c.lineTo(d - 3, 28); c.stroke(); }); break;
        case 'foehn':
            M.box(c, -28, -20, 40, 26, 12, '#f15bb5', 4); M.box(c, -18, 0, 14, 30, 6, '#f15bb5', 4);
            M.box(c, 10, -15, 12, 16, 4, '#868e96', 3);
            c.strokeStyle = '#4cc9f0'; c.lineWidth = 4;
            [-14, -7, 0].forEach(function (d) { c.beginPath(); c.moveTo(26, d); c.lineTo(38, d - 2); c.stroke(); }); break;
        case 'glanz':
            M.stern(c, -6, 4, 22, '#ffd23f', 4, 4, 0.35); M.stern(c, 20, -18, 11, '#fff3b0', 3, 4, 0.35); M.stern(c, 22, 20, 8, '#fff3b0', 2.5, 4, 0.35); break;
        case 'reifen':
            M.kreis(c, 0, 0, 30, '#2b2d42', 4); M.kreis(c, 0, 0, 17, '#d7dde4', 4); M.kreis(c, 0, 0, 6, '#8d99ae', 3); break;
        case 'lack':
            M.box(c, -18, -16, 30, 46, 8, '#e63946', 4); M.box(c, -10, -28, 14, 14, 4, '#868e96', 3);
            c.fillStyle = '#e63946'; [[16, -26], [24, -20], [20, -32], [30, -28], [28, -14]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3.5, 0, TAU); c.fill(); }); break;
        case 'sticker':
            M.stern(c, -2, 2, 28, '#ffd23f', 4); M.poly(c, [14, 14, 28, 6, 22, 26], '#ffffff', 3); break;
        case 'fahne':
            M.linie(c, -22, -30, -22, 32, M.LINIE, 6);
            c.save(); c.beginPath(); c.rect(-20, -30, 46, 32); c.clip();
            for (var a = 0; a < 4; a++) { for (var b = 0; b < 3; b++) { c.fillStyle = (a + b) % 2 ? '#2b2d42' : '#ffffff'; c.fillRect(-20 + a * 11.5, -30 + b * 10.7, 11.5, 10.7); } }
            c.restore(); c.strokeStyle = M.LINIE; c.lineWidth = 4; c.strokeRect(-20, -30, 46, 32); break;
        }
        c.restore();
    }
    function stickerMalen(c, art, x, y, g, dreh) {
        c.save(); c.translate(x, y); c.rotate(dreh || 0);
        switch (art) {
        case 'stern': M.stern(c, 0, 0, g, '#ffd23f', 4); break;
        case 'herz': M.herz(c, 0, 0, g * 0.85, '#f15bb5', 4); break;
        case 'flamme':
            c.beginPath(); c.moveTo(-g * 0.6, g * 0.6); c.quadraticCurveTo(-g * 0.9, -g * 0.2, -g * 0.1, -g); c.quadraticCurveTo(0, -g * 0.3, g * 0.3, -g * 0.5);
            c.quadraticCurveTo(g * 0.9, 0, g * 0.6, g * 0.6); c.closePath(); M.fuell(c, '#f77f00', 4);
            c.beginPath(); c.moveTo(-g * 0.3, g * 0.6); c.quadraticCurveTo(-g * 0.4, 0, 0, -g * 0.4); c.quadraticCurveTo(g * 0.5, 0, g * 0.3, g * 0.6); c.closePath(); M.fuell(c, '#ffd23f', 0); break;
        case 'blitz': M.poly(c, [g * 0.2, -g, -g * 0.55, g * 0.1, -g * 0.05, g * 0.1, -g * 0.25, g, g * 0.55, -g * 0.15, g * 0.05, -g * 0.15], '#ffe14d', 4); break;
        case 'sonne': M.sonne(c, 0, 0, g * 0.62, 0, true); break;
        case 'streifen': [-1, 0, 1].forEach(function (i) { M.box(c, -g * 1.1, i * g * 0.42 - g * 0.13, g * 2.2, g * 0.26, g * 0.12, ['#e63946', '#ffffff', '#1d4ed8'][i + 1], 3); }); break;
        case 'blume':
            for (var i = 0; i < 6; i++) { var a = i * TAU / 6; M.kreis(c, Math.cos(a) * g * 0.5, Math.sin(a) * g * 0.5, g * 0.38, '#ff8fab', 3); }
            M.kreis(c, 0, 0, g * 0.35, '#ffd23f', 3); break;
        case 'eins':
            M.kreis(c, 0, 0, g * 0.9, '#ffffff', 4); M.text(c, '1', 0, g * 0.06, g * 1.25, '#e63946'); break;
        }
        c.restore();
    }

    // ---------------------------------------------------------------- stages
    function naechste(s) { for (var i = 0; i < STUFEN.length; i++) { if (!s.fertig[i]) { return i; } } return STUFEN.length - 1; }
    function fzMitte(s) { var f = s.fz; return { x: f.X + (f.m.l + f.m.r) / 2 * f.V, y: yB(s) + f.m.o * f.V / 2 }; }
    function erledigt(s, i, still) {
        if (s.fertig[i]) { return; }
        s.fertig[i] = true;
        if (still) { return; }
        var mi = fzMitte(s);
        AF.feier({ gross: false, x: mi.x, y: mi.y });
        s.fx.spritz('glitzer', mi.x, mi.y, 16, { flaeche: 160, streu: 60 });
        s.herzT = s.t;
        s.stern[i] = s.t;
        var st = STUFEN[i];
        var n = naechste(s);
        if (i === 5) { s.glaenzt = true; s.glanzT = s.t; }
        var text = st.weiter;
        if (n !== i + 1 && !s.fertig[n]) { text = AF.wahl(['Super!', 'Prima!', 'Toll!']) + ' ' + HINWEIS[n]; }
        if (i === 5 && !s.fertig[6]) { text = 'Wie das glänzt! Ab in die Werkstatt! Oh, ein Rad fehlt!'; }
        if (text) { AF.stimme.sag(text, { vorrang: true }); }
        s.ruhe = 0; s.hinweisT = s.t;
    }
    // applies the end result of stages 0..n-1 without fanfare (demo)
    function fertigBis(s, n) {
        var f = s.fz;
        if (n > 0) { leeren(f, 'dick'); f.wert.dick = 0; erledigt(s, 0, true); }
        if (n > 1) { schaumVoll(f); f.schaumSpitze = 1; erledigt(s, 1, true); }
        if (n > 2) { leeren(f, 'fein'); f.wert.fein = 0; erledigt(s, 2, true); }
        if (n > 3) { leeren(f, 'schaum'); nassVoll(f); f.nassSpitze = 1; erledigt(s, 3, true); }
        if (n > 4) { leeren(f, 'nass'); erledigt(s, 4, true); }
        if (n > 5) { s.glaenzt = true; erledigt(s, 5, true); }
        if (n > 6) { f.loecher.forEach(function (l) { l.fertig = true; }); erledigt(s, 6, true); }
        if (n > 7) { faerben(f, AF.wahl(FARBEN)[0]); erledigt(s, 7, true); }
        if (n > 8) { ['stern', 'blitz', 'herz'].forEach(function (a) { var p = koerperPunkt(f); if (p) { f.sticker.push({ art: a, x: p.x, y: p.y, dreh: AF.zz(-0.3, 0.3), t0: -9 }); } }); erledigt(s, 8, true); }
        f.extras = f.extras.filter(function (e) { return n < 1 || e.art !== 'blatt'; });
    }
    function pruefe(s) {
        var f = s.fz, v;
        if (!f || s.fahrt !== 'steht') { return; }
        if (f.schmutzig.dick) { f.schmutzig.dick = false; v = f.wert.dick = anteil(f, f.dick) / f.dickStart;
            if (v <= REST && !s.fertig[0]) { leeren(f, 'dick'); erledigt(s, 0); } }
        if (f.schmutzig.fein) { f.schmutzig.fein = false; v = f.wert.fein = anteil(f, f.fein) / f.feinStart;
            if (v <= REST && !s.fertig[2]) { leeren(f, 'fein'); if (f.wert.dick < 0.5 || s.fertig[0]) { leeren(f, 'dick'); f.wert.dick = 0; erledigt(s, 0, true); } erledigt(s, 2); } }
        if (f.schmutzig.schaum) { f.schmutzig.schaum = false; v = f.wert.schaum = anteil(f, f.schaum);
            f.schaumSpitze = Math.max(f.schaumSpitze, v);
            if (v >= VOLL && !s.fertig[1]) { schaumVoll(f); f.schaumSpitze = 1; erledigt(s, 1); }
            else if (s.fertig[1] && f.schaumSpitze > 0.3 && v <= REST * f.schaumSpitze && !s.fertig[3]) { leeren(f, 'schaum'); nassVoll(f); f.nassSpitze = 1; f.wert.nass = 1; erledigt(s, 3); } }
        if (f.schmutzig.nass) { f.schmutzig.nass = false; v = f.wert.nass = anteil(f, f.nass);
            f.nassSpitze = Math.max(f.nassSpitze, v);
            if (s.fertig[3] && v <= REST * f.nassSpitze && !s.fertig[4]) { leeren(f, 'nass'); f.wert.nass = 0; erledigt(s, 4); } }
        if (f.schmutzig.glanz) { f.schmutzig.glanz = false; v = f.wert.glanz = anteil(f, f.glanz);
            if (v >= VOLL && !s.fertig[5]) { erledigt(s, 5); } }
        if (f.schmutzig.lack) { f.schmutzig.lack = false; v = f.wert.lack = anteil(f, f.lack);
            if (v >= VOLL && !s.lackWisch) { lackFertig(s); } }
    }
    // the new colour: z.farbe for the parts that follow it, coloured masks for the fixed-colour parts
    function faerben(f, farbe) {
        f.lackFarbe = farbe;
        if (f.hatFarbe) { f.z.farbe = farbe; }
        if (f.hatFest) {
            var cv = leinwand(f.W2, f.H2), c = ctx(cv);
            c.drawImage(eingefaerbt(f.festVoll, farbe), 0, 0); c.drawImage(eingefaerbt(f.festHell, M.ton(farbe, 0.55)), 0, 0);
            f.festLack = cv;
        }
    }
    function lackFertig(s) {
        var f = s.fz;
        faerben(f, FARBEN[s.farbeWahl][0]);
        s.lackWisch = 0.6;            // the spray layer fades out, the clean new colour shows
        var mi = fzMitte(s);
        s.fx.spritz('stern', mi.x, mi.y, 14, { streu: 420 });
        AF.ton.spiel('stern');
        if (!s.fertig[7]) { erledigt(s, 7); } else { AF.stimme.lob(); }
    }

    // ---------------------------------------------------------------- tool action
    function stempel(s, wx, wy, dt, gezogen) {
        var f = s.fz, id = s.werkzeug < 0 ? '' : STUFEN[s.werkzeug].id;
        var x = lx(s, wx), y = ly(s, wy), auf = aufFz(s, wx, wy);
        var r;
        if (id === 'schlauch') {
            // strength per stamp while moving, per second while resting: quick rubbing (every child) must clean as well as slow
            r = 80 * Q; radier(f.dick, x, y, r, gezogen ? 0.8 : Math.min(1, dt * 7)); f.schmutzig.dick = true;
            radier(f.schaum, x, y, r, Math.min(1, dt * 3)); f.schmutzig.schaum = true;
            blaetterWeg(s, wx, wy, 60);
        } else if (id === 'schwamm') {
            if (auf) { schaumStempel(f.schaum, x, y, 68 * Q); f.leer.schaum = false; f.schmutzig.schaum = true; f.clip = true; }
            if (Math.random() < (gezogen ? 0.3 : 0.08)) { s.fx.spritz('blase', wx, wy, 1, { streu: 60, vy: -40 }); }
        } else if (id === 'buerste') {
            r = 88 * Q; radier(f.fein, x, y, r, gezogen ? 0.8 : Math.min(1, dt * 3)); radier(f.dick, x, y, r, gezogen ? 0.6 : Math.min(1, dt * 1.5));
            f.schmutzig.fein = true; f.schmutzig.dick = true;
            if (gezogen && auf && Math.random() < 0.25) { s.fx.spritz(f.wert.fein > 0.3 ? 'staub' : 'schaum', wx, wy, 1, { streu: 80, r: 0.6 }); }
            blaetterWeg(s, wx, wy, 70);
        } else if (id === 'dusche') {
            r = 96 * Q; radier(f.schaum, x, y, r, gezogen ? 0.8 : Math.min(1, dt * 6));
            var c = ctx(f.schaum); c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,' + Math.min(1, dt * 3) + ')';
            c.fillRect(x - 50 * Q, 0, 100 * Q, Math.max(0, y)); c.restore();
            f.schmutzig.schaum = true;
            radier(f.dick, x, y, r * 0.8, Math.min(1, dt * 2)); f.schmutzig.dick = true;
            if (Math.random() < dt * 30) { tropfenStempel(f.nass, x + AF.zz(-60, 60) * Q, AF.zz(0, Math.max(10, y + 30 * Q)), AF.zz(3, 7)); f.leer.nass = false; f.schmutzig.nass = true; f.clip = true; }
        } else if (id === 'foehn') {
            r = 96 * Q; radier(f.nass, x, y, r, gezogen ? 0.8 : Math.min(1, dt * 6)); f.schmutzig.nass = true;
            if (Math.random() < dt * 14) { s.fx.spritz('dampf', wx + 20, wy - 10, 1, { vx: 220, vy: -60, streu: 50, r: 0.7 }); }
            blaetterWeg(s, wx, wy, 80);
        } else if (id === 'glanz') {
            if (auf) {
                var g = ctx(f.glanz); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 84 * Q, 0, TAU); g.fill();
                f.schmutzig.glanz = true; f.clip = true;
                if (Math.random() < (gezogen ? 0.5 : 0.1)) { s.fx.spritz('glitzer', wx, wy, 1, { flaeche: 40, streu: 30 }); }
                if (gezogen) { AF.ton.spiel('stern', { abstand: 420 }); }
            }
        } else if (id === 'lack') {
            if (auf && !s.lackWisch) {
                farbStempel(f.lack, x, y, 74 * Q, FARBEN[s.farbeWahl][0]); f.leer.lack = false; f.schmutzig.lack = true; f.clip = true;
                if (Math.random() < 0.5) { s.fx.spritz('staub', wx, wy, 1, { farbe: FARBEN[s.farbeWahl][0], streu: 60, r: 0.4 }); }
                AF.ton.spiel('spray', { abstand: 200 });
            }
        }
    }
    function blaetterWeg(s, wx, wy, r) {
        var f = s.fz;
        f.extras.forEach(function (e) {
            if (e.weg || e.art !== 'blatt') { return; }
            var p = extraWelt(s, e);
            if (AF.abst(p.x, p.y, wx, wy) < r + 20) { wegfliegen(s, e, wx, wy); }
        });
    }
    function extraWelt(s, e) { var f = s.fz; return { x: f.X + e.x * f.V, y: yB(s) + e.y * f.V }; }
    function wegfliegen(s, e, wx, wy) {
        var p = extraWelt(s, e);
        e.weg = { x: p.x, y: p.y, vx: (p.x - wx) * 4 + AF.zz(-150, 150), vy: AF.zz(-520, -320), t: 0, vd: AF.zz(-8, 8) };
        if (e.art === 'nest') {
            AF.ton.spiel('piep'); AF.stimme.sag('Ein Vogelnest! Flieg, kleiner Vogel!', { vorrang: true });
            s.voegel.push({ x: p.x, y: p.y - 20, vx: AF.zz(260, 340) * (p.x < s.w / 2 ? 1 : -1), vy: -220, t: 0 });
        } else if (e.art === 'socke') {
            AF.ton.spiel('boing'); AF.ton.spiel('lachen'); AF.stimme.sag('Hihi, eine Socke!', { vorrang: true });
        } else { AF.ton.spiel('whoosh', { abstand: 120 }); }
        s.fx.spritz('stern', p.x, p.y, 5, { streu: 220, r: 0.6 });
    }

    var SCHLEIFE = { schlauch: 'wasser', schwamm: 'schaum', buerste: 'buerste', dusche: 'wasser', foehn: 'foehn' };
    function startLoop(s) {
        stopLoop(s);
        var id = STUFEN[s.werkzeug].id, n = SCHLEIFE[id];
        if (n) { s.loop = AF.ton.schleife(n, { laut: id === 'dusche' ? 0.8 : 1 }); s.loop.setze(n === 'wasser' ? 'staerke' : 'tempo', id === 'buerste' ? 0.2 : 0.8); }
    }
    function stopLoop(s) { if (s.loop) { s.loop.stop(0.12); s.loop = null; } }

    function waehleWerkzeug(s, i) {
        if (s.werkzeug === i && i !== 9) { AF.ton.spiel('tipp'); s.knopfT[i] = s.t; return; }
        s.werkzeug = i; s.knopfT[i] = s.t;
        AF.ton.spiel('klick'); AF.ton.spiel('plopp', { f: 700 + i * 40 });
        if (i === 9) { losFahren(s); return; }
        AF.stimme.sag(STUFEN[i].sag, { vorrang: true });
        var neuOrt = i >= WERKZEUG_WASCH ? 'werk' : 'wasch';
        if (neuOrt !== s.ort) {
            s.ort = neuOrt; AF.ton.spiel('whoosh');
        }
    }

    // ---------------------------------------------------------------- driving
    function reinFahren(s, wunsch) {
        if (!wunsch && s.folge && s.folge.length) { var naechsterTyp = s.folge.shift(); wunsch = AF.wahl(KUNDEN.filter(function (k) { return k.typ === naechsterTyp; })) || null; }
        var f = neuesFz(s, wunsch);
        f.X = -f.m.r * f.V - 120;
        s.fahrt = 'rein'; s.fahrtT = 0; s.startX = f.X; s.flug = 0; s.rotorDreh = 0;
        stopMotor(s);
        if (f.typ === 'hubschrauber') {
            s.flug = -520; s.rotorDreh = 30;
            s.motor = AF.ton.schleife('hubschrauber', { laut: 0.9 }); s.motor.setze('tempo', 1);
        } else {
            s.motor = AF.ton.schleife('motor', { art: MOTOR[f.typ] || 'lkw', gas: 0.6, laut: 0.8 });
        }
    }
    function stopMotor(s) { if (s.motor) { s.motor.stop(0.4); s.motor = null; } if (s.sirene) { s.sirene.stop(0.3); s.sirene = null; } }
    function angekommen(s) {
        var f = s.fz;
        s.fahrt = 'steht';
        stopMotor(s);
        var text = AF.wahl(['Puh, ist der dreckig!', 'Oh je, so viel Matsch!', 'Igitt, ganz schmutzig!']) + ' Nimm den Schlauch!';
        if (f.typ === 'hubschrauber') {
            // hard landing: one rotor blade drops off and bounces away
            AF.ton.spiel('klong'); AF.ton.spiel('boing');
            var nabe = { x: f.X + ROTOR.x * f.V, y: yB(s) + ROTOR.y * f.V };
            s.fallTeil = { x: nabe.x, y: nabe.y, vx: AF.zz(260, 380), vy: -380, dreh: 0, vd: 7, t: 0 };
            text = 'Rumms! Oje, ein Rotorblatt ist abgefallen! Und so dreckig! Nimm den Schlauch!';
        } else {
            AF.ton.spiel('quietsch');
        }
        AF.stimme.sag(text, { vorrang: true });
        s.werkzeug = 0; s.knopfT[0] = s.t; s.ruhe = 0; s.hinweisT = s.t;
    }
    function losFahren(s) {
        if (s.fahrt !== 'steht') { return; }
        var f = s.fz;
        stopLoop(s);
        s.fahrt = 'raus'; s.fahrtT = 0; s.v = 0;
        erledigt(s, 9, true); s.stern[9] = s.t;
        f.z.scheinwerfer = true;
        var hup = function () { if (!s.aus && s.fz === f) { AF.ton.spiel('hupe', { art: HUPE[f.typ] || 'lkw', doppelt: true }); } };
        if (f.typ === 'hubschrauber') {
            f.z.licht = 0; s.rotorDreh = 30;
            s.motor = AF.ton.schleife('hubschrauber', { laut: 0.9 }); s.motor.setze('tempo', 1);
        } else if (BLAULICHT[f.typ]) { f.z.licht = 0; s.sirene = AF.ton.schleife('sirene', { art: BLAULICHT[f.typ] }); setTimeout(hup, 300); }
        else { hup(); }
        AF.feier({ x: s.cx, y: 380 });
        if (AF.nutzung) { AF.nutzung.ereignis('waesche', f.typ, 'fertig gewaschen', AF.fz.NAME[f.typ] || f.typ); }
        setTimeout(function () { if (!s.aus) { AF.stimme.sag('Tschüss! Gute Fahrt!'); } }, 1700);
    }

    // ---------------------------------------------------------------- scene
    AF.spiel('waschanlage', {
        name: 'Waschanlage!',
        kachel: { platz: 3, farbe: '#3ec7e0', male: kachelMalen },
        start: function (s) {
            s.fx = AF.fx.neu();
            s.lift = 0; s.wipp = 0; s.flug = 0; s.ortMisch = 0; s.ort = 'wasch';
            s.knopfT = {}; s.stern = {}; s.voegel = []; s.ruhe = 0; s.hinweisT = 0;
            s.farbeWahl = AF.ganz(0, 7); s.stickerWahl = 0;
            s.aktiv = null; s.loop = null; s.pruefT = 0; s.tropfT = 0; s.buersteDreh = 0;
            layout(s);
            // ?typ=<vehicle> = always this one first; ?folge=a,b,c = these in order (tests), then random
            s.folge = AF.param('folge', AF.param('typ', '')).split(',').filter(function (x) { return !!x; });
            reinFahren(s);
        },
        groesse: function (s) { layout(s); if (s.fz && s.fahrt === 'steht') { s.fz.X = zielX(s); } },
        ende: function (s) { stopLoop(s); stopMotor(s); },
        demo: function (s, name) {
            var f = s.fz;
            stopMotor(s); f.X = zielX(s); s.fahrt = 'steht'; s.flug = 0; s.wipp = 0; s.rotorDreh = 0;
            var mi = fzMitte(s), m = { x: mi.x + 40, y: mi.y + 20 };
            if (name === 'schaum') {
                fertigBis(s, 1);
                for (var i = 0; i < 26; i++) { var p = zufallsPunkt(f, 0, 1); if (p && p.px < f.W * 0.6) { schaumStempel(f.schaum, p.px, p.py, f.W / 14); } }
                clipMaske(f, f.schaum); f.leer.schaum = false; s.werkzeug = 1; s.demoZeiger = m;
            } else if (name === 'nass') { fertigBis(s, 4); s.werkzeug = 4; s.demoZeiger = m; }
            else if (name === 'trocken') { fertigBis(s, 5); s.werkzeug = 5; s.demoZeiger = m; s.glanzT = 0.2; }
            else if (name === 'werkstatt') { fertigBis(s, 6); s.ort = 'werk'; s.ortMisch = 1; s.lift = LIFT; s.werkzeug = 6; }
            else if (name === 'reifen') { fertigBis(s, 6); s.ort = 'werk'; s.ortMisch = 1; s.lift = LIFT; s.werkzeug = 6; f.loecher[0].anim = 0.1; }
            else if (name === 'lack') {
                fertigBis(s, 7); s.ort = 'werk'; s.ortMisch = 1; s.lift = LIFT; s.werkzeug = 7; s.farbeWahl = 1;
                for (var j = 0; j < 30; j++) { var q = zufallsPunkt(f, 0, 1); if (q && q.px < f.W * 0.5) { farbStempel(f.lack, q.px, q.py, 52 * Q, FARBEN[1][0]); } }
                clipMaske(f, f.lack); f.leer.lack = false; s.demoZeiger = m;
            } else if (name === 'sticker') { fertigBis(s, 9); s.ort = 'werk'; s.ortMisch = 1; s.lift = LIFT; s.werkzeug = 8; }
            else if (name === 'fertig') { fertigBis(s, 9); s.ort = 'werk'; s.ortMisch = 1; s.lift = LIFT; losFahren(s); }
            else { s.werkzeug = 0; }
            s.ruhe = 0;
        },
        schritt: function (s, dt) {
            var f = s.fz;
            s.fx.schritt(dt);
            s.ruhe += dt;
            // place: wash bay or workshop
            s.ortMisch = AF.hin(s.ortMisch, s.ort === 'werk' ? 1 : 0, dt, 5);
            var liftZiel = s.ort === 'werk' && s.fahrt === 'steht' ? LIFT : 0;
            var liftVor = s.lift;
            s.lift = AF.hin(s.lift, liftZiel, dt, 3);
            if (Math.abs(liftVor - s.lift) > 0.3 && !s.hydraulik) { s.hydraulik = AF.ton.schleife('hydraulik'); s.hydraulik.setze('wert', 0.7); }
            if (Math.abs(liftVor - s.lift) <= 0.3 && s.hydraulik) { s.hydraulik.stop(0.2); s.hydraulik = null; }
            // driving
            var heli = f && f.typ === 'hubschrauber';
            if (heli) {                      // rotor: spins while flying, runs down after landing / repair
                if (s.fahrt === 'steht') { s.rotorDreh = AF.hin(s.rotorDreh, 0, dt, 1.6); if (s.rotorDreh < 0.4) { s.rotorDreh = 0; f.z.rotor = AF.hin(f.z.rotor % Math.PI, 0, dt, 4); } }
                f.z.rotor = (f.z.rotor || 0) + s.rotorDreh * dt;
            }
            if (s.fahrt === 'rein') {
                s.fahrtT += dt;
                var dauer = heli ? 3.4 : 2.6;
                var k = AF.klemm(s.fahrtT / dauer, 0, 1), alt = f.X;
                f.X = AF.misch(s.startX, zielX(s), AF.ease.raus(Math.min(1, k * (heli ? 1.25 : 1))));
                if (heli) {
                    s.flug = -520 * (1 - AF.ease.sanft(k)); s.wipp = Math.sin(s.t * 3) * 6 * (1 - k);
                    if (k > 0.75 && Math.random() < dt * 30) { s.fx.spritz('staub', f.X + AF.zz(f.m.l, f.m.r) * f.V, f.Y - 6, 1, { vx: AF.zz(-300, 300), vy: -40, streu: 60 }); }
                } else {
                    f.z.rad = (f.z.rad || 0) + (f.X - alt) / (34 * f.V);
                    s.wipp = Math.sin(s.t * 18) * 2.5 * (1 - k);
                    if (s.motor) { s.motor.setze('gas', 0.7 * (1 - k)); }
                    if (Math.random() < dt * 8 * (1 - k)) { s.fx.spritz('erde', f.X + f.m.l * f.V, f.Y - 10, 1, { vx: -200, vy: -260, streu: 80 }); }
                }
                if (k >= 1) { s.wipp = 0; s.flug = 0; angekommen(s); }
            } else if (s.fahrt === 'raus') {
                s.fahrtT += dt;
                if (f.z.licht != null) { f.z.licht = s.t; }
                if (heli && Math.abs(s.lift) < 3 && s.fahrtT > 1.0) {
                    s.v = Math.min(900, (s.v || 0) + 500 * dt);
                    s.flug -= s.v * dt * 0.7; f.X += s.v * dt * 0.6;
                    if (s.flug < -1100) { reinFahren(s); }
                } else if (!heli && Math.abs(s.lift) < 3 && s.fahrtT > 0.8) {
                    if (!s.motor) { s.motor = AF.ton.schleife('motor', { art: MOTOR[f.typ] || 'lkw', gas: 0.9, laut: 0.8 }); }
                    s.v = Math.min(1100, s.v + 700 * dt);
                    f.X += s.v * dt; f.z.rad = (f.z.rad || 0) + s.v * dt / (34 * f.V);
                    if (Math.random() < dt * 10) { s.fx.spritz('rauch', f.X + f.m.l * f.V, f.Y - 40, 1, { vx: -100, vy: -40, streu: 30, r: 0.6 }); }
                }
                if (s.fz === f && f.X + f.m.l * f.V > s.w + 80) { reinFahren(s); }
            }
            // active tool: continuous stamping at the finger + smoothed speed for the loops
            var a = s.aktiv;
            if (a && s.fahrt === 'steht') {
                a.v = AF.hin(a.v, a.weg / Math.max(dt, 0.001), dt, 12); a.weg = 0;
                var id = s.werkzeug >= 0 ? STUFEN[s.werkzeug].id : '';
                if (id === 'schlauch' || id === 'dusche' || id === 'foehn') { stempel(s, a.x, a.y, dt, false); }
                else if (id === 'schwamm' || id === 'buerste' || id === 'glanz') { if (Math.random() < dt * 6) { stempel(s, a.x, a.y, dt, false); } }
                if (s.loop) {
                    var tempo = AF.klemm(a.v / 1400, 0, 1);
                    if (id === 'buerste') { s.loop.setze('tempo', 0.15 + tempo * 0.85); }
                    else if (id === 'schwamm') { s.loop.setze('tempo', 0.2 + tempo); }
                    else if (id === 'schlauch' || id === 'dusche') { s.loop.setze('staerke', 0.9); }
                }
                s.buersteDreh += dt * (4 + a.v / 80);
                // water particles
                if (id === 'schlauch') { s.fx.spritz('wasser', a.x, a.y, 2, { vx: AF.zz(-200, 200), vy: -180, streu: 160 }); }
                if (id === 'dusche') { s.fx.spritz('wasser', a.x + AF.zz(-50, 50), 230, 2, { vy: 600, streu: 40, dauer: 1.2 }); }
                s.ruhe = 0;
            }
            // clip additive layers to the silhouette
            if (f && f.clip) { f.clip = false; ['schaum', 'nass', 'glanz', 'lack'].forEach(function (n) { if (f.schmutzig[n]) { clipMaske(f, f[n]); } }); }
            // coverage checks
            s.pruefT += dt;
            if (s.pruefT > 0.25) { s.pruefT = 0; pruefe(s); }
            // paint fill (tap) and fade of the spray layer
            if (s.lackFill) {
                s.lackFill.t += dt;
                var kk = AF.klemm(s.lackFill.t / 0.6, 0, 1), lc = ctx(f.lack);
                lc.fillStyle = FARBEN[s.farbeWahl][0]; lc.fillRect(0, 0, f.W * kk, f.H); clipMaske(f, f.lack); f.leer.lack = false;
                if (Math.random() < 0.6) { s.fx.spritz('staub', f.X + (f.m.l + (f.m.r - f.m.l) * kk) * f.V, yB(s) + f.m.o * f.V * AF.zz(0.2, 0.8), 2, { farbe: FARBEN[s.farbeWahl][0], streu: 70, r: 0.5 }); }
                if (kk >= 1) { s.lackFill = null; lackFertig(s); }
            }
            if (s.lackWisch > 0) { s.lackWisch -= dt; if (s.lackWisch <= 0) { s.lackWisch = 0; leeren(f, 'lack'); f.wert.lack = 0; } }
            // wheel animations
            if (f) {
                f.loecher.forEach(function (l) {
                    if (l.anim < 0 || l.fertig) { return; }
                    var vor = l.anim;
                    l.anim += dt / 1.6;
                    if (vor < 0.55 && l.anim >= 0.55) { AF.ton.spiel('schrauber'); }
                    if (vor < 0.8 && l.anim >= 0.8) { AF.ton.spiel('ratsche'); }
                    if (l.rotor && vor < 0.55 && l.anim >= 0.55) { s.rotorDreh = 26; }      // test spin of the new blade
                    if (l.anim >= 1) {
                        l.fertig = true; AF.ton.spiel('boing');
                        var p = { x: f.X + l.x * f.V, y: yB(s) + l.y * f.V };
                        s.fx.spritz('stern', p.x, p.y, 10, { streu: 300 });
                        if (f.loecher.every(function (q) { return q.fertig; })) { erledigt(s, 6); } else { AF.stimme.sag('Noch ein Rad!'); }
                    }
                });
            }
            // the rotor blade that fell off at the landing
            if (s.fallTeil) {
                var ft = s.fallTeil;
                ft.t += dt; ft.vy += 1300 * dt; ft.x += ft.vx * dt; ft.y += ft.vy * dt; ft.dreh += ft.vd * dt;
                if (ft.y > BODEN - 8 && ft.vy > 0) { ft.y = BODEN - 8; ft.vy *= -0.45; ft.vd *= 0.6; if (Math.abs(ft.vy) > 60) { AF.ton.spiel('klong'); } }
                if (ft.x > s.w + 300 || ft.t > 4) { s.fallTeil = null; }
            }
            // gleam, drips, dirt crumbs, flying things
            if (s.glaenzt && f && s.fahrt === 'steht' && Math.random() < dt * 3) {
                var gp = zufallsPunkt(f, 0, 1); if (gp) { s.fx.spritz('glitzer', f.X + gp.x * f.V, yB(s) + gp.y * f.V, 1, { streu: 10 }); }
            }
            if (s.glaenzt && s.t - (s.glanzT || 0) > 6) { s.glanzT = s.t; }
            s.tropfT += dt;
            if (f && s.tropfT > 0.12 && (f.wert.nass > 0.15 || (s.aktiv && s.werkzeug === 3))) {
                s.tropfT = 0;
                var unten = zufallsPunkt(f, 0.8, 1);
                if (unten) { s.fx.spritz('tropfen', f.X + unten.x * f.V, yB(s) + unten.y * f.V, 1, { vy: 60, streu: 10 }); }
            }
            if (f) {
                f.extras.forEach(function (e) {
                    if (!e.weg) { return; }
                    e.weg.t += dt; e.weg.vy += 1100 * dt; e.weg.x += e.weg.vx * dt; e.weg.y += e.weg.vy * dt; e.dreh += e.weg.vd * dt;
                });
                f.extras = f.extras.filter(function (e) { return !e.weg || e.weg.y < AF.H + 100; });
            }
            s.voegel.forEach(function (v) { v.t += dt; v.x += v.vx * dt; v.y += v.vy * dt; v.vy *= 1 - 0.8 * dt; });
            s.voegel = s.voegel.filter(function (v) { return v.t < 5; });
            // hint: after a quiet while say the next step again
            if (s.fahrt === 'steht' && s.ruhe > 7 && s.t - s.hinweisT > 12) {
                s.hinweisT = s.t; AF.stimme.sag(HINWEIS[naechste(s)]);
            }
        },
        male: function (s, c) { malen(s, c); },
        runter: function (s, p) {
            s.ruhe = 0;
            var i, f = s.fz;
            // tool buttons
            for (i = 0; i < s.knoepfe.length; i++) {
                var k = s.knoepfe[i];
                if (AF.abst(p.x, p.y, k.x, k.y) < k.r + 14) { waehleWerkzeug(s, i); return; }
            }
            // colour / sticker tray
            if (s.ortMisch > 0.5 && (s.werkzeug === 7 || s.werkzeug === 8)) {
                for (i = 0; i < s.palette.length; i++) {
                    var q = s.palette[i];
                    if (AF.abst(p.x, p.y, q.x, q.y) < q.r + 12) {
                        AF.ton.spiel('plopp', { f: 500 + i * 70 }); s.paletteT = { i: i, t: s.t };
                        if (s.werkzeug === 7) { s.farbeWahl = i; AF.stimme.sag(FARBEN[i][1], { vorrang: true }); }
                        else { s.stickerWahl = i; AF.ton.spiel('schnapp'); }
                        return;
                    }
                }
            }
            if (!f) { return; }
            if (s.fahrt !== 'steht') {
                if (p.y < BODEN + 20 && p.y > 200) { AF.ton.spiel('hupe', { art: HUPE[f.typ] || 'lkw' }); }
                return;
            }
            // things stuck on the vehicle
            var naechstes = null, nd = 1e9;
            for (i = 0; i < f.extras.length; i++) {
                var e = f.extras[i];
                if (e.weg) { continue; }
                var ep = extraWelt(s, e), d = AF.abst(p.x, p.y, ep.x, ep.y);
                if (d < (e.art === 'blatt' ? 40 : 60) && d < nd) { naechstes = e; nd = d; }
            }
            if (naechstes) { wegfliegen(s, naechstes, p.x, p.y + 40); return; }
            // soap bubbles pop
            var blasen = s.fx.teile.filter(function (t) { return t.typ === 'blase' && AF.abst(t.x, t.y, p.x, p.y) < t.r + 22; });
            if (blasen.length) {
                blasen.forEach(function (b) { b.t = b.dauer; s.fx.spritz('wasser', b.x, b.y, 5, { streu: 140, r: 0.6 }); });
                AF.ton.spiel('plopp'); return;
            }
            var id = s.werkzeug >= 0 ? STUFEN[s.werkzeug].id : '';
            if (id === 'reifen') {
                var loch = f.loecher.filter(function (l) { return !l.fertig && l.anim < 0 && AF.abst(p.x, p.y, f.X + l.x * f.V, yB(s) + l.y * f.V) < l.r * f.V + 50; })[0];
                if (loch) { loch.anim = 0; AF.ton.spiel('whoosh'); }
                else if (aufFz(s, p.x, p.y)) { AF.ton.spiel('klong'); }
                else { AF.ton.spiel('tipp'); }
                return;
            }
            if (id === 'sticker') {
                if (stickerPasst(s, p.x, p.y) && f.sticker.length < 30) {
                    f.sticker.push({ art: STICKER[s.stickerWahl], x: (p.x - f.X) / f.V, y: (p.y - yB(s)) / f.V, dreh: AF.zz(-0.35, 0.35), t0: s.t });
                    AF.ton.spiel('pop'); AF.ton.spiel('schnapp');
                    s.fx.spritz('stern', p.x, p.y, 6, { streu: 200, r: 0.6 });
                    if (f.sticker.length >= 3 && !s.fertig[8]) { erledigt(s, 8); }
                } else { AF.ton.spiel('tipp'); }
                return;
            }
            if (id === '') { AF.ton.spiel('tipp'); return; }
            if (s.aktiv) { return; }            // one finger works the tool
            s.aktiv = { id: p.id, x: p.x, y: p.y, v: 0, weg: 0, t0: s.t, gesamt: 0 };
            startLoop(s);
            stempel(s, p.x, p.y, 0.05, true);
            if (id === 'glanz') { AF.ton.spiel('stern'); }
            if (id === 'lack') { AF.ton.spiel('spray'); }
        },
        zieh: function (s, p) {
            var a = s.aktiv;
            if (!a || a.id !== p.id || s.fahrt !== 'steht') { return; }
            var d = AF.abst(a.x, a.y, p.x, p.y), schritte = Math.max(1, Math.ceil(d / 16)), i;
            for (i = 1; i <= schritte; i++) { stempel(s, a.x + (p.x - a.x) * i / schritte, a.y + (p.y - a.y) * i / schritte, 0.02, true); }
            a.weg += d; a.gesamt += d; a.x = p.x; a.y = p.y;
        },
        hoch: function (s, p) {
            var a = s.aktiv;
            if (!a || a.id !== p.id) { return; }
            s.aktiv = null; stopLoop(s);
            // a short tap on the vehicle with the spray can fills it with a wipe
            if (s.werkzeug === 7 && a.gesamt < 25 && s.t - a.t0 < 0.45 && aufFz(s, p.x, p.y) && !s.lackFill && !s.lackWisch) {
                s.lackFill = { t: 0 }; AF.ton.spiel('spray'); AF.ton.spiel('whoosh');
            }
        }
    });

    // ---------------------------------------------------------------- drawing
    function malen(s, c) {
        var f = s.fz, t = s.t, w = s.w;
        // background crossfade
        if (s.ortMisch < 0.99) { c.drawImage(s.hg.wasch, 0, 0, w, AF.H); }
        if (s.ortMisch > 0.01) { c.globalAlpha = s.ortMisch; c.drawImage(s.hg.werk, 0, 0, w, AF.H); c.globalAlpha = 1; }
        // wash bay: rotating side brushes and dripping nozzles
        if (s.ortMisch < 0.99) {
            c.save(); c.globalAlpha = 1 - s.ortMisch;
            var tempo = s.aktiv && s.werkzeug < 6 ? 4 : 1;
            s.walze = (s.walze || 0) + 0.016 * tempo;
            walze(c, 62, 250, 520, s.walze, '#4361ee'); walze(c, w - 62, 250, 520, -s.walze, '#f15bb5');
            for (var dx = 203; dx < w - 180; dx += 110) {
                var ph = ((t * 0.9 + dx * 0.013) % 1);
                M.ellipse(c, dx, 222 + ph * 60, 5, 7, M.rgba('#4cc9f0', 1 - ph), 0);
            }
            c.restore();
        }
        if (!f) { return; }
        var X = f.X, Y = yB(s), V = f.V;
        // lift in the workshop
        if (s.ortMisch > 0.01) {
            c.save(); c.globalAlpha = s.ortMisch;
            var la = X + f.m.l * V - 40, lb = X + f.m.r * V + 40;
            if (s.fahrt !== 'raus' || Math.abs(s.lift) > 2) {
                M.box(c, la - 18, 330, 36, BODEN - 330, 8, '#e63946'); M.box(c, lb - 18, 330, 36, BODEN - 330, 8, '#e63946');
                M.box(c, la - 10, Y + 2, lb - la + 20, 20, 8, '#ffc300');
                if (BODEN - Y - 22 > 10) { M.box(c, la + 40, Y + 22, 24, BODEN - Y - 22, 4, '#adb5bd', 4); M.box(c, lb - 64, Y + 22, 24, BODEN - Y - 22, 4, '#adb5bd', 4); }
            }
            c.restore();
        }
        // shadow + vehicle
        M.schatten(c, X + (f.m.l + f.m.r) / 2 * V, f.Y + 4, (f.m.r - f.m.l) * V * 0.48 * (1 + s.flug / 1600), Math.max(0.05, 0.22 + s.lift / 800 + s.flug / 3000));
        // helicopter without its blade: draw it with the rotor band cut out, then the bare hub
        // ... and a missing wheel is cut out, so the wall behind shows through the empty wheel arch
        var rotorWeg = f.typ === 'hubschrauber' && s.fahrt !== 'rein' && f.loecher.some(function (l) { return l.rotor && !l.fertig && l.anim < 0.55; });
        var radWeg = f.loecher.filter(function (l) { return !l.rotor && !l.rolle && !l.fertig && l.anim < 0.66; });
        if (rotorWeg || radWeg.length) {
            c.save(); c.beginPath(); c.rect(-10, -10, w + 20, AF.H + 20);
            if (rotorWeg) { c.rect(X - 230 * V, Y + (ROTOR.y - 12) * V, 470 * V, 20 * V); }
            radWeg.forEach(function (l) { c.moveTo(X + l.x * V + l.r * V * 1.03, Y + l.y * V); c.arc(X + l.x * V, Y + l.y * V, l.r * V * 1.03, 0, TAU); });
            c.clip('evenodd');
            AF.fz.male(c, f.typ, X, Y, V, f.z);
            c.restore();
            if (rotorWeg) {
                M.box(c, X + 2 * V, Y + (ROTOR.y + 4) * V, 16 * V, 10 * V, 3, '#555b6e', 4);
                M.kreis(c, X + ROTOR.x * V, Y + ROTOR.y * V, 9 * V, '#868e96', 3);
            }
            radWeg.forEach(function (l) {                    // the bare axle with its wheel bolts
                var ax = X + l.x * V, ay = Y + l.y * V, ar = l.r * V;
                c.beginPath(); c.arc(ax, ay, ar * 1.03, 0, TAU); c.lineWidth = 4; c.setLineDash([10, 8]); c.strokeStyle = 'rgba(43,45,66,.55)'; c.stroke(); c.setLineDash([]);
                M.kreis(c, ax, ay, ar * 0.34, '#8d99ae', 4);
                c.fillStyle = '#495057'; for (var b = 0; b < 5; b++) { var ba = b * TAU / 5; c.beginPath(); c.arc(ax + Math.cos(ba) * ar * 0.2, ay + Math.sin(ba) * ar * 0.2, ar * 0.05, 0, TAU); c.fill(); }
            });
        } else {
            AF.fz.male(c, f.typ, X, Y, V, f.z);
        }
        // repainted fixed-colour parts (white of ambulance / police, yellow tipper body ...)
        if (f.festLack) { c.drawImage(f.festLack, X - f.gx / Q, Y - f.gy / Q, f.W2 / Q2, f.H2 / Q2); }
        // missing wheels: empty wheel well with the hub; digger: empty roller socket; helicopter: the blade comes back
        f.loecher.forEach(function (l) {
            if (l.fertig) { return; }
            var px = X + l.x * V, py = Y + l.y * V, r = l.r * V;
            var sitzt = l.anim >= 0.5, ring = l.anim < 0 && (s.werkzeug === 6 || s.ortMisch > 0.5);
            if (l.rotor) {
                if (ring) { c.beginPath(); c.arc(px, py, r * (1.25 + 0.12 * Math.sin(t * 6)), 0, TAU); c.setLineDash([12, 10]); c.lineWidth = 6; c.strokeStyle = '#ffd23f'; c.stroke(); c.setLineDash([]); }
                if (l.anim >= 0 && l.anim < 0.55) {         // a new blade flies in from the top right and lands on the hub
                    var kb = AF.ease.raus(AF.klemm(l.anim / 0.5, 0, 1));
                    var bx = AF.misch(w + 200, px, kb), by = AF.misch(60, py, kb);
                    c.save(); c.translate(bx, by); c.rotate((1 - kb) * 5);
                    M.box(c, -210 * V, -5 * V, 420 * V, 10 * V, 5 * V, '#343a40', 4);
                    c.restore();
                }
                return;
            }
            if (!sitzt) {
                if (l.rolle) {                                       // digger: bright empty socket on the dark track
                    M.kreis(c, px, py, r * 1.08, '#ffd8a8', 4);
                    M.kreis(c, px, py, r * 0.55, '#495057', 3);
                    M.kreis(c, px, py, r * 0.2, '#adb5bd', 3);
                }
                if (ring) {                                          // pulsing ring: tap here
                    c.beginPath(); c.arc(px, py, r * (1.25 + 0.1 * Math.sin(t * 6)) + 6, 0, TAU); c.setLineDash([12, 10]); c.lineWidth = 6; c.strokeStyle = '#ffd23f'; c.stroke(); c.setLineDash([]);
                }
            }
            if (l.anim >= 0) {                                      // a new wheel rolls in and goes up onto the hub
                var k = l.anim, rx, ry;
                if (k < 0.5) { var e = AF.ease.raus(k / 0.5); rx = AF.misch(w + r, px, e); ry = BODEN - r; }
                else { var e2 = AF.ease.raus(AF.klemm((k - 0.5) / 0.15, 0, 1)); rx = px; ry = AF.misch(BODEN - r, py, e2); }
                radMalen(c, rx, ry, r, -(rx - px) / r + (k > 0.5 ? (k - 0.5) * 30 : 0), l.felge);
            }
        });
        if (s.fallTeil) {
            c.save(); c.translate(s.fallTeil.x, s.fallTeil.y); c.rotate(s.fallTeil.dreh);
            M.box(c, -190 * V, -5 * V, 380 * V, 10 * V, 5 * V, '#343a40', 4);
            c.restore();
        }
        // layers
        var lxW = X - f.gx / Q, lyW = Y - f.gy / Q, lw = f.W / Q, lh = f.H / Q;
        if (!f.leer.fein) { c.drawImage(f.fein, lxW, lyW, lw, lh); }
        if (!f.leer.dick) { c.drawImage(f.dick, lxW, lyW, lw, lh); }
        if (!f.leer.lack) { c.globalAlpha = s.lackWisch > 0 ? s.lackWisch / 0.6 : 0.95; c.drawImage(f.lack, lxW, lyW, lw, lh); c.globalAlpha = 1; }
        if (!f.leer.schaum) { c.drawImage(f.schaum, lxW, lyW, lw, lh); }
        if (!f.leer.nass) { c.drawImage(f.nass, lxW, lyW, lw, lh); }
        // shine sweep after polishing
        if (s.glaenzt && t - s.glanzT < 1.3) {
            var tc = ctx(f.tmp), kk = (t - s.glanzT) / 1.3, bx = -f.W * 0.3 + kk * f.W * 1.6;
            tc.clearRect(0, 0, f.W, f.H);
            var g = tc.createLinearGradient(bx - 60, 0, bx + 60, 0);
            g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
            tc.save(); tc.translate(bx, f.H / 2); tc.transform(1, 0, -0.5, 1, 0, 0); tc.translate(-bx, -f.H / 2);
            tc.fillStyle = g; tc.fillRect(bx - 60, -f.H, 120, f.H * 3); tc.restore();
            tc.save(); tc.globalCompositeOperation = 'destination-in'; tc.drawImage(f.maske, 0, 0); tc.restore();
            c.drawImage(f.tmp, lxW, lyW, lw, lh);
        }
        // stickers
        f.sticker.forEach(function (st) {
            var k = AF.ease.feder(AF.klemm((t - st.t0) / 0.4, 0, 1));
            if (k > 0.01) { stickerMalen(c, st.art, X + st.x * V, Y + st.y * V, 30 * Math.max(0.8, V * 0.8) * k, st.dreh); }
        });
        // stuck things and the ones flying off
        f.extras.forEach(function (e) {
            var p = e.weg ? { x: e.weg.x, y: e.weg.y } : extraWelt(s, e);
            extraMalen(c, e, p.x, p.y, t);
        });
        s.voegel.forEach(function (v) { M.vogel(c, v.x, v.y, 1.1, { fliegt: true, t: v.t, blick: v.vx < 0 ? -1 : 1, farbe: '#f4a261' }); });
        // driver happy: heart bubble above the cab
        if (s.herzT != null && t - s.herzT < 1.8) {
            var hk = AF.ease.feder(AF.klemm((t - s.herzT) / 0.35, 0, 1)) * (t - s.herzT > 1.5 ? (1.8 - (t - s.herzT)) / 0.3 : 1);
            var hx = X + f.m.r * V * 0.55, hy = Y + f.m.o * V - 50;
            c.save(); c.translate(hx, hy); c.scale(hk, hk);
            M.ellipse(c, 0, 0, 46, 38, '#fff', 5); M.poly(c, [-14, 30, -26, 52, 4, 34], '#fff', 0);
            M.herz(c, 0, 2, 20, '#e63946', 3);
            c.restore();
        }
        s.fx.male(c);
        // the tool in the hand
        var zeig = s.aktiv || s.demoZeiger;
        if (zeig && s.werkzeug >= 0) { werkzeugInHand(s, c, zeig.x, zeig.y); }
        // tray: buttons
        var n = naechste(s);
        s.knoepfe.forEach(function (k, i) {
            var gew = s.werkzeug === i, puls = i === n && !gew && s.fahrt === 'steht' ? 1 + 0.08 * Math.sin(t * 6) : 1;
            var tipp = s.knopfT[i] != null ? Math.max(0, 1 - (t - s.knopfT[i]) / 0.3) : 0;
            var r = k.r * puls * (1 + 0.12 * tipp);
            if (gew) { M.kreis(c, k.x, k.y + 6, r + 12, '#ffffff', 0); }
            if (i === n && !gew && s.fahrt === 'steht') { c.beginPath(); c.arc(k.x, k.y + 6, r + 10 + 4 * Math.sin(t * 6), 0, TAU); c.lineWidth = 6; c.strokeStyle = 'rgba(255,230,80,.9)'; c.stroke(); }
            var my = M.knopf(c, k.x, k.y, r, M.ton(STUFEN[i].farbe, 0.45), gew);
            icon(c, STUFEN[i].id, k.x, my, r * 0.82);
            if (s.fertig[i]) { M.stern(c, k.x + r * 0.72, k.y - r * 0.7, 16, '#ffd23f', 4); }
        });
        // progress row at the top: one circle per step, a star when done
        var pr = 19, pa = 46, px0 = w / 2 - pa * 4.5;
        M.box(c, px0 - 34, 22, pa * 9 + 68, 62, 31, 'rgba(255,255,255,.8)', 5);
        for (var j = 0; j < STUFEN.length; j++) {
            var cx = px0 + j * pa, sp = s.stern[j] != null ? AF.ease.feder(AF.klemm((t - s.stern[j]) / 0.5, 0, 1)) : (s.fertig[j] ? 1 : 0);
            if (s.fertig[j]) { M.stern(c, cx, 53, pr * 1.2 * Math.max(0.3, sp), '#ffd23f', 4); }
            else {
                M.kreis(c, cx, 53, pr, j === n ? M.ton(STUFEN[j].farbe, 0.5) : '#e9ecef', 4);
                icon(c, STUFEN[j].id, cx, 53, pr * 0.75);
            }
        }
        // colour / sticker tray on the right
        if (s.ortMisch > 0.5 && (s.werkzeug === 7 || s.werkzeug === 8)) {
            M.box(c, w - 128, 140, 104, s.palette.length * 82 + 18, 30, 'rgba(255,255,255,.85)', 5);
            s.palette.forEach(function (q, i) {
                var hp = s.paletteT && s.paletteT.i === i ? Math.max(0, 1 - (t - s.paletteT.t) / 0.3) : 0, rr = q.r * (1 + 0.15 * hp);
                if (s.werkzeug === 7) {
                    if (s.farbeWahl === i) { M.kreis(c, q.x, q.y, rr + 9, '#2b2d42', 0); }
                    farbKlecks(c, q.x, q.y, rr, FARBEN[i][0]);
                } else {
                    if (s.stickerWahl === i) { M.kreis(c, q.x, q.y, rr + 6, '#ffd23f', 0); }
                    M.kreis(c, q.x, q.y, rr, '#ffffff', 4);
                    stickerMalen(c, STICKER[i], q.x, q.y, rr * 0.7, 0);
                }
            });
        }
        // hint hand
        if (s.fahrt === 'steht' && s.ruhe > 4.5) {
            var hz = hinweisZiel(s, n);
            if (hz) { M.hand(c, hz.x + 17, hz.y + 40, 1.1, t); }
        }
    }
    function hinweisZiel(s, n) {
        var f = s.fz;
        if (s.werkzeug !== n) { var k = s.knoepfe[n]; return { x: k.x, y: k.y }; }
        if (n === 6) { var l = f.loecher.filter(function (q) { return !q.fertig && q.anim < 0; })[0]; if (l) { return { x: f.X + l.x * f.V, y: yB(s) + l.y * f.V }; } }
        var mi = fzMitte(s);
        return { x: mi.x + Math.sin(s.t * 2) * (f.m.r - f.m.l) * f.V * 0.3, y: mi.y };
    }
    function farbKlecks(c, x, y, r, farbe) {
        c.beginPath();
        for (var i = 0; i <= 12; i++) { var a = i * TAU / 12, rr = r * (i % 2 ? 0.86 : 1.04); if (i === 0) { c.moveTo(x + rr, y); } else { c.quadraticCurveTo(x + Math.cos(a - TAU / 24) * r * 1.08, y + Math.sin(a - TAU / 24) * r * 1.08, x + Math.cos(a) * rr, y + Math.sin(a) * rr); } }
        c.closePath(); M.fuell(c, farbe, 4);
        M.kreis(c, x - r * 0.3, y - r * 0.32, r * 0.18, 'rgba(255,255,255,.55)', 0);
    }
    function walze(c, x, y0, h, dreh, farbe) {
        M.box(c, x - 8, y0 - 40, 16, 40, 4, '#868e96', 4);
        M.box(c, x - 44, y0, 88, h, 30, farbe);
        c.save(); M.rr(c, x - 44, y0, 88, h, 30); c.clip();
        c.fillStyle = M.ton(farbe, 0.3);
        var off = ((dreh * 60) % 36 + 36) % 36;
        for (var yy = y0 - 36 + off; yy < y0 + h; yy += 36) { c.beginPath(); c.moveTo(x - 50, yy); c.lineTo(x + 50, yy + 14); c.lineTo(x + 50, yy + 26); c.lineTo(x - 50, yy + 12); c.fill(); }
        c.restore();
        M.rr(c, x - 44, y0, 88, h, 30); c.lineWidth = 6; c.strokeStyle = M.LINIE; c.stroke();
    }
    function radMalen(c, x, y, r, winkel, felge) {
        M.kreis(c, x, y, r, '#2b2d42', 6);
        M.kreis(c, x, y, r * 0.58, felge || '#d7dde4', 4);
        c.fillStyle = M.ton(felge || '#d7dde4', -0.35);
        for (var i = 0; i < 5; i++) { var a = winkel + i * TAU / 5; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36, r * 0.07, 0, TAU); c.fill(); }
        M.kreis(c, x, y, r * 0.16, M.ton(felge || '#d7dde4', -0.2), 3);
        c.strokeStyle = '#454a63'; c.lineWidth = 3;
        for (var j = 0; j < 8; j++) { var b = winkel + j * TAU / 8; c.beginPath(); c.moveTo(x + Math.cos(b) * r * 0.72, y + Math.sin(b) * r * 0.72); c.lineTo(x + Math.cos(b) * r * 0.9, y + Math.sin(b) * r * 0.9); c.stroke(); }
    }
    function extraMalen(c, e, x, y, t) {
        c.save(); c.translate(x, y); c.rotate(e.dreh || 0);
        if (e.art === 'blatt') {
            c.beginPath(); c.moveTo(-22, 0); c.quadraticCurveTo(0, -18, 22, 0); c.quadraticCurveTo(0, 18, -22, 0); M.fuell(c, e.farbe, 3);
            M.linie(c, -20, 0, 20, 0, M.ton(e.farbe, -0.35), 2.5);
        } else if (e.art === 'socke') {
            c.translate(0, -30);
            c.beginPath(); c.moveTo(-14, -34); c.lineTo(14, -34); c.lineTo(14, 8); c.quadraticCurveTo(14, 26, 34, 26); c.quadraticCurveTo(48, 28, 46, 40); c.lineTo(-6, 40); c.quadraticCurveTo(-14, 40, -14, 28); c.closePath();
            M.fuell(c, '#ffffff', 4);
            c.save(); c.clip(); c.fillStyle = '#e63946'; [-26, -10, 6].forEach(function (yy) { c.fillRect(-20, yy, 70, 8); }); c.fillStyle = '#4cc9f0'; c.fillRect(20, 28, 40, 14); c.restore();
            c.beginPath(); c.moveTo(-14, -34); c.lineTo(14, -34); c.lineTo(14, 8); c.quadraticCurveTo(14, 26, 34, 26); c.quadraticCurveTo(48, 28, 46, 40); c.lineTo(-6, 40); c.quadraticCurveTo(-14, 40, -14, 28); c.closePath();
            c.lineWidth = 4; c.strokeStyle = M.LINIE; c.stroke();
        } else if (e.art === 'nest') {
            if (!e.weg) { M.vogel(c, 6, -34 + Math.sin(t * 3) * 2, 0.9, { t: t, farbe: '#f4a261' }); }
            c.beginPath(); c.moveTo(-40, -18); c.quadraticCurveTo(-36, 6, 0, 6); c.quadraticCurveTo(36, 6, 40, -18); c.closePath(); M.fuell(c, '#a0673a', 4);
            c.strokeStyle = '#6f4518'; c.lineWidth = 3;
            for (var i = -30; i < 34; i += 12) { c.beginPath(); c.moveTo(i, -16); c.lineTo(i + 10, -2); c.stroke(); }
            M.ellipse(c, -14, -20, 8, 10, '#bde0fe', 3); M.ellipse(c, 12, -20, 8, 10, '#bde0fe', 3);
        }
        c.restore();
    }
    function werkzeugInHand(s, c, x, y) {
        var id = STUFEN[s.werkzeug].id, t = s.t, f = s.fz;
        if (id === 'schlauch') {
            var nx = x - 140, ny = y - 120;
            c.beginPath(); c.moveTo(160, 200); c.bezierCurveTo(160, 600, nx - 160, ny + 200, nx - 30, ny + 10);
            c.lineWidth = 22; c.strokeStyle = M.LINIE; c.stroke(); c.lineWidth = 14; c.strokeStyle = '#2a9d8f'; c.stroke();
            c.save(); c.translate(nx, ny); c.rotate(Math.atan2(y - ny, x - nx));
            M.box(c, -40, -16, 70, 32, 10, '#ffd23f'); M.box(c, 26, -10, 24, 20, 4, '#868e96', 4);
            c.restore();
            c.beginPath(); c.moveTo(nx + 40, ny + 30); c.quadraticCurveTo((nx + x) / 2, (ny + y) / 2 - 20, x, y);
            c.lineWidth = 18; c.strokeStyle = 'rgba(76,201,240,.55)'; c.stroke(); c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke();
        } else if (id === 'schwamm') {
            c.save(); c.translate(x, y); c.rotate(Math.sin(t * 8) * 0.15);
            M.box(c, -60, -36, 120, 72, 22, '#ffd23f');
            [[-30, -10, 9], [10, 8, 11], [32, -14, 7], [-8, 18, 6]].forEach(function (b) { M.kreis(c, b[0], b[1], b[2], '#e9b824', 0); });
            M.kreis(c, -40, -46, 14, 'rgba(255,255,255,.95)', 3); M.kreis(c, 46, -44, 10, 'rgba(255,255,255,.95)', 3);
            c.restore();
        } else if (id === 'buerste') {
            c.save(); c.translate(x, y);
            M.kreis(c, 0, 0, 70, '#4361ee');
            c.save(); c.rotate(s.buersteDreh); c.strokeStyle = '#7b9bff'; c.lineWidth = 6;
            for (var i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(18, 0); c.lineTo(62, 0); c.stroke(); }
            c.restore();
            M.kreis(c, 0, 0, 22, '#a0673a', 5);
            c.restore();
        } else if (id === 'dusche') {
            c.save();
            var g = c.createLinearGradient(0, 230, 0, y + 60);
            g.addColorStop(0, 'rgba(144,224,239,.7)'); g.addColorStop(1, 'rgba(144,224,239,.15)');
            c.fillStyle = g; c.fillRect(x - 60, 230, 120, Math.max(0, y + 60 - 230));
            c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4;
            for (var dx = -48; dx <= 48; dx += 16) { var off = (t * 900 + dx * 7) % 60; for (var yy = 236 + off; yy < y + 40; yy += 60) { c.beginPath(); c.moveTo(x + dx, yy); c.lineTo(x + dx, yy + 26); c.stroke(); } }
            c.restore();
            M.box(c, x - 8, 150, 16, 60, 4, '#868e96', 4);
            c.beginPath(); c.moveTo(x - 76, 236); c.quadraticCurveTo(x, 180, x + 76, 236); c.closePath(); M.fuell(c, '#adb5bd');
        } else if (id === 'foehn') {
            c.save(); c.translate(x - 110, y - 50); c.rotate(0.35 + Math.sin(t * 20) * 0.03);
            M.box(c, -60, -34, 96, 60, 26, '#f15bb5'); M.box(c, -42, 10, 32, 66, 12, '#f15bb5');
            M.box(c, 28, -24, 28, 40, 8, '#868e96'); M.kreis(c, -22, -6, 12, '#ffd6ec', 4);
            c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 5;
            for (var k = 0; k < 3; k++) { var o = ((t * 3 + k / 3) % 1) * 70; c.beginPath(); c.moveTo(64 + o, -16 + k * 14); c.lineTo(84 + o, -18 + k * 14); c.stroke(); }
            c.restore();
        } else if (id === 'glanz') {
            c.save(); c.translate(x, y); c.rotate(Math.sin(t * 10) * 0.3);
            M.box(c, -48, -30, 96, 60, 24, '#fff3b0');
            M.stern(c, 0, 0, 20, '#ffd23f', 3, 4, 0.4);
            c.restore();
        } else if (id === 'lack') {
            c.save(); c.translate(x - 70, y - 70); c.rotate(-0.6);
            M.box(c, -28, -40, 56, 96, 14, FARBEN[s.farbeWahl][0]);
            M.box(c, -14, -62, 28, 24, 6, '#868e96'); M.box(c, -26, 0, 52, 14, 0, 'rgba(255,255,255,.5)', 0);
            c.restore();
            c.fillStyle = M.rgba(FARBEN[s.farbeWahl][0], 0.35); c.beginPath(); c.arc(x, y, 50, 0, TAU); c.fill();
        }
        if (!f) { return; }
    }

    // ---------------------------------------------------------------- tile preview
    function kachelMalen(c, w, h, t) {
        var g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#9be7ff'); g.addColorStop(1, '#d8f6ff');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2.5;
        for (var x = 0; x < w; x += 44) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        for (var y = 0; y < h; y += 44) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.fillStyle = '#a9b4c2'; c.fillRect(0, h - 52, w, 52);
        M.box(c, 0, 26, w, 20, 0, '#ff6b6b', 4);
        for (var i = 0; i < 6; i++) { var ph = ((t * 0.8 + i * 0.17) % 1); M.ellipse(c, 30 + i * (w - 60) / 5, 52 + ph * (h - 120), 4, 6, M.rgba('#4cc9f0', 1 - ph * 0.6), 0); }
        AF.fz.male(c, 'auto', w / 2, h - 40, 1.0, { farbe: '#e63946', form: 0, rad: 0 });
        // foam on the car
        var bl = [[-90, -120, 22], [-60, -134, 18], [-20, -140, 20], [20, -128, 24], [60, -100, 18], [-110, -86, 16], [90, -80, 15], [-40, -96, 14]];
        bl.forEach(function (b, j) {
            var wob = Math.sin(t * 3 + j) * 2;
            M.kreis(c, w / 2 + b[0] * 1.15, h - 40 + b[1] * 1.1 + wob, b[2] * 1.15, '#ffffff', 3);
        });
        // rising bubbles
        for (var k = 0; k < 7; k++) {
            var by = h - 60 - ((t * 50 + k * 47) % (h - 60)), bx = w / 2 - 140 + k * 46 + Math.sin(t * 2 + k) * 10;
            c.beginPath(); c.arc(bx, by, 7 + (k % 3) * 3, 0, TAU); c.fillStyle = 'rgba(200,240,255,.35)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
        }
        // brush roller moving back and forth
        var rx = w / 2 + Math.sin(t * 1.3) * (w * 0.33);
        c.save(); c.translate(rx, 0); c.scale(0.62, 1); walze(c, 0, 48, h - 200, t * 3, '#4361ee'); c.restore();
    }
})();
