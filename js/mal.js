/* AutoFUN - mal.js: drawing helpers in one cartoon style (thick dark outline, round shapes, bright colours).
   Everything in world units (screen height = 1000). Landscape, people, animals, fire, stars, buttons, icons.
   All functions take the 2D context first and leave fillStyle/strokeStyle changed but no transform. */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal = {};
    var TAU = Math.PI * 2;
    M.LINIE = '#2b2d42';
    M.LW = 6;
    M.F = {                       // palette
        rot: '#e63946', feuerrot: '#d62828', orange: '#f77f00', gelb: '#fcbf49', baugelb: '#ffc300', gruen: '#2a9d8f',
        gras: '#6cc551', grasDunkel: '#4ea43a', blau: '#1d4ed8', hellblau: '#4cc9f0', himmel: '#8fd3ff', weiss: '#ffffff',
        silber: '#dfe6ee', grau: '#8d99ae', dunkel: '#2b2d42', strasse: '#5c6370', haut: '#ffd6b0', hautDunkel: '#c68642',
        holz: '#a0673a', lila: '#9b5de5', pink: '#f15bb5', braun: '#8d5524', neongelb: '#d9f03a'
    };

    // ---- colour ----
    function hex(f) {
        var h = f.replace('#', '');
        if (h.length === 3) { h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
        return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
    }
    var tonCache = {};
    // k > 0 lighter (towards white), k < 0 darker (towards black); -1..1
    M.ton = function (farbe, k) {
        var key = farbe + k;
        if (tonCache[key]) { return tonCache[key]; }
        var r = hex(farbe), ziel = k > 0 ? 255 : 0, a = Math.abs(k);
        var e = '#' + r.map(function (v) { var x = Math.round(v + (ziel - v) * a); return (x < 16 ? '0' : '') + x.toString(16); }).join('');
        tonCache[key] = e;
        return e;
    };
    M.rgba = function (farbe, alpha) { var r = hex(farbe); return 'rgba(' + r[0] + ',' + r[1] + ',' + r[2] + ',' + alpha + ')'; };
    M.mischFarbe = function (f1, f2, t) {
        var a = hex(f1), b = hex(f2);
        return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
    };

    // ---- basic shapes ----
    M.rr = function (c, x, y, w, h, r) {
        r = Math.min(r, w / 2, h / 2);
        c.beginPath();
        c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r);
        c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r);
        c.arcTo(x, y, x + w, y, r);
        c.closePath();
    };
    // fill the current path and draw the outline (lw 0 = no outline)
    M.fuell = function (c, farbe, lw) {
        if (farbe) { c.fillStyle = farbe; c.fill(); }
        if (lw !== 0) { c.lineWidth = lw || M.LW; c.strokeStyle = M.LINIE; c.stroke(); }
    };
    M.box = function (c, x, y, w, h, r, farbe, lw) { M.rr(c, x, y, w, h, r); M.fuell(c, farbe, lw); };
    M.kreis = function (c, x, y, r, farbe, lw) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); M.fuell(c, farbe, lw); };
    M.ellipse = function (c, x, y, rx, ry, farbe, lw, winkel) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), winkel || 0, 0, TAU); M.fuell(c, farbe, lw); };
    M.poly = function (c, p, farbe, lw) {
        c.beginPath(); c.moveTo(p[0], p[1]);
        for (var i = 2; i < p.length; i += 2) { c.lineTo(p[i], p[i + 1]); }
        c.closePath(); M.fuell(c, farbe, lw);
    };
    M.linie = function (c, x1, y1, x2, y2, farbe, lw) {
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
        c.strokeStyle = farbe || M.LINIE; c.lineWidth = lw || M.LW; c.stroke();
    };
    M.schatten = function (c, x, y, rx, alpha) {
        c.beginPath(); c.ellipse(x, y, rx, rx * 0.12, 0, 0, TAU);
        c.fillStyle = 'rgba(0,0,0,' + (alpha == null ? 0.18 : alpha) + ')'; c.fill();
    };
    M.stern = function (c, x, y, r, farbe, lw, zacken, innen, winkel) {
        zacken = zacken || 5; innen = innen || 0.5; winkel = winkel || 0;
        c.beginPath();
        for (var i = 0; i < zacken * 2; i++) {
            var a = winkel - Math.PI / 2 + i * Math.PI / zacken, rr = i % 2 ? r * innen : r;
            if (i === 0) { c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } else { c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        }
        c.closePath(); M.fuell(c, farbe, lw);
    };
    M.herz = function (c, x, y, r, farbe, lw) {
        c.beginPath();
        c.moveTo(x, y + r * 0.9);
        c.bezierCurveTo(x - r * 1.4, y, x - r * 0.9, y - r * 1.1, x, y - r * 0.4);
        c.bezierCurveTo(x + r * 0.9, y - r * 1.1, x + r * 1.4, y, x, y + r * 0.9);
        c.closePath(); M.fuell(c, farbe, lw);
    };
    M.text = function (c, text, x, y, groesse, farbe, rand) {
        c.font = '900 ' + groesse + 'px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (rand) { c.lineWidth = rand; c.strokeStyle = M.LINIE; c.strokeText(text, x, y); }
        c.fillStyle = farbe || '#fff'; c.fillText(text, x, y);
    };

    // ---- sky and landscape ----
    // nacht 0 = day, 1 = night
    M.himmel = function (c, w, h, nacht) {
        nacht = nacht || 0;
        var g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, M.mischFarbe('#5ec4ff', '#0b1b48', nacht));
        g.addColorStop(1, M.mischFarbe('#d4f1ff', '#2c3e7a', nacht));
        c.fillStyle = g; c.fillRect(-5, -5, w + 10, h + 10);
    };
    M.wolke = function (c, x, y, s, alpha, farbe) {
        c.save(); c.globalAlpha = alpha == null ? 1 : alpha;
        c.beginPath();
        c.arc(x - 50 * s, y + 8 * s, 34 * s, 0, TAU);
        c.arc(x - 10 * s, y - 14 * s, 46 * s, 0, TAU);
        c.arc(x + 38 * s, y - 2 * s, 38 * s, 0, TAU);
        c.arc(x + 70 * s, y + 14 * s, 26 * s, 0, TAU);
        c.rect(x - 50 * s, y + 8 * s, 120 * s, 32 * s);
        c.fillStyle = farbe || '#fff'; c.fill();
        c.restore();
    };
    M.sonne = function (c, x, y, r, t, gesicht) {
        c.save(); c.translate(x, y); c.rotate((t || 0) * 0.3);
        c.fillStyle = '#ffd23f';
        for (var i = 0; i < 12; i++) {
            c.rotate(TAU / 12);
            c.beginPath(); c.moveTo(-r * 0.18, -r * 1.12); c.lineTo(0, -r * 1.55); c.lineTo(r * 0.18, -r * 1.12); c.closePath(); c.fill();
        }
        c.restore();
        M.kreis(c, x, y, r, '#ffd23f', 0);
        M.kreis(c, x, y, r * 0.82, '#ffe66d', 0);
        if (gesicht !== false) {
            M.kreis(c, x - r * 0.3, y - r * 0.15, r * 0.09, M.LINIE, 0);
            M.kreis(c, x + r * 0.3, y - r * 0.15, r * 0.09, M.LINIE, 0);
            c.beginPath(); c.arc(x, y + r * 0.05, r * 0.38, 0.2 * Math.PI, 0.8 * Math.PI);
            c.lineWidth = r * 0.08; c.strokeStyle = M.LINIE; c.stroke();
            M.kreis(c, x - r * 0.5, y + r * 0.2, r * 0.12, 'rgba(255,120,80,.45)', 0);
            M.kreis(c, x + r * 0.5, y + r * 0.2, r * 0.12, 'rgba(255,120,80,.45)', 0);
        }
    };
    M.mond = function (c, x, y, r) {
        c.save();
        // crescent = moon disc minus a second disc, done with a clip (destination-out would punch a black hole: the canvas is opaque)
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
        c.beginPath(); c.rect(x - r - 2, y - r - 2, 2 * r + 4, 2 * r + 4); c.arc(x + r * 0.45, y - r * 0.2, r * 0.85, 0, TAU, true);
        c.fillStyle = '#fff6c9'; c.fill();
        c.restore();
    };
    // twinkling stars spread over the sky (deterministic positions)
    M.sterne = function (c, w, h, t, alpha) {
        if (alpha <= 0) { return; }
        var r = AF.mal._sternFeld || (AF.mal._sternFeld = (function () {
            var z = [], i, seed = 7;
            function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
            for (i = 0; i < 70; i++) { z.push([rnd(), rnd(), rnd() * 6, 1 + rnd() * 2]); }
            return z;
        })());
        c.save(); c.fillStyle = '#fff';
        r.forEach(function (s) {
            c.globalAlpha = alpha * (0.5 + 0.5 * Math.sin(t * 2 + s[2]));
            c.beginPath(); c.arc(s[0] * w, s[1] * h, s[3] * 1.6, 0, TAU); c.fill();
        });
        c.restore();
    };
    // a band of rolling hills from y downwards
    M.huegel = function (c, x0, w, y, hoehe, farbe, phase, wellen) {
        wellen = wellen || 3;
        c.beginPath(); c.moveTo(x0, AF.H + 10);
        for (var x = 0; x <= w; x += 20) {
            c.lineTo(x0 + x, y - hoehe * (0.5 + 0.5 * Math.sin((x / w) * wellen * TAU + (phase || 0))));
        }
        c.lineTo(x0 + w, AF.H + 10); c.closePath();
        c.fillStyle = farbe; c.fill();
    };
    // several circles as separate sub-paths of one path
    function kreise(c, liste) {
        c.beginPath();
        liste.forEach(function (k) { c.moveTo(k[0] + k[2], k[1]); c.arc(k[0], k[1], k[2], 0, TAU); });
    }
    M.kreise = kreise;
    M.baum = function (c, x, y, s, art) {
        art = art || 0;
        M.box(c, x - 12 * s, y - 90 * s, 24 * s, 90 * s, 6 * s, M.F.holz, M.LW * Math.min(1, s));
        var lw = M.LW * Math.min(1, s);
        if (art === 1) {                          // pine
            M.poly(c, [x, y - 260 * s, x + 70 * s, y - 130 * s, x - 70 * s, y - 130 * s], '#2d8a4e', lw);
            M.poly(c, [x, y - 220 * s, x + 85 * s, y - 80 * s, x - 85 * s, y - 80 * s], '#2d8a4e', lw);
            M.poly(c, [x, y - 300 * s, x + 50 * s, y - 190 * s, x - 50 * s, y - 190 * s], '#38a35c', lw);
            return;
        }
        // outline of all circles first, then the fill of all circles on top: one round crown without inner lines
        kreise(c, [[x - 45 * s, y - 120 * s, 50 * s], [x + 45 * s, y - 125 * s, 52 * s], [x, y - 175 * s, 62 * s]]);
        M.fuell(c, art === 2 ? '#43aa5b' : '#4caf50', lw);
        kreise(c, [[x - 45 * s, y - 120 * s, 50 * s], [x + 45 * s, y - 125 * s, 52 * s], [x, y - 175 * s, 62 * s]]);
        c.fillStyle = art === 2 ? '#43aa5b' : '#4caf50'; c.fill();
        M.kreis(c, x - 20 * s, y - 195 * s, 20 * s, 'rgba(255,255,255,.18)', 0);
        if (art === 2) {
            [[-50, -125], [30, -150], [-10, -185], [55, -110], [-30, -160]].forEach(function (p) { M.kreis(c, x + p[0] * s, y + p[1] * s, 9 * s, '#e63946', lw * 0.6); });
        }
    };
    // German pillar hydrant: slim column, grey below, red jacket and cap, one outlet on each side
    M.hydrant = function (c, x, y, s) {
        c.save(); c.translate(x, y); c.scale(s, s);
        M.box(c, -20, -8, 40, 10, 3, '#6c757d', 4);
        M.box(c, -11, -58, 22, 52, 4, '#adb5bd', 4);
        [-1, 1].forEach(function (k) { M.box(c, k < 0 ? -30 : 10, -80, 20, 15, 4, '#ced4da', 4); });
        M.box(c, -15, -112, 30, 62, 8, '#d3222f', 4);
        c.fillStyle = '#ffffff'; c.fillRect(-13, -92, 26, 6);
        c.beginPath(); c.arc(0, -110, 15, Math.PI, Math.PI * 2); c.closePath(); M.fuell(c, '#d3222f', 4);
        M.box(c, -5, -133, 10, 11, 2, '#8d99ae', 3);
        c.restore();
    };
    M.busch = function (c, x, y, s, farbe) {
        var k = [[x - 30 * s, y - 22 * s, 28 * s], [x, y - 36 * s, 34 * s], [x + 32 * s, y - 20 * s, 26 * s]], f = farbe || '#3f9e45';
        c.save(); c.beginPath(); c.rect(x - 80 * s, y - 90 * s, 160 * s, 90 * s); c.clip();      // flat bottom on the ground
        kreise(c, k); M.fuell(c, f, M.LW * Math.min(1, s));
        kreise(c, k); c.fillStyle = f; c.fill();
        c.restore();
        M.linie(c, x - 58 * s, y, x + 58 * s, y, M.LINIE, M.LW * Math.min(1, s));
    };
    M.blume = function (c, x, y, s, farbe) {
        M.linie(c, x, y, x, y - 30 * s, '#3a7d2c', 4 * s);
        for (var i = 0; i < 5; i++) { var a = i * TAU / 5; M.kreis(c, x + Math.cos(a) * 9 * s, y - 32 * s + Math.sin(a) * 9 * s, 7 * s, farbe || '#f15bb5', 0); }
        M.kreis(c, x, y - 32 * s, 6 * s, '#ffd23f', 0);
    };
    M.gras = function (c, x0, w, y, farbe) {
        c.fillStyle = farbe || M.F.gras;
        c.fillRect(x0, y, w, AF.H - y + 10);
        c.fillStyle = M.F.grasDunkel;
        for (var x = x0 + 10; x < x0 + w; x += 46) {
            c.beginPath(); c.moveTo(x, y + 16); c.lineTo(x + 5, y + 2); c.lineTo(x + 10, y + 16); c.fill();
        }
    };
    // road band; versatz moves the centre dashes (scrolling)
    M.strasse = function (c, x0, w, y, hoehe, versatz) {
        c.fillStyle = M.F.strasse; c.fillRect(x0, y, w, hoehe);
        c.fillStyle = '#4a505b'; c.fillRect(x0, y, w, 8); c.fillRect(x0, y + hoehe - 8, w, 8);
        c.fillStyle = '#fff';
        var lang = 70, luecke = 60, start = -(((versatz || 0) % (lang + luecke)) + (lang + luecke)) % (lang + luecke);
        for (var x = x0 + start; x < x0 + w; x += lang + luecke) { c.fillRect(x, y + hoehe / 2 - 5, lang, 10); }
    };
    M.gehweg = function (c, x0, w, y, hoehe) {
        c.fillStyle = '#c9ced6'; c.fillRect(x0, y, w, hoehe);
        c.fillStyle = '#b3b9c3';
        for (var x = x0; x < x0 + w; x += 60) { c.fillRect(x, y, 3, hoehe); }
        c.fillStyle = '#9aa1ad'; c.fillRect(x0, y + hoehe - 6, w, 6);
    };
    // house: o = { farbe, dach, licht 0..1, tuer, stock (floors) }
    M.haus = function (c, x, y, w, h, o) {
        o = o || {};
        var farbe = o.farbe || '#f4a261', dach = o.dach || '#c0392b';
        M.box(c, x, y - h, w, h, 4, farbe);
        M.poly(c, [x - 18, y - h + 4, x + w / 2, y - h - w * 0.45, x + w + 18, y - h + 4], dach);
        var stock = o.stock || Math.max(1, Math.round(h / 110)), sp = w > 220 ? 3 : 2, i, j;
        var fw = w * 0.2, fh = Math.min(60, h / stock * 0.45);
        for (i = 0; i < stock; i++) {
            for (j = 0; j < sp; j++) {
                if (i === stock - 1 && o.tuer !== false && j === Math.floor(sp / 2) && sp === 3) { continue; }
                var fx = x + w * ((j + 0.5) / sp) - fw / 2, fy = y - h + (i + 0.3) * (h / stock);
                if (i === stock - 1 && o.tuer !== false && sp === 2 && j === 1) { continue; }
                M.box(c, fx, fy, fw, fh, 4, o.licht ? M.mischFarbe('#bde0fe', '#ffe066', o.licht) : '#bde0fe', 4);
                M.linie(c, fx + fw / 2, fy, fx + fw / 2, fy + fh, M.LINIE, 3);
            }
        }
        if (o.tuer !== false) {
            var tw = Math.min(54, w * 0.22), tx = sp === 3 ? x + w / 2 - tw / 2 : x + w * 0.75 - tw / 2;
            M.box(c, tx, y - 86, tw, 86, 6, '#8d5524', 5);
            M.kreis(c, tx + tw - 12, y - 42, 4, '#ffd23f', 0);
        }
    };
    M.ampel = function (c, x, y, s, zustand) {
        M.box(c, x - 6 * s, y - 150 * s, 12 * s, 150 * s, 4 * s, '#6c757d', 4 * s);
        M.box(c, x - 24 * s, y - 250 * s, 48 * s, 110 * s, 12 * s, '#343a40', 5 * s);
        [['rot', '#ff3b30', -222], ['gelb', '#ffcc00', -195], ['gruen', '#34c759', -168]].forEach(function (l) {
            var an = zustand === l[0] || (zustand === 'rotgelb' && (l[0] === 'rot' || l[0] === 'gelb'));
            M.kreis(c, x, y + l[2] * s, 11 * s, an ? l[1] : '#555', 0);
            if (an) { M.kreis(c, x, y + l[2] * s, 18 * s, M.rgba(l[1], 0.3), 0); }
        });
    };

    // ---- people (chibi style; feet at x, y; about 150 * s high) ----
    // art: feuerwehr | polizei | bau | sani | kind | kind2 | oma | opa | mann | frau | koch
    // o: { winken 0..1 (arm up), arme: 'unten'|'hoch'|'vorne', t (seconds, for walking), geht (bool), blick -1|1, traurig, mundAuf }
    var KLEIDUNG = {
        feuerwehr: { koerper: '#23395b', streifen: '#f9e900', bein: '#1b2a44' },
        polizei: { koerper: '#2c4f8c', streifen: null, bein: '#1f3560' },
        bau: { koerper: '#ff8c1a', streifen: '#f6f6f6', bein: '#3a5a8c' },
        sani: { koerper: '#e63946', streifen: '#f9e900', bein: '#c1121f' },
        kind: { koerper: '#4cc9f0', bein: '#3a5a8c' }, kind2: { koerper: '#f15bb5', bein: '#5a3a8c' },
        oma: { koerper: '#9b5de5', bein: '#6c3fb0' }, opa: { koerper: '#6c8b3c', bein: '#4a4a4a' },
        mann: { koerper: '#2a9d8f', bein: '#264653' }, frau: { koerper: '#f4a261', bein: '#8d5524' },
        koch: { koerper: '#ffffff', bein: '#555' }
    };
    M.person = function (c, x, y, s, art, o) {
        o = o || {};
        var k = KLEIDUNG[art] || KLEIDUNG.mann, lw = 4.5 * Math.max(0.6, Math.min(1.3, s));
        var t = o.t || 0, schritt = o.geht ? Math.sin(t * 10) : 0;
        c.save(); c.translate(x, y); c.scale(s * (o.blick === -1 ? -1 : 1), s);
        // legs
        M.box(c, -18 + schritt * 6, -48, 15, 48, 6, k.bein, lw);
        M.box(c, 3 - schritt * 6, -48, 15, 48, 6, k.bein, lw);
        M.ellipse(c, -11 + schritt * 6, -2, 13, 7, M.LINIE, 0);
        M.ellipse(c, 11 - schritt * 6, -2, 13, 7, M.LINIE, 0);
        // arms (behind the body on the far side, in front on the near side)
        var hoch = o.arme === 'hoch' ? 1 : (o.winken || 0);
        var wink = o.winken ? Math.sin(t * 9) * 0.35 : 0;
        function arm(seite, winkel) {
            c.save(); c.translate(seite * 22, -92); c.rotate(winkel);
            M.box(c, -7, 0, 14, 44, 7, k.koerper, lw);
            M.kreis(c, 0, 46, 8, M.F.haut, lw * 0.8);
            c.restore();
        }
        arm(-1, o.arme === 'vorne' ? -1.2 : 0.18 + (o.arme === 'hoch' ? 2.6 : 0));
        // body
        M.box(c, -26, -102, 52, 60, 16, k.koerper, lw);
        if (k.streifen) { c.fillStyle = k.streifen; c.fillRect(-25, -64, 50, 7); if (art !== 'bau') { c.fillRect(-25, -80, 50, 4); } else { c.fillRect(-4, -100, 8, 56); } }
        if (art === 'polizei') { M.stern(c, -10, -86, 6, '#ffd23f', 0); }
        if (art === 'koch') { M.kreis(c, 0, -80, 3, M.LINIE, 0); M.kreis(c, 0, -66, 3, M.LINIE, 0); }
        arm(1, o.arme === 'vorne' ? -1.2 : -0.18 - hoch * 2.7 + wink * hoch);
        // head
        M.kopf(c, 0, -135, 34, art, { traurig: o.traurig, mundAuf: o.mundAuf });
        c.restore();
    };
    // head with hat; also used for drivers in vehicle windows. r = head radius
    M.kopf = function (c, x, y, r, art, o) {
        o = o || {};
        var lw = Math.max(2.5, r * 0.13);
        var haut = (art === 'kind2' || art === 'opa') ? '#e8b48a' : M.F.haut;
        // hair under the hat
        if (art === 'oma' || art === 'opa') { M.kreis(c, x, y - r * 0.15, r * 1.05, '#d7d7d7', lw); if (art === 'oma') { M.kreis(c, x, y - r * 1.05, r * 0.4, '#d7d7d7', lw); } }
        else if (art === 'frau' || art === 'kind2') { M.kreis(c, x, y - r * 0.1, r * 1.08, art === 'frau' ? '#8d5524' : '#f9c74f', lw); M.ellipse(c, x - r * 0.95, y + r * 0.3, r * 0.3, r * 0.55, art === 'frau' ? '#8d5524' : '#f9c74f', lw); M.ellipse(c, x + r * 0.95, y + r * 0.3, r * 0.3, r * 0.55, art === 'frau' ? '#8d5524' : '#f9c74f', lw); }
        M.kreis(c, x, y, r, haut, lw);
        // face
        var blick = o.blick || 0;
        M.kreis(c, x - r * 0.33 + blick * r * 0.1, y - r * 0.05, r * 0.11, M.LINIE, 0);
        M.kreis(c, x + r * 0.33 + blick * r * 0.1, y - r * 0.05, r * 0.11, M.LINIE, 0);
        M.kreis(c, x - r * 0.3 + blick * r * 0.1, y - r * 0.09, r * 0.04, '#fff', 0);
        M.kreis(c, x + r * 0.36 + blick * r * 0.1, y - r * 0.09, r * 0.04, '#fff', 0);
        M.kreis(c, x - r * 0.58, y + r * 0.25, r * 0.15, 'rgba(255,110,110,.45)', 0);
        M.kreis(c, x + r * 0.58, y + r * 0.25, r * 0.15, 'rgba(255,110,110,.45)', 0);
        c.beginPath();
        if (o.mundAuf) { c.ellipse(x + blick * r * 0.1, y + r * 0.35, r * 0.2, r * 0.18, 0, 0, TAU); c.fillStyle = '#7a2e2e'; c.fill(); }
        else if (o.traurig) { c.arc(x + blick * r * 0.1, y + r * 0.62, r * 0.28, 1.2 * Math.PI, 1.8 * Math.PI); c.lineWidth = lw; c.strokeStyle = M.LINIE; c.stroke(); }
        else { c.arc(x + blick * r * 0.1, y + r * 0.18, r * 0.32, 0.15 * Math.PI, 0.85 * Math.PI); c.lineWidth = lw; c.strokeStyle = M.LINIE; c.stroke(); }
        if (art === 'opa') { M.ellipse(c, x, y + r * 0.08, r * 0.3, r * 0.1, '#d7d7d7', 0); }
        // hats
        if (art === 'feuerwehr') {
            c.beginPath(); c.arc(x, y - r * 0.25, r * 1.05, Math.PI * 1.02, Math.PI * 1.98); c.closePath(); M.fuell(c, '#e9e9e9', lw);
            M.ellipse(c, x, y - r * 0.28, r * 1.25, r * 0.18, '#e9e9e9', lw);
            c.fillStyle = '#f9e900'; c.fillRect(x - r * 0.95, y - r * 0.62, r * 1.9, r * 0.14);
        } else if (art === 'polizei') {
            M.box(c, x - r * 1.0, y - r * 1.15, r * 2.0, r * 0.62, r * 0.2, '#2c4f8c', lw);
            M.box(c, x - r * 1.0, y - r * 0.62, r * 2.0, r * 0.22, r * 0.1, '#ffffff', lw * 0.8);
            M.ellipse(c, x + r * 0.35, y - r * 0.42, r * 0.85, r * 0.15, M.LINIE, 0);
            M.stern(c, x, y - r * 0.88, r * 0.2, '#ffd23f', 0);
        } else if (art === 'bau') {
            c.beginPath(); c.arc(x, y - r * 0.25, r * 1.02, Math.PI, TAU); c.closePath(); M.fuell(c, '#ffc300', lw);
            M.ellipse(c, x, y - r * 0.25, r * 1.25, r * 0.16, '#ffc300', lw);
            M.box(c, x - r * 0.12, y - r * 1.22, r * 0.24, r * 0.9, r * 0.1, '#ffd84d', 0);
        } else if (art === 'koch') {
            M.box(c, x - r * 0.8, y - r * 1.75, r * 1.6, r * 1.1, r * 0.5, '#fff', lw);
            M.box(c, x - r * 0.9, y - r * 0.8, r * 1.8, r * 0.35, r * 0.1, '#fff', lw);
        } else if (art === 'kind' || art === 'mann' || art === 'sani') {          // German paramedics wear no cap
            c.beginPath(); c.arc(x, y - r * 0.1, r * 1.02, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(x, y - r * 0.6, x - r * 1.0, y - r * 0.35); c.closePath();
            M.fuell(c, art === 'kind' ? '#8d5524' : '#3d2c1e', lw);
        }
    };

    // ---- animals (feet / bottom at x, y) ----
    M.katze = function (c, x, y, s, o) {
        o = o || {};
        var t = o.t || 0, lw = 4 * Math.max(0.6, s), farbe = o.farbe || '#f4a261';
        c.save(); c.translate(x, y); c.scale(s * (o.blick === -1 ? -1 : 1), s);
        // tail
        c.beginPath(); c.moveTo(-30, -25); c.quadraticCurveTo(-70, -40 + Math.sin(t * 3) * 15, -55, -85 + Math.sin(t * 3) * 10);
        c.lineWidth = 12; c.strokeStyle = M.LINIE; c.stroke(); c.lineWidth = 6; c.strokeStyle = farbe; c.stroke();
        M.ellipse(c, 0, -28, 38, 28, farbe, lw);
        M.box(c, -26, -18, 12, 18, 5, farbe, lw); M.box(c, 14, -18, 12, 18, 5, farbe, lw);
        // head
        M.poly(c, [-28, -70, -30, -112, -6, -88], farbe, lw);
        M.poly(c, [28, -70, 30, -112, 6, -88], farbe, lw);
        M.kreis(c, 0, -72, 32, farbe, lw);
        c.fillStyle = M.ton(farbe, -0.25); c.fillRect(-4, -103, 8, 12);
        M.kreis(c, -11, -76, 4.5, M.LINIE, 0); M.kreis(c, 11, -76, 4.5, M.LINIE, 0);
        M.poly(c, [-4, -66, 4, -66, 0, -61], '#f28482', 0);
        c.beginPath(); c.moveTo(-14, -66); c.lineTo(-38, -70); c.moveTo(-14, -62); c.lineTo(-38, -58); c.moveTo(14, -66); c.lineTo(38, -70); c.moveTo(14, -62); c.lineTo(38, -58);
        c.lineWidth = 2; c.strokeStyle = M.LINIE; c.stroke();
        if (o.mundAuf) { M.ellipse(c, 0, -55, 6, 6, '#7a2e2e', 0); }
        c.restore();
    };
    M.hund = function (c, x, y, s, o) {
        o = o || {};
        var t = o.t || 0, lw = 4 * Math.max(0.6, s), farbe = o.farbe || '#c68642';
        c.save(); c.translate(x, y); c.scale(s * (o.blick === -1 ? -1 : 1), s);
        c.save(); c.translate(-42, -45); c.rotate(-0.6 + Math.sin(t * 14) * 0.35);
        M.box(c, -5, -30, 10, 32, 5, farbe, lw); c.restore();
        M.ellipse(c, 0, -40, 48, 26, farbe, lw);
        M.box(c, -36, -24, 13, 24, 5, farbe, lw); M.box(c, 22, -24, 13, 24, 5, farbe, lw);
        M.kreis(c, 40, -72, 28, farbe, lw);
        M.ellipse(c, 62, -64, 18, 13, M.ton(farbe, 0.3), lw);
        M.kreis(c, 76, -68, 6, M.LINIE, 0);
        M.ellipse(c, 24, -76, 11, 22, M.ton(farbe, -0.3), lw, 0.35);
        M.kreis(c, 44, -80, 4.5, M.LINIE, 0);
        M.box(c, 18, -52, 30, 8, 4, o.halsband || '#e63946', 0);
        if (o.mundAuf) { M.ellipse(c, 62, -52, 8, 6, '#c9184a', 0); }
        c.restore();
    };
    M.ente = function (c, x, y, s, o) {
        o = o || {};
        var t = o.t || 0, lw = 4 * Math.max(0.6, s), farbe = o.farbe || '#ffd23f', w = o.geht ? Math.sin(t * 12) * 0.12 : 0;
        c.save(); c.translate(x, y); c.scale(s * (o.blick === -1 ? -1 : 1), s); c.rotate(w);
        if (!o.schwimmt) { M.box(c, -10, -12, 6, 12, 2, '#f77f00', 0); M.box(c, 4, -12, 6, 12, 2, '#f77f00', 0); }
        M.ellipse(c, 0, -30, 34, 22, farbe, lw);
        M.poly(c, [-30, -40, -46, -52, -34, -28], farbe, lw);
        M.kreis(c, 22, -60, 18, farbe, lw);
        M.poly(c, [36, -62, 54, -57, 36, -52], '#f77f00', lw * 0.8);
        M.kreis(c, 27, -64, 3.5, M.LINIE, 0);
        M.ellipse(c, -2, -30, 18, 10, M.ton(farbe, -0.15), lw * 0.7, -0.2);
        c.restore();
    };
    M.vogel = function (c, x, y, s, o) {
        o = o || {};
        var t = o.t || 0, fl = o.fliegt ? Math.sin(t * 18) : 0, farbe = o.farbe || '#4cc9f0', lw = 3.5 * Math.max(0.6, s);
        c.save(); c.translate(x, y); c.scale(s * (o.blick === -1 ? -1 : 1), s);
        M.ellipse(c, 0, 0, 22, 16, farbe, lw);
        M.kreis(c, 16, -10, 11, farbe, lw);
        M.poly(c, [25, -12, 36, -9, 25, -6], '#f77f00', 0);
        M.kreis(c, 19, -13, 2.5, M.LINIE, 0);
        c.beginPath(); c.moveTo(-4, -4); c.quadraticCurveTo(-14, -4 - 26 * fl - 6, -24, -2 - 22 * fl); c.quadraticCurveTo(-16, 4, -4, 4); c.closePath();
        M.fuell(c, M.ton(farbe, -0.2), lw);
        c.restore();
    };
    M.igel = function (c, x, y, s) {
        c.save(); c.translate(x, y); c.scale(s, s);
        c.beginPath(); for (var i = 0; i <= 10; i++) { var a = Math.PI + i * Math.PI / 10, r = i % 2 ? 44 : 56; c.lineTo(Math.cos(a) * r, -10 + Math.sin(a) * r * 0.8); }
        c.closePath(); M.fuell(c, '#6b4f3a', 4);
        M.ellipse(c, 38, -16, 20, 15, '#d9b38c', 4);
        M.kreis(c, 56, -16, 5, M.LINIE, 0); M.kreis(c, 38, -22, 3.5, M.LINIE, 0);
        c.restore();
    };

    // ---- fire: animated flame; staerke 0..1 scales it ----
    M.feuer = function (c, x, y, s, t, staerke) {
        if (staerke <= 0.02) { return; }
        var k = s * (0.35 + 0.65 * staerke);
        function zunge(farbe, sk, ph) {
            c.beginPath();
            var h = 120 * sk * (1 + 0.12 * Math.sin(t * 9 + ph)), b = 52 * sk;
            c.moveTo(x - b, y);
            c.bezierCurveTo(x - b * 1.1, y - h * 0.5, x - b * 0.3 + Math.sin(t * 7 + ph) * 8 * sk, y - h * 0.7, x + Math.sin(t * 6 + ph) * 12 * sk, y - h);
            c.bezierCurveTo(x + b * 0.5, y - h * 0.65, x + b * 1.1, y - h * 0.45, x + b, y);
            c.closePath(); c.fillStyle = farbe; c.fill();
        }
        zunge('#e63946', k, 0); zunge('#f77f00', k * 0.75, 1.3); zunge('#ffd23f', k * 0.45, 2.1);
    };

    // ---- buttons and icons ----
    // round 3D button (the press moves the top down)
    M.knopf = function (c, x, y, r, farbe, gedrueckt) {
        var tief = gedrueckt ? r * 0.04 : r * 0.12;
        M.kreis(c, x, y + r * 0.12, r, M.ton(farbe, -0.35), M.LW);
        M.kreis(c, x, y + r * 0.12 - tief, r, farbe, M.LW);
        c.beginPath(); c.ellipse(x - r * 0.25, y - r * 0.38 + r * 0.12 - tief, r * 0.45, r * 0.22, -0.4, 0, TAU);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fill();
        return y + r * 0.12 - tief;                 // centre of the top: draw the icon there
    };
    // white icons for buttons, size g ~ radius of the button
    M.icon = function (c, name, x, y, g, farbe) {
        c.save(); c.translate(x, y); c.scale(g / 50, g / 50);
        c.fillStyle = farbe || '#fff'; c.strokeStyle = farbe || '#fff'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
        switch (name) {
        case 'haus':
            c.beginPath(); c.moveTo(-26, -2); c.lineTo(0, -26); c.lineTo(26, -2); c.stroke();
            c.beginPath(); c.moveTo(-18, -6); c.lineTo(-18, 24); c.lineTo(18, 24); c.lineTo(18, -6); c.stroke();
            c.fillRect(-6, 8, 12, 16); break;
        case 'hupe':
            c.beginPath(); c.moveTo(-26, -8); c.lineTo(-10, -8); c.lineTo(14, -24); c.lineTo(14, 24); c.lineTo(-10, 8); c.lineTo(-26, 8); c.closePath(); c.fill();
            c.beginPath(); c.arc(16, 0, 14, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(16, 0, 26, -0.8, 0.8); c.stroke(); break;
        case 'sirene':
            c.beginPath(); c.moveTo(-18, 18); c.lineTo(-14, -8); c.quadraticCurveTo(0, -26, 14, -8); c.lineTo(18, 18); c.closePath(); c.fill();
            c.fillRect(-24, 18, 48, 8);
            c.beginPath(); c.moveTo(-30, -18); c.lineTo(-24, -12); c.moveTo(30, -18); c.lineTo(24, -12); c.moveTo(0, -36); c.lineTo(0, -30); c.stroke(); break;
        case 'pfeilL': c.beginPath(); c.moveTo(12, -22); c.lineTo(-12, 0); c.lineTo(12, 22); c.lineWidth = 10; c.stroke(); break;
        case 'pfeilR': c.beginPath(); c.moveTo(-12, -22); c.lineTo(12, 0); c.lineTo(-12, 22); c.lineWidth = 10; c.stroke(); break;
        case 'note':
            c.beginPath(); c.ellipse(-12, 16, 10, 8, -0.4, 0, TAU); c.fill(); c.beginPath(); c.ellipse(16, 10, 10, 8, -0.4, 0, TAU); c.fill();
            c.beginPath(); c.moveTo(-3, 14); c.lineTo(-3, -22); c.lineTo(25, -28); c.lineTo(25, 8); c.stroke(); break;
        case 'stern': M.stern(c, 0, 0, 28, farbe || '#fff', 0); break;
        case 'licht':
            c.beginPath(); c.arc(-6, 0, 16, Math.PI * 0.5, Math.PI * 1.5); c.closePath(); c.fill();
            [-14, 0, 14].forEach(function (d) { c.beginPath(); c.moveTo(14, d); c.lineTo(28, d * 1.3); c.stroke(); }); break;
        case 'funk':
            c.fillRect(-12, -10, 24, 36); c.fillRect(4, -28, 5, 20);
            c.beginPath(); c.arc(0, -4, 22, -2.4, -0.7); c.stroke(); break;
        case 'wischer':
            c.beginPath(); c.arc(0, 20, 30, Math.PI, TAU); c.stroke();
            c.beginPath(); c.moveTo(0, 20); c.lineTo(-18, -14); c.lineWidth = 6; c.stroke(); break;
        case 'sonne':
            c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.fill();
            for (var i = 0; i < 8; i++) { var a = i * TAU / 8; c.beginPath(); c.moveTo(Math.cos(a) * 19, Math.sin(a) * 19); c.lineTo(Math.cos(a) * 28, Math.sin(a) * 28); c.stroke(); }
            break;
        case 'regen':
            M.wolke(c, -4, -6, 0.32, 1, farbe || '#fff');
            [-14, 0, 14].forEach(function (d) { c.beginPath(); c.moveTo(d, 14); c.lineTo(d - 5, 26); c.stroke(); }); break;
        case 'schnee':
            for (var j = 0; j < 3; j++) { c.save(); c.rotate(j * Math.PI / 3); c.beginPath(); c.moveTo(0, -26); c.lineTo(0, 26); c.stroke(); c.restore(); } break;
        case 'mond': M.mond(c, 0, 0, 24); break;
        case 'wasser':
            c.beginPath(); c.moveTo(0, -28); c.bezierCurveTo(20, -2, 20, 24, 0, 24); c.bezierCurveTo(-20, 24, -20, -2, 0, -28); c.fill(); break;
        case 'pause': c.fillRect(-16, -22, 11, 44); c.fillRect(5, -22, 11, 44); break;
        default: c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.fill();
        }
        c.restore();
    };
    // hint hand that taps / points at something (for "tap here" without words)
    M.hand = function (c, x, y, s, t) {
        // the fingertip points at (x - 17s, y - 40s); rings spread from there whenever the finger "taps"
        var d = Math.abs(Math.sin(t * 3)) * 26, zx = x - 17 * s, zy = y - 40 * s, k = (t * 3 / Math.PI) % 1, i;
        for (i = 0; i < 2; i++) {
            var r = (18 + (k + i * 0.35) * 62) * s, a = 1 - (k + i * 0.35);
            if (a > 0) { c.beginPath(); c.arc(zx, zy, r, 0, TAU); c.lineWidth = 9 * s; c.strokeStyle = 'rgba(43,45,66,' + a * 0.35 + ')'; c.stroke(); c.lineWidth = 6 * s; c.strokeStyle = 'rgba(255,214,60,' + a + ')'; c.stroke(); }
        }
        c.save(); c.translate(zx + d * 0.5, zy + d); c.rotate(-0.42); c.scale(s * 1.5, s * 1.5); c.translate(0, 48);
        M.box(c, 8, -14, 13, 34, 7, '#ffe0c2', 4); M.box(c, 16, -8, 13, 30, 7, '#ffe0c2', 4);      // folded fingers
        M.box(c, -10, -50, 19, 66, 9, '#ffe0c2', 4);                                                  // pointing finger
        M.box(c, -14, 0, 42, 40, 13, '#ffe0c2', 4); M.box(c, -26, 2, 17, 30, 8, '#ffe0c2', 4);        // palm, thumb
        c.fillStyle = '#ffe0c2'; c.fillRect(-8, -4, 15, 14); c.fillRect(-13, 8, 12, 18);
        M.box(c, -13, 34, 40, 18, 5, '#1d4ed8', 4);                                                   // cuff
        c.restore();
    };
})();
