/* AutoFUN - baustelle.js: tile 5 "Buddel-Baustelle". A digger, a cut-open sandbox and tipper trucks.
   Two ways to play, both always on (no switch):
     hold / drag   the bucket follows the finger (inverse kinematics; the digger drives along when the arm is too short);
                   it fills itself in the sand; letting go empties it there - build hills, dig holes, load the truck
     tap           on sand: the digger does the whole job alone (drive, scoop, lift, tip into the truck)
                   on the digger, truck, worker, dog, cloud, sun: they answer
   Sand = height field (KB columns, s.h[i] = y of the surface) that slides at its angle of rest; tipped sand flies as grains
   that carry volume and land in the truck or on the field, so no sand appears or vanishes on the way.
   Treasures stick visibly in the sand; dug out they fly to the shelf (kept in 'bau-schaetze').
   A full truck leaves; when little sand is left the next one brings a load and tips it.
   Demo names: graben (bucket in the sand), voll (loaded, over the truck), schatz, lieferung, fast (truck needs one load). */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal, FZ = AF.fz, TAU = Math.PI * 2;
    var KB = 8, BODEN = 958, STAND = 644, S = 1.12;      // column width, floor of the box, where vehicles stand, digger scale
    var L1 = 230 * S, L2 = 165 * S, FASST = 11500, RUTSCH = 6.4;   // arm lengths, sand per bucket (units^2), max step between columns
    var LKW = 0.94, LADUNGEN = 3;
    var FARBEN = ['#f77f00', '#e63946', '#2a9d8f', '#4361ee', '#9b5de5'];
    var SCHATZ = {
        knochen: 'Ein Dino-Knochen!', truhe: 'Eine Schatzkiste!', stiefel: 'Iiih, ein alter Stiefel!', edelstein: 'Ein Edelstein! Wie der funkelt!',
        ball: 'Ein Ball!', ente: 'Eine Badeente! Quak!', schnecke: 'Eine versteinerte Schnecke!', schluessel: 'Ein goldener Schlüssel!'
    };
    var ARTEN = Object.keys(SCHATZ);

    // ---------- drawing of the finds, about 70 units wide, centre 0,0 ----------
    function schatz(c, art, x, y, sk, dreh) {
        c.save(); c.translate(x, y); c.rotate(dreh || 0); c.scale(sk, sk);
        switch (art) {
        case 'knochen':
            M.kreise(c, [[-28, -9, 11], [-28, 9, 11], [28, -9, 11], [28, 9, 11]]); M.fuell(c, '#fff8e7', 5);
            M.box(c, -26, -8, 52, 16, 4, '#fff8e7', 5); c.fillStyle = '#fff8e7'; c.fillRect(-30, -6, 60, 12); break;
        case 'truhe':
            M.box(c, -32, -6, 64, 32, 5, '#a0673a', 5);
            c.beginPath(); c.moveTo(-32, -6); c.quadraticCurveTo(-32, -32, 0, -32); c.quadraticCurveTo(32, -32, 32, -6); c.closePath(); M.fuell(c, '#8d5524', 5);
            c.fillStyle = '#ffd23f'; c.fillRect(-24, -27, 7, 51); c.fillRect(17, -27, 7, 51); M.box(c, -8, -12, 16, 16, 3, '#ffd23f', 4); break;
        case 'stiefel':
            c.beginPath(); c.moveTo(-20, -32); c.lineTo(6, -32); c.lineTo(6, 2); c.quadraticCurveTo(34, 4, 32, 24); c.lineTo(-20, 24); c.closePath(); M.fuell(c, '#2a9d8f', 5);
            M.box(c, -24, 20, 60, 10, 4, '#21867a', 4); M.box(c, -23, -36, 32, 10, 4, '#52d1c2', 4); break;
        case 'edelstein':
            M.poly(c, [-30, -10, -14, -28, 14, -28, 30, -10, 0, 30], '#4cc9f0', 5); M.poly(c, [-12, -10, 12, -10, 0, 26], '#bdeeff', 0);
            c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.moveTo(-26, -10); c.lineTo(-13, -25); c.lineTo(-10, -10); c.fill(); break;
        case 'ball':
            M.kreis(c, 0, 0, 27, '#ffffff', 5); c.save(); c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.clip();
            ['#e63946', '#ffd23f', '#1d4ed8'].forEach(function (f, i) { c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 30, i * TAU / 3, i * TAU / 3 + TAU / 6); c.fill(); }); c.restore(); break;
        case 'ente': M.ente(c, -2, 32, 0.78, { schwimmt: true }); break;
        case 'schnecke':
            M.kreis(c, 0, 0, 28, '#c9ada7', 5); c.beginPath();
            for (var a = 0; a < 15; a += 0.3) { var r = 24 - a * 1.55; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.lineWidth = 5; c.strokeStyle = '#7d6761'; c.stroke(); break;
        case 'schluessel':
            c.beginPath(); c.arc(-18, 0, 15, 0, TAU); c.lineWidth = 17; c.strokeStyle = M.LINIE; c.stroke(); c.lineWidth = 8; c.strokeStyle = '#ffd23f'; c.stroke();
            M.box(c, -4, -5, 38, 10, 3, '#ffd23f', 4); M.box(c, 16, 3, 7, 13, 2, '#ffd23f', 3.5); M.box(c, 27, 3, 7, 10, 2, '#ffd23f', 3.5); break;
        }
        c.restore();
    }

    // ---------- sand ----------
    function hAn(s, x) { return s.h[AF.klemm(Math.round(x / KB), 0, s.n - 1)]; }
    function menge(s) { var v = 0, i; for (i = 0; i < s.n; i++) { v += BODEN - s.h[i]; } return v * KB; }
    function neuerSand(s) {
        var i; s.n = Math.ceil(s.w / KB) + 2; s.h = [];
        for (i = 0; i < s.n; i++) {
            var x = i * KB, u = (x - s.w * 0.52) / 190;
            s.h[i] = 716 - Math.sin(x * 0.011) * 10 - 92 * Math.exp(-u * u);
        }
        s.voll0 = menge(s);
    }
    function rutsche(s, dt) {
        var i, k, d, h = s.h, wach = false;
        for (k = 0; k < 4; k++) {
            for (i = 0; i < s.n - 1; i++) {
                d = h[i + 1] - h[i];
                if (d > RUTSCH) { d = (d - RUTSCH) * 0.3; h[i] += d; h[i + 1] -= d; wach = true; }
                else if (d < -RUTSCH) { d = (d + RUTSCH) * 0.3; h[i] += d; h[i + 1] -= d; wach = true; }
            }
        }
        // sharp peaks and notches round off a little, gentle slopes stay as they are
        for (i = 1; i < s.n - 1; i++) { d = (h[i - 1] + h[i + 1]) / 2 - h[i]; if (d > 1.1 || d < -1.1) { d = (d - (d > 0 ? 1.1 : -1.1)) * 0.5; h[i] += d; h[i - 1] -= d / 2; h[i + 1] -= d / 2; } }
        return wach;
    }
    // sand arriving at x: spread over a few columns so it forms a heap, not a needle
    function lege(s, x, v) {
        var m = Math.round(x / KB), i, z = 0, k = AF.klemm(m, 2, s.n - 3);
        for (i = -2; i <= 2; i++) { z += 3 - Math.abs(i); }
        for (i = -2; i <= 2; i++) { s.h[k + i] -= v * (3 - Math.abs(i)) / z / KB; }
    }
    function vergrabe(s, anzahl) {
        var fehlt = AF.mische(ARTEN.filter(function (a) { return !s.regal[a] && !s.schaetze.some(function (q) { return q.art === a; }); }));
        while (anzahl-- > 0) {
            var art = fehlt.pop() || AF.wahl(ARTEN), x, versuch = 0;
            do { x = AF.zz(s.w * 0.36, s.w * 0.8); versuch++; } while (versuch < 20 && s.schaetze.some(function (q) { return Math.abs(q.x - x) < 120; }));
            s.schaetze.push({ art: art, x: x, y: AF.klemm(hAn(s, x) + AF.zz(64, 140), 0, BODEN - 38), dreh: AF.zz(-0.5, 0.5), vy: 0, neu: s.t });
        }
    }

    // ---------- arm ----------
    // joint angles that bring the middle of the bucket to s.tip; wink = direction of the bucket
    function arm(s) {
        var z = s.z, w = s.wink, sx = s.basis + 140 * S, sy = STAND - 132 * S;
        var hx = s.tip.x - (Math.cos(w) * 40 - Math.sin(w) * 6) * S, hy = s.tip.y + (Math.sin(w) * 40 + Math.cos(w) * 6) * S;
        var dx = hx - sx, dy = hy - sy, d = Math.sqrt(dx * dx + dy * dy), max = (L1 + L2) * 0.992, min = 105 * S;
        if (d > max || d < min) { var k = AF.klemm(d, min, max) / (d || 1); dx *= k; dy *= k; d *= k; }
        var a = Math.atan2(-dy, dx) + Math.acos(AF.klemm((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
        var a2 = Math.atan2(-(dy + Math.sin(a) * L1), dx - Math.cos(a) * L1);
        z.arm1 = a; z.arm2 = a - a2; z.loeffel = a2 - w;
        var p = FZ.punkt('bagger', 'loeffel', z);
        return FZ.welt(s.basis, STAND, S, 1, p);
    }
    function lkwMulde(s) { var x = s.lkw.x; return { x: x - 50 * LKW, l: x - 205 * LKW, r: x + 108 * LKW, y: STAND - 6 - 160 * LKW }; }
    function lkwDa(s) { return s.lkw.phase === 'wartet'; }

    function kippe(s) {
        if (s.last < 0.04 || s.leert > 0) { return; }
        s.leert = 0.55; s.leertMenge = s.last; AF.ton.spiel('erde', { abstand: 200 });
    }
    function auftrag(s, x, y) {               // tap: the whole job, step by step
        x = AF.klemm(x, s.basisMin + 330, s.w - 70);
        s.jobs = [{ x: x, y: hAn(s, x) - 60, dicht: 60 }, { x: x - 30, tiefer: AF.klemm(y - hAn(s, x) + 20, 84, 170), bis: function () { return s.last > 0.93; }, max: 1.5 }, { x: x + 40, y: hAn(s, x) - 150, dicht: 70 }];
        s.jobs.push({ lkw: true, dicht: 46 }, { kippen: true });
    }

    // ---------- trucks ----------
    function lkwNeu(s, bringt) {
        s.lkw = { x: s.w + 330, ziel: s.w - 205, phase: 'kommt', v: 0, ladung: bringt ? 1 : 0, bringt: bringt, kipp: 0, rad: 0, farbe: s.lkwFarbe = AF.wahl(FARBEN.filter(function (f) { return f !== s.lkwFarbe; })), huepf: -9 };
        s.piep = AF.ton.schleife('rueckwarn');
    }
    function lkwSchritt(s, dt) {
        var L = s.lkw, vx = L.x;
        if (L.phase === 'kommt') {
            L.x = Math.max(L.ziel, L.x - Math.max(40, Math.min(230, (L.x - L.ziel) * 1.6)) * dt);
            if (L.x <= L.ziel + 1) {
                if (s.piep) { s.piep.stop(); s.piep = null; }
                L.phase = L.bringt ? 'kippt' : 'wartet'; L.t = 0; AF.ton.spiel('hupe', { art: 'lkw' });
                if (L.bringt) { AF.stimme.sag('Achtung, neuer Sand kommt!'); s.hydLkw = AF.ton.schleife('hydraulik'); s.hydLkw.setze('wert', 0.6); }
                else if (!s.gesagt) { s.gesagt = true; AF.stimme.sag('Lade den Kipper voll!'); }
            }
        } else if (L.phase === 'kippt') {
            L.t += dt; L.kipp = AF.klemm(L.t < 5.6 ? L.t / 2.2 : (7.4 - L.t) / 1.8, 0, 1);
            if (L.kipp > 0.45 && L.ladung > 0) {
                var k = FZ.welt(L.x, STAND - 6, LKW, 1, FZ.punkt('kipper', 'kante', {})), rate = s.bringMenge / 2.8 * dt;
                L.ladung = Math.max(0, L.ladung - dt / 2.8);
                s.rieselt += rate;
                while (s.rieselt > 420) { s.rieselt -= 420; korn(s, k.x + AF.zz(-14, 6), k.y - 26, AF.zz(-420, -40), AF.zz(-60, 60), 420); }
                AF.ton.spiel('erde', { abstand: 420, laut: 0.7 });
            }
            if (L.t > 7.4) { if (s.hydLkw) { s.hydLkw.stop(); s.hydLkw = null; } L.kipp = 0; L.bringt = false; L.phase = 'wartet'; vergrabe(s, Math.max(0, 3 - s.schaetze.length)); AF.stimme.sag('So viel Sand! Jetzt kannst du wieder buddeln!'); }
        } else if (L.phase === 'faehrt') {
            L.v += 210 * dt; L.x += L.v * dt;
            if (Math.random() < dt * 14) { s.fx.spritz('staub', L.x - 200, STAND - 10, 1, { vx: -80, streu: 30, r: 0.8 }); }
            if (L.x > s.w + 420) { lkwNeu(s, menge(s) < s.voll0 * 0.74); }
        }
        L.rad += (L.x - vx) / 36;
    }
    function lkwVoll(s) {
        var L = s.lkw; L.phase = 'faehrt'; L.v = 0; s.fuhren++;
        AF.ton.spiel('hupe', { art: 'lkw', doppelt: true });
        AF.feier({ x: s.w * 0.5, y: 330, lob: false }); AF.stimme.sag(AF.wahl(['Der Kipper ist voll! Super gebaggert!', 'Voll beladen! Gute Fahrt!', 'Toll! Die nächste Fuhre ist fertig!']), { vorrang: true });
        if (AF.nutzung) { AF.nutzung.ereignis('bau', 'kipper', 'voll beladen', 'Kipper'); }
    }

    // ---------- flying sand: every grain carries its volume ----------
    function korn(s, x, y, vx, vy, v) { s.korn.push({ x: x, y: y, vx: vx, vy: vy, v: v, r: AF.zz(8, 15), t: Math.random() * 3 }); }
    function koerner(s, dt) {
        var i, k, m = lkwMulde(s), da = lkwDa(s);
        for (i = s.korn.length - 1; i >= 0; i--) {
            k = s.korn[i]; var vorher = k.y;
            k.vy += 1500 * dt; k.x += k.vx * dt; k.y += k.vy * dt;
            if (da && k.x > m.l && k.x < m.r && vorher < m.y + 40 && k.y >= m.y) {
                s.korn.splice(i, 1);
                s.lkw.ladung = Math.min(1, s.lkw.ladung + k.v / (FASST * LADUNGEN * 0.9));
                if (s.lkw.ladung > 0.985) { s.lkw.ladung = 1; lkwVoll(s); da = false; }
            } else if (k.y >= hAn(s, k.x) || k.y > BODEN) {
                s.korn.splice(i, 1);
                lege(s, AF.klemm(k.x, 30, s.w - 30), k.v);
                if (Math.random() < 0.12) { s.fx.spritz('staub', k.x, k.y, 1, { vy: -30, streu: 30, r: 0.5 }); }
            }
        }
    }

    // ---------- treasures ----------
    function gefunden(s, q) {
        s.schaetze.splice(s.schaetze.indexOf(q), 1);
        q.t = 0; q.x0 = q.x; q.y0 = q.y; s.flug.push(q);
        AF.ton.spiel('stern'); AF.stimme.sag(SCHATZ[q.art], { vorrang: true });
        s.fx.spritz('stern', q.x, q.y, 10, { streu: 320 });
        if (q.art === 'ente') { AF.ton.spiel('quak'); }
        if (AF.nutzung) { AF.nutzung.ereignis('bau', 'schatz-' + q.art, 'ausgegraben'); }
    }
    function regalOrt(s, art) { return { x: s.w / 2 + (ARTEN.indexOf(art) - 3.5) * 92, y: 74 }; }
    function schatzSchritt(s, dt) {
        var i, q;
        for (i = s.schaetze.length - 1; i >= 0; i--) {
            q = s.schaetze[i];
            var ob = hAn(s, q.x);
            if (ob > q.y + 26) { q.vy += 1400 * dt; q.y = Math.min(ob - 26, q.y + q.vy * dt); } else { q.vy = 0; }      // it lost its ground
            q.frei = ob > q.y - 6;
            // the bucket takes it along: in the sand next to it, or lying free
            if (s.t - q.neu > 0.5 && AF.abst(s.ist.x, s.ist.y, q.x, q.y) < (q.frei ? 92 : 62) && (s.last > 0.12 || q.frei)) { gefunden(s, q); }
        }
        for (i = s.flug.length - 1; i >= 0; i--) {
            q = s.flug[i]; q.t += dt;
            if (q.t > 1.5) {
                s.flug.splice(i, 1); s.regal[q.art] = 1; AF.merk('bau-schaetze', s.regal); s.blink[q.art] = s.t; AF.ton.spiel('ding', { f: 1047 });
                if (ARTEN.every(function (a) { return s.regal[a]; })) {
                    s.alle = s.t; AF.feier({ lob: false }); AF.stimme.sag('Du hast alle Schätze gefunden! Du bist ein echter Schatzsucher!', { vorrang: true });
                    s.regalLeer = s.t + 6; s.pokale++; AF.merk('bau-pokale', s.pokale);
                    if (AF.nutzung) { AF.nutzung.ereignis('bau', 'schatz-regal', 'alle Schätze gefunden', 'Schatz-Regal'); }
                }
                if (s.schaetze.length < 2) { vergrabe(s, 1); }
            }
        }
        if (s.regalLeer && s.t > s.regalLeer) { s.regalLeer = 0; s.regal = {}; AF.merk('bau-schaetze', s.regal); }
    }

    // ---------- background: painted once ----------
    function hintergrund(s) {
        var k = AF.leinwand().width / s.w, cv = document.createElement('canvas');
        cv.width = Math.ceil(s.w * k); cv.height = Math.ceil(AF.H * k);
        var c = cv.getContext('2d'); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round';
        var w = s.w, i;
        M.himmel(c, w, 690, 0); c.save(); c.translate(0, STAND - 716);
        c.fillStyle = 'rgba(255,255,255,.45)';
        for (i = 0; i < 9; i++) { c.fillRect(i * w / 8 - 40, 470 - ((i * 53) % 130), 96, 300); }
        M.huegel(c, 0, w, 610, 60, '#a8dd8b', 0.6, 2); M.huegel(c, 0, w, 650, 46, '#86d06c', 2, 3);
        // house shell with scaffolding
        var hx = w * 0.3; M.box(c, hx, 400, 240, 270, 4, '#e07a5f'); c.fillStyle = '#c9654b';
        for (i = 0; i < 42; i++) { c.fillRect(hx + 10 + (i % 7) * 33, 412 + Math.floor(i / 7) * 42 + (i % 2) * 14, 26, 9); }
        [[30, 450], [148, 450], [30, 560], [148, 560]].forEach(function (f) { M.box(c, hx + f[0], f[1], 62, 70, 3, '#5b6275', 5); });
        for (i = 0; i < 4; i++) { M.linie(c, hx - 18 + i * 92, 372, hx - 18 + i * 92, 676, '#adb5bd', 7); } for (i = 0; i < 3; i++) { M.linie(c, hx - 26, 430 + i * 96, hx + 268, 430 + i * 96, '#d8a657', 11); }
        // tower crane (below the shelf)
        c.save(); c.translate(0, 100);
        var kx = w * 0.62; M.linie(c, kx, 576, kx, 190, '#ffc300', 20); for (i = 0; i < 9; i++) { M.linie(c, kx - 9, 230 + i * 38, kx + 9, 250 + i * 38, M.LINIE, 3); }
        M.linie(c, kx - 120, 196, kx + 300, 196, '#ffc300', 15); M.linie(c, kx, 150, kx + 280, 192, M.LINIE, 4); M.linie(c, kx, 150, kx - 110, 192, M.LINIE, 4); M.linie(c, kx, 200, kx, 148, '#ffc300', 14);
        M.box(c, kx - 128, 192, 54, 40, 5, '#8d99ae'); M.box(c, kx - 20, 200, 42, 44, 6, '#4cc9f0');
        M.linie(c, kx + 220, 200, kx + 220, 330, M.LINIE, 4); M.box(c, kx + 170, 330, 100, 24, 4, '#a0673a'); c.restore();
        // fence and packed ground
        for (i = 0; i < w; i += 70) { M.box(c, i, 612, 58, 62, 5, i / 70 % 2 ? '#ffffff' : '#e63946', 4); }
        c.fillStyle = '#c08a56'; c.fillRect(0, 668, w, 440); c.fillStyle = '#a97443'; for (i = 0; i < w; i += 58) { c.fillRect(i, 696 + (i * 7) % 22, 34, 6); }
        c.restore(); s.hg = cv;
    }

    AF.spiel('baustelle', {
        name: 'Baustelle!',
        start: function (s) {
            s.fx = AF.fx.neu(); s.z = { kette: 0 }; s.korn = []; s.schaetze = []; s.flug = []; s.blink = {}; s.jobs = [];
            s.regal = AF.lies('bau-schaetze', {}); s.pokale = AF.lies('bau-pokale', 0); s.fuhren = 0; s.rieselt = 0; s.last = 0; s.leert = 0; s.ruhe = 0;
            s.basisMin = 212; s.basis = 330; s.vBasis = 0; s.wink = -0.5; s.tip = { x: 740, y: 560 }; s.ist = { x: 740, y: 560 }; s.ziel = null; s.tupf = {};
            s.bringMenge = FASST * LADUNGEN * 1.35;
            neuerSand(s); hintergrund(s); vergrabe(s, 3); lkwNeu(s, false);
            s.motor = AF.ton.schleife('motor', { art: 'bagger', gas: 0.1, laut: 0.75 }); s.hyd = AF.ton.schleife('hydraulik'); s.kratz = AF.ton.schleife('buerste', { laut: 0.45 });
            s.punkte = []; for (var i = 0; i < 150; i++) { s.punkte.push([Math.random(), AF.zz(600, BODEN), AF.zz(2, 5), i % 3]); }
            setTimeout(function () { if (!s.aus && !s.ziel) { AF.stimme.sag('Buddel im Sand! Da stecken Schätze drin!'); } }, 900);
            arm(s);
        },
        groesse: function (s) {
            if (!s.h) { return; }
            var alt = s.h; s.n = Math.ceil(s.w / KB) + 2;
            s.h = []; for (var i = 0; i < s.n; i++) { s.h[i] = alt[Math.min(alt.length - 1, i)]; }
            s.lkw.ziel = s.w - 205; if (s.lkw.phase === 'wartet') { s.lkw.x = s.lkw.ziel; }
            hintergrund(s);
        },
        ende: function () { /* the kernel stops the loops */ },

        schritt: function (s, dt) {
            // where should the bucket go?
            var wohin = null, i, job = s.jobs[0], m;
            if (s.ziel) { wohin = s.ziel; s.jobs = []; }
            else if (job) {
                job.t = (job.t || 0) + dt;
                if (job.lkw) {
                    if (lkwDa(s)) { m = lkwMulde(s); wohin = { x: m.x - 10, y: m.y - 78 }; } else { wohin = { x: s.tip.x, y: Math.min(s.tip.y, 470) }; job.t = 0; }
                } else if (job.kippen) { if (!job.los) { job.los = true; kippe(s); } wohin = { x: s.tip.x, y: s.tip.y }; if (s.leert <= 0 && job.t > 0.3) { s.jobs.shift(); } }
                else if (job.tiefer) { wohin = { x: job.x, y: Math.min(BODEN - 40, hAn(s, job.x) + job.tiefer) }; if (job.bis() || job.t > job.max) { s.jobs.shift(); } }
                else { wohin = job; }
                if (job.dicht && wohin && AF.abst(s.ist.x, s.ist.y, wohin.x, wohin.y) < job.dicht) { s.jobs.shift(); }
                if (job.t > 7) { s.jobs = []; }
            }
            // digger drives so that the arm reaches comfortably
            if (wohin) {
                var ab = wohin.x - s.basis, soll = ab < 335 ? wohin.x - 335 : (ab > 545 ? wohin.x - 545 : s.basis);
                soll = AF.klemm(soll, s.basisMin, s.w - 560);
                s.vBasis = AF.hin(s.vBasis, AF.klemm((soll - s.basis) * 3, -300, 300), dt, 7);
            } else { s.vBasis = AF.hin(s.vBasis, 0, dt, 7); }
            s.basis += s.vBasis * dt; s.z.kette = (s.z.kette || 0) + s.vBasis * dt / S;
            s.z.federn = Math.abs(s.vBasis) > 30 ? Math.sin(s.t * 30) * 1.6 : AF.hin(s.z.federn || 0, Math.sin(s.t * 21) * 0.6, dt, 9);
            // bucket follows, not faster than hydraulics can
            var vx = s.tip.x, vy = s.tip.y;
            if (wohin) {
                var zy = AF.klemm(wohin.y, 190, BODEN - 36), zx = AF.klemm(wohin.x, s.basis + 250, s.w - 40);
                var dx = zx - s.tip.x, dy = zy - s.tip.y, d = Math.sqrt(dx * dx + dy * dy), zug = s.imSand ? 620 : 1150;
                var g = Math.min(d, Math.min(zug, d * 8) * dt); if (d > 0.5) { s.tip.x += dx / d * g; s.tip.y += dy / d * g; }
            } else { s.tip.x += s.vBasis * dt; }
            var tempo = AF.abst(vx, vy, s.tip.x, s.tip.y) / dt;
            // bucket direction: open for scooping, level when it carries, turned over when it empties
            var unter = s.tip.y + 34 - hAn(s, s.tip.x);
            s.imSand = unter > 6;
            var winkZiel = s.leert > 0 ? -2.15 : (s.last > 0.55 ? -0.02 : (unter > -70 ? -0.95 + s.last * 1.2 : -0.45 + s.last * 0.4));
            s.wink = AF.hin(s.wink, winkZiel, dt, s.leert > 0 ? 11 : 6);
            s.ist = arm(s);
            // scoop
            var biss = 0;
            if (s.imSand && s.leert <= 0) {
                var a = Math.round((s.ist.x - 50) / KB), e = Math.round((s.ist.x + 46) / KB), frei = (1 - s.last) * FASST;
                for (i = Math.max(1, a); i <= Math.min(s.n - 2, e); i++) {
                    var rund = Math.abs(i * KB - s.ist.x) / 50, unten = Math.min(BODEN, s.ist.y + 36 - rund * rund * 26);
                    if (s.h[i] < unten) { var nimm = Math.min((unten - s.h[i]) * KB, 5200 * dt, frei); if (nimm > 0) { s.h[i] += nimm / KB; frei -= nimm; biss += nimm; } }
                }
                s.last = AF.klemm(s.last + biss / FASST, 0, 1);
                if (biss > 0 && Math.random() < dt * 20) { s.fx.spritz('erde', s.ist.x + AF.zz(-40, 40), hAn(s, s.ist.x), 1, { vy: -160, streu: 80, farbe: '#d9a55b', r: 0.7 }); }
                if (s.last > 0.97 && !s.vollTon) { s.vollTon = true; AF.ton.spiel('plopp'); }
            }
            if (s.last < 0.5) { s.vollTon = false; }
            s.kratz.setze('tempo', biss > 0 ? 0.55 : 0);
            // empty
            if (s.leert > 0) {
                s.leert -= dt;
                var n = Math.max(1, Math.round(dt / 0.55 * 24)), v = Math.min(s.last, s.leertMenge * dt / 0.42);
                s.last -= v; if (v > 0) { for (i = 0; i < n; i++) { korn(s, s.ist.x + AF.zz(-30, 34), s.ist.y + AF.zz(4, 34), AF.zz(-35, 45), AF.zz(20, 120), v * FASST / n); } }
                if (s.leert <= 0 && s.last > 0.001) { korn(s, s.ist.x, s.ist.y + 30, 0, 50, s.last * FASST); s.last = 0; }
            }
            // held over the truck: it empties by itself, the child need not know about letting go
            m = lkwMulde(s);
            if (s.ziel && s.last > 0.3 && lkwDa(s) && s.ist.x > m.l + 40 && s.ist.x < m.r - 20 && s.ist.y < m.y + 10) { s.ueber = (s.ueber || 0) + dt; if (s.ueber > 0.3) { s.ueber = 0; kippe(s); } } else { s.ueber = 0; }
            rutsche(s, dt); koerner(s, dt); lkwSchritt(s, dt); schatzSchritt(s, dt); s.fx.schritt(dt);
            s.hyd.setze('wert', AF.klemm(tempo / 1100, 0, 0.75)); s.motor.setze('gas', AF.klemm(0.08 + Math.abs(s.vBasis) / 420 + tempo / 2600, 0, 0.9));
            s.ruhe = s.ziel || s.jobs.length ? 0 : s.ruhe + dt;
            if (s.ruhe > 14) { s.ruhe = 5; AF.stimme.sag('Tipp in den Sand! Dann baggert der Bagger!'); }
        },

        male: function (s, c) {
            var w = s.w, t = s.t, i, L = s.lkw, m;
            c.drawImage(s.hg, 0, 0, w, AF.H);
            M.sonne(c, w - 120, 110, 48, t); s.wolken = [(t * 9 + 300) % (w + 300) - 150, (t * 6 + w * 0.7) % (w + 300) - 150];
            M.wolke(c, s.wolken[0], 215, 0.9); M.wolke(c, s.wolken[1], 285, 0.65, 0.85);
            // worker and dog
            var bx = w * 0.3 + 300; M.person(c, bx, STAND - 10, 0.92, 'bau', { t: t, winken: t - (s.tupf.mann || -9) < 1.6 || L.phase === 'kommt' ? 1 : 0 });
            var hs = t - (s.tupf.hund || -9) < 0.7 ? Math.sin((t - s.tupf.hund) / 0.7 * Math.PI) * 60 : 0; M.hund(c, bx + 110, STAND - 8 - hs, 0.62, { t: t, mundAuf: hs > 0 });
            // truck
            var hu = Math.max(0, 1 - (t - L.huepf) / 0.5) * Math.sin((t - L.huepf) * 25) * 7;
            M.schatten(c, L.x, STAND - 2, 225 * LKW);
            FZ.male(c, 'kipper', L.x, STAND - 6, LKW, { kipp: L.kipp, ladung: L.ladung, ladungFarbe: '#e0b060', farbe: L.farbe, rad: L.rad, federn: hu, licht: L.phase === 'kommt' || L.phase === 'kippt' ? t : null });
            if (lkwDa(s) && (s.last > 0.5 || s.ruhe > 4)) {             // the truck invites: arrow over the bed
                m = lkwMulde(s); var pf = Math.sin(t * 5) * 12;
                M.poly(c, [m.x - 34, m.y - 130 + pf, m.x + 34, m.y - 130 + pf, m.x, m.y - 84 + pf], '#ffd23f', 6);
            }
            // digger
            M.schatten(c, s.basis, STAND + 4, 190 * S);
            s.z.ladung = 0; s.z.licht = Math.abs(s.vBasis) > 25 ? t : null;
            FZ.male(c, 'bagger', s.basis, STAND, S, s.z);
            if (s.last > 0.02) {                                      // sand in the bucket, in the colour of the sand
                var wi = s.wink, b2 = FZ.punkt('bagger', 'alle', s.z).b2, bw = FZ.welt(s.basis, STAND, S, 1, b2);
                c.save(); c.translate(bw.x, bw.y); c.rotate(-wi); c.scale(S, S);
                c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(34, -24 - 40 * s.last, 70, -28); c.quadraticCurveTo(36, -12, 0, -12); c.closePath(); M.fuell(c, '#e0b060', 4); c.restore();
            }
            maleSand(s, c);
            for (i = 0; i < s.korn.length; i++) { var k = s.korn[i]; c.fillStyle = k.t > 1.5 ? '#e0b060' : '#cf9a48'; c.beginPath(); c.arc(k.x, k.y, k.r, 0, TAU); c.fill(); }
            s.fx.male(c);
            // shelf with the finds
            var y = 74; M.box(c, w / 2 - 386, y + 34, 772, 16, 6, '#a0673a', 5);
            ARTEN.forEach(function (a) {
                var o = regalOrt(s, a), hat = s.regal[a], bl = t - (s.blink[a] || -9);
                if (!hat) { c.save(); c.globalAlpha = 0.28; }
                schatz(c, a, o.x, y - (bl < 0.6 ? Math.sin(bl / 0.6 * Math.PI) * 24 : 0), hat ? 0.92 : 0.8, s.alle && t - s.alle < 6 ? Math.sin(t * 8 + o.x) * 0.3 : 0);
                if (!hat) { c.restore(); }
            });
            for (i = 0; i < Math.min(8, s.pokale); i++) { M.stern(c, w / 2 - 520 + (i % 4) * 34, y - 14 + Math.floor(i / 4) * 34, 15, '#ffd23f', 4); }
            s.flug.forEach(function (q) {
                var o = regalOrt(s, q.art), k1 = AF.klemm(q.t / 0.5, 0, 1), k2 = AF.ease.sanft(AF.klemm((q.t - 0.75) / 0.75, 0, 1));
                var gx = AF.misch(q.x0, w / 2, 0.35), x = AF.misch(AF.misch(q.x0, gx, AF.ease.raus(k1)), o.x, k2), yy = AF.misch(AF.misch(q.y0, 420, AF.ease.raus(k1)), o.y, k2), g = AF.misch(1 + 1.3 * AF.ease.feder(k1), 0.92, k2);
                c.save(); c.translate(x, yy); c.rotate(t); c.fillStyle = 'rgba(255,240,150,' + 0.5 * (1 - k2) + ')'; for (var j = 0; j < 10; j++) { c.rotate(TAU / 10); c.beginPath(); c.moveTo(-9, 0); c.lineTo(0, -62 * g); c.lineTo(9, 0); c.fill(); } c.restore();
                schatz(c, q.art, x, yy, g, Math.sin(q.t * 9) * 0.15 * (1 - k2));
            });
            if (s.ruhe > 4.5) { var hq = s.schaetze[0], hx = AF.klemm(hq ? hq.x : w / 2, s.basisMin + 330, w - 100); M.hand(c, hx + 17, hAn(s, hx) + 46, 1.1, t); }
        },

        runter: function (s, p) {
            s.ruhe = 0;
            var m = lkwMulde(s), i, q, bx = s.w * 0.3 + 300;
            if (p.y < 150 && Math.abs(p.x - s.w / 2) < 400) {
                i = AF.klemm(Math.round((p.x - s.w / 2) / 92 + 3.5), 0, 7); var a = ARTEN[i]; s.blink[a] = s.t;
                if (s.regal[a]) { AF.ton.spiel('ding', { f: 700 + i * 80 }); AF.stimme.sag(SCHATZ[a], { vorrang: true }); } else { AF.ton.spiel('plopp'); }
                return;
            }
            if (AF.abst(p.x, p.y, s.w - 120, 110) < 80) { AF.ton.spiel('lachen'); s.fx.spritz('stern', p.x, p.y, 8, { streu: 300 }); return; }
            for (i = 0; i < 2; i++) { if (s.wolken && Math.abs(p.x - s.wolken[i]) < 100 && Math.abs(p.y - [215, 285][i]) < 60) { AF.ton.spiel('tropf'); s.fx.spritz('tropfen', p.x, p.y + 40, 14, { streu: 60, vy: 60 }); return; } }
            if (Math.abs(p.x - bx) < 60 && p.y > STAND - 176 && p.y < STAND + 4 && s.last < 0.1) { s.tupf.mann = s.t; AF.ton.spiel('pfiff'); AF.stimme.sag(AF.wahl(['Hallo, Baggerfahrer!', 'Prima machst du das!', 'Weiter so!'])); return; }
            if (Math.abs(p.x - bx - 110) < 60 && p.y > STAND - 96 && p.y < STAND + 14 && s.last < 0.1) { s.tupf.hund = s.t; AF.ton.spiel('wuff'); return; }
            if (p.x > m.l - 10 && p.x < s.lkw.x + 240 && p.y > m.y - 60 && p.y < STAND + 10 && lkwDa(s)) {
                s.lkw.huepf = s.t;
                if (s.last > 0.1) { s.jobs = [{ lkw: true, dicht: 46 }, { kippen: true }]; AF.ton.spiel('klick'); } else { AF.ton.spiel('hupe', { art: 'lkw' }); }
                return;
            }
            if (Math.abs(p.x - s.basis) < 175 && p.y > STAND - 310 && p.y < STAND + 6) { AF.ton.spiel('hupe', { art: 'bagger' }); s.fx.spritz('rauch', s.basis - 98, STAND - 220, 4, { vy: -90, streu: 20, r: 0.6 }); s.z.federn = -14; return; }
            for (i = 0; i < s.schaetze.length; i++) { q = s.schaetze[i]; if (q.frei && AF.abst(p.x, p.y, q.x, q.y) < 70) { gefunden(s, q); return; } }
            AF.ton.spiel('tipp'); s.fx.spritz('staub', p.x, p.y, 3, { streu: 40, r: 0.5 });
            s.griff = { id: p.id, t: s.t, x: p.x, y: p.y };
        },
        zieh: function (s, p) {
            var g = s.griff; if (!g || g.id !== p.id) { return; }
            g.x = p.x; g.y = p.y;
            if (s.ziel || AF.abst(p.x, p.y, p.x0, p.y0) > 26) { s.ziel = { x: p.x, y: p.y }; }
        },
        hoch: function (s, p) {
            var g = s.griff; if (!g || g.id !== p.id) { return; }
            s.griff = null;
            if (s.ziel) { s.ziel = null; if (s.last > 0.1 && !s.imSand) { kippe(s); } }
            else if (s.last > 0.3 && p.y < hAn(s, p.x) - 30) { s.jobs = [{ x: p.x, y: p.y, dicht: 50 }, { kippen: true }]; }      // tap in the air with a full bucket: empty it there
            else { auftrag(s, p.x, p.y); }          // as deep as the child tapped
        },
        demo: function (s, name) {
            s.lkw.x = s.lkw.ziel; s.lkw.phase = 'wartet'; if (s.piep) { s.piep.stop(); s.piep = null; }
            if (name === 'graben') { s.ziel = { x: s.w * 0.55, y: 800 }; }
            if (name === 'voll') { s.last = 1; s.ziel = { x: lkwMulde(s).x - 150, y: 440 }; }
            if (name === 'schatz') { gefunden(s, s.schaetze[0]); s.regal = { ball: 1, truhe: 1, ente: 1 }; }
            if (name === 'lieferung') { for (var i = 0; i < s.n; i++) { s.h[i] = 880; } lkwNeu(s, true); s.lkw.x = s.lkw.ziel + 60; }
            if (name === 'fast') { s.lkw.ladung = 0.7; s.last = 1; s.jobs = [{ lkw: true, dicht: 46 }, { kippen: true }]; }
        },

        kachel: {
            platz: 5, farbe: '#f4a300',
            male: function (c, w, h, t) {
                M.himmel(c, w, h * 0.8, 0); M.sonne(c, w - 50, 50, 24, t);
                c.fillStyle = '#c08a56'; c.fillRect(0, h * 0.6, w, h);
                var k = (Math.sin(t * 1.1) + 1) / 2;
                FZ.male(c, 'kipper', w * 0.86, h * 0.66, 0.4, { ladung: 0.8, ladungFarbe: '#e0b060' });
                FZ.male(c, 'bagger', w * 0.27, h * 0.68, 0.52, { arm1: 0.35 + k * 0.45, arm2: 1.75 + (1 - k) * 0.25, loeffel: k > 0.5 ? -1.1 : 0.1, ladung: k > 0.4 ? 1 : 0 });
                c.beginPath(); c.moveTo(-20, h + 20);
                for (var x = -20; x <= w + 24; x += 12) { var u = (x - w * 0.62) / 60; c.lineTo(x, h * 0.78 - Math.sin(x * 0.03) * 5 - 34 * Math.exp(-u * u)); }
                c.lineTo(w + 24, h + 20); c.closePath(); M.fuell(c, '#e9bf72', 5);
                schatz(c, 'truhe', w * 0.3, h * 0.9, 0.62, -0.15); schatz(c, 'knochen', w * 0.56, h * 0.88, 0.62, 0.4); schatz(c, 'edelstein', w * 0.8, h * 0.91, 0.55, 0.1);
            }
        }
    });

    function maleSand(s, c) {
        var i, w = s.w, h = s.h;
        function rand(tiefer) { c.beginPath(); c.moveTo(-10, AF.H + 10); for (var j = 0; j < s.n; j += 1) { c.lineTo(j * KB, h[j] + tiefer); } c.lineTo(w + 20, AF.H + 10); c.closePath(); }
        rand(0); M.fuell(c, '#edc57c', 7);
        c.save(); rand(3); c.clip();
        rand(46); c.fillStyle = '#e0b060'; c.fill(); rand(120); c.fillStyle = '#d09a4a'; c.fill();
        var f = ['#c98f3f', '#f6dca6', '#b97e35'];
        s.punkte.forEach(function (p) { c.fillStyle = f[p[3]]; c.beginPath(); c.arc(p[0] * w, p[1], p[2], 0, TAU); c.fill(); });
        c.restore();
        // the finds, a little veiled by the sand as long as they are buried
        s.schaetze.forEach(function (q) {
            schatz(c, q.art, q.x, q.y, 1 + Math.sin(s.t * 2.2 + q.x) * 0.04, q.dreh);
            if (!q.frei) { c.fillStyle = 'rgba(214,164,84,.42)'; c.beginPath(); c.arc(q.x, q.y, 44, 0, TAU); c.fill(); }
            var g = (s.t * 0.7 + q.x) % 2; if (g < 0.5) { M.stern(c, q.x + 22, q.y - 20, 15 * Math.sin(g / 0.5 * Math.PI), '#ffffff', 0, 4, 0.25); }
        });
        // hard floor with stones and the wooden edge of the box
        c.fillStyle = '#8a5a2f'; c.fillRect(0, BODEN, w, 60); M.linie(c, 0, BODEN, w, BODEN, M.LINIE, 6);
        c.fillStyle = '#a87445'; for (i = 20; i < w; i += 96) { M.ellipse(c, i + (i * 13) % 30, BODEN + 22, 20, 10, '#a87445', 0); }
    }
})();
