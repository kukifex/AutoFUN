/* AutoFUN - alarm.js: tile 1 "Alarm! Die Einsatz-Zentrale".
   A station with six garage doors and a helicopter on the roof. An alarm comes in (bell, voice, picture bubble), the
   child picks the vehicle, it drives out with its siren, a short drive with traffic, then a small mission with one
   simple gesture. 15 missions in 8 mechanics; every finished mission puts a star on the shelf (AF.lies 'alarm-sterne').
   Demo names (?spiel=alarm&demo=<name>):
     wache          the station, calm
     alarm          the station with an alarm running
     falsch         alarm after a wrong choice (right door glows, hand points)
     raus           the fire truck leaving the station
     fahrt          the drive to the mission
     heim           a vehicle reversing into its bay, star flying to the shelf
     <mission>      straight into a mission: haus huette tonne katze oma drachen ampel enten hund knie pfote steine aeste auto graben
     <mission>-2    the same mission half done / in its second step
   ?tempo=3 runs the game three times faster (scripted test). */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal, FZ = AF.fz;
    var TAU = Math.PI * 2;
    var BODEN = 905, TUER_OBEN = 660, DACH = 360, BAND = 594;

    var BUCHTEN = [
        { typ: 'feuerwehr', farbe: '#e63946', zeichen: 'feuer' },
        { typ: 'leiter', farbe: '#c1121f', zeichen: 'leiter' },
        { typ: 'polizei', farbe: '#3a6ea5', zeichen: 'stern' },
        { typ: 'kranken', farbe: '#dfe3e8', zeichen: 'herz' },
        { typ: 'abschlepp', farbe: '#ffb703', zeichen: 'haken' },
        { typ: 'bagger', farbe: '#f77f00', zeichen: 'schaufel' }
    ];
    var SIRENE = { feuerwehr: 'feuerwehr', leiter: 'feuerwehr', polizei: 'polizei', kranken: 'kranken' };
    var MOTOR = { feuerwehr: 'lkw', leiter: 'lkw', polizei: 'auto', kranken: 'auto', abschlepp: 'lkw', bagger: 'bagger' };
    var HUPE = { feuerwehr: 'lkw', leiter: 'lkw', polizei: 'auto', kranken: 'auto', abschlepp: 'lkw', bagger: 'bagger', hubschrauber: 'klein' };
    var LOS = {
        feuerwehr: 'Tatütata! Die Feuerwehr kommt!', leiter: 'Tatütata! Die Drehleiter kommt!', polizei: 'Tatütata! Die Polizei kommt!',
        kranken: 'Tatütata! Der Krankenwagen kommt!', hubschrauber: 'Der Hubschrauber fliegt los!', bagger: 'Der Bagger kommt!', abschlepp: 'Der Abschleppwagen kommt!'
    };

    var MISSIONEN = {
        haus: { fz: 'feuerwehr', art: 'loeschen', ruf: 'Alarm! Ein Haus brennt! Wer hilft?', wer: 'Wer löscht das Feuer?', tipp: 'Halte den Finger auf das Feuer!', danke: 'Danke, Feuerwehr!' },
        huette: { fz: 'feuerwehr', art: 'loeschen', ruf: 'Alarm! Die Hütte im Wald brennt!', wer: 'Wer löscht das Feuer?', tipp: 'Spritz das Feuer aus!', danke: 'Danke, Feuerwehr! Der Wald ist gerettet.' },
        tonne: { fz: 'feuerwehr', art: 'loeschen', ruf: 'Alarm! Die Mülltonnen brennen!', wer: 'Wer löscht das Feuer?', tipp: 'Spritz Wasser auf die Tonnen!', danke: 'Danke, Feuerwehr!' },
        katze: { fz: 'leiter', art: 'leiter', ruf: 'Alarm! Die Katze sitzt im Baum! Wer hilft?', wer: 'Wer hilft der Katze?', tipp: 'Zieh die Leiter hoch zur Katze!', danke: 'Danke, Feuerwehr!' },
        oma: { fz: 'leiter', art: 'leiter', ruf: 'Alarm! Oma kommt nicht runter. Der Aufzug ist kaputt!', wer: 'Wer holt Oma runter?', tipp: 'Zieh die Leiter hoch zu Oma!', danke: 'Danke, Feuerwehr! Oma ist wieder unten.' },
        drachen: { fz: 'leiter', art: 'leiter', ruf: 'Alarm! Der Drachen hängt im Baum!', wer: 'Wer holt den Drachen?', tipp: 'Zieh die Leiter hoch zum Drachen!', danke: 'Danke, Feuerwehr! Der Drachen fliegt wieder.' },
        ampel: { fz: 'polizei', art: 'verkehr', ruf: 'Alarm! Die Ampel ist kaputt. Alle Autos stehen!', wer: 'Wer regelt den Verkehr?', tipp: 'Tipp ein Auto an!', danke: 'Danke, Polizei!' },
        enten: { fz: 'polizei', art: 'enten', ruf: 'Alarm! Enten wollen über die Straße!', wer: 'Wer hilft den Enten?', tipp: 'Tipp die Enten an!', danke: 'Danke, Polizei! Quak quak!' },
        hund: { fz: 'hubschrauber', art: 'suchen', ruf: 'Alarm! Ein Hund hat sich verlaufen. Wer sucht ihn?', wer: 'Wer kann von oben suchen?', tipp: 'Leuchte mit dem Finger!', danke: 'Da ist er ja! Danke, Hubschrauber!' },
        knie: { fz: 'kranken', art: 'pflaster', ruf: 'Alarm! Ein Kind ist hingefallen. Aua!', wer: 'Wer hilft dem Kind?', tipp: 'Nimm das Spray!', tipp2: 'Jetzt das Pflaster drauf!', danke: 'Danke! Schon viel besser!' },
        pfote: { fz: 'kranken', art: 'pflaster', ruf: 'Alarm! Der Hund hat Aua an der Pfote!', wer: 'Wer hilft dem Hund?', tipp: 'Nimm das Spray!', tipp2: 'Jetzt das Pflaster drauf!', danke: 'Danke! Wuff wuff!' },
        steine: { fz: 'bagger', art: 'baggern', ruf: 'Alarm! Steine liegen auf der Straße!', wer: 'Wer räumt die Steine weg?', tipp: 'Tipp einen Stein an!', danke: 'Danke, Bagger! Die Straße ist frei!' },
        aeste: { fz: 'bagger', art: 'baggern', ruf: 'Alarm! Ein Baum ist umgefallen!', wer: 'Wer räumt die Äste weg?', tipp: 'Tipp einen Ast an!', danke: 'Danke, Bagger! Die Straße ist frei!' },
        auto: { fz: 'abschlepp', art: 'abschleppen', ruf: 'Alarm! Ein Auto ist kaputt!', wer: 'Wer holt das Auto ab?', tipp: 'Zieh den Haken runter!', tipp2: 'Jetzt hochziehen!', danke: 'Danke! Ab in die Werkstatt!' },
        graben: { fz: 'abschlepp', art: 'abschleppen', ruf: 'Alarm! Ein Auto steckt im Graben!', wer: 'Wer zieht das Auto raus?', tipp: 'Zieh den Haken runter!', tipp2: 'Jetzt hochziehen!', danke: 'Danke! Das Auto ist wieder frei!' }
    };

    // ---------- small helpers ----------
    function ton(n, o) { AF.ton.spiel(n, o); }
    function sag(t, o) { AF.stimme.sag(t, o); }
    function schleife(s, key, name, opt) {
        if (!s.loops[key] || !s.loops[key].laeuft) { s.loops[key] = AF.ton.schleife(name, opt); }
        return s.loops[key];
    }
    function stopp(s, key, aus) { if (s.loops[key]) { s.loops[key].stop(aus); delete s.loops[key]; } }
    function stoppAlle(s) { Object.keys(s.loops).forEach(function (k) { stopp(s, k, 0.2); }); }
    function zeiger1(s) {
        for (var k in s.zeiger) { if (Object.prototype.hasOwnProperty.call(s.zeiger, k)) { return virt(s, s.zeiger[k]); } }
        return null;
    }    // ---------- mission scenes are drawn closer: virtual width = screen width / zoom, ground stays at the bottom ----------
    var ZOOM = { haus: 1.12, huette: 1.2, tonne: 1.2, katze: 1.12, oma: 1.06, drachen: 1.12, ampel: 1.14, enten: 1.15, hund: 1,
        knie: 1.15, pfote: 1.15, steine: 1.18, aeste: 1.18, auto: 1.22, graben: 1.22 };
    var LTOP = 0, LSTADT = false;    // read by landschaft() while a mission background is drawn
    function zoomVon(s) { return (s.phase === 'einsatz' && s.m && s.m.zoom) ? s.m.zoom : 1; }
    function virt(s, p) {
        var z = zoomVon(s), o = AF.H * (1 - z);
        if (z === 1 || !p) { return p; }
        return { x: p.x / z, y: (p.y - o) / z, id: p.id, dx: (p.dx || 0) / z, dy: (p.dy || 0) / z,
            x0: p.x0 != null ? p.x0 / z : null, y0: p.y0 != null ? (p.y0 - o) / z : null };
    }
    function zuBild(s, x, y) { var z = zoomVon(s); return { x: x * z, y: y * z + AF.H * (1 - z) }; }
    function imZoom(s, fn) {
        var z = zoomVon(s);
        if (z === 1 || s._imZoom) { return fn(); }
        var echt = s.w; s.w = echt / z; s._imZoom = true;
        try { return fn(); } finally { s.w = echt; s._imZoom = false; }
    }
    function zeigerId(s, id) { return s.zeiger[id] ? virt(s, s.zeiger[id]) : null; }

    // ---------- life in the sky of the mission scenes ----------
    var HIMMEL = {
        haus: 'stadt flieger voegel ballon', huette: 'voegel ballon flieger', tonne: 'stadt flieger voegel ballon', katze: 'stadt voegel drachen ballon',
        oma: 'stadt flieger voegel ballon', drachen: 'voegel ballon flieger', ampel: 'stadt flieger voegel ballon', enten: 'voegel drachen ballon',
        hund: 'nacht', knie: 'stadt drachen voegel ballon', pfote: 'stadt drachen voegel flieger', steine: 'kran flieger voegel',
        aeste: 'kran voegel ballon', auto: 'stadt flieger voegel ballon', graben: 'voegel ballon flieger drachen', fahrt: 'flieger voegel ballon'
    };
    function hat(m, was) { return (' ' + (HIMMEL[m.id] || '') + ' ').indexOf(' ' + was + ' ') >= 0; }
    function himmelStart(s, m) {
        var W = s.w, top = AF.H - AF.H / m.zoom, i;
        var H = m.himmel = { top: top, wolken: [], drachen: [], ballon: null, flieger: null, fliegerIn: 2, schnuppe: { t: -9, x: 0, y: 0 }, bogen: 0 };
        if (hat(m, 'nacht')) { H.schnuppeIn = 2; return; }
        for (i = 0; i < 3; i++) { H.wolken.push({ x: W * (0.1 + i * 0.29), y: top + 75 + (i % 2) * 65, s: 0.6 + (i % 2) * 0.22, v: 9 + i * 5, gesicht: i !== 2, wack: -9 }); }
        if (hat(m, 'voegel')) { H.schwarm = { x: W * 0.3, y: top + 175, v: 70, ph: 0 }; }
        if (hat(m, 'ballon')) { H.ballon = { x: W * 0.74, y: top + 205, ph: Math.random() * 6, huepf: -9 }; }
        if (hat(m, 'drachen')) { H.drachen.push({ x: W * 0.56, y: top + 140, ph: 0 }, { x: W * 0.82, y: top + 235, ph: 2 }); }
        if (hat(m, 'flieger')) { H.flieger = { x: -220, y: top + 62, v: 115, aktiv: false }; }
        if (hat(m, 'kran')) { H.kran = { klong: -9 }; }
    }
    function himmelSchritt(s, m, dt) {
        var H = m.himmel, W = s.w;
        if (!H) { return; }
        H.wolken.forEach(function (w) { w.x += w.v * dt; if (w.x > W + 160) { w.x = -160; } });
        if (H.schwarm) { var sw = H.schwarm; sw.x += sw.v * dt; sw.ph += dt; sw.v = AF.hin(sw.v, 70, dt, 0.5); if (sw.x > W + 260) { sw.x = -220; sw.y = H.top + 130 + Math.random() * 110; } }
        if (H.ballon) { H.ballon.ph += dt; }
        H.drachen.forEach(function (d) { d.ph += dt; });
        if (H.flieger) {
            var f = H.flieger;
            if (!f.aktiv) { H.fliegerIn -= dt; if (H.fliegerIn <= 0) { f.aktiv = true; f.x = -220; f.v = 115; } }
            else { f.x += f.v * dt; if (f.x > W + 260) { f.aktiv = false; H.fliegerIn = AF.zz(7, 12); } }
        }
        if (H.schnuppeIn != null) {
            H.schnuppeIn -= dt;
            if (H.schnuppeIn <= 0) { H.schnuppeIn = AF.zz(4, 8); H.schnuppe = { t: 0, x: AF.zz(W * 0.2, W * 0.7), y: AF.zz(60, 220) }; }
            H.schnuppe.t += dt;
        }
        if (m.erledigt) { H.bogen = Math.min(1, H.bogen + dt / 1.5); }
    }
    function wolkeGesicht(c, w, t) {
        var k = Math.max(0, 1 - (t - w.wack) / 0.7), sx = 1 + Math.sin((t - w.wack) * 22) * 0.09 * k;
        c.save(); c.translate(w.x, w.y); c.scale(sx, 2 - sx);
        M.wolke(c, 0, 0, w.s, 0.97);
        if (w.gesicht) {
            var q = w.s, zu = k > 0.2;
            if (zu) { c.beginPath(); c.arc(-24 * q, -8 * q, 6 * q, Math.PI * 1.1, Math.PI * 1.9); c.arc(14 * q, -10 * q, 6 * q, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = 3.5 * q; c.strokeStyle = M.LINIE; c.stroke(); }
            else { M.kreis(c, -24 * q, -8 * q, 5 * q, M.LINIE, 0); M.kreis(c, 14 * q, -10 * q, 5 * q, M.LINIE, 0); }
            c.beginPath(); c.arc(-5 * q, 4 * q, 12 * q, 0.15 * Math.PI, 0.85 * Math.PI); c.lineWidth = 4 * q; c.strokeStyle = M.LINIE; c.stroke();
            M.kreis(c, -40 * q, 6 * q, 7 * q, 'rgba(255,140,140,.45)', 0); M.kreis(c, 30 * q, 4 * q, 7 * q, 'rgba(255,140,140,.45)', 0);
        }
        c.restore();
    }
    function ballon(c, x, y, sk) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        M.linie(c, -30, 28, -15, 64, M.LINIE, 2.5); M.linie(c, 30, 28, 15, 64, M.LINIE, 2.5);
        M.kopf(c, 0, 58, 11, 'kind');
        M.box(c, -18, 62, 36, 26, 5, '#a0673a', 4);
        c.beginPath(); c.moveTo(-58, -22); c.bezierCurveTo(-60, -95, 60, -95, 58, -22); c.bezierCurveTo(56, 8, 22, 28, 14, 38); c.lineTo(-14, 38); c.bezierCurveTo(-22, 28, -56, 8, -58, -22); c.closePath();
        c.save(); c.clip();
        ['#e63946', '#ffd23f', '#4cc9f0', '#ffd23f', '#e63946'].forEach(function (f, i) { c.fillStyle = f; c.fillRect(-60 + i * 24, -100, 24, 150); });
        c.restore();
        c.lineWidth = 5; c.strokeStyle = M.LINIE; c.stroke();
        M.ellipse(c, -22, -48, 10, 18, 'rgba(255,255,255,.35)', 0, -0.4);
        c.restore();
    }
    function flieger(c, x, y, sk, t) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        for (var j = 1; j <= 4; j++) { M.kreis(c, -90 - j * 26, 2 + Math.sin(t * 3 + j) * 2, 7 + j * 2, 'rgba(255,255,255,' + (0.7 - j * 0.15) + ')', 0); }
        M.poly(c, [-62, -6, -86, -44, -66, -44, -42, -8], '#e63946', 4);
        M.box(c, -84, -15, 168, 30, 15, '#ffffff', 5);
        c.fillStyle = '#e63946'; c.fillRect(-72, 4, 144, 5);
        for (var i = 0; i < 6; i++) { M.kreis(c, -44 + i * 18, -4, 4.5, '#4cc9f0', 0); }
        M.box(c, 62, -10, 16, 10, 4, '#4cc9f0', 0);
        M.ellipse(c, 2, 12, 44, 8, '#adb5bd', 4, 0.12);
        c.restore();
    }
    function kran(c, H, W, t) {
        var x = W * 0.86, y0 = 648, top = H.top + 95, ausl = W * 0.34;
        var hell = '#f4d58d', dunkel = '#c9a227';
        c.save(); c.globalAlpha = 0.9;
        c.strokeStyle = dunkel; c.lineWidth = 6;
        c.strokeRect(x - 16, top, 32, y0 - top);
        c.lineWidth = 3; c.beginPath();
        for (var y = top; y < y0 - 30; y += 34) { c.moveTo(x - 16, y); c.lineTo(x + 16, y + 34); c.moveTo(x + 16, y); c.lineTo(x - 16, y + 34); }
        c.stroke();
        M.box(c, x - ausl, top - 12, ausl + 90, 16, 4, hell, 4);
        c.beginPath(); c.moveTo(x, top - 60); c.lineTo(x - ausl * 0.7, top - 12); c.moveTo(x, top - 60); c.lineTo(x + 80, top - 12); c.lineWidth = 3; c.strokeStyle = dunkel; c.stroke();
        M.box(c, x - 6, top - 64, 12, 52, 3, hell, 3);
        M.box(c, x + 50, top + 4, 40, 34, 4, '#adb5bd', 4);
        M.box(c, x - 34, top + 6, 30, 30, 5, '#bde0fe', 4);
        var kt = x - 70 - (ausl - 110) * (0.5 + 0.5 * Math.sin(t * 0.25));
        var seil = 150 + Math.sin(t * 0.4) * 30, sch = Math.sin(t * 1.3) * 0.08;
        M.box(c, kt - 12, top + 4, 24, 12, 3, '#6c757d', 3);
        var ex = kt + Math.sin(sch) * seil, ey = top + 16 + Math.cos(sch) * seil;
        M.linie(c, kt, top + 16, ex, ey, M.LINIE, 2);
        c.save(); c.translate(ex, ey); c.rotate(sch * 2);
        M.box(c, -60, 4, 120, 16, 3, '#e76f51', 4);
        c.restore();
        c.restore();
    }
    function himmelMale(s, m, c) {
        var H = m.himmel, W = s.w, t = s.zt;
        if (!H) { return; }
        if (H.schnuppeIn != null) {
            var sn = H.schnuppe, k = sn.t / 0.9;
            if (k >= 0 && k <= 1) {
                c.save(); c.globalAlpha = 1 - k;
                M.linie(c, sn.x + k * 260 - 90, sn.y + k * 90 - 30, sn.x + k * 260, sn.y + k * 90, '#fff6c9', 4);
                M.stern(c, sn.x + k * 260, sn.y + k * 90, 10, '#fff6c9', 0);
                c.restore();
            }
            return;
        }
        if (H.bogen > 0) {
            c.save(); c.beginPath(); c.rect(0, 0, W, 640); c.clip();
            c.globalAlpha = 0.7 * H.bogen;
            ['#e63946', '#f77f00', '#ffd23f', '#6cc551', '#4cc9f0', '#3a6ea5', '#9b5de5'].forEach(function (f, i) {
                c.beginPath(); c.arc(W * 0.55, 760, 560 - i * 18, Math.PI, 2 * Math.PI); c.lineWidth = 18; c.strokeStyle = f; c.stroke();
            });
            c.restore();
        }
        if (H.kran) { kran(c, H, W, t); }
        H.wolken.forEach(function (w) { wolkeGesicht(c, w, t); });
        if (H.ballon) {
            var b = H.ballon, hp = Math.max(0, 1 - (t - b.huepf) / 0.6) * Math.sin((t - b.huepf) * 14) * 20;
            ballon(c, b.x + Math.sin(b.ph * 0.3) * 30, b.y + Math.sin(b.ph * 0.8) * 12 - Math.abs(hp), 0.75);
        }
        H.drachen.forEach(function (d, i) {
            var dx = d.x + Math.sin(d.ph * 0.9) * 26, dy = d.y + Math.cos(d.ph * 0.7) * 16;
            // short string fading out: the child holding it is out of the picture
            var k2;
            for (k2 = 0; k2 < 4; k2++) {
                c.beginPath(); c.moveTo(dx + k2 * 30, dy + 30 + k2 * 55); c.lineTo(dx + (k2 + 1) * 30, dy + 30 + (k2 + 1) * 55);
                c.lineWidth = 2; c.strokeStyle = 'rgba(43,45,66,' + (0.6 - k2 * 0.15) + ')'; c.stroke();
            }
            drachen(c, dx, dy, 0.5, d.ph + i);
        });
        if (H.flieger && H.flieger.aktiv) { flieger(c, H.flieger.x, H.flieger.y, 0.75, t); }
        if (H.schwarm) {
            var sw = H.schwarm;
            for (var i = 0; i < 4; i++) { M.vogel(c, sw.x - i * 48, sw.y + (i % 2) * 22 + Math.sin(sw.ph * 2 + i) * 6, 0.9, { fliegt: true, t: t + i * 0.3 }); }
        }
    }
    // the sky answers a tap; the mission still gets the touch afterwards
    function himmelTipp(s, m, p) {
        var H = m.himmel, t = s.zt;
        if (!H || hat(m, 'nacht')) { return; }
        H.wolken.forEach(function (w) { if (AF.abst(p.x, p.y, w.x, w.y) < 95 * w.s + 20) { w.wack = t; ton('lachen'); s.fx.spritz('tropfen', w.x, w.y + 30, 6, { streu: 50, g: 600 }); } });
        if (H.ballon && AF.abst(p.x, p.y, H.ballon.x, H.ballon.y - 20) < 90) { H.ballon.huepf = t; ton('boing'); }
        if (H.flieger && H.flieger.aktiv && Math.abs(p.x - H.flieger.x) < 110 && Math.abs(p.y - H.flieger.y) < 50) { H.flieger.v = 320; ton('whoosh'); }
        if (H.schwarm && Math.abs(p.x - (H.schwarm.x - 70)) < 140 && Math.abs(p.y - H.schwarm.y) < 70) { H.schwarm.v = 260; ton('piep'); }
        if (H.kran && Math.abs(p.x - s.w * 0.7) < s.w * 0.25 && p.y < 560 && p.y > H.top + 60) { ton('klong'); }
    }
    function maus(c, x, y, sk, t) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        c.beginPath(); c.moveTo(-30, -12); c.quadraticCurveTo(-62, -8 + Math.sin(t * 4) * 8, -72, -32); c.lineWidth = 4; c.strokeStyle = M.LINIE; c.stroke();
        M.ellipse(c, 0, -18, 34, 20, '#adb5bd', 4);
        M.kreis(c, 8, -40, 13, '#adb5bd', 4); M.kreis(c, 26, -40, 13, '#adb5bd', 4);
        M.kreis(c, 8, -40, 7, '#f4acb7', 0); M.kreis(c, 26, -40, 7, '#f4acb7', 0);
        M.kreis(c, 24, -20, 3.5, M.LINIE, 0); M.kreis(c, 35, -14, 4, '#f28482', 0);
        c.restore();
    }
    // pale far-away town (no church) behind the hills
    function skyline(c, w, y) {
        var x = -20, n = 0, yy, xx;
        while (x < w + 40) {
            var bw = 70 + ((n * 37) % 5) * 18, bh = 110 + ((n * 53) % 7) * 34;
            c.fillStyle = n % 2 ? '#b9d6ee' : '#a8c9e6';
            c.fillRect(x, y - bh, bw, bh + 60);
            c.fillStyle = 'rgba(255,255,255,.5)';
            for (yy = y - bh + 14; yy < y - 10; yy += 26) { for (xx = x + 10; xx < x + bw - 14; xx += 20) { c.fillRect(xx, yy, 9, 13); } }
            if (n % 4 === 1) { c.fillStyle = '#a8c9e6'; c.fillRect(x + bw / 2 - 2, y - bh - 40, 4, 40); }
            x += bw + 8; n++;
        }
    }

    function blende(s, fn) { if (!s.blende) { s.blende = { t: 0, fn: fn, gewechselt: false }; } }
    // static picture drawn once into an offscreen canvas (sky, landscape) - rebuilt on resize
    function vorab(s, key, male) {
        var cv = AF.leinwand(), k = cv.width / s.w;
        if (s.bg && s.bgKey === key && Math.abs(s.bgK - k) < 0.001) { return s.bg; }
        var b = document.createElement('canvas');
        b.width = Math.max(2, Math.ceil(s.w * k)); b.height = Math.max(2, Math.ceil(AF.H * k));
        var c = b.getContext('2d');
        c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round';
        try { male(c); } catch (e) { AF.fehl(e, 'alarm.vorab'); }
        s.bg = b; s.bgKey = key; s.bgK = k;
        return b;
    }
    function wolken(c, s, y) {
        var w = s.w, t = s.zt;
        M.wolke(c, (t * 14) % (w + 400) - 200, y || 110, 0.7, 0.95);
        M.wolke(c, (t * 9 + w * 0.55) % (w + 400) - 200, (y || 110) + 60, 0.5, 0.85);
    }
    function landschaft(c, w, o) {
        o = o || {};
        M.himmel(c, w, AF.H, o.nacht || 0);
        if (!o.nacht && o.sonne !== false) { M.sonne(c, w - 140, LTOP + 100, 48, 0.4); }
        if (LSTADT && !o.nacht) { skyline(c, w, (o.horizont || 600) + 20); }
        var h = o.horizont || 600;
        M.huegel(c, 0, w, h, 70, o.nacht ? '#24405e' : '#a9dc8c', 0.6, 2);
        M.huegel(c, 0, w, h + 45, 45, o.nacht ? '#1d3550' : '#86cf6f', 2.2, 3);
        M.gras(c, 0, w, o.boden || 690, o.nacht ? '#20402c' : M.F.gras);
    }
    // lerp of points
    function lp(a, b, t) { return { x: AF.misch(a.x, b.x, t), y: AF.misch(a.y, b.y, t) }; }
    function stern5(c, x, y, r, voll) {
        if (voll) { M.stern(c, x, y, r, '#ffd23f', 4); } else { M.stern(c, x, y, r, 'rgba(255,255,255,.35)', 3); }
    }

    // ---------- pictures in the alarm bubble (k = radius / 120) ----------
    function bHimmel(c, x, y, k, nacht) { c.fillStyle = nacht ? '#1b2a55' : '#a8e0ff'; c.fillRect(x - 130 * k, y - 130 * k, 260 * k, 260 * k); }
    function bBoden(c, x, y, k, farbe) { c.fillStyle = farbe || '#6cc551'; c.fillRect(x - 130 * k, y, 260 * k, 140 * k); }
    function bStrasse(c, x, y, k) { c.fillStyle = '#5c6370'; c.fillRect(x - 130 * k, y, 260 * k, 50 * k); c.fillStyle = '#fff'; c.fillRect(x - 100 * k, y + 22 * k, 40 * k, 6 * k); c.fillRect(x - 20 * k, y + 22 * k, 40 * k, 6 * k); c.fillRect(x + 60 * k, y + 22 * k, 40 * k, 6 * k); }
    function bBaum(c, x, y, k) {
        M.box(c, x - 12 * k, y - 60 * k, 24 * k, 140 * k, 6 * k, M.F.holz, 4 * k);
        var kr = [[x - 40 * k, y - 60 * k, 45 * k], [x + 40 * k, y - 65 * k, 45 * k], [x, y - 100 * k, 55 * k]];
        M.kreise(c, kr, 0); M.fuell(c, '#4caf50', 4 * k);
        M.kreise(c, kr, 3 * k); c.fillStyle = '#4caf50'; c.fill();
    }
    var BILD = {
        haus: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 62 * k);
            M.box(c, x - 58 * k, y - 32 * k, 116 * k, 96 * k, 4 * k, '#f4d35e', 4 * k);
            M.poly(c, [x - 72 * k, y - 30 * k, x, y - 88 * k, x + 72 * k, y - 30 * k], '#c0392b', 4 * k);
            M.box(c, x - 42 * k, y - 12 * k, 30 * k, 28 * k, 3 * k, '#bde0fe', 3 * k);
            M.box(c, x + 12 * k, y - 12 * k, 30 * k, 28 * k, 3 * k, '#bde0fe', 3 * k);
            M.feuer(c, x + 27 * k, y + 16 * k, 0.42 * k, t, 1); M.feuer(c, x + 34 * k, y - 46 * k, 0.5 * k, t + 1, 1); M.feuer(c, x - 27 * k, y + 16 * k, 0.32 * k, t + 2, 1);
        },
        huette: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 50 * k, '#4ea43a');
            M.baum(c, x - 80 * k, y + 55 * k, 0.45 * k, 1); M.baum(c, x + 85 * k, y + 55 * k, 0.4 * k, 1);
            M.box(c, x - 45 * k, y - 10 * k, 90 * k, 62 * k, 3 * k, '#a0673a', 4 * k);
            M.poly(c, [x - 58 * k, y - 8 * k, x, y - 52 * k, x + 58 * k, y - 8 * k], '#6f4518', 4 * k);
            M.feuer(c, x + 10 * k, y - 22 * k, 0.5 * k, t, 1); M.feuer(c, x - 20 * k, y + 50 * k, 0.32 * k, t + 1.4, 1);
        },
        tonne: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 50 * k, '#c9ced6');
            ['#2a9d8f', '#3a6ea5', '#ffc300'].forEach(function (f, i) {
                var bx = x - 66 * k + i * 66 * k;
                M.box(c, bx - 24 * k, y - 18 * k, 48 * k, 70 * k, 5 * k, f, 4 * k);
                M.feuer(c, bx, y - 16 * k, 0.36 * k, t + i, 1);
            });
        },
        katze: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 70 * k);
            bBaum(c, x + 20 * k, y + 20 * k, k);
            M.box(c, x - 70 * k, y - 18 * k, 90 * k, 14 * k, 6 * k, M.F.holz, 4 * k);
            M.katze(c, x - 42 * k, y - 18 * k, 0.55 * k, { t: t, mundAuf: Math.sin(t * 3) > 0.6 });
        },
        oma: function (c, x, y, k, t) {
            bHimmel(c, x, y, k);
            M.box(c, x - 60 * k, y - 120 * k, 120 * k, 260 * k, 4 * k, '#8ecae6', 4 * k);
            [-70, -20, 30, 80].forEach(function (dy) { M.box(c, x - 42 * k, y + dy * k, 28 * k, 28 * k, 3 * k, '#e0f2ff', 3 * k); M.box(c, x + 14 * k, y + dy * k, 28 * k, 28 * k, 3 * k, '#e0f2ff', 3 * k); });
            M.box(c, x - 46 * k, y - 32 * k, 52 * k, 50 * k, 4 * k, '#ffe066', 4 * k);
            M.kopf(c, x - 20 * k, y - 10 * k, 15 * k, 'oma');
            M.kreis(c, x - 2 * k + Math.sin(t * 8) * 4 * k, y - 26 * k, 6 * k, M.F.haut, 3 * k);
        },
        drachen: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 70 * k);
            bBaum(c, x, y + 20 * k, k);
            drachen(c, x + 10 * k, y - 70 * k, 0.6 * k, t);
        },
        ampel: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 30 * k, '#c9ced6'); bStrasse(c, x, y + 40 * k, k);
            M.ampel(c, x, y + 32 * k, 0.5 * k, Math.sin(t * 6) > 0 ? 'gelb' : 'aus');
            FZ.male(c, 'auto', x - 70 * k, y + 80 * k, 0.28 * k, { farbe: '#e63946' });
            FZ.male(c, 'auto', x + 72 * k, y + 80 * k, 0.28 * k, { farbe: '#4cc9f0', richtung: -1 });
        },
        enten: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 10 * k); bStrasse(c, x, y + 30 * k, k);
            M.ente(c, x - 40 * k, y + 72 * k, 0.75 * k, { t: t, geht: true });
            M.ente(c, x + 10 * k, y + 72 * k, 0.45 * k, { t: t + 0.3, geht: true });
            M.ente(c, x + 45 * k, y + 72 * k, 0.45 * k, { t: t + 0.6, geht: true });
        },
        hund: function (c, x, y, k, t) {
            bHimmel(c, x, y, k, true); bBoden(c, x, y + 40 * k, '#20402c');
            M.mond(c, x + 60 * k, y - 60 * k, 22 * k, '#1b2a55');
            M.busch(c, x + 40 * k, y + 50 * k, 0.8 * k, '#2d6a3e');
            M.hund(c, x - 50 * k, y + 50 * k, 0.6 * k, { t: t });
            M.text(c, '?', x + 40 * k, y - 10 * k, 60 * k, '#ffd23f', 5 * k);
        },
        knie: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 70 * k);
            M.person(c, x, y + 75 * k, 0.95 * k, 'kind', { t: t });
            M.kreis(c, x - 10 * k, y + 50 * k, 7 * k, '#ff8fa3', 0);
            M.ellipse(c, x + 18 * k, y - 50 * k + (t * 30 % 20) * k, 4 * k, 6 * k, '#4cc9f0', 0);
        },
        pfote: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 60 * k);
            M.hund(c, x - 30 * k, y + 62 * k, 1.0 * k, { t: 0 });
            M.kreis(c, x - 2 * k, y + 56 * k, 8 * k, '#ff8fa3', 0);
        },
        steine: function (c, x, y, k) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 10 * k); bStrasse(c, x, y + 30 * k, k);
            stein(c, x - 40 * k, y + 72 * k, 30 * k, 0); stein(c, x + 20 * k, y + 74 * k, 36 * k, 1); stein(c, x - 5 * k, y + 30 * k, 24 * k, 2);
        },
        aeste: function (c, x, y, k) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 10 * k); bStrasse(c, x, y + 30 * k, k);
            c.save(); c.translate(x, y + 50 * k); c.rotate(-0.15);
            M.box(c, -90 * k, -14 * k, 180 * k, 28 * k, 12 * k, M.F.holz, 4 * k);
            c.restore();
            ast(c, x - 30 * k, y + 70 * k, 0.6 * k, 0.3); ast(c, x + 40 * k, y + 74 * k, 0.55 * k, -0.2);
        },
        auto: function (c, x, y, k, t) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 10 * k); bStrasse(c, x, y + 30 * k, k);
            FZ.male(c, 'auto', x, y + 70 * k, 0.5 * k, { farbe: '#9b5de5', fahrer: false });
            var i; for (i = 0; i < 3; i++) { M.kreis(c, x + 60 * k + i * 8 * k, y - (10 + ((t * 40 + i * 20) % 50)) * k, (10 + i * 3) * k, 'rgba(255,255,255,.85)', 0); }
            warndreieck(c, x - 95 * k, y + 75 * k, 0.6 * k);
        },
        graben: function (c, x, y, k) {
            bHimmel(c, x, y, k); bBoden(c, x, y + 10 * k); bStrasse(c, x, y + 10 * k, k);
            c.fillStyle = '#3f8f3a'; c.beginPath(); c.ellipse(x, y + 100 * k, 110 * k, 40 * k, 0, 0, TAU); c.fill();
            c.save(); c.translate(x, y + 105 * k); c.rotate(0.35);
            FZ.male(c, 'auto', 0, 0, 0.5 * k, { farbe: '#f77f00', fahrer: false }); c.restore();
        }
    };

    // ---------- shared drawings ----------
    function stein(c, x, y, r, form) {
        // y = bottom of the rock
        var cy = y - r * 0.85;
        c.beginPath();
        var n = 7, i;
        for (i = 0; i < n; i++) {
            var a = i / n * TAU + form, rr = r * (0.82 + 0.18 * Math.sin(i * 2.3 + form * 1.7));
            var px = Math.cos(a) * rr * 1.15, py = Math.sin(a) * rr * 0.85;
            if (i === 0) { c.moveTo(x + px, cy + py); } else { c.lineTo(x + px, cy + py); }
        }
        c.closePath(); M.fuell(c, ['#9aa1ab', '#8d939c', '#a8aeb6'][form % 3], Math.max(3, r * 0.12));
        M.ellipse(c, x - r * 0.3, cy - r * 0.32, r * 0.32, r * 0.16, 'rgba(255,255,255,.4)', 0, -0.3);
        M.kreis(c, x + r * 0.35, cy + r * 0.2, r * 0.1, 'rgba(0,0,0,.15)', 0);
    }
    function ast(c, x, y, sk, winkel) {
        c.save(); c.translate(x, y); c.rotate(winkel || 0); c.scale(sk, sk);
        c.lineCap = 'round';
        c.strokeStyle = M.LINIE; c.lineWidth = 30; c.beginPath(); c.moveTo(-90, -20); c.lineTo(90, -20); c.moveTo(0, -20); c.lineTo(40, -70); c.moveTo(-40, -20); c.lineTo(-70, -60); c.stroke();
        c.strokeStyle = M.F.holz; c.lineWidth = 20; c.stroke();
        [[45, -80], [-75, -70], [95, -30], [10, -40]].forEach(function (p) {
            c.beginPath(); c.arc(p[0], p[1], 24, 0, TAU); c.arc(p[0] + 18, p[1] + 8, 18, 0, TAU); M.fuell(c, '#5cb85c', 5);
        });
        c.restore();
    }
    function warndreieck(c, x, y, sk) {
        M.poly(c, [x, y - 70 * sk, x + 40 * sk, y, x - 40 * sk, y], '#e63946', 5 * sk);
        M.poly(c, [x, y - 46 * sk, x + 22 * sk, y - 12 * sk, x - 22 * sk, y - 12 * sk], '#ffffff', 0);
    }
    function drachen(c, x, y, sk, t) {
        c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2) * 0.1);
        c.beginPath(); c.moveTo(0, 0);
        for (var i = 1; i <= 6; i++) { c.lineTo(Math.sin(t * 4 + i) * 14 * sk, (40 + i * 22) * sk); }
        c.strokeStyle = M.LINIE; c.lineWidth = 3 * sk; c.stroke();
        for (var j = 1; j <= 5; j++) { M.poly(c, [Math.sin(t * 4 + j) * 14 * sk - 8 * sk, (44 + j * 22) * sk, Math.sin(t * 4 + j) * 14 * sk + 8 * sk, (44 + j * 22) * sk, Math.sin(t * 4 + j) * 14 * sk, (54 + j * 22) * sk], ['#f15bb5', '#ffd23f', '#4cc9f0'][j % 3], 0); }
        M.poly(c, [0, -60 * sk, 42 * sk, -5 * sk, 0, 50 * sk, -42 * sk, -5 * sk], '#e63946', 5 * sk);
        M.poly(c, [0, -60 * sk, 42 * sk, -5 * sk, 0, -5 * sk], '#ffd23f', 0);
        M.poly(c, [0, 50 * sk, -42 * sk, -5 * sk, 0, -5 * sk], '#ffd23f', 0);
        c.beginPath(); c.moveTo(0, -60 * sk); c.lineTo(0, 50 * sk); c.moveTo(-42 * sk, -5 * sk); c.lineTo(42 * sk, -5 * sk); c.lineWidth = 3 * sk; c.strokeStyle = M.LINIE; c.stroke();
        c.restore();
    }
    function eule(c, x, y, sk, t) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        M.ellipse(c, 0, -40, 32, 40, '#8d6e53', 4);
        M.poly(c, [-26, -66, -18, -92, -6, -72], '#8d6e53', 4); M.poly(c, [26, -66, 18, -92, 6, -72], '#8d6e53', 4);
        M.ellipse(c, 0, -28, 20, 22, '#d9c5a0', 0);
        var zu = Math.sin(t * 2) > 0.95;
        M.kreis(c, -13, -56, 12, '#fff', 3); M.kreis(c, 13, -56, 12, '#fff', 3);
        if (!zu) { M.kreis(c, -13, -55, 6, M.LINIE, 0); M.kreis(c, 13, -55, 6, M.LINIE, 0); }
        M.poly(c, [-5, -46, 5, -46, 0, -38], '#f77f00', 0);
        c.restore();
    }
    function hase(c, x, y, sk, t) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        M.ellipse(c, -14, -60, 9, 30, '#e5e5e5', 4, -0.15 + Math.sin(t * 3) * 0.05); M.ellipse(c, 10, -62, 9, 30, '#e5e5e5', 4, 0.15);
        M.ellipse(c, 0, -22, 34, 24, '#e5e5e5', 4);
        M.kreis(c, 0, -38, 22, '#e5e5e5', 4);
        M.kreis(c, -8, -42, 3.5, M.LINIE, 0); M.kreis(c, 8, -42, 3.5, M.LINIE, 0);
        M.kreis(c, 0, -33, 4, '#f28482', 0);
        c.restore();
    }
    function koffer(c, x, y, sk) {
        M.box(c, x - 75 * sk, y - 95 * sk, 150 * sk, 95 * sk, 14 * sk, '#ffffff', 5 * sk);
        M.box(c, x - 30 * sk, y - 112 * sk, 60 * sk, 22 * sk, 8 * sk, null, 5 * sk);
        M.herz(c, x, y - 48 * sk, 26 * sk, '#e63946', 4 * sk);
    }
    function sprayFlasche(c, x, y, sk, winkel) {
        c.save(); c.translate(x, y); c.rotate(winkel || 0); c.scale(sk, sk);
        M.box(c, -26, -40, 52, 90, 14, '#4cc9f0', 5);
        M.box(c, -26, -10, 52, 34, 4, '#ffffff', 4);
        M.herz(c, 0, 6, 9, '#e63946', 0);
        M.box(c, -14, -62, 28, 24, 6, '#f1f3f5', 5);
        M.box(c, 6, -58, 26, 12, 4, '#f1f3f5', 4);
        c.restore();
    }
    function pflaster(c, x, y, sk, winkel) {
        c.save(); c.translate(x, y); c.rotate(winkel || 0); c.scale(sk, sk);
        M.box(c, -80, -28, 160, 56, 26, '#f6c89f', 5);
        M.box(c, -28, -20, 56, 40, 8, '#fbe3cd', 3);
        c.fillStyle = 'rgba(160,110,70,.5)';
        [[-58, -10], [-48, 8], [48, -10], [58, 8], [-62, 4], [62, -4]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3, 0, TAU); c.fill(); });
        c.restore();
    }
    function zeichen(c, art, x, y, r, t) {
        M.kreis(c, x, y, r, '#ffffff', 5);
        if (art === 'feuer') { M.feuer(c, x, y + r * 0.6, r / 110, t, 1); }
        else if (art === 'leiter') { M.linie(c, x - r * 0.3, y + r * 0.6, x + r * 0.1, y - r * 0.6, M.LINIE, 4); M.linie(c, x - r * 0.05, y + r * 0.65, x + r * 0.35, y - r * 0.55, M.LINIE, 4); for (var i = 0; i < 4; i++) { var k = -0.4 + i * 0.32; M.linie(c, x - r * 0.15 + k * r * 0.35, y - k * r * 1.1 + r * 0.05, x + r * 0.12 + k * r * 0.35, y - k * r * 1.1 + r * 0.1, M.LINIE, 3); } }
        else if (art === 'stern') { M.stern(c, x, y + 2, r * 0.62, '#3a6ea5', 3); }
        else if (art === 'herz') { M.herz(c, x, y + 2, r * 0.55, '#e63946', 3); }
        else if (art === 'haken') { c.beginPath(); c.moveTo(x, y - r * 0.6); c.lineTo(x, y); c.arc(x - r * 0.2, y + r * 0.05, r * 0.2, 0, Math.PI * 0.9); c.lineWidth = 5; c.strokeStyle = M.LINIE; c.stroke(); }
        else if (art === 'schaufel') { M.poly(c, [x - r * 0.5, y - r * 0.2, x + r * 0.4, y - r * 0.4, x + r * 0.5, y + r * 0.45, x - r * 0.3, y + r * 0.45], '#ffc300', 4); }
    }
    function glocke(c, x, y, sk) {
        c.save(); c.translate(x, y); c.scale(sk, sk); c.fillStyle = '#fff';
        c.beginPath(); c.moveTo(-22, 14); c.quadraticCurveTo(-20, -24, 0, -26); c.quadraticCurveTo(20, -24, 22, 14); c.lineTo(28, 20); c.lineTo(-28, 20); c.closePath(); c.fill();
        c.beginPath(); c.arc(0, 24, 7, 0, TAU); c.fill();
        c.restore();
    }

    // ================= MECHANICS =================
    // every mechanic: start(s, m) sets m.fz = { typ, x, y, s, z, vonX?, vonY?, rueck? } and its own state
    var ART = {};

    // ---- 1. put out the fire (feuerwehr) ----
    ART.loeschen = {
        start: function (s, m) {
            var w = s.w, i;
            m.fz = { typ: 'feuerwehr', x: w * 0.19, y: 950, s: 0.78, z: { werfer: 0.45 } };
            m.flammen = []; m.leute = []; m.russ = [];
            var hx;
            if (m.id === 'haus') {
                hx = Math.max(w * 0.43, 470); m.haus = { x: hx, w: 440, h: 390 };
                [[0.25, 0.32], [0.75, 0.32], [0.25, 0.72], [0.75, 0.72]].forEach(function (f) {
                    m.flammen.push({ x: hx + 440 * f[0], y: 860 - 390 + 390 * f[1] + 40, s: 0.8 });
                });
                m.flammen.push({ x: hx + 320, y: 860 - 390 - 30, s: 1.0 });
                m.leute = [{ art: 'frau', x: hx + 485, blick: -1 }, { art: 'kind', x: hx + 550, blick: -1 }];
            } else if (m.id === 'huette') {
                hx = Math.max(w * 0.45, 500); m.huette = { x: hx, w: 300, h: 200 };
                m.flammen = [{ x: hx + 80, y: 860 - 210, s: 0.9 }, { x: hx + 215, y: 860 - 240, s: 1.0 }, { x: hx + 150, y: 860 - 70, s: 0.7 }, { x: hx + 360, y: 862, s: 0.75 }];
                m.leute = [{ art: 'opa', x: hx + 455, blick: -1 }];
            } else {
                hx = Math.max(w * 0.43, 480);
                m.tonnen = [];
                for (i = 0; i < 4; i++) { m.tonnen.push({ x: hx + i * 125, farbe: ['#2a9d8f', '#3a6ea5', '#ffc300', '#6c757d'][i] }); m.flammen.push({ x: hx + i * 125, y: 860 - 122, s: 0.75 }); }
                m.leute = [{ art: 'mann', x: hx + 515, blick: -1 }];
            }
            m.flammen.forEach(function (f) { f.st = 1; f.aus = false; f.ph = Math.random() * 6; f.rauchT = Math.random(); });
            m.ziel = null; m.spritzt = false; m.fertigIn = -1;
        },
        bereit: function (s, m) {
            m.loopFeuer = AF.ton.schleife('feuer', { laut: 0.9 });
            m.loopWasser = AF.ton.schleife('wasser', { laut: 0.0001 });
            s.loops.feuer = m.loopFeuer; s.loops.wasser = m.loopWasser;
        },
        runter: function (s, m, p) { m.ziel = { x: p.x, y: p.y, id: p.id }; ton('spritzer'); },
        zieh: function (s, m, p) { if (m.ziel && m.ziel.id === p.id) { m.ziel.x = p.x; m.ziel.y = p.y; } },
        hoch: function (s, m, p) {
            if (!m.ziel || m.ziel.id !== p.id) { return; }
            // the jet goes on for a moment after the finger is gone, and a tap near a flame hits it: tapping puts fires out too
            var nah = null, dn = 260;
            m.flammen.forEach(function (fl) { var d = AF.abst(p.x, p.y, fl.x, fl.y - 50 * fl.s); if (!fl.aus && d < dn) { dn = d; nah = { x: fl.x, y: fl.y - 50 * fl.s }; } });
            m.nach = nah || { x: p.x, y: p.y }; m.nachT = nah ? 0.8 : 0.35;
            m.ziel = null;
        },
        schritt: function (s, m, dt) {
            var f = m.fz, z = f.z;
            var fuss = FZ.welt(f.x, f.y, f.s, 1, FZ.punkt('feuerwehr', 'werferFuss', z));
            if (m.nachT > 0) { m.nachT -= dt; }
            var ziel = m.ziel || m.auto || (m.nachT > 0 ? m.nach : null);
            m.spritzt = !!(ziel && m.bereit);
            if (!m.spritzt) { m.strahl = null; }
            if (m.spritzt) {
                var a = Math.atan2(-(ziel.y - fuss.y), ziel.x - fuss.x);
                z.werfer = AF.hin(z.werfer, AF.klemm(a, -0.25, 1.45), dt, 12);
                var tip = FZ.welt(f.x, f.y, f.s, 1, FZ.punkt('feuerwehr', 'werfer', z));
                var dx = ziel.x - tip.x, dy = ziel.y - tip.y, d = Math.sqrt(dx * dx + dy * dy);
                var T = Math.max(0.3, d / 1500), g = 900;
                var n = Math.max(2, Math.round(dt * 150));
                s.fx.spritz('wasser', tip.x, tip.y, n, { vx: dx / T, vy: dy / T - 0.5 * g * T, streu: 34, g: g, dauer: (T + 0.12) / 0.7, r: 1.3 });
                m.strahl = { x0: tip.x, y0: tip.y, cx: tip.x + dx / 2, cy: tip.y + dy / 2 - g * T * T / 4, x1: ziel.x, y1: ziel.y };
                if (Math.random() < dt * 14) { s.fx.spritz('wasser', ziel.x, ziel.y, 2, { vy: -250, streu: 160 }); }
                m.flammen.forEach(function (fl) {
                    if (fl.aus) { return; }
                    if (AF.abst(ziel.x, ziel.y, fl.x, fl.y - 50 * fl.s) < 115) {
                        fl.st -= dt * 0.95;
                        if (Math.random() < dt * 8) { s.fx.spritz('dampf', fl.x, fl.y - 60 * fl.s, 1, { vy: -80, streu: 40 }); }
                        if (fl.st <= 0) {
                            fl.aus = true; fl.st = 0;
                            ton('zisch');
                            s.fx.spritz('dampf', fl.x, fl.y - 40 * fl.s, 10, { vy: -120, streu: 90 });
                            var bp = zuBild(s, fl.x, fl.y - 60); AF.feier({ gross: false, x: bp.x, y: bp.y });
                            m.russ.push({ x: fl.x, y: fl.y - 20, r: 40 * fl.s });
                            var rest = m.flammen.filter(function (q) { return !q.aus; }).length;
                            if (rest === 2) { sag('Super! Weiter so!'); } else if (rest === 1) { sag('Noch ein Feuer!'); }
                        }
                    }
                });
            }
            if (m.loopWasser) { m.loopWasser.setze('laut', m.spritzt ? 1 : 0.0001); }
            var aktiv = m.flammen.filter(function (q) { return !q.aus; });
            if (m.loopFeuer) { m.loopFeuer.setze('laut', 0.25 + aktiv.length * 0.18); }
            // smoke
            aktiv.forEach(function (fl) {
                fl.rauchT -= dt;
                // thin and quick: smoke must never hide the flames the child aims at
                if (fl.rauchT <= 0) { fl.rauchT = AF.zz(0.3, 0.55); s.fx.spritz('rauch', fl.x + AF.zz(-12, 12), fl.y - 105 * fl.s * (0.5 + fl.st * 0.5), 1, { vy: -170, vx: 40, streu: 15, r: 0.3 + fl.s * 0.2, dauer: 0.5 }); }
            });
            if (!aktiv.length && m.fertigIn < 0) {
                m.fertigIn = 0.9;
                if (m.loopFeuer) { m.loopFeuer.stop(0.6); m.loopFeuer = null; delete s.loops.feuer; }
                m.leute.forEach(function (l) { l.jubel = true; });
                ton('klatschen');
            }
            if (m.fertigIn > 0) { m.fertigIn -= dt; if (m.fertigIn <= 0) { m.ziel = null; m.auto = null; erledigt(s); } }
        },
        hinweis: function (s, m) {
            var fl = m.flammen.filter(function (q) { return !q.aus; })[0];
            return fl ? { x: fl.x, y: fl.y - 40 } : null;
        },
        hintergrund: function (s, m, c) {
            var w = s.w;
            landschaft(c, w, { horizont: 610 });
            if (m.id === 'huette') {
                [0.1, 0.3, 0.42, 0.7, 0.86, 0.97].forEach(function (f, i) { M.baum(c, w * f, 700, 0.75 + (i % 2) * 0.15, 1); });
            } else {
                M.haus(c, w * 0.04, 700, 170, 150, { farbe: '#90be6d', dach: '#577590' });
                M.baum(c, w * 0.33, 700, 0.6, 0);
                M.haus(c, w - 210, 700, 180, 170, { farbe: '#f4a261', dach: '#9c3d2e' });
            }
            if (m.id !== 'huette') { M.gehweg(c, 0, w, 820, 42); } else { c.fillStyle = '#5fae4a'; c.fillRect(0, 820, w, 42); }
            M.strasse(c, 0, w, 862, 120, 0);
            c.fillStyle = M.F.gras; c.fillRect(0, 982, w, 20);
        },
        male: function (s, m, c) {
            var t = s.zt;
            if (m.haus) {
                var h = m.haus, y0 = 860;
                M.box(c, h.x, y0 - h.h, h.w, h.h, 6, '#f4d35e');
                M.poly(c, [h.x - 26, y0 - h.h + 6, h.x + h.w / 2, y0 - h.h - 190, h.x + h.w + 26, y0 - h.h + 6], '#c0392b');
                M.box(c, h.x + 300, y0 - h.h - 140, 46, 80, 4, '#9c3d2e');
                [[0.25, 0.32], [0.75, 0.32], [0.25, 0.72], [0.75, 0.72]].forEach(function (f, i) {
                    var fx = h.x + h.w * f[0] - 60, fy = y0 - h.h + h.h * f[1] - 45;
                    var fl = m.flammen[i];
                    M.box(c, fx, fy, 120, 92, 6, fl.aus ? '#bde0fe' : '#ffcf70', 5);
                    if (fl.aus && (i === 1 || i === 2)) {     // people wave from the rescued windows
                        c.save(); M.rr(c, fx, fy, 120, 92, 6); c.clip();
                        M.kopf(c, fx + 60, fy + 52, 22, i === 1 ? 'opa' : 'kind2');
                        c.restore();
                    }
                    M.linie(c, fx + 60, fy, fx + 60, fy + 92, M.LINIE, 4);
                });
                M.box(c, h.x + h.w / 2 - 34, y0 - 110, 68, 110, 8, '#8d5524', 5);
            }
            if (m.huette) {
                var u = m.huette, uy = 860;
                M.box(c, u.x, uy - u.h, u.w, u.h, 4, '#a0673a');
                c.strokeStyle = M.ton('#a0673a', -0.3); c.lineWidth = 3;
                for (var yy = uy - u.h + 26; yy < uy; yy += 26) { c.beginPath(); c.moveTo(u.x + 4, yy); c.lineTo(u.x + u.w - 4, yy); c.stroke(); }
                M.poly(c, [u.x - 30, uy - u.h + 4, u.x + u.w / 2, uy - u.h - 110, u.x + u.w + 30, uy - u.h + 4], '#6f4518');
                M.box(c, u.x + 110, uy - 120, 80, 70, 6, '#ffcf70', 5);
                M.box(c, u.x + 20, uy - 120, 60, 120, 6, '#8d5524', 5);
                M.box(c, u.x + 330, uy - 30, 90, 30, 8, '#8d5524', 4);     // wood pile
            }
            if (m.tonnen) {
                m.tonnen.forEach(function (tn) {
                    M.box(c, tn.x - 50, 860 - 120, 100, 120, 10, tn.farbe);
                    M.box(c, tn.x - 56, 860 - 132, 112, 20, 6, M.ton(tn.farbe, -0.2));
                    c.strokeStyle = M.ton(tn.farbe, -0.25); c.lineWidth = 4;
                    [-24, 0, 24].forEach(function (d) { c.beginPath(); c.moveTo(tn.x + d, 860 - 105); c.lineTo(tn.x + d, 860 - 15); c.stroke(); });
                    M.kreis(c, tn.x - 34, 860, 10, M.LINIE, 0); M.kreis(c, tn.x + 34, 860, 10, M.LINIE, 0);
                });
            }
            m.russ.forEach(function (r) { M.ellipse(c, r.x, r.y, r.r, r.r * 0.6, 'rgba(60,60,70,.25)', 0); });
            m.flammen.forEach(function (fl) { M.feuer(c, fl.x, fl.y, fl.s, t + fl.ph, fl.aus ? 0 : 0.25 + 0.75 * fl.st); });
            m.leute.forEach(function (l, i) {
                M.person(c, l.x + (l.jubel ? 0 : 0), 905 - (l.jubel ? Math.abs(Math.sin(t * 6 + i)) * 26 : 0), 0.95, l.art, { blick: l.blick, t: t, winken: l.jubel ? 0 : 1, arme: l.jubel ? 'hoch' : null });
            });
            var f = m.fz;
            FZ.male(c, 'feuerwehr', f.x, f.y, f.s, f.z);
            if (m.strahl) {      // the water jet as one arc, wobbling a little
                var j = m.strahl, wob = Math.sin(t * 30) * 6;
                c.beginPath(); c.moveTo(j.x0, j.y0); c.quadraticCurveTo(j.cx, j.cy + wob, j.x1, j.y1);
                c.lineWidth = 18; c.strokeStyle = 'rgba(76,201,240,.55)'; c.stroke();
                c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke();
                M.kreis(c, j.x1, j.y1, 26 + Math.sin(t * 20) * 5, 'rgba(144,224,239,.6)', 0);
            }
            // firefighter beside the truck holding the hose
            M.person(c, f.x + 300 * f.s, f.y - 10, 0.85, 'feuerwehr', { t: t, arme: m.spritzt ? 'vorne' : null, winken: m.spritzt ? 0 : 1 });
        }
    };

    // ---- 2. turntable ladder rescue (leiter) ----
    ART.leiter = {
        start: function (s, m) {
            var w = s.w;
            m.fz = { typ: 'leiter', x: w * 0.22, y: 950, s: 0.8, z: { winkel: 0, aus: 0, korb: true } };
            var f = m.fz;
            m.p0 = { x: f.x - 165 * f.s, y: f.y - 170 * f.s };
            m.R = { x: m.p0.x + 480, y: m.p0.y - 360 };
            m.zustand = 'warten'; m.zt = 0;
            var R = m.R;
            if (m.id === 'oma') {
                m.reihe = Math.round((R.y - 64 - 140) / 100);
                R.y = 140 + m.reihe * 100 + 68;
                m.besitzer = [{ art: 'opa', x: R.x + 320, blick: -1 }, { art: 'kind', x: R.x + 390, blick: -1 }];
                m.objX = R.x + 30; m.objY = R.y;
            } else if (m.id === 'drachen') {
                m.besitzer = [{ art: 'kind2', x: R.x + 240, blick: -1 }];
            } else {
                m.besitzer = [{ art: 'kind', x: R.x + 250, blick: -1 }];
            }
            m.obj = { x: R.x, y: R.y };
        },
        bereit: function (s, m) { m.hyd = AF.ton.schleife('hydraulik'); s.loops.hyd = m.hyd; },
        runter: function (s, m, p) { ton('klick'); },
        schritt: function (s, m, dt) {
            var f = m.fz, z = f.z, R = m.R;
            m.zt += dt;
            var w0 = z.winkel, a0 = z.aus;
            var kp = FZ.welt(f.x, f.y, f.s, 1, FZ.punkt('leiter', 'korb', z));
            var oben = { x: kp.x, y: kp.y - 46 * f.s };
            if (m.zustand === 'warten' && m.bereit) {
                var p = zeiger1(s) || m.auto;
                if (p) {
                    var T = AF.abst(p.x, p.y, R.x, R.y) < 190 ? R : p;
                    var tip = { x: T.x - 10 * f.s, y: T.y + 10 * f.s };
                    var vx = tip.x - m.p0.x, vy = tip.y - m.p0.y;
                    var ang = AF.klemm(Math.atan2(-vy, vx), 0, 1.35);
                    var len = Math.sqrt(vx * vx + vy * vy) / f.s;
                    var aus = AF.klemm((len - 380) / 560, 0, 1);
                    z.winkel = AF.hin(z.winkel, ang, dt, 2.6);
                    z.aus = AF.hin(z.aus, aus, dt, 2.6);
                }
                if (AF.abst(oben.x, oben.y, R.x, R.y) < 80) {
                    m.zustand = 'springt'; m.zt = 0; m.auto = null;
                    if (m.id === 'katze') { ton('miau'); } else if (m.id === 'oma') { ton('lachen'); sag('Hallo Feuerwehr!'); } else { ton('schnapp'); }
                    s.fx.spritz('stern', R.x, R.y - 30, 10, { streu: 300 });
                }
            } else if (m.zustand === 'springt') {
                var k = AF.klemm(m.zt / 0.8, 0, 1);
                var bogen = Math.sin(k * Math.PI) * 60;
                m.obj = { x: AF.misch(R.x, oben.x, k), y: AF.misch(R.y, oben.y + 10, k) - bogen };
                if (k >= 1) {
                    m.zustand = 'runter'; m.zt = 0;
                    if (m.id === 'oma') { z.korbPerson = 'oma'; }
                    sag(m.id === 'katze' ? 'Hab dich! Jetzt runter.' : m.id === 'oma' ? 'Halt dich gut fest, Oma!' : 'Hab ihn! Jetzt runter.');
                }
            } else if (m.zustand === 'runter') {
                z.winkel = AF.hin(z.winkel, 0, dt, 1.6);
                z.aus = AF.hin(z.aus, 0, dt, 1.6);
                m.obj = { x: oben.x, y: oben.y + 10 };
                if (z.winkel < 0.03 && z.aus < 0.02) {
                    m.zustand = 'aus'; m.zt = 0; m.objStart = { x: m.obj.x, y: m.obj.y };
                    if (m.id === 'oma') { z.korbPerson = null; }
                    if (m.id === 'katze') { ton('miau'); }
                }
            } else if (m.zustand === 'aus') {
                var b = m.besitzer[0];
                var ziel = m.id === 'oma' ? { x: b.x - 80, y: 905 } : { x: b.x - 55, y: 905 };
                var k2 = AF.klemm(m.zt / 1.6, 0, 1);
                m.obj = { x: AF.misch(m.objStart.x, ziel.x, AF.ease.sanft(k2)), y: AF.misch(m.objStart.y, ziel.y, AF.ease.sanft(k2)) - Math.sin(k2 * Math.PI) * 80 };
                if (k2 >= 1) {
                    m.zustand = 'fertig'; m.zt = 0;
                    s.fx.spritz('herz', ziel.x, ziel.y - 120, 10, { streu: 140 });
                    m.besitzer.forEach(function (q) { q.jubel = true; });
                    if (m.id === 'katze') { ton('miau'); }
                    erledigt(s);
                }
            } else if (m.zustand === 'fertig' && m.id === 'drachen') {
                m.obj = { x: m.besitzer[0].x - 120 + Math.sin(m.zt) * 60, y: 380 - Math.min(1, m.zt / 2) * 120 + Math.sin(m.zt * 1.7) * 20 };
            }
            if (m.hyd) { m.hyd.setze('wert', AF.klemm(Math.abs(z.winkel - w0) / dt * 1.4 + Math.abs(z.aus - a0) / dt * 1.2, 0, 1)); }
        },
        hinweis: function (s, m) { return m.zustand === 'warten' ? m.R : null; },
        hintergrund: function (s, m, c) {
            var w = s.w;
            landschaft(c, w, { horizont: 610 });
            M.baum(c, w * 0.06, 700, 0.55, 1);
            c.fillStyle = '#c9ced6'; c.fillRect(0, 820, w, 42); M.gehweg(c, 0, w, 820, 42);
            M.strasse(c, 0, w, 862, 120, 0);
            c.fillStyle = M.F.gras; c.fillRect(0, 982, w, 20);
        },
        male: function (s, m, c) {
            var t = s.zt, R = m.R, f = m.fz;
            if (m.id === 'oma') {
                var bx = R.x - 56, bw = 290, top = 110;
                M.box(c, bx, top, bw, 860 - top, 6, '#8ecae6');
                var r, sp;
                for (r = 0; r < 7; r++) {
                    for (sp = 0; sp < 3; sp++) {
                        var fx = bx + 24 + sp * 90, fy = top + 30 + r * 100;
                        if (fy > 760) { continue; }
                        var istFenster = sp === 0 && r === m.reihe;
                        M.box(c, fx, fy, 64, 64, 5, istFenster ? '#ffe066' : '#e0f2ff', 4);
                        if (istFenster && (m.zustand === 'warten')) {
                            c.save(); M.rr(c, fx, fy, 64, 64, 5); c.clip();
                            M.person(c, fx + 32, fy + 110, 0.62, 'oma', { winken: 1, t: t });
                            c.restore();
                        }
                    }
                }
                M.box(c, bx + bw / 2 - 40, 860 - 100, 80, 100, 6, '#577590', 5);
                M.box(c, R.x - 44, R.y - 6, 88, 12, 4, '#adb5bd', 4);
            } else {
                // tree: trunk, crown, branch
                var tx = R.x + 80;
                M.box(c, tx - 26, R.y - 150, 52, 860 - R.y + 150, 12, M.F.holz);
                var krone = [[tx - 70, R.y - 150, 90], [tx + 80, R.y - 140, 95], [tx, R.y - 250, 110], [tx + 10, R.y - 90, 80]];
                M.kreise(c, krone, 0); M.fuell(c, '#4caf50');
                M.kreise(c, krone, 6); c.fillStyle = '#4caf50'; c.fill();
                M.kreis(c, tx - 40, R.y - 280, 30, 'rgba(255,255,255,.15)', 0);
                if (m.id === 'drachen') { [[-60, -170], [70, -200], [30, -100]].forEach(function (p) { M.kreis(c, tx + p[0], R.y + p[1], 12, '#e63946', 4); }); }
                c.save(); c.translate(tx, R.y + 6); c.rotate(0.12);
                M.box(c, -150, -12, 150, 24, 10, M.F.holz); c.restore();
            }
            // owners
            m.besitzer.forEach(function (b, i) {
                M.person(c, b.x, 905 - (b.jubel ? Math.abs(Math.sin(t * 6 + i)) * 26 : 0), 0.95, b.art, { blick: b.blick, t: t, winken: b.jubel ? 0 : 1, arme: b.jubel ? 'hoch' : null });
            });
            if (m.id === 'drachen' && m.zustand === 'fertig') {
                var hand = { x: m.besitzer[0].x - 30, y: 905 - 100 };
                c.beginPath(); c.moveTo(hand.x, hand.y); c.quadraticCurveTo((hand.x + m.obj.x) / 2 - 60, (hand.y + m.obj.y) / 2 + 60, m.obj.x, m.obj.y + 30); c.lineWidth = 2; c.strokeStyle = M.LINIE; c.stroke();
            }
            FZ.male(c, 'leiter', f.x, f.y, f.s, f.z);
            // the rescued thing (cat / kite) - drawn on top, with the front of the basket over it while riding
            if (m.id !== 'oma') {
                var o = m.obj;
                if (m.id === 'katze') { M.katze(c, o.x, o.y, 0.72, { t: t, mundAuf: m.zustand === 'warten' && Math.sin(t * 3) > 0.7, blick: m.zustand === 'aus' ? 1 : -1 }); }
                else { drachen(c, o.x, o.y - 66, 1.0, t); }
                if (m.zustand === 'runter' || m.zustand === 'springt' && m.zt > 0.7) {
                    var kp = FZ.welt(f.x, f.y, f.s, 1, FZ.punkt('leiter', 'korb', f.z));
                    M.box(c, kp.x - 40 * f.s, kp.y - 30 * f.s, 80 * f.s, 30 * f.s, 6 * f.s, '#f1f3f5', 4);
                }
            } else if (m.zustand === 'springt' || m.zustand === 'aus' || m.zustand === 'fertig') {
                M.person(c, m.obj.x, m.obj.y + 20, 0.62, 'oma', { winken: 1, t: t, geht: m.zustand === 'aus' });
            }
            // firefighter at the control panel
            M.person(c, f.x + 320 * f.s, f.y - 8, 0.8, 'feuerwehr', { t: t, arme: m.zustand === 'warten' ? 'vorne' : null, winken: m.zustand === 'fertig' ? 1 : 0 });
        }
    };

    // ---- 3. traffic police at a broken traffic light ----
    ART.verkehr = {
        start: function (s, m) {
            var w = s.w, i;
            m.fz = { typ: 'polizei', x: w * 0.13, y: 706, s: 0.42, z: {} };
            m.autos = [];
            for (i = 0; i < 3; i++) {
                m.autos.push({ spur: 0, slot: i, x: w / 2 - 190 - i * 205, y: 928, s: 0.48, richtung: 1, farbe: FZ.AUTOFARBEN[(i * 2) % FZ.AUTOFARBEN.length], form: i % 3 });
                m.autos.push({ spur: 1, slot: i, x: w / 2 + 190 + i * 195, y: 806, s: 0.4, richtung: -1, farbe: FZ.AUTOFARBEN[(i * 2 + 3) % FZ.AUTOFARBEN.length], form: (i + 1) % 3 });
            }
            m.autos.forEach(function (a) { a.zielX = a.x; a.faehrt = false; a.weg = false; a.v = 0; a.huepf = -9; a.rad = 0; });
            m.durch = 0; m.polizist = { winkT: -9, blick: 1 }; m.hupT = 2.5; m.repariert = false; m.fertigIn = -1;
        },
        kopf: function (m, spur) {
            var liste = m.autos.filter(function (a) { return a.spur === spur && !a.faehrt && !a.weg; });
            liste.sort(function (a, b) { return a.slot - b.slot; });
            return liste[0] || null;
        },
        freigeben: function (s, m, spur) {
            var a = ART.verkehr.kopf(m, spur);
            if (!a) { a = ART.verkehr.kopf(m, 1 - spur); if (!a) { return; } spur = a.spur; }
            var vorne = m.autos.filter(function (q) { return q.spur === spur && q.faehrt && !q.weg && Math.abs(q.x - s.w / 2) < 200; });
            if (vorne.length) { ton('pfiff'); m.polizist.winkT = s.zt; return; }
            a.faehrt = true; a.v = 120;
            ton('pfiff'); setTimeout(function () { ton('hupe', { art: 'klein' }); }, 250);
            m.polizist.winkT = s.zt; m.polizist.blick = spur === 0 ? -1 : 1;
            m.autos.forEach(function (q) { if (q.spur === spur && !q.faehrt && !q.weg) { q.slot = Math.max(0, q.slot - 1); } });
        },
        runter: function (s, m, p) {
            if (p.y < 600) { ton('tipp'); return; }
            var treffer = null;
            m.autos.forEach(function (a) { if (!a.weg && !a.faehrt && Math.abs(p.x - a.x) < 175 * a.s && p.y > a.y - 150 * a.s - 20 && p.y < a.y + 20) { treffer = a; } });
            var spur = treffer ? treffer.spur : (p.y < 866 ? 1 : 0);
            ART.verkehr.freigeben(s, m, spur);
        },
        schritt: function (s, m, dt) {
            var w = s.w;
            m.autos.forEach(function (a) {
                if (a.weg) { return; }
                if (a.faehrt) {
                    a.v = Math.min(720, a.v + 900 * dt);
                    a.x += a.v * dt * a.richtung;
                    a.rad += a.v * dt / (30 * a.s);
                    if (a.x > w + 250 || a.x < -250) { a.weg = true; m.durch++; if (m.durch === 3) { sag('Super! Weiter so!'); } }
                } else {
                    a.zielX = a.spur === 0 ? w / 2 - 190 - a.slot * 205 : w / 2 + 190 + a.slot * 195;
                    var alt = a.x;
                    a.x = AF.hin(a.x, a.zielX, dt, 3);
                    a.rad += Math.abs(a.x - alt) / (30 * a.s);
                }
            });
            m.hupT -= dt;
            if (m.hupT <= 0 && !m.repariert) {
                m.hupT = AF.zz(2.5, 4.5);
                var wartende = m.autos.filter(function (a) { return !a.faehrt && !a.weg; });
                if (wartende.length && m.ruhe > 2) { var a = AF.wahl(wartende); a.huepf = s.zt; ton('hupe', { art: 'auto' }); }
            }
            if (m.durch >= 6 && !m.repariert) { m.repariert = true; m.fertigIn = 0.8; ton('ding'); s.fx.spritz('stern', w / 2 + 60, 520, 12, { streu: 260 }); }
            if (m.fertigIn > 0) { m.fertigIn -= dt; if (m.fertigIn <= 0) { erledigt(s); } }
        },
        hinweis: function (s, m) { var a = ART.verkehr.kopf(m, 0) || ART.verkehr.kopf(m, 1); return a ? { x: a.x, y: a.y - 70 } : null; },
        hintergrund: function (s, m, c) {
            var w = s.w, i;
            landschaft(c, w, { horizont: 560, boden: 640 });
            for (i = 0; i < 7; i++) {
                var hx = i * 230 - 40;
                M.haus(c, hx, 650, 200, 170 + (i % 3) * 50, { farbe: ['#f4a261', '#90be6d', '#e9c46a', '#8ecae6', '#f28482'][i % 5], dach: ['#9c3d2e', '#577590', '#6d597a'][i % 3] });
            }
            M.gehweg(c, 0, w, 650, 60);
            M.strasse(c, 0, w, 710, 250, 0);
            // zebra crossing
            c.fillStyle = 'rgba(255,255,255,.85)';
            for (i = 0; i < 6; i++) { c.fillRect(w / 2 - 70, 724 + i * 40, 140, 22); }
            M.gehweg(c, 0, w, 960, 40);
        },
        male: function (s, m, c) {
            var w = s.w, t = s.zt, f = m.fz, bi;
            for (bi = 1; bi < 7; bi += 2) {
                var hx = bi * 230 - 40, hh = 170 + (bi % 3) * 50, by = 650 - hh * 0.42;
                M.person(c, hx + 100, by, 0.5, ['oma', 'kind', 'opa'][(bi - 1) / 2], { t: t + bi, winken: 1 });
                M.box(c, hx + 52, by - 26, 96, 26, 4, '#f1f3f5', 4);
                c.strokeStyle = M.LINIE; c.lineWidth = 3; [70, 90, 110, 130].forEach(function (d) { c.beginPath(); c.moveTo(hx + d, by - 24); c.lineTo(hx + d, by); c.stroke(); });
            }
            M.ampel(c, w / 2 + 100, 712, 0.85, m.repariert ? 'gruen' : (Math.sin(t * Math.PI * 2 * 0.9) > 0 ? 'gelb' : 'aus'));
            FZ.male(c, 'polizei', f.x, f.y, f.s, f.z);
            var sortiert = m.autos.filter(function (a) { return !a.weg; }).sort(function (a, b) { return a.y - b.y; });
            sortiert.forEach(function (a) {
                if (a.spur !== 1) { return; }
                var hp = Math.max(0, 1 - (t - a.huepf) / 0.4) * Math.sin((t - a.huepf) * 30) * 6;
                FZ.male(c, 'auto', a.x, a.y - Math.abs(hp), a.s, { richtung: a.richtung, farbe: a.farbe, form: a.form, rad: a.rad });
            });
            // officer on a little round stand
            var px = w / 2, py = 868;
            M.ellipse(c, px, py, 56, 16, '#ffffff', 5);
            M.box(c, px - 56, py - 2, 112, 18, 6, '#e63946', 0);
            var wink = t - m.polizist.winkT < 1.0;
            M.person(c, px, py - 6, 1.05, 'polizei', { t: t, blick: m.polizist.blick, arme: wink ? 'vorne' : null, winken: wink ? 1 : 0 });
            sortiert.forEach(function (a) {
                if (a.spur !== 0) { return; }
                var hp = Math.max(0, 1 - (t - a.huepf) / 0.4) * Math.sin((t - a.huepf) * 30) * 6;
                FZ.male(c, 'auto', a.x, a.y - Math.abs(hp), a.s, { richtung: a.richtung, farbe: a.farbe, form: a.form, rad: a.rad });
            });
        }
    };

    // ---- 4. ducks crossing the street (polizei) ----
    ART.enten = {
        start: function (s, m) {
            var w = s.w, i;
            m.fz = { typ: 'polizei', x: w * 0.12, y: 712, s: 0.42, z: {} };
            m.teich = { x: w * 0.62, y: 600, rx: 260, ry: 48 };
            m.enten = [];
            for (i = 0; i < 5; i++) {
                var gross = i === 0;
                m.enten.push({ x: w * 0.42 + (gross ? 0 : 95 + (i - 1) * 82), y: 978, s: gross ? 1.45 : 0.85, gross: gross, zustand: 'warten', t: 0,
                    zx: m.teich.x - 170 + i * 85, zy: m.teich.y + 10 + (i % 2) * 14, ph: Math.random() * 6 });
            }
            m.autoL = { x: w * 0.2, y: 900, s: 0.48, farbe: '#e63946', form: 1, v: 0 };
            m.autoR = { x: w * 0.88, y: 800, s: 0.4, farbe: '#ffb703', form: 2, v: 0 };
            m.fertigIn = -1; m.hupT = 3;
        },
        runter: function (s, m, p) {
            var beste = null, bd = 1e9;
            m.enten.forEach(function (e) { if (e.zustand === 'warten') { var d = AF.abst(p.x, p.y, e.x, e.y - 30); if (d < bd) { bd = d; beste = e; } } });
            if (!beste) { ton('quak'); return; }
            beste.zustand = 'geht'; beste.t = 0; beste.vx = beste.x; beste.vy = beste.y;
            ton(beste.gross ? 'quak' : 'piep');
            s.fx.spritz('herz', beste.x, beste.y - 60, 2, { streu: 60 });
        },
        schritt: function (s, m, dt) {
            m.enten.forEach(function (e) {
                if (e.zustand === 'geht') {
                    e.t += dt;
                    var k = AF.klemm(e.t / 2.4, 0, 1);
                    e.x = AF.misch(e.vx, e.zx, AF.ease.sanft(k)); e.y = AF.misch(e.vy, e.zy, k);
                    if (Math.random() < dt * 1.5) { ton(e.gross ? 'quak' : 'piep', { abstand: 300 }); }
                    if (k >= 1) { e.zustand = 'schwimmt'; ton('platsch'); s.fx.spritz('wasser', e.x, e.y, 8, { vy: -220, streu: 120 }); }
                } else if (e.zustand === 'schwimmt') {
                    e.t += dt; e.x = e.zx + Math.sin(e.t * 0.8 + e.ph) * 16;
                }
            });
            var alle = m.enten.every(function (e) { return e.zustand === 'schwimmt'; });
            if (alle && m.fertigIn < 0) { m.fertigIn = 1.2; ton('hupe', { art: 'auto', doppelt: true }); }
            if (m.fertigIn >= 0 && m.fertigIn < 9) {
                m.autoL.v = Math.min(500, m.autoL.v + 400 * dt); m.autoR.v = Math.min(450, m.autoR.v + 400 * dt);
                m.autoL.x += m.autoL.v * dt; m.autoR.x -= m.autoR.v * dt;
                m.fertigIn -= dt;
                if (m.fertigIn <= 0) { m.fertigIn = 99; erledigt(s); }
            }
            m.hupT -= dt;
            if (m.hupT < 0 && m.fertigIn < 0) { m.hupT = AF.zz(3, 5); if (m.ruhe > 2.5) { ton('quak'); } }
        },
        hinweis: function (s, m) { var e = m.enten.filter(function (q) { return q.zustand === 'warten'; })[0]; return e ? { x: e.x, y: e.y - 40 } : null; },
        hintergrund: function (s, m, c) {
            var w = s.w, T = m.teich;
            landschaft(c, w, { horizont: 520, boden: 560 });
            M.baum(c, w * 0.08, 600, 0.6, 0); M.baum(c, w * 0.32, 590, 0.5, 2); M.baum(c, w * 0.92, 600, 0.65, 0);
            M.ellipse(c, T.x, T.y, T.rx + 14, T.ry + 8, '#8d6e53', 0);
            M.ellipse(c, T.x, T.y, T.rx, T.ry, '#4cc9f0', 5);
            M.ellipse(c, T.x - 60, T.y - 12, 70, 10, 'rgba(255,255,255,.4)', 0);
            [-1, 1].forEach(function (d) { M.linie(c, T.x + d * (T.rx - 10), T.y - 10, T.x + d * (T.rx - 30), T.y - 70, '#3a7d2c', 5); M.ellipse(c, T.x + d * (T.rx - 30), T.y - 80, 7, 18, '#8d5524', 0); });
            M.gehweg(c, 0, w, 650, 62);
            M.strasse(c, 0, w, 712, 236, 0);
            M.gehweg(c, 0, w, 948, 52);
        },
        male: function (s, m, c) {
            var t = s.zt, f = m.fz, w = s.w;
            FZ.male(c, 'polizei', f.x, f.y, f.s, f.z);
            FZ.male(c, 'auto', m.autoR.x, m.autoR.y, m.autoR.s, { richtung: -1, farbe: m.autoR.farbe, form: m.autoR.form, rad: -m.autoR.x / 12 });
            M.person(c, w * 0.3, 880, 0.95, 'polizei', { t: t, arme: m.fertigIn < 0 ? 'hoch' : null, blick: -1 });
            FZ.male(c, 'auto', m.autoL.x, m.autoL.y, m.autoL.s, { farbe: m.autoL.farbe, form: m.autoL.form, rad: m.autoL.x / 12 });
            m.enten.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (e) {
                var schw = e.zustand === 'schwimmt';
                M.ente(c, e.x, e.y + (schw ? Math.sin(e.t * 3 + e.ph) * 3 : 0), e.s, { t: s.zt + e.ph, geht: e.zustand === 'geht', schwimmt: schw, blick: e.zustand === 'warten' ? -1 : 1 });
            });
        }
    };

    // ---- 5. search with the helicopter's searchlight ----
    ART.suchen = {
        start: function (s, m) {
            var w = s.w, i;
            m.fz = { typ: 'hubschrauber', x: w * 0.35, y: 250, s: 0.55, z: { art: 'polizei', rotor: 0, scheinwerfer: false }, vonX: -320, vonY: 120, flug: true };
            m.spot = { x: w * 0.4, y: 840 };
            var plaetze = [];
            for (i = 0; i < 7; i++) { plaetze.push({ x: w * (0.27 + i * 0.105), y: i % 2 ? 790 : 905, s: 1.15 + (i % 3) * 0.12 }); }
            var dinge = AF.mische(['igel', 'katze', 'eule', 'hase', 'ente', 'maus']);
            var hundIdx = AF.ganz(4, 6);
            m.buesche = plaetze.map(function (p, j) { return { x: p.x, y: p.y, s: p.s, ding: j === hundIdx ? 'hund' : dinge.pop() || 'leer', licht: 0, gefunden: false, t: 0 }; });
            m.besitzer = { x: w * 0.12, y: 930 };
            m.zustand = 'suchen'; m.hund = null; m.zt = 0;
        },
        bereit: function (s, m) { },
        runter: function (s, m, p) { ton('klick'); },
        schritt: function (s, m, dt) {
            var f = m.fz, w = s.w;
            f.z.rotor += dt * 38;
            m.zt += dt;
            if (!m.bereit) { return; }
            var p = zeiger1(s) || m.auto, ziel;
            // a tap sends the light there, it stays for a while (tapping is enough, holding not needed)
            if (p) { m.letzt = { x: p.x, y: p.y }; m.letztT = 2.4; } else if (m.letztT > 0) { m.letztT -= dt; p = m.letzt; }
            if (p) { ziel = { x: AF.klemm(p.x, 150, w - 40), y: AF.klemm(p.y, 640, 950) }; m.spot.x = AF.hin(m.spot.x, ziel.x, dt, 7); m.spot.y = AF.hin(m.spot.y, ziel.y, dt, 7); }
            else if (m.ruhe > 3.5) { ziel = { x: w * 0.6 + Math.sin(m.zt * 0.5) * w * 0.33, y: 850 + Math.sin(m.zt * 1.3) * 60 }; m.spot.x = AF.hin(m.spot.x, ziel.x, dt, 1.2); m.spot.y = AF.hin(m.spot.y, ziel.y, dt, 1.2); }
            f.x = AF.hin(f.x, m.spot.x - 40, dt, 1.4);
            f.y = 250 + Math.sin(m.zt * 2) * 8;
            if (m.zustand === 'suchen') {
                m.buesche.forEach(function (b) {
                    if (b.gefunden) { b.t += dt; return; }
                    if (AF.abst(m.spot.x, m.spot.y, b.x, b.y - 40) < 120) { b.licht += dt; } else { b.licht = Math.max(0, b.licht - dt); }
                    if (b.licht > 0.3) {
                        b.gefunden = true; b.t = 0;
                        s.fx.spritz('stern', b.x, b.y - 80, 8, { streu: 220 });
                        if (b.ding === 'hund') {
                            ton('wuff'); m.zustand = 'laeuft'; m.zt = 0; m.hund = { x: b.x, y: b.y, von: { x: b.x, y: b.y } };
                            sag('Da ist der Hund!', { vorrang: true });
                        } else if (b.ding === 'leer') { ton('knacks'); }
                        else {
                            ton({ igel: 'boing', katze: 'miau', eule: 'piep', hase: 'sprung', ente: 'quak', maus: 'quiek' }[b.ding]);
                            sag({ igel: 'Ein Igel!', katze: 'Eine Katze!', eule: 'Eine Eule! Huhu!', hase: 'Ein Hase!', ente: 'Eine Ente!', maus: 'Eine Maus! Piep piep!' }[b.ding]);
                        }
                    }
                });
            } else if (m.zustand === 'laeuft') {
                var k = AF.klemm(m.zt / 1.8, 0, 1), ziel2 = { x: m.besitzer.x + 70, y: m.besitzer.y };
                m.hund.x = AF.misch(m.hund.von.x, ziel2.x, AF.ease.sanft(k));
                m.hund.y = AF.misch(m.hund.von.y, ziel2.y, k) - Math.abs(Math.sin(k * Math.PI * 5)) * 22;
                if (k >= 1) {
                    m.zustand = 'fertig'; ton('wuff');
                    s.fx.spritz('herz', ziel2.x, ziel2.y - 120, 12, { streu: 150 });
                    erledigt(s);
                }
            }
        },
        hinweis: function (s, m) {
            if (m.zustand !== 'suchen') { return null; }
            var b = m.buesche.filter(function (q) { return !q.gefunden; })[0];
            return b ? { x: b.x, y: b.y - 60 } : null;
        },
        hintergrund: function (s, m, c) {
            var w = s.w;
            landschaft(c, w, { nacht: 0.92, horizont: 600, boden: 700 });
            M.sterne(c, w, 500, 0, 0.9);
            M.mond(c, w * 0.85, 120, 44, '#0f1f4f');
            [0.05, 0.18, 0.95].forEach(function (f) { M.baum(c, w * f, 720, 0.7, 1); });
        },
        dunkel: function (s, m, c) {
            var cv = AF.leinwand(), k = cv.width / s.w / 3;
            if (!m.dunkelCv || m.dunkelK !== k) {
                m.dunkelCv = document.createElement('canvas');
                m.dunkelCv.width = Math.ceil(s.w * k); m.dunkelCv.height = Math.ceil(AF.H * k); m.dunkelK = k;
            }
            var d = m.dunkelCv.getContext('2d'), f = m.fz, sp = m.spot;
            d.setTransform(1, 0, 0, 1, 0, 0);
            d.globalCompositeOperation = 'source-over';
            d.clearRect(0, 0, m.dunkelCv.width, m.dunkelCv.height);
            d.fillStyle = 'rgba(6,10,36,0.8)';
            d.fillRect(0, 0, m.dunkelCv.width, m.dunkelCv.height);
            d.setTransform(k, 0, 0, k, 0, 0);
            d.globalCompositeOperation = 'destination-out';
            if (m.bereit) {
                d.fillStyle = 'rgba(0,0,0,.55)';
                d.beginPath(); d.moveTo(f.x - 16, f.y - 30); d.lineTo(f.x + 16, f.y - 30); d.lineTo(sp.x + 150, sp.y); d.lineTo(sp.x - 150, sp.y); d.closePath(); d.fill();
                var g = d.createRadialGradient(sp.x, sp.y - 30, 10, sp.x, sp.y - 30, 190);
                g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.65, 'rgba(0,0,0,.95)'); g.addColorStop(1, 'rgba(0,0,0,0)');
                d.fillStyle = g; d.beginPath(); d.arc(sp.x, sp.y - 30, 190, 0, TAU); d.fill();
            }
            var b = m.besitzer;
            var g2 = d.createRadialGradient(b.x, b.y - 80, 10, b.x, b.y - 80, 150);
            g2.addColorStop(0, 'rgba(0,0,0,.9)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
            d.fillStyle = g2; d.beginPath(); d.arc(b.x, b.y - 80, 150, 0, TAU); d.fill();
            c.drawImage(m.dunkelCv, 0, 0, s.w, AF.H);
        },
        male: function (s, m, c) {
            var t = s.zt, f = m.fz;
            m.buesche.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (b) {
                if (!b.gefunden && b.ding !== 'leer') { maleDing(c, b.ding, b.x + 10, b.y - 30, 0.8, t); }
                M.busch(c, b.x, b.y, b.s, '#3f8f45');
            });
            ART.suchen.dunkel(s, m, c);
            // found friends stay lit
            m.buesche.forEach(function (b) {
                if (!b.gefunden || b.ding === 'leer' || b.ding === 'hund') { return; }
                var k = AF.ease.feder(AF.klemm(b.t / 0.6, 0, 1));
                maleDing(c, b.ding, b.x, b.y - 40 - 50 * k, 0.9 * Math.max(0.2, k), t);
            });
            // owner with a lantern
            var B = m.besitzer;
            M.person(c, B.x, B.y, 1.0, 'kind', { t: t, winken: m.zustand === 'suchen' ? 1 : 0, arme: m.zustand === 'fertig' ? 'hoch' : null });
            M.kreis(c, B.x + 34, B.y - 70, 12, '#ffd23f', 4);
            if (m.hund) { M.hund(c, m.hund.x, m.hund.y, 0.9, { t: t * 2, blick: -1 }); }
            if (m.bereit) {
                var sp = m.spot;
                c.fillStyle = 'rgba(255,240,170,.13)';
                c.beginPath(); c.moveTo(f.x - 16, f.y - 30); c.lineTo(f.x + 16, f.y - 30); c.lineTo(sp.x + 150, sp.y); c.lineTo(sp.x - 150, sp.y); c.closePath(); c.fill();
            }
            FZ.male(c, 'hubschrauber', f.x, f.y, f.s, f.z);
        }
    };
    function maleDing(c, ding, x, y, sk, t) {
        if (ding === 'hund') { M.hund(c, x - 30 * sk, y + 30 * sk, 0.8 * sk, { t: t }); }
        else if (ding === 'igel') { M.igel(c, x, y + 20 * sk, 0.9 * sk); }
        else if (ding === 'katze') { M.katze(c, x, y + 30 * sk, 0.75 * sk, { t: t, farbe: '#adb5bd' }); }
        else if (ding === 'eule') { eule(c, x, y + 30 * sk, 0.9 * sk, t); }
        else if (ding === 'hase') { hase(c, x, y + 30 * sk, 0.95 * sk, t); }
        else if (ding === 'ente') { M.ente(c, x, y + 30 * sk, 0.9 * sk, { t: t }); }
        else if (ding === 'maus') { maus(c, x, y + 30 * sk, 1.0 * sk, t); }
    }

    // ---- 6. first aid: spray, then plaster (kranken) ----
    ART.pflaster = {
        start: function (s, m) {
            var w = s.w;
            m.fz = { typ: 'kranken', x: w * 0.19, y: 935, s: 0.62, z: {} };
            m.hund = m.id === 'pfote';
            m.pat = { x: w * 0.56, y: 925 };
            m.wunde = m.hund ? { x: m.pat.x + 28 * 1.9, y: m.pat.y - 12 * 1.9 } : { x: m.pat.x - 21, y: m.pat.y - 54 };
            m.koffer = { x: Math.min(w * 0.84, w - 140), y: 935 };
            m.ding = { art: 'spray', x: m.koffer.x - 10, y: m.koffer.y - 170, heim: { x: m.koffer.x - 10, y: m.koffer.y - 170 }, sichtbar: true, auf: 1 };
            m.schritt2 = 'spray'; m.zieh = null; m.flug = null; m.froh = false; m.zt = 0; m.traene = 0;
            m.pflasterDran = false;
        },
        bereit: function (s, m) { },
        anwenden: function (s, m) {
            var d = m.ding;
            m.flug = { von: { x: d.x, y: d.y }, nach: { x: m.wunde.x + (d.art === 'spray' ? 70 : 0), y: m.wunde.y - (d.art === 'spray' ? 60 : 0) }, t: 0, dauer: 0.5 };
            ton('whoosh');
        },
        runter: function (s, m, p) {
            var d = m.ding;
            if (!d || !d.sichtbar || m.flug || m.schritt2 === 'wirkt' || m.schritt2 === 'fertig') { ton('tipp'); return; }
            if (AF.abst(p.x, p.y, d.x, d.y) < 140) { m.zieh = { id: p.id, dx: d.x - p.x, dy: d.y - p.y, weg: 0 }; ton('pop'); return; }
            if (AF.abst(p.x, p.y, m.wunde.x, m.wunde.y) < 160 || AF.abst(p.x, p.y, m.pat.x, m.pat.y - 150) < 170) { ART.pflaster.anwenden(s, m); return; }
            d.wackel = s.zt; ton('tipp');
        },
        zieh: function (s, m, p) {
            if (!m.zieh || m.zieh.id !== p.id) { return; }
            var d = m.ding;
            m.zieh.weg += Math.abs(p.dx || 0) + Math.abs(p.dy || 0);
            d.x = p.x + m.zieh.dx; d.y = p.y + m.zieh.dy;
        },
        hoch: function (s, m, p) {
            if (!m.zieh || m.zieh.id !== p.id) { return; }
            var d = m.ding, bewegt = m.zieh.weg > 30;
            m.zieh = null;
            if (!bewegt || AF.abst(d.x, d.y, m.wunde.x, m.wunde.y) < 240) { ART.pflaster.anwenden(s, m); }
            else { m.flug = { von: { x: d.x, y: d.y }, nach: d.heim, t: 0, dauer: 0.5, zurueck: true }; ton('boing'); }
        },
        schritt: function (s, m, dt) {
            var d = m.ding;
            m.zt += dt;
            if (!m.froh) {
                m.traene -= dt;
                if (m.traene <= 0) {
                    m.traene = 0.7;
                    var ax = m.hund ? m.pat.x + 82 : m.pat.x + 22, ay = m.hund ? m.pat.y - 140 : m.pat.y - 262;
                    s.fx.spritz('tropfen', ax, ay, 1, { streu: 5, g: 500 });
                }
            }
            if (m.flug) {
                m.flug.t += dt;
                var k = AF.klemm(m.flug.t / m.flug.dauer, 0, 1), q = lp(m.flug.von, m.flug.nach, AF.ease.sanft(k));
                d.x = q.x; d.y = q.y - Math.sin(k * Math.PI) * 60;
                if (k >= 1) {
                    var zurueck = m.flug.zurueck; m.flug = null;
                    if (!zurueck) {
                        if (d.art === 'spray') { m.schritt2 = 'wirkt'; m.wirkT = 0; }
                        else {
                            m.pflasterDran = true; d.sichtbar = false; m.schritt2 = 'fertig'; m.froh = true; m.zt = 0;
                            ton('schnapp'); s.fx.spritz('stern', m.wunde.x, m.wunde.y, 14, { streu: 300 }); s.fx.spritz('herz', m.pat.x, m.pat.y - 200, 12, { streu: 180 });
                            if (m.hund) { ton('wuff'); } else { ton('lachen'); }
                            m.fertigIn = 1.4;
                        }
                    }
                }
            }
            if (m.schritt2 === 'wirkt') {
                m.wirkT += dt;
                if (Math.random() < dt * 20) { s.fx.spritz('glitzer', m.wunde.x + AF.zz(-30, 30), m.wunde.y + AF.zz(-20, 20), 1, { streu: 40 }); s.fx.spritz('dampf', m.wunde.x, m.wunde.y, 1, { vy: -30, streu: 30, r: 0.5 }); }
                if (m.wirkT < 1.0 && Math.floor(m.wirkT * 3) !== Math.floor((m.wirkT - dt) * 3)) { ton('spray'); }
                if (m.wirkT > 1.3) {
                    m.schritt2 = 'pflaster';
                    sag(m.def.tipp2);
                    m.ding = { art: 'pflaster', x: m.koffer.x, y: m.koffer.y - 150, heim: { x: m.koffer.x, y: m.koffer.y - 150 }, sichtbar: true, auf: 0 };
                    ton('boing'); m.ruhe = 0;
                }
            }
            if (m.ding && m.ding.auf < 1) { m.ding.auf = Math.min(1, m.ding.auf + dt * 2.5); }
            if (m.fertigIn > 0) { m.fertigIn -= dt; if (m.fertigIn <= 0) { m.fertigIn = 0; erledigt(s); } }
        },
        hinweis: function (s, m) { return (m.ding && m.ding.sichtbar && !m.flug && m.schritt2 !== 'wirkt') ? { x: m.ding.x, y: m.ding.y + 20 } : null; },
        hintergrund: function (s, m, c) {
            var w = s.w;
            landschaft(c, w, { horizont: 600, boden: 700 });
            M.baum(c, w * 0.05, 720, 0.7, 0); M.baum(c, w * 0.95, 720, 0.75, 2);
            // swing in the background
            var sx = w * 0.38;
            M.linie(c, sx - 90, 840, sx - 60, 620, '#e63946', 12); M.linie(c, sx + 90, 840, sx + 60, 620, '#e63946', 12);
            M.linie(c, sx - 70, 620, sx + 70, 620, '#e63946', 12);

            // slide
            var rx = w * 0.72;
            M.linie(c, rx, 860, rx, 640, '#3a6ea5', 10); M.linie(c, rx + 30, 860, rx + 30, 640, '#3a6ea5', 10);
            M.poly(c, [rx + 30, 640, rx + 60, 640, rx + 200, 850, rx + 170, 860], '#ffc300', 5);
            c.fillStyle = '#e9c46a'; c.fillRect(0, 900, w, 100);
            c.fillStyle = M.F.gras; c.fillRect(0, 895, w, 10);
        },
        male: function (s, m, c) {
            var t = s.zt, f = m.fz, P = m.pat;
            var sx = s.w * 0.38, sw = Math.sin(t * 2.2) * 0.42;
            c.save(); c.translate(sx, 624); c.rotate(sw);
            M.linie(c, -20, 0, -20, 136, M.LINIE, 3); M.linie(c, 20, 0, 20, 136, M.LINIE, 3);
            M.person(c, 0, 136, 0.55, 'kind2', { t: t, arme: 'hoch' });
            M.box(c, -32, 132, 64, 12, 4, '#ffc300', 3);
            c.restore();
            FZ.male(c, 'kranken', f.x, f.y, f.s, f.z);
            M.person(c, f.x + 200, f.y - 2, 1.0, 'sani', { t: t, arme: m.froh ? 'hoch' : null, winken: m.froh ? 0 : 0 });
            koffer(c, m.koffer.x, m.koffer.y, 1);
            var huepf = m.froh ? Math.abs(Math.sin(t * 6)) * 30 : 0;
            if (m.hund) {
                M.hund(c, P.x, P.y - huepf, 1.9, { t: m.froh ? t * 1.5 : 0.2, blick: 1, mundAuf: m.froh && Math.sin(t * 5) > 0 });
                if (!m.pflasterDran) { M.kreis(c, m.wunde.x, m.wunde.y - huepf, 14, '#ff8fa3', 0); M.kreis(c, m.wunde.x + 4, m.wunde.y - huepf - 3, 6, '#ff6b81', 0); }
                else { pflaster(c, m.wunde.x, m.wunde.y - huepf, 0.28, 1.4); }
            } else {
                M.person(c, P.x, P.y - huepf, 1.9, 'kind', { t: t, arme: m.froh ? 'hoch' : null, traurig: !m.froh });
                if (!m.pflasterDran) { M.kreis(c, m.wunde.x, m.wunde.y - huepf, 14, '#ff8fa3', 0); M.kreis(c, m.wunde.x + 5, m.wunde.y - huepf - 3, 6, '#ff6b81', 0); }
                else { pflaster(c, m.wunde.x, m.wunde.y - huepf, 0.2, 0.3); }
            }
            var d = m.ding;
            if (d && d.sichtbar) {
                var wack = d.wackel != null ? Math.max(0, 1 - (t - d.wackel) / 0.5) * Math.sin((t - d.wackel) * 30) * 0.2 : 0;
                var gr = AF.ease.feder(d.auf);
                if (!m.zieh && !m.flug && m.schritt2 !== 'wirkt') { M.kreis(c, d.x, d.y, 70 + Math.sin(t * 4) * 6, 'rgba(255,230,100,.35)', 0); }
                if (d.art === 'spray') { sprayFlasche(c, d.x, d.y, gr, m.schritt2 === 'wirkt' ? -0.6 : wack); }
                else { pflaster(c, d.x, d.y, 0.8 * gr, wack); }
            }
            if (m.schritt2 === 'wirkt') { sprayFlasche(c, m.wunde.x + 70, m.wunde.y - 60, 1, -0.6); }
        }
    };

    // ---- 7. digger clears the road into a dump truck (bagger) ----
    ART.baggern = {
        start: function (s, m) {
            var w = s.w;
            var x0 = Math.max(215, w * 0.15);
            m.kipper = { x: x0, y: 900, s: 0.6, z: { richtung: -1, ladung: 0, kipp: 0, ladungFarbe: m.id === 'aeste' ? '#7a8f3e' : '#9aa1ab' }, v: 0, faehrt: false };
            m.fz = { typ: 'bagger', x: x0 + 400, y: 900, s: 0.82, z: { arm1: 1.0, arm2: 2.1, loeffel: 1.0, ladung: 0 }, vonX: -500 };
            var f = m.fz, b0 = f.x + 140 * f.s;
            m.boden = 905;
            var defs = m.id === 'aeste' ? [[100, 0, 40], [175, 0, 40], [255, 0, 40], [315, 0, 38], [215, 1, 36]] : [[110, 0, 42], [195, 0, 46], [285, 0, 40], [152, 1, 36], [240, 1, 38]];
            m.dinge = defs.map(function (d, i) {
                return { x: b0 + d[0], y: m.boden - (d[1] ? 66 : 0), yZiel: m.boden - (d[1] ? 66 : 0), r: d[2], lage: d[1], form: i, weg: false, imLoeffel: false, fall: null, wink: AF.zz(-0.4, 0.4) };
            });
            m.dir = 1; m.drehK = 0; m.drehVon = 1; m.sx = 1;
            m.schritt2 = 'ruhe'; m.st = 0; m.warte = []; m.akt = null; m.fertigIn = -1;
        },
        bereit: function (s, m) { m.motor = AF.ton.schleife('motor', { art: 'bagger', gas: 0.1 }); s.loops.motor2 = m.motor; m.hyd = AF.ton.schleife('hydraulik'); s.loops.hyd = m.hyd; },
        frei: function (m) { return m.dinge.filter(function (d) { return !d.weg && !d.imLoeffel && !d.fall && m.akt !== d && m.warte.indexOf(d) < 0; }); },
        runter: function (s, m, p) {
            var frei = ART.baggern.frei(m), treffer = null, bd = 1e9;
            frei.forEach(function (d) { var dd = AF.abst(p.x, p.y, d.x, d.y - d.r); if (dd < bd) { bd = dd; treffer = d; } });
            if (!treffer) { ton('tipp'); return; }
            if (bd > treffer.r + 60 && m.akt) { ton('tipp'); return; }
            m.warte.push(treffer); treffer.puls = s.zt;
            ton(m.id === 'aeste' ? 'knacks' : 'klong');
        },
        ik: function (m, wx, wy, a3) {
            var f = m.fz, s = f.s, d = m.dir;
            var lx = (wx - f.x) / (s * d), ly = (wy - f.y) / s;
            var X = lx - 140, Y = -(ly + 132), L1 = 230, L2 = 165;
            var dist = AF.klemm(Math.sqrt(X * X + Y * Y), L1 - L2 + 8, L1 + L2 - 4);
            var base = Math.atan2(Y, X), cosA = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist);
            var a1 = base + Math.acos(AF.klemm(cosA, -1, 1));
            var bx = L1 * Math.cos(a1), by = L1 * Math.sin(a1);
            var a2 = Math.atan2(Y - by, X - bx);
            return { arm1: a1, arm2: a1 - a2, loeffel: a2 - a3 };
        },
        loeffelWelt: function (m) {
            var f = m.fz, p = FZ.punkt('bagger', 'loeffel', f.z);
            return { x: f.x + p.x * f.s * m.sx, y: f.y + p.y * f.s };
        },
        schritt: function (s, m, dt) {
            var f = m.fz, z = f.z, B = ART.baggern, a = m.akt;
            var vor = { a1: z.arm1, a2: z.arm2, l: z.loeffel };
            m.st += dt;
            function ziel(wx, wy, a3, tempo) {
                var q = B.ik(m, wx, wy, a3);
                z.arm1 = AF.hin(z.arm1, q.arm1, dt, tempo || 4); z.arm2 = AF.hin(z.arm2, q.arm2, dt, tempo || 4); z.loeffel = AF.hin(z.loeffel, q.loeffel, dt, tempo || 4);
                return Math.abs(z.arm1 - q.arm1) + Math.abs(z.arm2 - q.arm2) + Math.abs(z.loeffel - q.loeffel);
            }
            function ruhe(tempo) {
                z.arm1 = AF.hin(z.arm1, 1.0, dt, tempo || 4); z.arm2 = AF.hin(z.arm2, 2.1, dt, tempo || 4); z.loeffel = AF.hin(z.loeffel, 1.0, dt, tempo || 4);
                return Math.abs(z.arm1 - 1.0) + Math.abs(z.arm2 - 2.1) + Math.abs(z.loeffel - 1.0);
            }
            function weiter(n) { m.schritt2 = n; m.st = 0; }
            var dumpX = m.kipper.x + 50 * m.kipper.s, dumpY = m.kipper.y - 166 * m.kipper.s;
            if (m.bereit && m.schritt2 === 'ruhe') {
                ruhe(3);
                if (m.warte.length) { m.akt = m.warte.shift(); weiter('hin'); }
                else if (m.dinge.every(function (d) { return d.weg; }) && m.fertigIn < 0) { weiter('fertig'); m.fertigIn = 0; }
            } else if (m.schritt2 === 'hin') {
                if (ziel(a.x - 20, a.y - a.r * 2 - 100, -1.2) < 0.06 || m.st > 1.6) { weiter('runter'); }
            } else if (m.schritt2 === 'runter') {
                if (ziel(a.x - 30, a.y - a.r * 1.7 - 34, -1.45, 5) < 0.05 || m.st > 1.0) { weiter('schaufeln'); ton('steine'); s.fx.spritz('staub', a.x, a.y - 10, 6, { vy: -60, streu: 80 }); }
            } else if (m.schritt2 === 'schaufeln') {
                var err = ziel(a.x + 18, a.y - a.r * 1.7 - 26, 0.2, 4);
                if (m.st > 0.35 && !a.imLoeffel) { a.imLoeffel = true; z.ladung = 0.6; B.stuetze(s, m, a); }
                if (err < 0.06 || m.st > 1.1) { weiter('hoch'); }
            } else if (m.schritt2 === 'hoch') {
                var hx = f.x + (140 + 160) * f.s * m.dir;
                if (ziel(hx, f.y - 132 * f.s - 170, 0.2) < 0.08 || m.st > 1.0) { weiter('dreh'); m.drehVon = m.dir; ton('whoosh'); }
            } else if (m.schritt2 === 'dreh' || m.schritt2 === 'zurueckDreh') {
                m.drehK = Math.min(1, m.drehK + dt / 0.7);
                m.sx = Math.cos(Math.PI * m.drehK) * m.drehVon;
                if (m.drehK >= 0.5) { m.dir = -m.drehVon; }
                if (m.schritt2 === 'zurueckDreh') { ruhe(3); }
                if (m.drehK >= 1) { m.drehK = 0; m.sx = m.dir; weiter(m.schritt2 === 'dreh' ? 'ueber' : 'ruhe'); }
            } else if (m.schritt2 === 'ueber') {
                if (ziel(dumpX + 70, dumpY - 62, 0.15) < 0.06 || m.st > 1.4) { weiter('kippen'); }
            } else if (m.schritt2 === 'kippen') {
                ziel(dumpX + 70, dumpY - 62, -1.7, 4);
                if (m.st > 0.35 && a && a.imLoeffel) {
                    var lw = B.loeffelWelt(m);
                    a.imLoeffel = false; z.ladung = 0;
                    a.fall = { von: { x: lw.x, y: lw.y }, nach: { x: dumpX + AF.zz(-40, 40), y: dumpY - 10 - m.kipper.z.ladung * 30 }, t: 0 };
                }
                if (m.st > 0.9) { m.akt = null; weiter('zurueckDreh'); m.drehVon = m.dir; }
            } else if (m.schritt2 === 'fertig') {
                ruhe(3);
                m.fertigIn += dt;
                if (m.fertigIn > 0.6 && !m.kipper.faehrt) {
                    m.kipper.faehrt = true; ton('hupe', { art: 'lkw', doppelt: true });
                    m.kMotor = AF.ton.schleife('motor', { art: 'lkw', gas: 0.6 }); s.loops.kmotor = m.kMotor;
                    sag('Tschüss, Kipplaster!');
                }
            }
            if (m.kipper.faehrt) {
                m.kipper.v = Math.min(420, m.kipper.v + 260 * dt);
                m.kipper.x -= m.kipper.v * dt;
                m.kipper.z.rad = (m.kipper.z.rad || 0) - m.kipper.v * dt / (38 * m.kipper.s);
                if (m.kipper.x < -350 && !m.erledigt) { erledigt(s); }
            }
            // things falling into the truck / dropping from a pile
            m.dinge.forEach(function (d) {
                if (d.fall) {
                    d.fall.t += dt;
                    var k = AF.klemm(d.fall.t / 0.45, 0, 1);
                    d.x = AF.misch(d.fall.von.x, d.fall.nach.x, k); d.y = AF.misch(d.fall.von.y, d.fall.nach.y, k * k);
                    if (k >= 1) {
                        d.fall = null; d.weg = true;
                        ton(m.id === 'aeste' ? 'knacks' : 'steine');
                        s.fx.spritz('staub', d.x, d.y, 8, { vy: -80, streu: 90 });
                        m.kipper.z.ladung = Math.min(1, m.kipper.z.ladung + 0.2);
                        m.kipper.huepf = s.zt;
                        var rest = m.dinge.filter(function (q) { return !q.weg; }).length;
                        if (rest === 2) { sag('Super! Noch zwei!'); } else if (rest === 0) { sag('Alles weg!'); }
                    }
                } else if (!d.weg && !d.imLoeffel && d.y < d.yZiel - 0.5) {
                    d.vy = (d.vy || 0) + 1600 * dt; d.y = Math.min(d.yZiel, d.y + d.vy * dt);
                    if (d.y >= d.yZiel) { d.vy = 0; ton('klong'); s.fx.spritz('staub', d.x, d.y, 5, { vy: -50, streu: 70 }); }
                }
            });
            var arbeit = Math.abs(z.arm1 - vor.a1) + Math.abs(z.arm2 - vor.a2) + Math.abs(z.loeffel - vor.l);
            if (m.hyd) { m.hyd.setze('wert', AF.klemm(arbeit / dt * 0.6, 0, 1)); }
            if (m.motor) { m.motor.setze('gas', AF.klemm(0.15 + arbeit / dt * 0.4, 0, 0.9)); }
            if (m.bereit && arbeit / dt > 0.3 && Math.random() < dt * 2.2) {
                var ex = f.x + (-88) * f.s * m.sx, ey = f.y - 200 * f.s;
                s.fx.spritz('rauch', ex, ey, 1, { vy: -80, streu: 12, r: 0.32, dauer: 0.7 });
            }
        },
        // remove a thing: what lay on it drops down
        stuetze: function (s, m, a) {
            m.dinge.forEach(function (d) {
                if (d.weg || d === a || d.lage !== 1) { return; }
                var traeger = m.dinge.filter(function (q) { return q !== a && !q.weg && !q.imLoeffel && !q.fall && q.lage === 0 && Math.abs(q.x - d.x) < (q.r + d.r) * 0.9; });
                if (!traeger.length) { d.yZiel = m.boden; d.lage = 0; }
            });
        },
        hinweis: function (s, m) {
            if (m.akt || m.warte.length) { return null; }
            var d = ART.baggern.frei(m)[0];
            return d ? { x: d.x, y: d.y - d.r * 1.5 } : null;
        },
        hintergrund: function (s, m, c) {
            var w = s.w;
            landschaft(c, w, { horizont: 600 });
            M.baum(c, w * 0.08, 760, 0.55, 1); M.baum(c, w * 0.5, 760, 0.6, 0);
            if (m.id === 'aeste') {   // the stump of the fallen tree
                M.box(c, w - 220, 760, 70, 70, 10, M.F.holz, 6);
                M.ellipse(c, w - 185, 760, 35, 12, '#d4a373', 5);
            } else {                  // rocky slope where the rocks came from
                M.poly(c, [w - 360, 840, w - 220, 640, w - 120, 600, w + 20, 640, w + 20, 840], '#9c8670', 6);
                stein(c, w - 230, 720, 30, 1); stein(c, w - 120, 680, 36, 2); stein(c, w - 60, 790, 40, 0);
            }
            M.strasse(c, 0, w, 840, 120, 0);
            c.fillStyle = M.F.gras; c.fillRect(0, 958, w, 42);
            // cones and a sign
            [w - 90, w - 40].forEach(function (x) { M.poly(c, [x - 20, 950, x - 6, 900, x + 6, 900, x + 20, 950], '#f77f00', 4); c.fillStyle = '#fff'; c.fillRect(x - 12, 922, 24, 8); });
        },
        male: function (s, m, c) {
            var t = s.zt, f = m.fz, k = m.kipper;
            var hp = k.huepf != null ? Math.max(0, 1 - (t - k.huepf) / 0.3) * 6 : 0;
            FZ.male(c, 'kipper', k.x, k.y, k.s, { richtung: -1, ladung: k.z.ladung, ladungFarbe: k.z.ladungFarbe, rad: k.z.rad || 0, federn: hp });
            // driver of the dump truck waiting beside it

            m.dinge.forEach(function (d) {
                if (d.weg || d.imLoeffel) { return; }
                var pul = d.puls != null ? Math.max(0, 1 - (t - d.puls) / 0.3) * 0.15 : 0;
                malDing(c, m, d, d.x, d.y, 1 + pul);
            });
            c.save();
            c.translate(f.x, 0); c.scale(m.sx, 1); c.translate(-f.x, 0);
            FZ.male(c, 'bagger', f.x, f.y, f.s, f.z);
            c.restore();
            m.dinge.forEach(function (d) {
                if (!d.imLoeffel) { return; }
                var lw = ART.baggern.loeffelWelt(m);
                malDing(c, m, d, lw.x, lw.y + d.r * 0.4, 0.8);
            });
        }
    };
    function malDing(c, m, d, x, y, sk) {
        if (m.id === 'aeste') { ast(c, x, y, 0.62 * sk, d.wink); }
        else { stein(c, x, y, d.r * sk, d.form); }
    }

    // ---- 8. tow truck lifts the front of a broken car (abschlepp) ----
    // The car is kept as its rear-wheel ground point (px, py) plus a rotation; the hook holds the front of the bonnet.
    var ANHAENGE = { x: 240, y: -88 };      // hook point on the car, local to the rear wheel, at car scale 1
    function dreh(v, a) { return { x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) }; }
    ART.abschleppen = {
        start: function (s, m) {
            var w = s.w;
            m.graben = m.id === 'graben';
            m.strasseY = m.graben ? 880 : 925;
            m.fz = { typ: 'abschlepp', x: Math.max(w * 0.62, 800), y: m.strasseY, s: 0.8, z: { arm: 0.25, seil: 30, haken: true }, vonX: w + 420, rueck: true };
            var f = m.fz;
            m.tip = FZ.welt(f.x, f.y, f.s, 1, FZ.punkt('abschlepp', 'spitze', f.z));
            var A = m.auto = { s: 0.72, form: AF.ganz(0, 1), farbe: AF.wahl(['#9b5de5', '#4cc9f0', '#2a9d8f', '#e63946']), rad: 0 };
            A.rot0 = m.graben ? 0.24 : 0; A.rot = A.rot0;
            A.py0 = m.graben ? 940 : m.strasseY + 2; A.py = A.py0;
            ART.abschleppen.richte(m);
            m.zustand = 'runter'; m.heb = 0; m.zt = 0; m.automatik = false; m.v = 0;
            m.fahrer = { x: Math.max(170, A.px - 100), y: m.strasseY + (m.graben ? -10 : 2) };
            m.dampfT = 0;
        },
        // keep the hook point of the car right under the crane tip (the rear wheels roll a little)
        richte: function (m) {
            var A = m.auto, att = dreh({ x: ANHAENGE.x * A.s, y: ANHAENGE.y * A.s }, A.rot);
            A.px = m.tip.x - att.x;
        },
        punkt: function (m) {
            var A = m.auto, att = dreh({ x: ANHAENGE.x * A.s, y: ANHAENGE.y * A.s }, A.rot);
            return { x: A.px + att.x, y: A.py + att.y };
        },
        haken: function (m) { return FZ.welt(m.fz.x, m.fz.y, m.fz.s, 1, FZ.punkt('abschlepp', 'haken', m.fz.z)); },
        runter: function (s, m, p) {
            if (m.zustand === 'runter' || m.zustand === 'haengt') { m.drueck = { id: p.id, y0: p.y, t0: s.zt }; ton('klick'); }
            else { ton('tipp'); }
        },
        hoch: function (s, m, p) {
            if (!m.drueck || m.drueck.id !== p.id) { return; }
            if (s.zt - m.drueck.t0 < 0.35 && Math.abs(p.y - m.drueck.y0) < 40) { m.automatik = true; }
            m.drueck = null;
        },
        schritt: function (s, m, dt) {
            var f = m.fz, z = f.z, A = m.auto, B = ART.abschleppen;
            m.zt += dt;
            var tipY = f.y + (-130 - Math.sin(z.arm) * 150) * f.s;
            var p = m.drueck ? zeigerId(s, m.drueck.id) : null;
            var lang = m.drueck && s.zt - m.drueck.t0 > 0.35;
            if (m.zustand === 'runter') {
                m.dampfT -= dt;
                if (m.dampfT <= 0) {
                    m.dampfT = 0.32;
                    var dp = dreh({ x: 190 * A.s, y: -95 * A.s }, A.rot);
                    s.fx.spritz('dampf', A.px + dp.x, A.py + dp.y, 1, { vx: -40, vy: -70, streu: 15, r: 0.5, dauer: 0.8 });
                }
            }
            var ap = B.punkt(m), seilZiel = (ap.y - tipY) / f.s - 24;
            if (m.zustand === 'runter' && m.bereit) {
                var vorher = z.seil;
                if (m.automatik || (p && lang && Math.abs(p.y - m.drueck.y0) < 30)) { z.seil = Math.min(seilZiel, z.seil + 160 * dt); }
                else if (p) { z.seil = AF.hin(z.seil, AF.klemm((p.y - tipY) / f.s - 24, 20, seilZiel), dt, 8); }
                if (Math.abs(z.seil - vorher) > 0.3 && Math.random() < 0.25) { ton('knacks', { abstand: 140 }); }
                if (z.seil >= seilZiel - 3) {
                    z.seil = seilZiel; m.zustand = 'haengt'; m.automatik = false; m.drueck = null; m.zt = 0;
                    ton('schnapp'); s.fx.spritz('stern', ap.x, ap.y, 10, { streu: 240 });
                    sag(m.def.tipp2); m.ruhe = 0;
                }
            } else if (m.zustand === 'haengt') {
                var ziehen = m.automatik || (p && (p.y < m.drueck.y0 - 20 || lang));
                if (ziehen) {
                    var alt = m.heb;
                    m.heb = Math.min(1, m.heb + dt * 0.7);
                    if (Math.floor(m.heb * 8) !== Math.floor(alt * 8)) { ton('ratsche'); }
                }
                A.rot = AF.misch(A.rot0, -0.3, AF.ease.sanft(m.heb));
                A.py = AF.misch(A.py0, m.strasseY + 2, AF.ease.sanft(m.heb));
                B.richte(m);
                ap = B.punkt(m);
                z.seil = (ap.y - tipY) / f.s - 24;
                if (m.heb >= 1) {
                    m.zustand = 'zieht'; m.zt = 0;
                    m.motor = AF.ton.schleife('motor', { art: 'lkw', gas: 0.5 }); s.loops.motor2 = m.motor;
                    ton('hupe', { art: 'lkw' });
                    m.fahrer.jubel = true;
                    erledigt(s);
                }
            } else if (m.zustand === 'zieht') {
                m.v = Math.min(380, m.v + 200 * dt);
                f.x += m.v * dt; z.rad = (z.rad || 0) + m.v * dt / (38 * f.s);
                m.tip = FZ.welt(f.x, f.y, f.s, 1, FZ.punkt('abschlepp', 'spitze', z));
                A.rot = -0.3 + Math.sin(m.zt * 5) * 0.025;
                B.richte(m);
                A.rad += m.v * dt / (30 * A.s);
            }
        },
        hinweis: function (s, m) {
            var h = ART.abschleppen.haken(m);
            if (m.zustand === 'runter') { return { x: h.x + 30, y: h.y + 20 + (s.zt * 80) % 80 }; }
            if (m.zustand === 'haengt') { return { x: h.x + 70, y: h.y + 80 - (s.zt * 80) % 80 }; }
            return null;
        },
        hintergrund: function (s, m, c) {
            var w = s.w, i;
            landschaft(c, w, { horizont: 580 });
            for (i = 0; i < 3; i++) { M.baum(c, w * (0.1 + i * 0.35), 720, 0.55, i % 3); }
            if (m.graben) {
                M.strasse(c, 0, w, 780, 100, 0);
                c.fillStyle = '#4ea43a'; c.fillRect(0, 880, w, 120);
                c.fillStyle = '#3d7f33'; c.beginPath(); c.ellipse(m.auto.px + 90, 990, 300, 100, 0, Math.PI, TAU); c.fill();
            } else {
                M.gehweg(c, 0, w, 790, 40);
                M.strasse(c, 0, w, 830, 130, 0);
                c.fillStyle = M.F.gras; c.fillRect(0, 960, w, 40);
            }
            // workshop sign far right: a spanner on a pole
            var sx = w - 70;
            M.linie(c, sx, m.graben ? 780 : 800, sx, 600, '#868e96', 8);
            M.kreis(c, sx, 580, 44, '#2a9d8f', 5);
            c.save(); c.translate(sx, 580); c.rotate(-0.7); M.box(c, -6, -24, 12, 48, 4, '#fff', 0); M.kreis(c, 0, -26, 12, '#fff', 0); M.kreis(c, 0, -30, 6, '#2a9d8f', 0); c.restore();
        },
        male: function (s, m, c) {
            var t = s.zt, f = m.fz, A = m.auto;
            if (m.zustand !== 'zieht') { warndreieck(c, Math.max(150, m.fahrer.x - 110), m.strasseY + 6, 0.8); }
            M.person(c, m.fahrer.x, m.fahrer.y - (m.fahrer.jubel ? Math.abs(Math.sin(t * 6)) * 24 : 0), 0.95, 'mann', { t: t, winken: m.fahrer.jubel ? 0 : 1, arme: m.fahrer.jubel ? 'hoch' : null });
            c.save(); c.translate(A.px, A.py); c.rotate(A.rot);
            FZ.male(c, 'auto', 100 * A.s, 0, A.s, { form: A.form, farbe: A.farbe, fahrer: false, rad: A.rad });
            c.restore();
            FZ.male(c, 'abschlepp', f.x, f.y, f.s, f.z);
        }
    };

    // ================= SCENE =================
    function layout(s) {
        var w = s.w, links = 34, rechts = w - 34, n = BUCHTEN.length, bw = (rechts - links) / n;
        s.buchten = BUCHTEN.map(function (b, i) {
            var x = links + i * bw, alt = s.buchten ? s.buchten[i] : null;
            var mass = FZ.mass[b.typ], len = b.typ === 'bagger' ? 480 : mass.r - mass.l, hoehe = b.typ === 'bagger' ? 335 : -mass.o;
            var sc = Math.min((bw - 34) / len, (BODEN - TUER_OBEN - 34) / hoehe, 0.66);
            var mitte = b.typ === 'bagger' ? (-180 + 300) / 2 : (mass.l + mass.r) / 2;
            return {
                typ: b.typ, farbe: b.farbe, zeichen: b.zeichen, x: x + 6, y: TUER_OBEN, w: bw - 12, h: BODEN - TUER_OBEN,
                auf: alt ? alt.auf : 0, aufZiel: alt ? alt.aufZiel : 0, zuIn: 0, licht: 0, huepf: -9, weg: alt ? alt.weg : false,
                sc: sc, fx: x + bw / 2 - mitte * sc
            };
        });
        s.turm = { x: w * 0.15, y: 232 };
        s.heliPos = { x: w * 0.84, y: DACH - 2, s: 0.52 };
        s.knopf = { x: w * 0.12, y: 480, r: 62 };
        s.regal = { x0: w * 0.235, x1: w * 0.6, y: 492 };
        s.fenster = { x: w * 0.65, y: 418, n: 3, art: ['feuerwehr', 'polizei', 'sani'], wink: [-9, -9, -9] };
        s.hund = { x: w - 150, bell: s.hund ? s.hund.bell : -9 };
    }
    function bucht(s, typ) { return s.buchten.filter(function (b) { return b.typ === typ; })[0] || null; }
    function slotPos(s, i) {
        var R = s.regal, n = 10, d = (R.x1 - R.x0) / n;
        return { x: R.x0 + d * (i + 0.5), y: R.y };
    }
    function posen(typ) {
        if (typ === 'bagger') { return { arm1: 0.95, arm2: 2.6, loeffel: 1.6 }; }
        return {};
    }
    function naechsteMission(s) {
        if (!AF.lies('alarm-erst', false)) { AF.merk('alarm-erst', true); s.letzte = 'haus'; return 'haus'; }
        if (!s.reihe || !s.reihe.length) { s.reihe = AF.mische(Object.keys(MISSIONEN)); }
        var letzteFz = s.letzte ? MISSIONEN[s.letzte].fz : null, i, wahl = s.reihe.length - 1;
        for (i = s.reihe.length - 1; i >= 0; i--) { if (MISSIONEN[s.reihe[i]].fz !== letzteFz && s.reihe[i] !== s.letzte) { wahl = i; break; } }
        var id = s.reihe.splice(wahl, 1)[0];
        s.letzte = id;
        return id;
    }
    function starteAlarm(s, id) {
        id = id || naechsteMission(s);
        s.alarm = { id: id, t: 0, sprech: 0, falsch: 0, hilfe: false };
        ton('glocke');
        sag(MISSIONEN[id].ruf, { vorrang: true });
    }
    function spass(s, typ, b) {
        ton('hupe', { art: HUPE[typ] });
        if (b) { b.aufZiel = 0.4; b.zuIn = 1.2; b.licht = 1.6; b.huepf = s.zt; ton('tor'); }
        else { s.heliSpass = 1.6; }
    }
    function waehle(s, typ) {
        var b = typ === 'hubschrauber' ? null : bucht(s, typ);
        var a = s.alarm;
        if (!a) { spass(s, typ, b); if (s.ruheBis != null) { s.ruheBis = Math.min(s.ruheBis, s.zt + 1.2); } return; }
        if (typ === MISSIONEN[a.id].fz) { losFahren(s, typ); return; }
        a.falsch++; a.hilfe = true;
        spass(s, typ, b);
        sag('Hmm, der kann das nicht so gut. ' + MISSIONEN[a.id].wer, { vorrang: true });
    }
    function losFahren(s, typ) {
        var b = typ === 'hubschrauber' ? null : bucht(s, typ);
        s.phase = 'raus';
        s.raus = { typ: typ, id: s.alarm.id, t: 0, b: b, z: { licht: 0, rad: 0, rotor: 0, art: 'polizei' } };
        s.alarm = null;
        s.fx.spritz('stern', b ? b.x + b.w / 2 : s.heliPos.x, b ? b.y + b.h / 2 : s.heliPos.y - 60, 14, { streu: 380 });
        ton('erfolg');
    }
    function schrittRaus(s, dt) {
        var r = s.raus, b = r.b, w = s.w;
        r.t += dt;
        r.z.licht = s.zt;
        if (r.typ === 'hubschrauber') {
            if (!r.los) { r.los = true; schleife(s, 'heli', 'hubschrauber', { laut: 1 }); sag(LOS.hubschrauber); }
            var sp = AF.klemm(r.t / 1.2, 0, 1);
            r.z.rotor += dt * 40 * sp;
            var hk = AF.klemm((r.t - 1.2) / 1.4, 0, 1), H = s.heliPos;
            r.x = H.x + AF.ease.rein(hk) * 500; r.y = H.y - AF.ease.rein(hk) * 500; r.sc = H.s;
            if (r.t > 2.4 && !r.blende) { r.blende = true; blende(s, function () { starteFahrt(s, r.typ, r.id); }); }
            return;
        }
        if (!r.tor) { r.tor = true; b.aufZiel = 1; b.zuIn = 0; ton('tor'); }
        if (r.t > 0.35 && !r.start) { r.start = true; ton('motorstart'); }
        if (r.t > 0.8 && !r.sirene) {
            r.sirene = true;
            if (SIRENE[r.typ]) { schleife(s, 'sirene', 'sirene', { art: SIRENE[r.typ] }); } else { ton('hupe', { art: HUPE[r.typ], doppelt: true }); }
            schleife(s, 'motor', 'motor', { art: MOTOR[r.typ], gas: 0.5 });
            sag(LOS[r.typ]);
        }
        var x0 = b.fx, y0 = BODEN - 4, s0 = b.sc, y1 = 982, s1 = b.sc * 1.2, x = x0, y = y0, sc = s0, alt = r.x || x0;
        if (r.t > 0.9 && r.t <= 1.6) { var k = AF.ease.sanft((r.t - 0.9) / 0.7); y = AF.misch(y0, y1, k); sc = AF.misch(s0, s1, k); }
        else if (r.t > 1.6) { var k2 = (r.t - 1.6) / 1.3; x = x0 + k2 * k2 * (w + 500 - x0); y = y1; sc = s1; }
        r.x = x; r.y = y; r.sc = sc;
        r.z.rad += (Math.abs(x - alt) + (r.t > 0.9 && r.t <= 1.6 ? 4 : 0)) / (38 * sc);
        if (r.t > 0.9) { b.weg = true; }
        if (r.t > 2.7 && !r.blende) { r.blende = true; blende(s, function () { starteFahrt(s, r.typ, r.id); }); }
    }

    // ---- the drive ----
    function starteFahrt(s, typ, id) {
        stoppAlle(s);
        s.phase = 'fahrt'; s.mission = id; s.fx.leer(); s.bg = null;
        var bagger = typ === 'bagger';
        s.fahrt = { typ: typ, t: 0, weg: 0, ziel: bagger ? 1300 : 2300, v: bagger ? 120 : 260, vMax: bagger ? 280 : 500, boost: 0, autos: [], naechstes: 0.4, x: s.w * 0.33,
            z: { licht: 0, rad: 0, rotor: 0, art: 'polizei', arm1: 1.2, arm2: 2.5, loeffel: 1.5 }, ende: 0, huepf: -9 };
        var f = s.fahrt;
        f.sc = typ === 'hubschrauber' ? 0.64 : Math.min(0.74, 345 / (FZ.mass[typ].r - FZ.mass[typ].l));
        if (bagger) { f.sc = 0.58; }
        f.himmel = { id: 'fahrt', zoom: 1, erledigt: false };
        himmelStart(s, f.himmel);
        if (typ === 'hubschrauber') { schleife(s, 'heli', 'hubschrauber'); }
        else {
            schleife(s, 'motor', 'motor', { art: MOTOR[typ], gas: 0.7 });
            if (SIRENE[typ]) { schleife(s, 'sirene', 'sirene', { art: SIRENE[typ] }); }
        }
    }
    function schrittFahrt(s, dt) {
        var f = s.fahrt, w = s.w;
        f.t += dt;
        f.boost -= dt;
        var vz = f.ende > 0 ? f.vMax * 1.5 : f.vMax * (f.boost > 0 ? 1.7 : 1);
        f.v = AF.hin(f.v, vz, dt, 1.3);
        f.weg += f.v * dt;
        f.z.licht = s.zt;
        f.z.rad += f.v * dt / (38 * f.sc);
        f.z.rotor += dt * 40;
        if (s.loops.motor) { s.loops.motor.setze('gas', AF.klemm(f.v / f.vMax * 0.8, 0, 1)); }
        // traffic
        f.naechstes -= dt;
        if (f.naechstes <= 0 && f.ende === 0) {
            f.naechstes = AF.zz(0.9, 1.8);
            if (Math.random() < 0.6 || f.typ === 'bagger' || f.typ === 'hubschrauber') {
                f.autos.push({ spur: 'gegen', x: w + 220, y: 880, s: 0.4, richtung: -1, v: 260, farbe: AF.wahl(FZ.AUTOFARBEN), form: AF.ganz(0, 2), typ: Math.random() < 0.15 ? 'bus' : 'auto' });
            } else {
                f.autos.push({ spur: 'vor', x: w + 220, y: 978, s: 0.46, richtung: 1, v: 140, farbe: AF.wahl(FZ.AUTOFARBEN), form: AF.ganz(0, 2), typ: 'auto', seite: false });
            }
        }
        f.autos.forEach(function (a) {
            var rel;
            if (a.spur === 'gegen') { rel = -(a.v + f.v); }
            else {
                if (!a.seite && a.x - f.x < 520) { a.seite = true; ton('hupe', { art: 'klein', abstand: 400 }); }
                if (a.seite) { a.y = AF.hin(a.y, 912, dt, 4); a.v = AF.hin(a.v, 0, dt, 2); }
                rel = a.v - f.v;
            }
            a.x += rel * dt;
            a.rad = (a.rad || 0) + Math.abs(a.v) * dt / (30 * a.s);
        });
        f.autos = f.autos.filter(function (a) { return a.x > -400; });
        himmelSchritt(s, f.himmel, dt);
        if (f.weg >= f.ziel && f.ende === 0) { f.ende = 0.001; }
        if (f.ende > 0) {
            f.ende += dt;
            f.x += f.v * 0.9 * dt;
            if (f.ende > 0.9 && !f.blende) { f.blende = true; blende(s, function () { starteEinsatz(s, s.mission); }); }
        }
        if (Math.random() < dt * 6 && f.typ !== 'hubschrauber') { s.fx.spritz('staub', f.x - 150 * f.sc, 975, 1, { vx: -f.v * 0.4, vy: -30, streu: 20, r: 0.6 }); }
    }
    function maleFahrt(s, c) {
        var f = s.fahrt, w = s.w, t = s.zt, weg = f.weg;
        M.himmel(c, w, AF.H, 0);
        M.sonne(c, w * 0.82, 110, 46, t);
        var wo = weg * 0.05;
        [0, 1, 2].forEach(function (i) { var x = ((i * 620 - wo) % (w + 500) + w + 500) % (w + 500) - 250; M.wolke(c, x, 110 + i * 45, 0.6 + i * 0.1, 0.9); });
        // far town (drawn once, scrolls very slowly) and life in the sky
        if (!f.stadtBild || f.stadtW !== w) {
            var kk = AF.leinwand().width / w, sb = document.createElement('canvas');
            sb.width = Math.ceil((w + 600) * kk); sb.height = Math.ceil(420 * kk);
            var sc2 = sb.getContext('2d'); sc2.scale(kk, kk); skyline(sc2, w + 600, 400);
            f.stadtBild = sb; f.stadtW = w;
        }
        c.drawImage(f.stadtBild, -((weg * 0.04) % 600), 240, w + 600, 420);
        himmelMale(s, f.himmel, c);
        M.huegel(c, 0, w, 600, 80, '#a9dc8c', weg * 0.0012, 2);
        M.huegel(c, 0, w, 650, 50, '#86cf6f', 2.2 + weg * 0.003, 3);
        c.fillStyle = M.F.gras; c.fillRect(0, 700, w, 80);
        // houses and trees row (parallax 0.6)
        var off = weg * 0.6, abst = 240, i0 = Math.floor(off / abst) - 1, i;
        for (i = i0; i < i0 + Math.ceil(w / abst) + 3; i++) {
            var x = i * abst - off, h = ((i * 7919) % 97 + 97) % 97;
            if (h % 5 === 0 || h % 5 === 3) { M.baum(c, x + 120, 772, 0.5 + (h % 3) * 0.06, h % 3); }
            else if (h % 5 === 4) { M.busch(c, x + 120, 772, 1.0, '#3f9e45'); }
            else { M.haus(c, x + 30, 772, 180, 140 + (h % 4) * 30, { farbe: ['#f4a261', '#90be6d', '#e9c46a', '#8ecae6', '#f28482'][h % 5], dach: ['#9c3d2e', '#577590', '#6d597a'][h % 3] }); }
        }
        M.gehweg(c, 0, w, 772, 30);
        M.strasse(c, 0, w, 802, 190, weg);
        c.fillStyle = M.F.gras; c.fillRect(0, 990, w, 12);
        f.autos.forEach(function (a) { if (a.y < 950) { FZ.male(c, a.typ, a.x, a.y, a.typ === 'bus' ? 0.3 : a.s, { richtung: a.richtung, farbe: a.farbe, form: a.form, rad: a.rad }); } });
        if (f.typ === 'hubschrauber') {
            f.autos.forEach(function (a) { if (a.y >= 950) { FZ.male(c, 'auto', a.x, a.y, a.s, { farbe: a.farbe, form: a.form, rad: a.rad }); } });
            M.schatten(c, f.x, 985, 120, 0.12);
            FZ.male(c, 'hubschrauber', f.x, 470 + Math.sin(t * 2) * 12, f.sc, f.z);
        } else {
            var hp = Math.max(0, 1 - (t - f.huepf) / 0.35) * 14 + Math.abs(Math.sin(t * 9)) * 2;
            f.z.federn = -hp;
            FZ.male(c, f.typ, f.x, 980, f.sc, f.z);
            f.autos.forEach(function (a) { if (a.y >= 950) { FZ.male(c, 'auto', a.x, a.y, a.s, { farbe: a.farbe, form: a.form, rad: a.rad }); } });
        }
        // speed lines while boosting
        if (f.boost > 0) {
            c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 5;
            for (i = 0; i < 5; i++) { var ly = 820 + i * 30, lx = ((t * 1400 + i * 237) % (w * 0.5)); c.beginPath(); c.moveTo(f.x - 220 - lx, ly); c.lineTo(f.x - 120 - lx, ly); c.stroke(); }
        }
    }
    function runterFahrt(s, p) {
        var f = s.fahrt, fy = f.typ === 'hubschrauber' ? 470 : 980, m = FZ.mass[f.typ];
        if (p.x > f.x + m.l * f.sc - 30 && p.x < f.x + m.r * f.sc + 30 && p.y > fy + m.o * f.sc - 40 && p.y < fy + 20) {
            ton('hupe', { art: HUPE[f.typ] }); f.huepf = s.zt;
            s.fx.spritz('stern', p.x, p.y, 6, { streu: 260 });
        } else {
            f.boost = 1.0; ton('whoosh');
            if (s.loops.sirene) { s.loops.sirene.setze('laut', 1.6); setTimeout(function () { if (s.loops.sirene) { s.loops.sirene.setze('laut', 1); } }, 900); }
            s.fx.spritz('stern', p.x, p.y, 5, { streu: 220 });
        }
    }

    // ---- missions ----
    function starteEinsatz(s, id) {
        var mis = MISSIONEN[id];
        stoppAlle(s);
        s.phase = 'einsatz'; s.mission = id; s.fx.leer(); s.bg = null;
        var m = s.m = { id: id, def: mis, t: 0, bereit: false, an: 0, erledigt: false, ruhe: 0, sprech: 0, zoom: ZOOM[id] || 1.15 };
        imZoom(s, function () { ART[mis.art].start(s, m); himmelStart(s, m); });
        var f = m.fz;
        f.z.licht = 0;
        f.zielX = f.x; f.zielY = f.y;
        f.vonX = f.vonX != null ? f.vonX : -380;
        f.vonY = f.vonY != null ? f.vonY : f.y;
        f.x = f.vonX; f.y = f.vonY;
        if (f.typ === 'hubschrauber') { schleife(s, 'heli', 'hubschrauber', { laut: 0.8 }); }
        else {
            schleife(s, 'motor', 'motor', { art: MOTOR[f.typ], gas: 0.4 });
            if (SIRENE[f.typ]) { schleife(s, 'sirene', 'sirene', { art: SIRENE[f.typ] }); }
            if (f.rueck) { schleife(s, 'rueck', 'rueckwarn'); }
        }
    }
    function schrittEinsatz(s, dt) {
        var m = s.m, f = m.fz, A = ART[m.def.art];
        m.t += dt; m.ruhe += dt;
        if (!m.bereit) {
            m.an = Math.min(1, m.an + dt / 1.6);
            var k = AF.ease.raus(m.an), alt = f.x;
            f.x = AF.misch(f.vonX, f.zielX, k); f.y = AF.misch(f.vonY, f.zielY, k);
            if (f.typ !== 'hubschrauber') { f.z.rad = (f.z.rad || 0) + (f.x - alt) / (38 * f.s); }
            if (m.an >= 1) {
                m.bereit = true; m.ruhe = 0;
                if (f.typ !== 'hubschrauber') { ton('quietsch'); }
                stopp(s, 'rueck');
                if (s.loops.sirene) { var h = s.loops.sirene; delete s.loops.sirene; setTimeout(function () { h.stop(0.8); }, 1200); }
                sag(m.def.tipp);
                if (A.bereit) { A.bereit(s, m); }
            }
        } else if (!m.erledigt) {
            m.sprech += dt;
            if (m.ruhe > 9 && m.sprech > 9) { m.sprech = 0; sag(m.def.schritt2 === 'pflaster' ? m.def.tipp2 : m.def.tipp); }
        }
        if (FZ.EINSATZ.indexOf(f.typ) >= 0 || f.typ === 'abschlepp' || f.typ === 'bagger') { f.z.licht = s.zt; }
        if (f.typ === 'hubschrauber') { f.z.rotor = (f.z.rotor || 0) + dt * 38; }
        // the engine fades out while the vehicle rolls to its place; standing = silent, a hovering rotor stays in the background
        if (s.loops.motor) { s.loops.motor.setze('gas', m.bereit ? 0 : 0.2 + 0.4 * (1 - m.an)); }
        if (s.loops.heli) { s.loops.heli.setze('laut', m.bereit ? 0.25 : 0.8); }
        A.schritt(s, m, dt);
        himmelSchritt(s, m, dt);
        if (m.erledigt) {
            m.endeT = (m.endeT || 0) + dt;
            if (m.endeT > 3.6 && !m.blende) { m.blende = true; blende(s, function () { starteHeim(s); }); }
        }
    }
    function erledigt(s) {
        var m = s.m;
        if (m.erledigt) { return; }
        m.erledigt = true;
        if (AF.nutzung) { AF.nutzung.ereignis('einsatz', m.id, 'geschafft'); }
        sag(m.def.danke);
        AF.feier({ gross: true });
    }

    // ---- back home ----
    function starteHeim(s) {
        stoppAlle(s);
        var typ = MISSIONEN[s.mission].fz;
        s.phase = 'heim'; s.fx.leer(); s.bg = null; s.m = null;
        s.heim = { typ: typ, t: 0, z: { licht: null, rad: 0, rotor: 0, art: 'polizei' } };
        var b = bucht(s, typ);
        if (b) { b.weg = true; b.auf = 1; b.aufZiel = 1; b.zuIn = 0; schleife(s, 'motor', 'motor', { art: MOTOR[typ], gas: 0.3 }); }
        else { schleife(s, 'heli', 'hubschrauber', { laut: 0.8 }); }
    }
    function schrittHeim(s, dt) {
        var h = s.heim, w = s.w, b = bucht(s, h.typ);
        h.t += dt;
        if (!b) {
            var H = s.heliPos, k = AF.klemm(h.t / 1.6, 0, 1);
            h.x = AF.misch(w + 300, H.x, AF.ease.raus(k)); h.y = AF.misch(-150, H.y, AF.ease.raus(k)); h.sc = H.s;
            h.z.rotor += dt * 40 * (h.t < 1.6 ? 1 : Math.max(0, 1 - (h.t - 1.6) / 0.8));
            if (h.t > 1.7) { stopp(s, 'heli', 0.8); }
            if (h.t > 2.4 && !h.stern) { h.stern = true; sternFlug(s, H.x, H.y - 60); }
            return;
        }
        var x1 = b.fx, y1 = 982, s1 = b.sc * 1.2, alt = h.x != null ? h.x : -400;
        if (h.t <= 1.3) { var k1 = AF.ease.raus(h.t / 1.3); h.x = AF.misch(-400, x1, k1); h.y = y1; h.sc = s1; }
        else if (h.t <= 2.3) {
            if (!h.rueck) { h.rueck = true; ton('quietsch'); schleife(s, 'rueck', 'rueckwarn'); }
            var k2 = AF.ease.sanft((h.t - 1.3) / 1.0); h.x = x1; h.y = AF.misch(y1, BODEN - 4, k2); h.sc = AF.misch(s1, b.sc, k2);
        } else if (!h.drin) {
            h.drin = true; b.weg = false; b.aufZiel = 0; ton('tor'); stoppAlle(s);
            sternFlug(s, b.x + b.w / 2, b.y + 60);
        }
        h.z.rad += (Math.abs(h.x - alt) + (h.t > 1.3 && h.t <= 2.3 ? -3 : 0)) / (38 * h.sc);
    }
    function sternFlug(s, x, y) {
        s.flug = { t: 0, von: { x: x, y: y }, nach: slotPos(s, s.sterne % 10) };
        ton('stern');
    }

    // ---- station drawing ----
    function maleTuer(c, b) {
        var oben = b.y, unten = b.y + b.h, pu = unten - b.auf * b.h;
        if (pu > oben + 3) {
            var x = b.x, w = b.w, fo = Math.max(oben + 4, pu - b.h * 0.86), fu = pu - 7, gx = x + 9, gw = w - 18;
            c.save();
            c.beginPath(); c.rect(x, oben, w, pu - oben);
            if (fu > fo + 6) { c.rect(gx, fo, gw, fu - fo); }
            c.fillStyle = b.farbe; c.fill('evenodd');
            c.clip('evenodd');
            c.strokeStyle = M.ton(b.farbe, -0.22); c.lineWidth = 3;
            for (var y = pu - 4; y > oben; y -= 20) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); }
            c.restore();
            if (fu > fo + 6) {
                c.fillStyle = 'rgba(200,232,255,.18)'; c.fillRect(gx, fo, gw, fu - fo);
                c.fillStyle = 'rgba(255,255,255,.22)';
                c.beginPath(); c.moveTo(gx + 10, fu); c.lineTo(gx + 40, fo); c.lineTo(gx + 58, fo); c.lineTo(gx + 28, fu); c.fill();
                c.beginPath(); c.moveTo(gx + gw - 60, fu); c.lineTo(gx + gw - 40, fo); c.lineTo(gx + gw - 32, fo); c.lineTo(gx + gw - 52, fu); c.fill();
                // thin section lines of a glass door, high up so they do not cut the vehicle
                var l1 = fo + (fu - fo) * 0.22;
                if (l1 > fo + 4) { M.linie(c, gx, l1, gx + gw, l1, b.farbe, 5); }
                c.lineWidth = 4; c.strokeStyle = M.LINIE; c.strokeRect(gx, fo, gw, fu - fo);
            }
            c.lineWidth = 5; c.strokeStyle = M.LINIE; c.strokeRect(x, oben, w, pu - oben);
        }
        M.box(c, b.x - 6, b.y - 18, b.w + 12, 22, 6, '#6c757d', 4);
    }    function maleWache(s, c) {
        var w = s.w, t = s.zt, a = s.alarm;
        M.himmel(c, w, AF.H, 0);
        M.sonne(c, w * 0.67, 92, 40, t);
        wolken(c, s, 90);
        // tower with the alarm lamp
        var T = s.turm;
        M.box(c, T.x - 36, T.y + 24, 72, DACH - T.y - 20, 6, '#b5523b');
        M.box(c, T.x - 48, T.y + 14, 96, 18, 6, '#6c757d');
        if (a) {
            c.save(); c.translate(T.x, T.y); c.rotate(t * 5);
            c.fillStyle = 'rgba(255,90,40,.32)';
            c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 210, -0.22, 0.22); c.closePath(); c.fill();
            c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 210, Math.PI - 0.22, Math.PI + 0.22); c.closePath(); c.fill();
            c.restore();
        }
        c.beginPath(); c.moveTo(T.x - 30, T.y + 14); c.quadraticCurveTo(T.x - 30, T.y - 26, T.x, T.y - 28); c.quadraticCurveTo(T.x + 30, T.y - 26, T.x + 30, T.y + 14); c.closePath();
        M.fuell(c, a ? (Math.sin(t * 10) > 0 ? '#ff6b35' : '#ff9f1c') : '#d9480f');
        // helipad and helicopter
        var H = s.heliPos;
        M.ellipse(c, H.x, DACH - 4, 150, 22, '#495057', 5);
        M.ellipse(c, H.x, DACH - 6, 120, 15, '#6c757d', 0);
        var heliDa = !((s.phase === 'raus' && s.raus.typ === 'hubschrauber') || (s.phase === 'heim' && s.heim.typ === 'hubschrauber'));
        if (heliDa) { FZ.male(c, 'hubschrauber', H.x, H.y, H.s, { rotor: s.heliRotor, art: 'polizei', licht: s.heliSpass > 0 ? t : null }); }
        // building
        M.box(c, 30, DACH, w - 60, BODEN - DACH + 4, 6, '#e07a5f');
        c.strokeStyle = 'rgba(120,40,30,.12)'; c.lineWidth = 3;
        for (var y = DACH + 28; y < BAND; y += 28) { c.beginPath(); c.moveTo(34, y); c.lineTo(w - 34, y); c.stroke(); }
        M.box(c, 18, DACH - 16, w - 36, 26, 6, '#3d405b');
        M.box(c, 30, BAND, w - 60, 30, 0, '#f2cc8f', 4);
        // alarm button with a bell
        var K = s.knopf, ky = M.knopf(c, K.x, K.y, K.r, '#e63946', s.knopfDruck > 0);
        glocke(c, K.x + (a ? Math.sin(t * 30) * 3 : 0), ky, 1.15);
        if (!a && s.phase === 'wache' && s.ruhe > 4) { M.kreis(c, K.x, K.y, K.r + 16 + Math.sin(t * 5) * 5, null, 0); c.lineWidth = 8; c.strokeStyle = 'rgba(255,230,80,.8)'; c.stroke(); }
        // star shelf
        var R = s.regal, i;
        M.box(c, R.x0 - 14, R.y + 34, R.x1 - R.x0 + 28, 16, 5, '#a0673a', 4);
        var voll = s.sterne >= 10 && s.sterne % 10 === 0 ? 10 : s.sterne % 10;
        for (i = 0; i < 10; i++) { var sp = slotPos(s, i); stern5(c, sp.x, sp.y, 22, i < voll); }
        var pokale = Math.min(8, Math.floor((s.sterne - 1) / 10));
        for (i = 0; i < pokale; i++) { pokal(c, R.x0 + 20 + i * 44, R.y - 70, 0.5); }
        // window with a firefighter
        var F = s.fenster;
        for (i = 0; i < F.n; i++) {
            var fx = F.x + i * 122;
            M.box(c, fx, F.y, 108, 112, 8, '#bde0fe', 5);
            c.save(); M.rr(c, fx, F.y, 108, 112, 8); c.clip();
            var winkt = a || t - F.wink[i] < 1.6;
            M.person(c, fx + 54, F.y + 176, 0.9, F.art[i], { t: t + i, winken: winkt ? 1 : 0 });
            c.restore();
            M.box(c, fx - 6, F.y + 108, 120, 12, 4, '#f2cc8f', 4);
        }
        // bays
        s.buchten.forEach(function (b) {
            M.box(c, b.x, b.y, b.w, b.h, 0, '#3d405b', 0);
            c.fillStyle = '#2b2d42'; c.fillRect(b.x, b.y + b.h - 14, b.w, 14);
            if (!b.weg) {
                var z = posen(b.typ);
                z.licht = b.licht > 0 ? t : null;
                var hp = b.huepf != null ? Math.max(0, 1 - (t - b.huepf) / 0.4) * Math.abs(Math.sin((t - b.huepf) * 20)) * 10 : 0;
                z.federn = -hp / b.sc;
                FZ.male(c, b.typ, b.fx, BODEN - 4, b.sc, z);
            }
            maleTuer(c, b);
            zeichen(c, b.zeichen, b.x + b.w / 2, BAND + 15, 25, t);
            if (a && MISSIONEN[a.id].fz === b.typ && (a.hilfe || a.t > 5)) {
                M.rr(c, b.x - 8, b.y - 26, b.w + 16, b.h + 30, 14);
                c.lineWidth = 12; c.strokeStyle = 'rgba(255,220,60,' + (0.5 + 0.4 * Math.sin(t * 6)) + ')'; c.stroke();
            }
        });
        if (a && MISSIONEN[a.id].fz === 'hubschrauber' && (a.hilfe || a.t > 5)) {
            M.kreis(c, H.x, H.y - 70, 150, null, 0); c.lineWidth = 12; c.strokeStyle = 'rgba(255,220,60,' + (0.5 + 0.4 * Math.sin(t * 6)) + ')'; c.stroke();
        }
        // apron
        c.fillStyle = '#b8bec6'; c.fillRect(0, BODEN, w, AF.H - BODEN);
        c.fillStyle = '#9aa1ab'; c.fillRect(0, BODEN, w, 8);
        c.fillStyle = '#ffd23f';
        s.buchten.forEach(function (b) { c.fillRect(b.x + 6, BODEN + 14, 8, 90); c.fillRect(b.x + b.w - 14, BODEN + 14, 8, 90); });
        // hydrant and the station dog on the apron
        var hx = 70, hy = 992;
        M.hydrant(c, hx, hy, 0.85);
        var H2 = s.hund;
        M.hund(c, H2.x, 990 - (s.zt - H2.bell < 0.5 ? Math.sin((s.zt - H2.bell) / 0.5 * Math.PI) * 30 : 0), 0.85, { t: s.zt - H2.bell < 1.2 ? s.zt * 2 : 0.3, blick: -1, mundAuf: s.zt - H2.bell < 0.6, farbe: '#f1f3f5', halsband: '#e63946' });
        // moving vehicle
        if (s.phase === 'raus') { var r = s.raus; FZ.male(c, r.typ, r.x, r.y, r.sc, r.z); }
        if (s.phase === 'heim' && s.heim.x != null && !s.heim.drin) { var h = s.heim; FZ.male(c, h.typ, h.x, h.y, h.sc, h.z); }
        if (s.phase === 'heim' && s.heim.typ === 'hubschrauber' && s.heim.x != null) { FZ.male(c, 'hubschrauber', s.heim.x, s.heim.y, s.heim.sc, s.heim.z); }
        // alarm bubble
        if (a) {
            var k = AF.ease.feder(AF.klemm(a.t / 0.6, 0, 1)), bx = w / 2, by = 168, br = 128 * k;
            if (br > 2) {
                M.poly(c, [bx - br * 0.72, by + br * 0.45, T.x + 60, T.y + 6, bx - br * 0.9, by + br * 0.18], '#ffffff', 5);
                M.kreis(c, bx, by, br + 8, '#ffffff', 6);
                c.save(); c.beginPath(); c.arc(bx, by, br, 0, TAU); c.clip();
                try { BILD[a.id](c, bx, by, br / 120, t); } catch (e) { AF.fehl(e, 'alarm.bild'); }
                c.restore();
                M.kreis(c, bx, by, br, null, 5);

            }
            // hint hand at the right vehicle
            if (a.hilfe && a.t > 1.5 || a.t > 6) {
                var ziel = MISSIONEN[a.id].fz, zb = bucht(s, ziel);
                if (zb) { M.hand(c, zb.x + zb.w / 2 + 20, zb.y + zb.h * 0.55, 1.1, t); }
                else { M.hand(c, H.x + 30, H.y - 20, 1.1, t); }
            }
        }
        // star flying to the shelf
        if (s.flug) {
            var fk = AF.klemm(s.flug.t / 0.9, 0, 1), fp = lp(s.flug.von, s.flug.nach, AF.ease.sanft(fk));
            M.stern(c, fp.x, fp.y - Math.sin(fk * Math.PI) * 160, 22 + Math.sin(fk * Math.PI) * 40, '#ffd23f', 5, 5, 0.5, fk * 6);
        }
    }
    function pokal(c, x, y, sk) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        M.box(c, -26, 30, 52, 14, 4, '#a0673a', 4);
        M.box(c, -8, 10, 16, 22, 3, '#f4a300', 4);
        c.beginPath(); c.moveTo(-30, -30); c.lineTo(30, -30); c.quadraticCurveTo(30, 14, 0, 14); c.quadraticCurveTo(-30, 14, -30, -30); c.closePath(); M.fuell(c, '#ffd23f', 4);
        c.beginPath(); c.arc(-32, -14, 12, Math.PI * 0.5, Math.PI * 1.5); c.lineWidth = 5; c.strokeStyle = M.LINIE; c.stroke();
        c.beginPath(); c.arc(32, -14, 12, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
        c.restore();
    }
    function runterWache(s, p) {
        var K = s.knopf;
        if (AF.abst(p.x, p.y, K.x, K.y) < K.r + 25) {
            s.knopfDruck = 0.25;
            if (!s.alarm && s.phase === 'wache') { s.ruheBis = null; starteAlarm(s); }
            else if (s.alarm) { ton('glocke', { n: 5 }); sag(MISSIONEN[s.alarm.id].wer, { vorrang: true }); }
            return;
        }
        if (s.phase !== 'wache') { ton('tipp'); s.fx.spritz('stern', p.x, p.y, 4, { streu: 200 }); return; }
        var H = s.heliPos;
        if (p.x > H.x - 140 && p.x < H.x + 130 && p.y > H.y - 120 && p.y < H.y + 20) { waehle(s, 'hubschrauber'); return; }
        var b = s.buchten.filter(function (q) { return p.x >= q.x - 6 && p.x <= q.x + q.w + 6 && p.y >= q.y - 50 && p.y <= BODEN + 60; })[0];
        if (b) { waehle(s, b.typ); return; }
        if (AF.abst(p.x, p.y, s.turm.x, s.turm.y) < 70) { ton('glocke', { n: 4 }); return; }
        var F = s.fenster, fi;
        for (fi = 0; fi < F.n; fi++) {
            var fx = F.x + fi * 122;
            if (p.x > fx && p.x < fx + 108 && p.y > F.y && p.y < F.y + 112) {
                F.wink[fi] = s.zt;
                if (F.art[fi] === 'polizei') { ton('pfiff'); } else if (F.art[fi] === 'sani') { ton('dingdong'); } else { ton('lachen'); }
                s.fx.spritz('herz', fx + 54, F.y + 30, 4, { streu: 120 });
                return;
            }
        }
        if (p.y > BODEN + 2 && Math.abs(p.x - (s.hund.x + 30)) < 90) { s.hund.bell = s.zt; ton('wuff'); s.fx.spritz('herz', s.hund.x + 40, 900, 4, { streu: 120 }); return; }
        if (s.alarm && AF.abst(p.x, p.y, s.w / 2, 168) < 136) { sag(MISSIONEN[s.alarm.id].ruf, { vorrang: true }); ton('pop'); return; }
        ton('tipp'); s.fx.spritz('stern', p.x, p.y, 5, { streu: 220 });
    }

    // ---- tile preview ----
    function kachel(c, w, h, t) {
        var g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#5ec4ff'); g.addColorStop(1, '#d4f1ff');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        var dy = h * 0.3, bh = h * 0.56;
        M.box(c, 10, dy, w - 20, bh, 4, '#e07a5f', 4);
        M.box(c, 4, dy - 10, w - 8, 16, 4, '#3d405b', 3);
        // lamp
        c.save(); c.translate(w * 0.18, dy - 30); c.rotate(t * 5);
        c.fillStyle = 'rgba(255,90,40,.35)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 110, -0.25, 0.25); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 110, Math.PI - 0.25, Math.PI + 0.25); c.closePath(); c.fill();
        c.restore();
        M.box(c, w * 0.18 - 14, dy - 22, 28, 14, 3, '#6c757d', 3);
        M.kreis(c, w * 0.18, dy - 30, 13, Math.sin(t * 10) > 0 ? '#ff6b35' : '#ff9f1c', 3);
        var tw = (w - 60) / 3, ty = dy + bh * 0.28, th = bh * 0.72;
        [0, 1, 2].forEach(function (i) {
            var x = 20 + i * (tw + 10);
            M.box(c, x, ty, tw, th, 0, '#3d405b', 0);
            if (i !== 1) {
                c.fillStyle = ['#c1121f', '', '#3a6ea5'][i]; c.fillRect(x, ty, tw, th);
                c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2;
                for (var y = ty + 12; y < ty + th; y += 12) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + tw, y); c.stroke(); }
                c.lineWidth = 3; c.strokeStyle = M.LINIE; c.strokeRect(x, ty, tw, th);
            }
        });
        c.fillStyle = '#b8bec6'; c.fillRect(0, dy + bh, w, h);
        // the truck waits in the open bay, rolls forward, drives off to the right, and is back in the bay
        var p = (t * 0.3) % 1, x0 = 20 + tw + 10 + tw / 2, vor = AF.klemm((p - 0.35) / 0.2, 0, 1), weg = AF.klemm((p - 0.55) / 0.45, 0, 1);
        var sc = AF.misch(0.24, 0.34, AF.ease.sanft(vor));
        var fx = x0 + weg * weg * (w * 0.8);
        var fy = AF.misch(dy + bh - 4, Math.min(h - 14, dy + bh + 30), AF.ease.sanft(vor));
        FZ.male(c, 'feuerwehr', fx, fy, sc, { licht: t, rad: fx / 10 });
        // speech bubble with a flame
        var bk = 0.9 + Math.sin(t * 4) * 0.05;
        M.kreis(c, w * 0.62, h * 0.14, 34 * bk, '#fff', 4);
        M.feuer(c, w * 0.62, h * 0.14 + 22, 0.3 * bk, t, 1);
    }

    // ================= REGISTER =================
    AF.spiel('alarm', {
        name: 'Alarm!',
        kachel: { platz: 1, farbe: '#e63946', male: kachel },
        start: function (s) {
            s.tempo = parseFloat(AF.param('tempo', '1')) || 1;
            s.zt = 0; s.fx = AF.fx.neu(); s.loops = {};
            s.sterne = AF.lies('alarm-sterne', 0);
            s.phase = 'wache'; s.alarm = null; s.ruheBis = 1.4; s.heliRotor = 0; s.heliSpass = 0; s.ruhe = 0; s.knopfDruck = 0; s.winkT = 0;
            layout(s);
            s.zuBild = function (x, y) { return zuBild(s, x, y); };
        },
        groesse: function (s) {
            layout(s); s.bg = null;
            if (s.phase === 'einsatz' && s.m) { s.bg = null; }
        },
        schritt: function (s, dt) {
            dt *= s.tempo;
            s.zt += dt; s.ruhe += dt;
            if (s.blende) {
                s.blende.t += dt / s.tempo;
                if (!s.blende.gewechselt && s.blende.t >= 0.3) { s.blende.gewechselt = true; try { s.blende.fn(); } catch (e) { AF.fehl(e, 'alarm.blende'); } }
                if (s.blende.t >= 0.7) { s.blende = null; }
            }
            s.knopfDruck -= dt; s.winkT -= dt;
            if (s.heliSpass > 0) { s.heliSpass -= dt; }
            s.heliRotor += dt * (s.heliSpass > 0 ? 34 : 0);
            if (s.flug) {
                s.flug.t += dt;
                if (s.flug.t >= 0.9) {
                    var ziel = s.flug.nach; s.flug = null;
                    s.sterne++; AF.merk('alarm-sterne', s.sterne);
                    ton('erfolg'); s.fx.spritz('stern', ziel.x, ziel.y, 10, { streu: 200 });
                    if (s.sterne % 10 === 0) { ton('fanfare'); sag('Zehn Sterne! Du bekommst einen Pokal!'); }
                    s.phase = 'wache'; s.heim = null; s.ruheBis = s.zt + 2.6;
                }
            }
            if (s.phase === 'wache' || s.phase === 'raus' || s.phase === 'heim') {
                s.buchten.forEach(function (b) {
                    if (b.zuIn > 0) { b.zuIn -= dt; if (b.zuIn <= 0) { b.aufZiel = 0; } }
                    b.auf = AF.hin(b.auf, b.aufZiel, dt, b.aufZiel > b.auf ? 4 : 5);
                    if (b.licht > 0) { b.licht -= dt; }
                });
                if (s.phase === 'wache') {
                    if (s.alarm) {
                        var a = s.alarm; a.t += dt; a.sprech += dt;
                        if (a.sprech > 11) { a.sprech = 0; sag(MISSIONEN[a.id].wer); ton('glocke', { n: 4 }); }
                    } else if (s.ruheBis != null && s.zt >= s.ruheBis) { s.ruheBis = null; starteAlarm(s); }
                }
                if (s.phase === 'raus') { schrittRaus(s, dt); }
                if (s.phase === 'heim' && s.heim) { schrittHeim(s, dt); }
            } else if (s.phase === 'fahrt') { schrittFahrt(s, dt); }
            else if (s.phase === 'einsatz' && s.m) { imZoom(s, function () { schrittEinsatz(s, dt); }); }
            s.fx.schritt(dt);
        },
        male: function (s, c) {
            if (s.phase === 'fahrt') { maleFahrt(s, c); s.fx.male(c); }
            else if (s.phase === 'einsatz' && s.m) {
                var m = s.m, A = ART[m.def.art], z = m.zoom;
                c.save(); c.translate(0, AF.H * (1 - z)); c.scale(z, z);
                imZoom(s, function () {
                    var bg = vorab(s, 'e-' + m.id, function (cc) { LTOP = AF.H - AF.H / z; LSTADT = hat(m, 'stadt'); A.hintergrund(s, m, cc); LSTADT = false; LTOP = 0; });
                    c.drawImage(bg, 0, 0, s.w, AF.H);
                    himmelMale(s, m, c);
                    A.male(s, m, c);
                    if (m.bereit && !m.erledigt && m.ruhe > 4.5 && A.hinweis) {
                        var hp = A.hinweis(s, m);
                        if (hp) { M.hand(c, hp.x + 10, hp.y + 30, 1.1, s.zt); }
                    }
                    s.fx.male(c);
                });
                c.restore();
            } else { maleWache(s, c); s.fx.male(c); }
            if (s.blende) {
                var bt = s.blende.t, al = bt < 0.3 ? bt / 0.3 : 1 - (bt - 0.3) / 0.4;
                c.fillStyle = 'rgba(30,27,75,' + AF.klemm(al, 0, 1) + ')'; c.fillRect(-5, -5, s.w + 10, AF.H + 10);
            }
        },
        runter: function (s, p) {
            s.ruhe = 0;
            if (s.blende) { return; }
            if (s.phase === 'wache' || s.phase === 'raus' || s.phase === 'heim') { runterWache(s, p); }
            else if (s.phase === 'fahrt') { himmelTipp(s, s.fahrt.himmel, p); runterFahrt(s, p); }
            else if (s.phase === 'einsatz' && s.m) {
                var m = s.m, vp = virt(s, p); m.ruhe = 0;
                imZoom(s, function () {
                    himmelTipp(s, m, vp);
                    if (m.bereit && !m.erledigt && ART[m.def.art].runter) { ART[m.def.art].runter(s, m, vp); }
                    else { ton('tipp'); s.fx.spritz('stern', vp.x, vp.y, 5, { streu: 220 }); }
                });
            }
        },
        zieh: function (s, p) {
            if (s.phase === 'einsatz' && s.m && s.m.bereit && !s.m.erledigt) { s.m.ruhe = 0; var A = ART[s.m.def.art], vp = virt(s, p); if (A.zieh) { imZoom(s, function () { A.zieh(s, s.m, vp); }); } }
        },
        hoch: function (s, p) {
            if (s.phase === 'einsatz' && s.m) { var A = ART[s.m.def.art], vp = virt(s, p); if (A.hoch) { imZoom(s, function () { A.hoch(s, s.m, vp); }); } }
        },
        ende: function (s) { stoppAlle(s); },
        demo: function (s, name) {
            var teil = name.split('-'), id = teil[0], stufe = teil[1];
            if (name === 'alarm') { s.ruheBis = null; starteAlarm(s, 'katze'); s.alarm.t = 1.2; }
            else if (name === 'falsch') { s.ruheBis = null; starteAlarm(s, 'hund'); s.alarm.t = 2; s.alarm.hilfe = true; s.alarm.falsch = 1; }
            else if (name === 'raus') { s.ruheBis = null; starteAlarm(s, 'haus'); losFahren(s, 'feuerwehr'); }
            else if (name === 'fahrt') { starteFahrt(s, 'feuerwehr', 'haus'); s.fahrt.weg = 600; for (var i = 0; i < 3; i++) { s.fahrt.autos.push({ spur: 'gegen', x: 300 + i * 450, y: 880, s: 0.4, richtung: -1, v: 260, farbe: FZ.AUTOFARBEN[i + 2], form: i, typ: 'auto' }); } s.fahrt.autos.push({ spur: 'vor', x: s.w * 0.75, y: 912, s: 0.46, richtung: 1, v: 0, farbe: '#9b5de5', form: 1, typ: 'auto', seite: true }); }
            else if (name === 'heim') { s.mission = 'katze'; starteHeim(s); s.heim.t = 1.6; }
            else if (MISSIONEN[id]) {
                starteEinsatz(s, id);
                var m = s.m, f = m.fz;
                m.an = 1; f.x = f.zielX; f.y = f.zielY; m.bereit = true;
                stopp(s, 'sirene'); stopp(s, 'rueck');
                imZoom(s, function () {
                    if (ART[m.def.art].bereit) { ART[m.def.art].bereit(s, m); }
                    if (stufe === '2') { demoStufe2(s, m); } else if (stufe) { demoPhase(s, m, stufe); }
                });
            }
        }
    });

    // ---- demo states in the middle of a motion: run the game forward until a condition holds ----
    function spule(s, bed, sek, jeder) {
        var def = AF.spiele.alarm, n = 0, max = Math.round(sek * 30);
        while (n < max && !bed()) { if (jeder) { jeder(n); } def.schritt(s, 1 / 30); n++; }
        return n < max;
    }
    function loeseSofort(s, m) {
        var art = m.def.art;
        if (art === 'loeschen') { m.flammen.forEach(function (fl) { fl.aus = true; fl.st = 0; }); return null; }
        if (art === 'leiter') { m.auto = { x: m.R.x, y: m.R.y }; return null; }
        if (art === 'verkehr') { return function (n) { if (n % 12 === 0) { ART.verkehr.freigeben(s, m, (n / 12) % 2); } }; }
        if (art === 'enten') { return function (n) { if (n % 8 === 0) { var e = m.enten.filter(function (q) { return q.zustand === 'warten'; })[0]; if (e) { ART.enten.runter(s, m, { x: e.x, y: e.y - 30 }); } } }; }
        if (art === 'suchen') { var b = m.buesche.filter(function (q) { return q.ding === 'hund'; })[0]; m.auto = { x: b.x, y: b.y - 40 }; return null; }
        if (art === 'pflaster') {
            return function () {
                if (m.flug || m.schritt2 === 'wirkt' || m.schritt2 === 'fertig') { return; }
                if (m.ding && m.ding.sichtbar && m.ding.auf >= 1) { ART.pflaster.anwenden(s, m); }
            };
        }
        if (art === 'baggern') { return function () { if (!m.akt && !m.warte.length) { var d = ART.baggern.frei(m)[0]; if (d) { m.warte.push(d); } } }; }
        if (art === 'abschleppen') { return function () { if (m.zustand === 'runter' || m.zustand === 'haengt') { m.automatik = true; } }; }
        return null;
    }
    // names: <mission>-fertig for every mission; steine/aeste: -schaufel -hoch -dreh -kippen; auto/graben: -haken -hub -zieh;
    // katze/oma/drachen: -rettung -runter -unten; knie/pfote: -spray; hund: -gefunden; ampel: -faehrt; enten: -gehen
    function demoPhase(s, m, stufe) {
        var art = m.def.art, jeder;
        if (stufe === 'fertig') {
            jeder = loeseSofort(s, m);
            spule(s, function () { return m.erledigt; }, 40, jeder);
            spule(s, function () { return false; }, 1.6);
            return;
        }
        if (art === 'baggern') {
            m.warte.push(m.dinge[1]);
            var b = { schaufel: function () { return m.schritt2 === 'schaufeln' && m.st > 0.45; }, hoch: function () { return m.schritt2 === 'hoch' && m.st > 0.4; },
                dreh: function () { return m.schritt2 === 'dreh' && m.drehK > 0.3; }, kippen: function () { return m.schritt2 === 'kippen' && m.st > 0.45; } }[stufe];
            if (b) { spule(s, b, 15); }
        } else if (art === 'abschleppen') {
            m.automatik = true;
            if (stufe === 'haken') { spule(s, function () { return m.zustand !== 'runter' || m.fz.z.seil > 110; }, 8); return; }
            spule(s, function () { return m.zustand !== 'runter'; }, 10);
            m.automatik = true;
            spule(s, stufe === 'hub' ? function () { return m.heb > 0.55; } : function () { return m.zustand === 'zieht' && m.zt > 1.0; }, 10);
        } else if (art === 'leiter') {
            m.auto = { x: m.R.x, y: m.R.y };
            spule(s, { rettung: function () { return m.zustand === 'springt' && m.zt > 0.45; }, runter: function () { return m.zustand === 'runter' && m.zt > 0.9; },
                unten: function () { return m.zustand === 'aus' && m.zt > 0.8; } }[stufe] || function () { return true; }, 15);
        } else if (art === 'pflaster') {
            ART.pflaster.anwenden(s, m);
            spule(s, function () { return m.schritt2 === 'wirkt' && m.wirkT > 0.5; }, 6);
        } else if (art === 'suchen') {
            jeder = loeseSofort(s, m);
            spule(s, function () { return m.zustand === 'laeuft' && m.zt > 0.8; }, 20, jeder);
        } else if (art === 'verkehr') {
            ART.verkehr.freigeben(s, m, 0);
            spule(s, function () { return m.autos.some(function (a) { return a.faehrt && Math.abs(a.x - s.w / 2) < 60; }); }, 6);
        } else if (art === 'enten') {
            jeder = loeseSofort(s, m);
            spule(s, function () { return m.enten.filter(function (e) { return e.zustand !== 'warten'; }).length >= 3; }, 8, jeder);
        } else if (art === 'loeschen') {
            m.flammen[0].aus = true; m.flammen[0].st = 0; m.flammen[1].st = 0.4;
            m.ziel = { x: m.flammen[1].x, y: m.flammen[1].y - 40, id: 99 };
            spule(s, function () { return false; }, 0.8);
        }
    }

    function demoStufe2(s, m) {
        var art = m.def.art;
        if (art === 'loeschen') { m.flammen[0].aus = true; m.flammen[0].st = 0; m.flammen[1].st = 0.5; m.ziel = { x: m.flammen[1].x, y: m.flammen[1].y - 40, id: 99 }; }
        else if (art === 'leiter') { m.fz.z.winkel = 0.6; m.fz.z.aus = 0.4; }
        else if (art === 'verkehr') { m.autos[0].faehrt = true; m.autos[0].x = s.w / 2; m.autos[0].v = 400; }
        else if (art === 'enten') { m.enten[0].zustand = 'geht'; m.enten[0].t = 1.2; m.enten[0].vx = m.enten[0].x; m.enten[0].vy = m.enten[0].y; m.enten[1].zustand = 'schwimmt'; m.enten[1].x = m.enten[1].zx; m.enten[1].y = m.enten[1].zy; }
        else if (art === 'suchen') { m.spot = { x: m.buesche[1].x, y: m.buesche[1].y - 40 }; m.buesche[0].gefunden = true; m.buesche[0].t = 1; if (m.buesche[0].ding === 'hund' || m.buesche[0].ding === 'leer') { m.buesche[0].ding = 'igel'; } m.auto = { x: m.buesche[1].x, y: m.buesche[1].y - 40 }; }
        else if (art === 'pflaster') { m.schritt2 = 'pflaster'; m.ding = { art: 'pflaster', x: m.koffer.x, y: m.koffer.y - 150, heim: { x: m.koffer.x, y: m.koffer.y - 150 }, sichtbar: true, auf: 1 }; }
        else if (art === 'baggern') { m.warte.push(m.dinge[3]); }
        else if (art === 'abschleppen') { m.automatik = true; }
    }
})();
