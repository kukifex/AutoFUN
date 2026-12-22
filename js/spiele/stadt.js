/* AutoFUN - stadt.js: game 4 "Die Stadt" (Wimmel-Stadt, concept #3). A big lively city where everything reacts.
   Drag sideways to look around (momentum, soft edges); a touch that ends without much movement is a tap.
   Layout from left to right (world units, height 1000, city width CW):
     farm | fire station | houses | police + traffic light | park | building site | hospital | level crossing |
     petrol station + garage | bus stop | station with clock tower.  The main road is a ring: what leaves on the
     right comes back from the left ("Runde um den Block").
   Static layers are prerendered into a few offscreen canvases (chunks of <= 2048 px); moving things are drawn per frame.
   Demo switches (?spiel=stadt&demo=...): bauernhof feuerwache haeuser polizei park baustelle krankenhaus werkstatt
     bahnhof nacht regen rechts heli
   For tests: s.dinge = hotspots ({ id, ebene, box via s.boxVon(d) }), s.fz = road vehicles, s.zeige(x) moves the camera. */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal, FZ = AF.fz;
    var TAU = Math.PI * 2;
    var CW = 5480;                 // city width
    var Y0 = 150;                  // top of the prerendered layer
    var GY = 640;                  // ground line of the buildings
    var STR = 700;                 // top of the main road
    var FERN = 765, NAH = 840;     // lane ground lines (far lane drives left, near lane right)
    var VORN = 872;                // bottom of the front pavement
    var GLEIS = 975;               // rail top
    var FS = 0.4, FSF = 0.38, GS = 0.34;   // vehicle scale: near lane, far lane, parked / in garages
    var STOP_NAH = 2470, STOP_FERN = 2585;  // stop lines at the traffic light
    var BUS_HALT = 4770, TONNEN_X = 1957, KREUZUNG = 4520, ZUG_HALT = 5110, ZUG_LAENGE = 560;
    var LAMPEN = [660, 1285, 2008, 2705, 3330, 4078, 4612, 5040];
    var RING = CW + 600;

    function mod(a, n) { return ((a % n) + n) % n; }
    function lcg(seed) { var x = seed; return function () { x = (x * 16807) % 2147483647; return x / 2147483647; }; }
    function seg(t, a, b) { return AF.klemm((t - a) / (b - a), 0, 1); }
    function sanft(t) { return AF.ease.sanft(AF.klemm(t, 0, 1)); }
    function nach(s, sek, fn) { s.spaeter.push({ t: s.t + sek, fn: fn }); }
    function schleifeFuer(s, name, opt, sek) {
        var h = AF.ton.schleife(name, opt);
        nach(s, sek, function () { h.stop(0.35); });
        return h;
    }
    function sag(s, text, immer) {
        if (immer || s.t - s.stimmeT > 6) { s.stimmeT = s.t; AF.stimme.sag(text); }
    }
    function naehe(s, x) { var m = s.kx + s.w / 2; return AF.klemm(1.15 - Math.abs(x - m) / 1300, 0.05, 1); }
    function sicht(s, x0, x1) { return x1 > s.kx - 160 && x0 < s.kx + s.w + 160; }
    function weltNachSchirm(s, x) { return x - s.kx; }

    // =====================================================================================================
    // Local drawings (things the core does not have)
    // =====================================================================================================
    function fenster(c, s, x, y, w, h, gruppe) {
        M.box(c, x, y, w, h, 5, '#bde0fe', 4);
        M.linie(c, x + w / 2, y + 3, x + w / 2, y + h - 3, M.LINIE, 3);
        c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + 6, y + 6, w * 0.16, h - 12);
        if (s.sammle) { s.fenster.push({ x: x, y: y, w: w, h: h, g: gruppe, an: s.rnd() < 0.78 }); }
    }
    function kuh(c, x, y, k, t, muh) {
        c.save(); c.translate(x, y); c.scale(k, k);
        var sw = Math.sin(t * (muh ? 9 : 2)) * 0.4;
        c.save(); c.translate(-44, -62); c.rotate(0.3 + sw);
        M.linie(c, 0, 0, -6, 36, M.LINIE, 4); M.ellipse(c, -7, 40, 5, 8, M.LINIE, 0); c.restore();
        [-34, -18, 20, 34].forEach(function (lx) { M.box(c, lx - 6, -36, 12, 36, 4, '#f8f9fa', 4); M.box(c, lx - 6, -8, 12, 8, 2, M.LINIE, 0); });
        M.ellipse(c, 0, -52, 48, 26, '#ffffff', 4);
        c.save(); c.beginPath(); c.ellipse(0, -52, 46, 24, 0, 0, TAU); c.clip();
        M.ellipse(c, -18, -60, 14, 10, '#2b2d42', 0); M.ellipse(c, 14, -42, 12, 9, '#2b2d42', 0); M.ellipse(c, 32, -64, 8, 7, '#2b2d42', 0);
        c.restore();
        M.ellipse(c, 8, -27, 10, 6, '#f7a8b8', 3);
        var kopfY = muh ? -84 : -62 + Math.max(0, Math.sin(t * 0.8)) * 12;
        c.save(); c.translate(52, kopfY); if (muh) { c.rotate(-0.25); }
        M.poly(c, [-8, -16, -13, -31, -2, -18], '#fff3c4', 3); M.poly(c, [8, -16, 13, -31, 2, -18], '#fff3c4', 3);
        M.ellipse(c, -19, -8, 11, 5, '#ffffff', 3, -0.4); M.ellipse(c, 19, -8, 11, 5, '#ffffff', 3, 0.4);
        M.ellipse(c, 0, 0, 18, 20, '#ffffff', 4);
        M.ellipse(c, 2, 14, 15, 10, '#f7a8b8', 3);
        M.kreis(c, -3, 14, 2.5, M.LINIE, 0); M.kreis(c, 7, 14, 2.5, M.LINIE, 0);
        M.kreis(c, -6, -4, 3.5, M.LINIE, 0); M.kreis(c, 8, -4, 3.5, M.LINIE, 0);
        if (muh) { M.ellipse(c, 2, 24, 7, 5, '#7a2e2e', 0); }
        c.restore();
        c.restore();
    }
    function hahn(c, x, y, k, t, kraeh) {
        c.save(); c.translate(x, y); c.scale(k, k);
        [['#2a9d8f', -0.2], ['#264653', 0.2], ['#e9c46a', 0.6]].forEach(function (f) {
            c.beginPath(); c.moveTo(-12, -26); c.quadraticCurveTo(-40, -60 + f[1] * 20, -30, -20 + f[1] * 10);
            c.lineWidth = 9; c.strokeStyle = M.LINIE; c.stroke(); c.lineWidth = 5; c.strokeStyle = f[0]; c.stroke();
        });
        M.linie(c, -4, -10, -6, 0, '#f77f00', 3); M.linie(c, 5, -10, 7, 0, '#f77f00', 3);
        M.ellipse(c, 0, -22, 20, 15, '#c0392b', 4);
        var flap = kraeh ? Math.sin(t * 26) * 0.5 : 0;
        M.ellipse(c, -2, -22, 12, 7, '#a93226', 3, flap);
        c.save(); c.translate(12, -36); c.rotate(kraeh ? -0.45 : 0);
        M.kreis(c, 2, -6, 10, '#e67e22', 4);
        M.kreis(c, -3, -18, 4.5, '#e63946', 0); M.kreis(c, 3, -19, 5, '#e63946', 0); M.kreis(c, 8, -17, 4, '#e63946', 0);
        if (kraeh) { M.poly(c, [10, -8, 21, -11, 11, -4], '#ffd23f', 2); M.poly(c, [10, -4, 20, -1, 11, -1], '#ffd23f', 2); }
        else { M.poly(c, [10, -8, 20, -5, 10, -2], '#ffd23f', 2); }
        M.ellipse(c, 9, 2, 3, 5, '#e63946', 0);
        M.kreis(c, 5, -8, 2.2, M.LINIE, 0);
        c.restore();
        c.restore();
    }
    // crescent moon by clipping (AF.mal.mond cuts a hole with destination-out, which shows black on the opaque canvas)
    function mond(c, x, y, r) {
        c.save();
        c.beginPath(); c.rect(x - r - 4, y - r - 4, 2 * r + 8, 2 * r + 8);
        c.arc(x + r * 0.45, y - r * 0.2, r * 0.85, 0, TAU, true);
        c.clip('evenodd');
        M.kreis(c, x, y, r, '#fff6c9', 0);
        c.restore();
    }
    function maus(c, x, y, k, blick) {
        c.save(); c.translate(x, y); c.scale(k * (blick || 1), k);
        c.beginPath(); c.moveTo(-14, -6); c.quadraticCurveTo(-34, -2, -36, -18); c.lineWidth = 3; c.strokeStyle = '#ad8a8a'; c.stroke();
        M.ellipse(c, 0, -10, 16, 10, '#adb5bd', 3);
        M.kreis(c, 8, -20, 7, '#f7a8b8', 3);
        M.kreis(c, 13, -12, 8, '#adb5bd', 3);
        M.kreis(c, 21, -12, 2.5, '#f15bb5', 0); M.kreis(c, 14, -14, 2, M.LINIE, 0);
        c.restore();
    }
    function tonne(c, x, y, farbe, deckel) {
        M.box(c, x - 18, y - 52, 36, 52, 5, farbe, 4);
        c.strokeStyle = M.ton(farbe, -0.25); c.lineWidth = 3;
        c.beginPath(); c.moveTo(x - 8, y - 44); c.lineTo(x - 8, y - 8); c.moveTo(x + 8, y - 44); c.lineTo(x + 8, y - 8); c.stroke();
        c.save(); c.translate(x - 20, y - 52); c.rotate(-(deckel || 0));
        M.box(c, 0, -8, 40, 9, 3, M.ton(farbe, -0.15), 4);
        c.restore();
    }
    function eisTuete(c, x, y, k) {
        c.save(); c.translate(x, y); c.scale(k, k);
        M.poly(c, [-10, -14, 10, -14, 0, 14], '#e9c46a', 3);
        M.kreis(c, -5, -18, 8, '#ff8fab', 3); M.kreis(c, 5, -20, 8, '#8d5524', 3); M.kreis(c, 0, -28, 8, '#fff3c4', 3);
        c.restore();
    }
    function palette(c, x, y) {             // pallet with bricks, bottom centre at x, y
        M.box(c, x - 30, y - 8, 60, 8, 2, '#a0673a', 3);
        var i, j;
        for (j = 0; j < 2; j++) { for (i = 0; i < 3; i++) { M.box(c, x - 28 + i * 19 + (j % 2) * 4, y - 20 - j * 12, 18, 11, 2, '#d9534f', 2); } }
    }
    function laterne(c, x, an) {          // street lamp head (post is static)
        M.box(c, x + 12, 512, 34, 14, 6, an ? '#fff3b0' : '#ced4da', 4);
    }
    function ballonMalen(c, x, y, t, flamme) {
        // hot-air balloon: envelope with stripes, basket with two passengers
        M.linie(c, x - 22, y + 50, x - 14, y + 86, M.LINIE, 3); M.linie(c, x + 22, y + 50, x + 14, y + 86, M.LINIE, 3);
        c.beginPath(); c.moveTo(x, y + 58); c.bezierCurveTo(x - 90, y + 10, x - 72, y - 92, x, y - 92); c.bezierCurveTo(x + 72, y - 92, x + 90, y + 10, x, y + 58); c.closePath();
        M.fuell(c, '#f15bb5');
        c.save(); c.clip();
        ['#ffd23f', '#4cc9f0', '#ffd23f'].forEach(function (f, i) { c.fillStyle = f; c.fillRect(x - 52 + i * 38, y - 100, 18, 170); });
        c.restore();
        c.beginPath(); c.moveTo(x, y + 58); c.bezierCurveTo(x - 90, y + 10, x - 72, y - 92, x, y - 92); c.bezierCurveTo(x + 72, y - 92, x + 90, y + 10, x, y + 58); c.closePath();
        c.lineWidth = 5; c.strokeStyle = M.LINIE; c.stroke();
        if (flamme) { M.feuer(c, x, y + 74, 0.32, t, 1); }
        M.kopf(c, x - 9, y + 80, 9, 'kind'); M.kopf(c, x + 10, y + 80, 9, 'frau');
        M.box(c, x - 22, y + 84, 44, 26, 5, '#a0673a', 4);
    }
    function flugzeugMalen(c, x, y, winkel, t) {
        c.save(); c.translate(x, y); c.rotate(winkel); c.scale(-1, 1);       // flies to the left
        M.poly(c, [-62, -6, -84, -36, -70, -36, -46, -8], '#e63946', 4);
        M.box(c, -70, -8, 130, 26, 13, '#ffffff', 5);
        M.box(c, -12, 4, 46, 12, 5, '#e63946', 4);
        c.save(); c.beginPath(); c.arc(32, 0, 14, Math.PI, TAU); c.closePath(); c.clip(); c.fillStyle = '#bde0fe'; c.fillRect(16, -16, 32, 18); M.kopf(c, 32, -2, 8, 'mann'); c.restore();
        c.beginPath(); c.arc(32, 0, 14, Math.PI, TAU); c.lineWidth = 4; c.strokeStyle = M.LINIE; c.stroke();
        M.ellipse(c, 64, 5, 5, 18 * Math.abs(Math.cos(t * 30)) + 3, '#555b6e', 3);
        c.restore();
    }
    function zugMalen(c, x, y, rad, leute) {
        // steam train driving to the left: x = front, y = rail top; scaled to fit under the road
        c.save(); c.translate(x, y); c.scale(0.82, 0.82);
        var i;
        // wagons
        var farben = ['#2a9d8f', '#1d4ed8'];
        for (i = 0; i < 2; i++) {
            var wx = 222 + i * 170;
            M.linie(c, wx - 14, -30, wx + 4, -30, M.LINIE, 6);
            M.box(c, wx, -118, 160, 86, 12, farben[i]);
            M.box(c, wx - 6, -128, 172, 14, 6, '#495057');
            for (var j = 0; j < 3; j++) {
                var fx = wx + 14 + j * 48;
                M.box(c, fx, -104, 38, 36, 6, '#bde0fe', 4);
                if (leute && (i + j) % 3 !== 1) { c.save(); M.rr(c, fx, -104, 38, 36, 6); c.clip(); M.kopf(c, fx + 19, -80, 11, ['kind', 'oma', 'kind2', 'mann'][(i * 3 + j) % 4]); c.restore(); }
            }
            [wx + 32, wx + 128].forEach(function (rx) { radZug(c, rx, -16, 16, rad); });
        }
        // locomotive
        M.box(c, 0, -40, 216, 16, 5, '#2b2d42');
        M.poly(c, [-16, -6, 14, -42, 14, -6], '#495057', 4);
        M.box(c, 10, -96, 132, 60, 26, '#e63946');
        c.fillStyle = '#ffd23f'; c.fillRect(56, -95, 8, 58); c.fillRect(100, -95, 8, 58);
        M.box(c, 30, -136, 26, 42, 6, '#2b2d42'); M.box(c, 23, -146, 40, 13, 4, '#2b2d42');
        M.ellipse(c, 88, -98, 16, 12, '#ffd23f', 4);
        M.box(c, 132, -132, 82, 98, 8, '#1d4ed8');
        M.box(c, 124, -144, 98, 15, 5, '#2b2d42');
        c.save(); M.rr(c, 146, -118, 46, 40, 6); c.clip(); c.fillStyle = '#bde0fe'; c.fillRect(146, -118, 46, 40); M.kopf(c, 168, -94, 13, 'mann'); c.restore();
        M.rr(c, 146, -118, 46, 40, 6); c.lineWidth = 4; c.strokeStyle = M.LINIE; c.stroke();
        M.kreis(c, 14, -72, 9, '#fff3c4', 4);
        radZug(c, 58, -27, 27, rad); radZug(c, 116, -27, 27, rad); radZug(c, 180, -20, 20, rad * 1.35);
        var ox = Math.cos(rad) * 12, oy = Math.sin(rad) * 12;
        M.linie(c, 58 + ox, -27 + oy, 116 + ox, -27 + oy, '#adb5bd', 6);
        c.restore();
    }
    function radZug(c, x, y, r, w) {
        M.kreis(c, x, y, r, '#e63946', 4); M.kreis(c, x, y, r * 0.35, '#2b2d42', 0);
        c.strokeStyle = M.LINIE; c.lineWidth = 3;
        for (var i = 0; i < 4; i++) { var a = w + i * Math.PI / 4; c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.85, y - Math.sin(a) * r * 0.85); c.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); c.stroke(); }
    }
    function sitzOma(c, x, y, t, wirft) {
        M.person(c, x, y, 0.55, 'oma', { arme: wirft ? 'vorne' : null, t: t });
    }

    // =====================================================================================================
    // Static city (prerendered)
    // =====================================================================================================
    function malStatisch(c, s) {
        var rnd = lcg(11), x, i;
        // pale skyline far away
        c.fillStyle = '#cfe2f0';
        for (x = -60; x < CW + 60; x += 70 + rnd() * 90) { var hh = 70 + rnd() * 170, bb = 60 + rnd() * 60; c.fillRect(x, 610 - hh, bb, hh + 40); }
        c.fillStyle = '#bcd6ea';
        for (x = -20; x < CW + 60; x += 120 + rnd() * 140) { var h2 = 40 + rnd() * 90; c.fillRect(x, 610 - h2, 50 + rnd() * 40, h2 + 40); }
        M.huegel(c, -60, CW + 120, 590, 44, '#a5dc92', 0.7, 22);
        c.fillStyle = '#86cf72'; c.fillRect(-60, 600, CW + 120, 42);

        // ---- farm ----
        M.poly(c, [74, GY, 86, GY, 83, 332, 77, 332], '#f1f3f5', 4);
        c.fillStyle = '#a0673a'; c.fillRect(480, 572, 170, 30);
        c.strokeStyle = '#7f4f2a'; c.lineWidth = 4;
        for (i = 0; i < 4; i++) { c.beginPath(); c.moveTo(482, 578 + i * 7); c.lineTo(648, 578 + i * 7); c.stroke(); }
        // barn
        M.poly(c, [114, 476, 225, 386, 336, 476], '#6d4c41');
        M.box(c, 130, 470, 190, 170, 4, '#c0392b');
        c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 3;
        for (x = 150; x < 320; x += 20) { c.beginPath(); c.moveTo(x, 474); c.lineTo(x, 636); c.stroke(); }
        M.box(c, 200, 486, 50, 38, 4, '#3b2418', 4);
        M.box(c, 175, 530, 100, 110, 4, '#3b2418', 5);
        c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(133, 473, 184, 164);
        // fence
        M.box(c, 340, 606, 310, 8, 3, '#d9b48f', 3); M.box(c, 340, 624, 310, 8, 3, '#d9b48f', 3);
        for (x = 345; x < 650; x += 40) { M.box(c, x - 5, 596, 10, 46, 3, '#c8a27a', 3); }

        // ---- fire station ----
        M.box(c, 680, 400, 480, 240, 6, '#e63946');
        c.fillStyle = '#c1121f'; c.fillRect(683, 403, 474, 32);
        M.rr(c, 680, 400, 480, 240, 6); c.lineWidth = 6; c.strokeStyle = M.LINIE; c.stroke();
        M.box(c, 700, 480, 200, 160, 8, '#3d405b', 6);
        M.box(c, 940, 480, 200, 160, 8, '#3d405b', 6);
        fenster(c, s, 710, 444, 34, 28, 'fw'); fenster(c, s, 856, 444, 34, 28, 'fw'); fenster(c, s, 950, 444, 34, 28, 'fw'); fenster(c, s, 1096, 444, 34, 28, 'fw');
        M.box(c, 1160, 250, 100, 390, 6, '#d62828');
        M.poly(c, [1150, 254, 1210, 205, 1270, 254], '#8d2b2b');
        fenster(c, s, 1185, 290, 50, 46, 'turm'); fenster(c, s, 1185, 370, 50, 46, 'turm');
        M.box(c, 1178, 458, 64, 182, 8, '#5a3d35', 6);
        M.linie(c, 1210, 462, 1210, 640, '#ced4da', 7);

        // ---- houses ----
        haus(c, s, 1300, 220, 260, '#f4a261', '#c0392b', 'h1', 1388);
        // dog house
        M.poly(c, [1532, 590, 1575, 556, 1618, 590], '#9c4a2f');
        M.box(c, 1540, 588, 70, 52, 4, '#e76f51');
        c.beginPath(); c.arc(1575, 640, 20, Math.PI, TAU); c.closePath(); M.fuell(c, '#3b2418', 4);
        M.baum(c, 1680, GY, 0.9, 2);
        haus(c, s, 1740, 170, 220, '#90be6d', '#577590', 'h2', 1840);

        // ---- police ----
        M.box(c, 2030, 400, 380, 240, 6, '#e9eef5');
        c.fillStyle = '#1d4ed8'; c.fillRect(2033, 403, 374, 30);
        c.fillStyle = '#d9f03a'; c.fillRect(2033, 433, 374, 6);
        M.rr(c, 2030, 400, 380, 240, 6); c.lineWidth = 6; c.strokeStyle = M.LINIE; c.stroke();
        M.box(c, 2050, 550, 60, 90, 6, '#3d405b', 5);
        fenster(c, s, 2130, 520, 50, 44, 'pol'); fenster(c, s, 2050, 458, 50, 44, 'pol'); fenster(c, s, 2130, 458, 50, 44, 'pol');
        fenster(c, s, 2240, 450, 50, 30, 'pol'); fenster(c, s, 2330, 450, 50, 30, 'pol');
        M.box(c, 2220, 490, 180, 150, 8, '#3d405b', 6);
        M.box(c, 2034, 392, 372, 10, 3, '#adb5bd', 4);
        M.ellipse(c, 2160, 398, 84, 9, '#555b6e', 4);
        M.ellipse(c, 2160, 397, 60, 5, '#ffd23f', 0);
        M.box(c, 2072, 528, 16, 16, 4, '#555b6e', 3);

        // ---- park ----
        c.fillStyle = '#8fd977'; c.fillRect(2620, 592, 700, 50);
        M.baum(c, 2660, GY, 0.95, 0);
        c.beginPath(); c.arc(2698, 640, 12, Math.PI, TAU); c.closePath(); c.fillStyle = '#2b2d42'; c.fill();
        M.busch(c, 2760, 642, 1.0);
        M.ellipse(c, 2890, 624, 128, 22, '#4cc9f0', 5);
        M.ellipse(c, 2890, 621, 104, 13, '#7ad7f5', 0);
        [2768, 2780, 3010, 3020].forEach(function (rx, j) { M.linie(c, rx, 630, rx + (j % 2 ? 4 : -4), 590, '#3a7d2c', 4); M.ellipse(c, rx + (j % 2 ? 4 : -4), 590, 4, 10, '#8d5524', 0); });
        M.box(c, 2984, 616, 112, 24, 8, '#ced4da', 5);
        M.box(c, 3032, 584, 16, 36, 4, '#adb5bd', 4);
        M.ellipse(c, 3040, 584, 22, 6, '#ced4da', 4);
        // bench (seat front drawn per frame over the Oma)
        M.box(c, 3098, 574, 94, 10, 3, '#a0673a', 3);
        M.linie(c, 3108, 610, 3108, 640, M.LINIE, 5); M.linie(c, 3182, 610, 3182, 640, M.LINIE, 5);
        // swing frame
        M.linie(c, 3226, GY, 3238, 520, '#e63946', 9); M.linie(c, 3314, GY, 3302, 520, '#e63946', 9);
        M.linie(c, 3230, 522, 3310, 522, '#c1121f', 9);

        // ---- building site ----
        for (x = 3340; x < 3600; x += 64) {
            M.box(c, x, 566, 62, 72, 3, 'rgba(255,255,255,.25)', 3);
            c.strokeStyle = 'rgba(80,80,90,.45)'; c.lineWidth = 1.5;
            for (i = 6; i < 62; i += 8) { c.beginPath(); c.moveTo(x + i, 568); c.lineTo(x + i, 636); c.stroke(); }
        }
        c.beginPath(); c.moveTo(3296, 642); c.quadraticCurveTo(3382, 500, 3466, 642); c.closePath(); M.fuell(c, '#8d5524', 5);
        c.fillStyle = '#6f4518'; [[3350, 610], [3392, 585], [3420, 622], [3370, 632]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 7, 0, TAU); c.fill(); });
        M.box(c, 3835, 628, 212, 14, 3, '#adb5bd', 4);
        // tower crane: mast, cab, jib
        c.strokeStyle = '#f4a300'; c.lineWidth = 6;
        c.beginPath(); c.moveTo(3746, GY); c.lineTo(3746, 226); c.moveTo(3774, GY); c.lineTo(3774, 226); c.stroke();
        c.lineWidth = 3;
        for (i = 640; i > 240; i -= 30) { c.beginPath(); c.moveTo(3746, i); c.lineTo(3774, i - 30); c.stroke(); }
        M.box(c, 3726, 232, 66, 40, 6, '#ffc300', 4);
        M.box(c, 3760, 238, 26, 22, 4, '#bde0fe', 3);
        c.strokeStyle = '#f4a300'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(3684, 206); c.lineTo(4068, 206); c.moveTo(3684, 226); c.lineTo(4068, 226); c.stroke();
        c.lineWidth = 3;
        for (i = 3690; i < 4064; i += 24) { c.beginPath(); c.moveTo(i, 226); c.lineTo(i + 12, 206); c.lineTo(i + 24, 226); c.stroke(); }
        M.linie(c, 3760, 168, 3690, 206, M.LINIE, 3); M.linie(c, 3760, 168, 4060, 206, M.LINIE, 3);
        M.poly(c, [3750, 206, 3760, 166, 3770, 206], '#ffc300', 3);
        M.box(c, 3688, 226, 44, 34, 3, '#adb5bd', 4);

        // ---- hospital ----
        M.box(c, 4100, 340, 380, 300, 6, '#ffffff');
        c.fillStyle = '#2a9d8f'; c.fillRect(4103, 343, 374, 26);
        M.rr(c, 4100, 340, 380, 300, 6); c.lineWidth = 6; c.strokeStyle = M.LINIE; c.stroke();
        for (i = 0; i < 2; i++) { for (x = 0; x < 5; x++) { fenster(c, s, 4120 + x * 70, 386 + i * 52, 44, 36, 'kh'); } }
        M.herz(c, 4250, 520, 24, '#e63946', 4);
        M.box(c, 4130, 560, 64, 80, 6, '#3d405b', 5);
        M.box(c, 4320, 490, 150, 150, 8, '#3d405b', 6);
        M.ellipse(c, 4210, 338, 84, 9, '#555b6e', 4); M.ellipse(c, 4210, 337, 60, 5, '#ffffff', 0);

        // ---- petrol station + garage ----
        M.box(c, 4545, 518, 12, 122, 3, '#adb5bd', 4); M.box(c, 4718, 518, 12, 122, 3, '#adb5bd', 4);
        M.box(c, 4530, 488, 214, 34, 6, '#2a9d8f');
        c.fillStyle = '#ffd23f'; c.fillRect(4533, 508, 208, 7);
        [4592, 4690].forEach(function (px) { M.box(c, px - 17, 570, 34, 70, 6, '#e63946', 4); M.box(c, px - 11, 578, 22, 16, 3, '#2b2d42', 3); M.box(c, px - 21, 634, 42, 8, 3, '#6c757d', 3); });
        M.box(c, 4760, 410, 240, 230, 6, '#adb5bd');
        c.fillStyle = '#577590'; c.fillRect(4763, 413, 234, 30);
        M.rr(c, 4760, 410, 240, 230, 6); c.lineWidth = 6; c.strokeStyle = M.LINIE; c.stroke();
        M.box(c, 4778, 466, 204, 174, 6, '#495057', 6);
        M.box(c, 4796, 470, 12, 170, 3, '#868e96', 3); M.box(c, 4952, 470, 12, 170, 3, '#868e96', 3);
        c.save(); c.translate(4880, 428); c.rotate(-0.5); M.box(c, -24, -5, 44, 10, 4, '#fff', 0); M.kreis(c, 24, 0, 11, '#fff', 0); M.kreis(c, 24, 0, 5, '#577590', 0); M.kreis(c, -28, 0, 11, '#fff', 0); c.fillStyle = '#577590'; c.fillRect(-42, -5, 14, 10); c.restore();

        // ---- station with clock tower ----
        M.poly(c, [5068, 434, 5240, 376, 5412, 434], '#9c6644');
        M.box(c, 5080, 430, 320, 210, 6, '#f4d58d');
        for (x = 0; x < 4; x++) { if (x === 1) { continue; } fenster(c, s, 5100 + x * 76, 470, 44, 60, 'bf'); }
        M.box(c, 5176, 520, 56, 120, 20, '#8d5524', 5);
        M.box(c, 5210, 262, 60, 170, 6, '#e9c46a');
        M.poly(c, [5200, 266, 5240, 200, 5280, 266], '#9c6644');
        M.kreis(c, 5240, 304, 27, '#ffffff', 5);

        // ---- pavement, road, front strip ----
        M.gehweg(c, -60, CW + 120, GY, 60);
        LAMPEN.forEach(function (lx) { M.box(c, lx - 4, 520, 8, 176, 3, '#6c757d', 3); M.linie(c, lx, 522, lx + 26, 516, '#6c757d', 6); });
        M.strasse(c, -60, CW + 120, STR, 150, 0);
        c.fillStyle = '#ffffff';
        for (i = 712; i < 840; i += 24) { c.fillRect(2482, i, 90, 12); }
        c.fillRect(STOP_NAH - 6, 776, 6, 70); c.fillRect(STOP_FERN, 704, 6, 68);
        M.gehweg(c, -60, CW + 120, 850, VORN - 850);
        c.fillStyle = '#6cc551'; c.fillRect(-60, VORN, CW + 120, AF.H - VORN + 10);
        c.fillStyle = '#4ea43a';
        for (x = -40; x < CW + 60; x += 37) { c.beginPath(); c.moveTo(x, VORN + 30); c.lineTo(x + 5, VORN + 16); c.lineTo(x + 10, VORN + 30); c.fill(); }
        var blumen = lcg(5);
        for (x = 30; x < CW; x += 90 + blumen() * 140) { M.blume(c, x, 944, 0.8, ['#f15bb5', '#ffd23f', '#ffffff', '#9b5de5'][Math.floor(blumen() * 4)]); }
        // side road over the rails at the level crossing
        c.fillStyle = M.F.strasse; c.fillRect(KREUZUNG - 30, VORN, 60, AF.H - VORN + 10);
        // platform
        M.box(c, 5070, 942, 420, 34, 4, '#ced4da', 4);
        c.fillStyle = '#f9e900'; c.fillRect(5072, 970, 416, 4);
        // rails
        c.fillStyle = '#8d5524';
        for (x = -40; x < CW + 40; x += 34) { c.fillRect(x, GLEIS + 4, 20, 13); }
        M.box(c, -60, GLEIS, CW + 120, 8, 2, '#8d99ae', 3);
    }

    // house with two floors; windows are recorded for the night lights; door leaf is drawn per frame
    function haus(c, s, x, w, h, farbe, dach, id, tuerX) {
        var top = GY - h;
        M.box(c, x + w * 0.66, top - w * 0.36, 26, 60, 3, '#8d5524', 4);
        M.poly(c, [x - 16, top + 4, x + w / 2, top - w * 0.42, x + w + 16, top + 4], dach);
        M.box(c, x, top, w, h, 4, farbe);
        var oben = top + 30, fw = 44, fh = 54, n = w > 200 ? 3 : 2, i;
        for (i = 0; i < n; i++) { fenster(c, s, x + (i + 0.5) * w / n - fw / 2, oben, fw, fh, id); }
        fenster(c, s, x + 0.5 * w / n - fw / 2, GY - 110, fw, fh, id);
        if (n === 3) { fenster(c, s, x + 2.5 * w / n - fw / 2, GY - 110, fw, fh, id); }
        M.box(c, tuerX - 2, GY - 94, 48, 94, 6, '#3b2418', 4);
    }

    function baueKacheln(s) {
        var cv = AF.leinwand();
        var k = Math.min(2, Math.max(0.5, cv.width / s.w));
        if (s.chunks && Math.abs(s.chunkK - k) < 0.01) { return; }
        s.chunkK = k;
        var hu = AF.H - Y0, hpx = Math.ceil(hu * k), wuMax = Math.floor(2048 / k);
        s.chunks = [];
        var x0, n = 0;
        for (x0 = 0; x0 < CW; x0 += wuMax) {
            var wu = Math.min(wuMax, CW - x0);
            var b = document.createElement('canvas');
            b.width = Math.ceil(wu * k); b.height = hpx;
            var c = b.getContext('2d');
            c.setTransform(k, 0, 0, k, -x0 * k, -Y0 * k);
            c.lineJoin = 'round'; c.lineCap = 'round';
            s.sammle = n === 0; if (s.sammle) { s.fenster = []; s.rnd = lcg(42); }
            try { malStatisch(c, s); } catch (e) { AF.fehl(e, 'stadt.statisch'); }
            s.sammle = false;
            s.chunks.push({ cv: b, x0: x0, wu: wu });
            n++;
        }
    }

    // =====================================================================================================
    // Road vehicles
    // =====================================================================================================
    function neuesFz(typ, x, spur, v0, z) {
        var dir = spur === 'nah' ? 1 : -1;
        z = z || {};
        z.richtung = dir; z.rad = z.rad || 0;
        return { typ: typ, x: x, y: spur === 'nah' ? NAH : FERN, spur: spur, dir: dir, s: spur === 'nah' ? FS : FSF, v0: v0, v: v0 * 0.8,
            z: z, phase: 'fahrt', platz: 0, halten: 0, halteAus: 0, huepf: -10, boost: false };
    }
    function halb(v) { var m = FZ.mass[v.typ]; return (m.r - m.l) / 2 * v.s; }
    function fzBox(v) {
        var m = FZ.mass[v.typ], y = v.y + v.platz;
        var x1 = v.x + (v.dir > 0 ? m.l : -m.r) * v.s, x2 = v.x + (v.dir > 0 ? m.r : -m.l) * v.s;
        return [x1, y + m.o * v.s, x2 - x1, -m.o * v.s];
    }
    function verkehr(s) {
        s.fz = [
            neuesFz('auto', 300, 'nah', 240, { form: 0, farbe: '#e63946' }),
            neuesFz('bus', 1500, 'nah', 175, {}),
            neuesFz('auto', 2750, 'nah', 230, { form: 1, farbe: '#2a9d8f' }),
            neuesFz('traktor', 3900, 'nah', 105, {}),
            neuesFz('auto', 4800, 'nah', 250, { form: 2, farbe: '#9b5de5' }),
            neuesFz('auto', 800, 'fern', 235, { form: 1, farbe: '#ffb703' }),
            neuesFz('muell', 2200, 'fern', 150, { tonne: false }),
            neuesFz('auto', 3300, 'fern', 250, { form: 0, farbe: '#4cc9f0' }),
            neuesFz('auto', 4300, 'fern', 225, { form: 2, farbe: '#f77f00' }),
            neuesFz('auto', 5200, 'fern', 245, { form: 1, farbe: '#f15bb5' })
        ];
    }
    function ampelHalt(s) { var z = s.ampel.z; return z === 'rot' || z === 'rotgelb' || (z === 'gelb' && s.ampel.t > 0.3); }

    function fahre(s, dt) {
        var liste = s.fz, i, j;
        for (i = 0; i < liste.length; i++) {
            var v = liste[i];
            if (v.phase === 'raus') { fahreRaus(s, v, dt); continue; }
            if (v.phase === 'rein') { fahreRein(s, v, dt); if (v.weg) { liste.splice(i, 1); i--; } continue; }
            var ziel = v.sonder ? 520 : v.v0 * (v.boost ? 2.2 : 1);
            var hv = halb(v), best = null, bd = 1e9;
            for (j = 0; j < liste.length; j++) {
                var o = liste[j];
                if (o === v || o.phase !== 'fahrt' || o.spur !== v.spur) { continue; }
                var d = (o.x - v.x) * v.dir; if (d < -5) { d += RING; }
                if (d < bd) { bd = d; best = o; }
            }
            if (best && !(v.sonder && (best.platz > 12 || best.platz < -12))) {
                var gap = bd - hv - halb(best) - 34;
                ziel = Math.min(ziel, Math.max(0, gap * 2.4));
            }
            var front = v.x + v.dir * hv;
            if (!v.sonder && ampelHalt(s)) {
                var stop = v.dir > 0 ? STOP_NAH : STOP_FERN, vor = (stop - front) * v.dir;
                if (vor > -4 && vor < 380) { ziel = Math.min(ziel, Math.max(0, (vor - 4) * 2.4)); }
            }
            // bus stop
            if (v.typ === 'bus') {
                var vb = BUS_HALT - front;
                if (v.halteAus <= 0 && vb > -6 && vb < 320) {
                    ziel = Math.min(ziel, Math.max(0, (vb - 2) * 2.2));
                    if (v.v < 6 && vb < 10) {
                        if (v.halten === 0) { AF.ton.spiel('zisch'); s.haltestelle.wechsel = s.t; }
                        v.halten += dt; ziel = 0;
                        if (v.halten > 2.8) { v.halten = 0; v.halteAus = 7; v.boost = false; AF.ton.spiel('hupe', { art: 'bus' }); }
                    }
                }
            }
            // garbage truck at the bins
            if (v.typ === 'muell') {
                var stopX = TONNEN_X - 250 * v.s, vm = (v.x - stopX);
                if (s.tonnenVoll && v.halteAus <= 0 && vm > -6 && vm < 360) {
                    ziel = Math.min(ziel, Math.max(0, (vm - 2) * 2.2));
                    if (v.v < 6 && vm < 10) {
                        v.halten += dt; ziel = 0;
                        v.z.tonne = true; s.tonnenWeg = true;
                        var k = v.halten;
                        v.z.heben = k < 1.2 ? sanft(k / 1.2) : (k < 2 ? 1 : 1 - sanft((k - 2) / 1.2));
                        if (k > 1.15 && !v.geleert) { v.geleert = true; AF.ton.spiel('steine'); AF.ton.spiel('klong'); }
                        if (k > 3.3) { v.halten = 0; v.halteAus = 9; v.boost = false; v.geleert = false; v.z.tonne = false; v.z.heben = 0; s.tonnenWeg = false; s.tonnenVoll = false; s.tonnenWieder = s.t + 45; }
                    }
                }
            }
            if (v.halteAus > 0) { v.halteAus -= dt; }
            // make way for vehicles with blue lights ("Rettungsgasse")
            var platzZiel = 0;
            if (!v.sonder) {
                for (j = 0; j < liste.length; j++) {
                    var q = liste[j];
                    if (!q.sonder || q.phase !== 'fahrt' || q.spur !== v.spur) { continue; }
                    var hinter = (v.x - q.x) * v.dir; if (hinter < -5) { hinter += RING; }
                    if (hinter < 520) { platzZiel = v.spur === 'nah' ? 24 : -22; ziel = Math.min(ziel, 50); }
                }
            }
            v.platz = AF.hin(v.platz, platzZiel, dt, 4);
            if (ziel < v.v) { v.v = Math.max(ziel, v.v - 760 * dt); } else { v.v = Math.min(ziel, v.v + 230 * dt); }
            v.x += v.v * v.dir * dt;
            if (v.dir > 0 && v.x > CW + 300) { v.x -= RING; v.runde = true; }
            if (v.dir < 0 && v.x < -300) { v.x += RING; }
            v.z.rad += v.v * dt / 15;
            if (v.sonder) { sonderFahrt(s, v); }
        }
    }
    function fahreRaus(s, v, dt) {
        var g = v.g;
        v.t += dt / 1.4;
        var e = sanft(v.t);
        v.x = g.tx + 150 * e; v.y = g.y0 + (NAH - g.y0) * e; v.s = GS + (FS - GS) * e;
        v.z.rad += dt * 6;
        v.z.licht = s.t;
        if (v.t >= 1) { v.phase = 'fahrt'; v.y = NAH; v.s = FS; v.v = 260; nach(s, 0.6, function () { g.auf = false; }); }
    }
    function fahreRein(s, v, dt) {
        var g = v.g;
        v.t += dt / 1.4;
        var e = sanft(v.t);
        v.x = v.sx + (g.tx - v.sx) * e; v.y = NAH + (g.y0 - NAH) * e; v.s = FS + (GS - FS) * e;
        v.z.rad += dt * 5 * (1 - e);
        v.z.licht = s.t;
        if (v.t > 0.5 && v.ton) { v.ton.stop(0.6); v.ton = null; }
        if (v.t >= 1) {
            v.weg = true; g.daheim = true; g.phase = null; g.blink = false; g.auf = false;
            if (g.b) { AF.ton.spiel('tor'); }
        }
    }
    function sonderFahrt(s, v) {
        var g = v.g;
        if (v.ton && s.t - (v.tonT || 0) > 0.15) { v.tonT = s.t; v.ton.setze('laut', naehe(s, v.x)); }
        v.z.licht = s.t;
        if (v.runde && v.x > g.tx - 1000 && v.x < g.tx) { g.auf = true; }
        if (v.runde && v.x >= g.tx - 170 && v.x < g.tx + 100) { v.phase = 'rein'; v.t = 0; v.sx = v.x; }
    }
    function fzTipp(s, v) {
        v.huepf = s.t;
        var art = { bus: 'bus', muell: 'lkw', kipper: 'lkw', betonmischer: 'lkw', traktor: 'bagger', feuerwehr: 'lkw', leiter: 'lkw', abschlepp: 'lkw', kranken: 'auto', polizei: 'auto' }[v.typ] || (v.z.form === 0 ? 'klein' : 'auto');
        AF.ton.spiel('hupe', { art: art, doppelt: v.typ === 'auto' && v.z.form === 1 });
        if (v.typ === 'auto') { v.z.scheinwerfer = true; nach(s, 0.6, function () { v.z.scheinwerfer = false; }); }
        if (v.typ === 'traktor') { s.fx.spritz('rauch', v.x + 30, v.y - 75, 4, { vy: -40, streu: 20 }); }
        if (v.typ === 'bus') { AF.ton.spiel('lachen'); }
        if (v.sonder) { s.fx.spritz('stern', v.x, v.y - 60, 6, { streu: 200 }); }
        else { s.fx.spritz('stern', v.x, v.y - 50, 4, { streu: 160, r: 0.7 }); }
    }

    // =====================================================================================================
    // Hotspots ("Dinge")
    // =====================================================================================================
    function ding(s, id, ebene, b, def) {
        var d = { id: id, ebene: ebene, b: b, t0: -100, n: 0 };
        for (var k in def) { if (Object.prototype.hasOwnProperty.call(def, k)) { d[k] = def[k]; } }
        s.dinge.push(d); s.ding[id] = d;
        return d;
    }
    function boxVon(s, d) { return d.bf ? d.bf(s, d) : d.b; }
    function lauf(s, d) { return s.t - d.t0; }

    function garage(s, g) {
        g.offen = 0; g.daheim = true; g.phase = null; g.auf = false;
        ding(s, g.id, 'hinten', g.b ? [g.tx - g.b / 2, g.oben, g.b, g.h] : [g.tx - 86, g.y0 - 80, 172, 82], {
            g: g,
            tipp: function (s, d) {
                var g2 = d.g;
                if (!g2.daheim || g2.phase) {
                    if (g2.typ === 'feuerwehr' || g2.typ === 'leiter') { AF.ton.spiel('glocke', { n: 5 }); } else { AF.ton.spiel('ding'); }
                    return;
                }
                g2.phase = 'tor'; g2.tt = 0; g2.blink = true;
                if (g2.b) { AF.ton.spiel('tor'); }
                if (g2.typ === 'feuerwehr' || g2.typ === 'leiter') { AF.ton.spiel('glocke', { n: 12 }); s.ding.glocke.t0 = s.t; }
                if (g2.typ === 'abschlepp') { AF.ton.spiel('motorstart'); }
                sag(s, g2.satz, true);
            },
            schritt: function (s, dt, d) {
                var g2 = d.g;
                if (g2.phase === 'tor') {
                    g2.tt += dt;
                    if (g2.b) { g2.offen = Math.min(1, g2.offen + dt / 0.9); }
                    if ((g2.b && g2.offen >= 1) || (!g2.b && g2.tt > 0.9)) { losfahren(s, g2); }
                } else if (g2.b) {
                    var ziel = g2.auf ? 1 : 0;
                    g2.offen = ziel > g2.offen ? Math.min(1, g2.offen + dt / 0.9) : Math.max(0, g2.offen - dt / 1.1);
                }
            },
            male: function (s, c, d) {
                var g2 = d.g;
                if (g2.daheim) { FZ.male(c, g2.typ, g2.tx, g2.y0, GS, { licht: g2.blink ? s.t : null, fahrer: true }); }
                if (g2.b) {
                    var hh = g2.h * (1 - g2.offen);
                    if (hh > 3) {
                        M.box(c, g2.tx - g2.b / 2 + 5, g2.oben + 3, g2.b - 10, hh - 3, 4, '#e9ecef', 4);
                        c.strokeStyle = '#b8c0c8'; c.lineWidth = 3;
                        for (var y = g2.oben + 16; y < g2.oben + hh - 4; y += 15) { c.beginPath(); c.moveTo(g2.tx - g2.b / 2 + 10, y); c.lineTo(g2.tx + g2.b / 2 - 10, y); c.stroke(); }
                        M.box(c, g2.tx - 14, g2.oben + hh - 14, 28, 7, 3, '#8d99ae', 0);
                    }
                }
            }
        });
    }
    function losfahren(s, g) {
        g.phase = 'weg'; g.daheim = false; g.auf = true;
        var v = neuesFz(g.typ, g.tx, 'nah', 520, { licht: s.t });
        v.y = g.y0; v.s = GS; v.sonder = true; v.g = g; v.phase = 'raus'; v.t = 0;
        if (g.sirene) { v.ton = AF.ton.schleife('sirene', { art: g.sirene, laut: naehe(s, g.tx) }); }
        else { AF.ton.spiel('hupe', { art: 'lkw' }); }
        s.fz.push(v);
    }

    function heli(s, id, px, py, art) {
        ding(s, id, 'luft', null, {
            px: px, py: py, art: art, phase: null, t: 0, r: 0.35, rv: 0, x: px, y: py, dir: 1, kipp: 0,
            bf: function (s, d) { return [d.x - 80, d.y - 70, 160, 74]; },
            tipp: function (s, d) {
                if (d.phase) { AF.ton.spiel('hupe', { art: 'klein' }); s.fx.spritz('stern', d.x, d.y - 40, 5, { streu: 180 }); return; }
                d.phase = 'flug'; d.t = 0;
                d.ton = AF.ton.schleife('hubschrauber', { laut: 0.3 });
                sag(s, 'Der Hubschrauber fliegt!', true);
            },
            schritt: function (s, dt, d) {
                if (!d.phase) { d.rv = AF.hin(d.rv, 0, dt, 1.2); d.r += d.rv * dt; d.x = d.px; d.y = d.py; return; }
                d.t += dt;
                var t = d.t, spin = t < 1.4 ? t / 1.4 : (t < 11.4 ? 1 : Math.max(0, 1 - (t - 11.4) / 1.8));
                d.rv = 24 * spin; d.r += d.rv * dt;
                var hoehe = 0, wx = 0, k = AF.klemm((t - 1.4) / 10, 0, 1);
                if (t >= 1.4 && t < 11.4) {
                    hoehe = 240 * sanft(Math.min(1, k / 0.15)) * sanft(Math.min(1, (1 - k) / 0.15));
                    wx = 640 * Math.sin(TAU * k);
                    d.dir = Math.cos(TAU * k) >= 0 ? 1 : -1;
                    d.kipp = 0.14 * Math.abs(Math.cos(TAU * k)) * (hoehe / 240);
                } else { d.kipp = AF.hin(d.kipp, 0, dt, 4); }
                d.x = d.px + wx;
                d.y = d.py - hoehe - 40 * Math.sin(2 * TAU * k) * (hoehe / 240);
                if (d.ton) { d.ton.setze('tempo', spin); d.ton.setze('laut', (0.25 + 0.75 * naehe(s, d.x)) * Math.max(0.15, spin)); }
                if (t > 13.2) { d.phase = null; if (d.ton) { d.ton.stop(0.5); } d.ton = null; d.dir = 1; }
            },
            male: function (s, c, d) {
                c.save(); c.translate(d.x, d.y); c.rotate(d.kipp * d.dir);
                FZ.male(c, 'hubschrauber', 0, 0, 0.34, { rotor: d.r, art: d.art, richtung: d.dir, licht: d.phase ? s.t : null });
                c.restore();
            }
        });
    }

    var BAGGER_KF = [
        [0, 1, 0.7, 1.9, 0.6, 0], [0.6, -1, 0.7, 1.9, 0.6, 0], [1.5, -1, 0.12, 2.35, -0.3, 0], [2.1, -1, 0.12, 2.35, 1.8, 1],
        [2.8, -1, 1.0, 1.6, 1.8, 1], [3.4, 1, 1.0, 1.6, 1.8, 1], [4.1, 1, 0.55, 1.25, 1.8, 1], [4.6, 1, 0.55, 1.25, -0.6, 0], [5.6, 1, 0.7, 1.9, 0.6, 0]
    ];
    function baggerPose(t) {
        var a = BAGGER_KF[0], b = BAGGER_KF[0], i;
        if (t < 0 || t >= BAGGER_KF[BAGGER_KF.length - 1][0]) { a = BAGGER_KF[0]; return { sx: a[1], arm1: a[2], arm2: a[3], loeffel: a[4], ladung: a[5] }; }
        for (i = 0; i < BAGGER_KF.length - 1; i++) { if (t >= BAGGER_KF[i][0] && t < BAGGER_KF[i + 1][0]) { a = BAGGER_KF[i]; b = BAGGER_KF[i + 1]; break; } }
        var k = sanft((t - a[0]) / (b[0] - a[0]));
        return { sx: AF.misch(a[1], b[1], k), arm1: AF.misch(a[2], b[2], k), arm2: AF.misch(a[3], b[3], k), loeffel: AF.misch(a[4], b[4], k), ladung: AF.misch(a[5], b[5], k) };
    }
    var KRAN_RUHE = 3900, KRAN_PICK = 3812, KRAN_BAU = 3940, HAKEN_OBEN = 262;
    function kranPos(s) {
        var k = s.bau.kran, t = k.t, top = GY - 14 - s.bau.etagen * 60;
        if (t < 0) { return { x: KRAN_RUHE, y: HAKEN_OBEN, traegt: false }; }
        var x = AF.misch(KRAN_RUHE, KRAN_PICK, sanft(seg(t, 0, 1)));
        var y = AF.misch(HAKEN_OBEN, 600, sanft(seg(t, 1, 2))), tr = false;
        if (t >= 2.3) { tr = true; y = AF.misch(600, 300, sanft(seg(t, 2.3, 3.3))); }
        if (t >= 3.3) { x = AF.misch(KRAN_PICK, KRAN_BAU, sanft(seg(t, 3.3, 4.4))); }
        if (t >= 4.4) { y = AF.misch(300, (k.relY || top - 34), sanft(seg(t, 4.4, 5.4))); }
        if (t >= 5.5) { tr = false; y = AF.misch(k.relY, HAKEN_OBEN, sanft(seg(t, 5.5, 6.5))); x = AF.misch(KRAN_BAU, KRAN_RUHE, sanft(seg(t, 6.5, 7.5))); }
        return { x: x, y: y, traegt: tr };
    }

    function baueDinge(s) {
        s.dinge = []; s.ding = {};

        // ---------------- sky (screen coordinates) ----------------
        var WOLKEN = [[200, 95, 0.75], [720, 165, 0.55], [1180, 82, 0.65], [1650, 150, 0.5]];
        WOLKEN.forEach(function (w, i) {
            ding(s, 'wolke' + (i + 1), 'himmel', null, {
                basis: w[0], wy: w[1], k: w[2], regen: -100,
                pos: function (s, d) { return mod(d.basis + s.t * 7 - s.kx * 0.2, s.w + 520) - 260; },
                bf: function (s, d) { var x = d.pos(s, d); return [x - 90 * d.k, d.wy - 62 * d.k, 190 * d.k, 104 * d.k]; },
                tipp: function (s, d) {
                    if (s.t - d.regen < 4.5) { AF.ton.spiel('plopp'); return; }
                    d.regen = s.t; s.regenBis = Math.max(s.regenBis, s.t + 4.5);
                    if (!s.regenTon) { s.regenTon = AF.ton.schleife('regen', { laut: 1 }); }
                    AF.ton.spiel('whoosh');
                    sag(s, 'Es regnet!', true);
                },
                male: function (s, c, d) {
                    var x = d.pos(s, d), regnet = s.t - d.regen < 4.5;
                    var farbe = regnet ? '#8d99ae' : M.mischFarbe('#ffffff', '#6c7aa6', s.nacht * 0.8);
                    var bob = regnet ? Math.sin(s.t * 14) * 2 : 0;
                    M.wolke(c, x, d.wy + bob, d.k, s.nacht > 0.5 ? 0.85 : 0.95, farbe);
                    if (regnet) {
                        c.fillStyle = '#4cc9f0';
                        for (var j = 0; j < 14; j++) {
                            var rx = x - 70 * d.k + mod(j * 37, 160 * d.k), ry = d.wy + 30 + mod(s.t * 700 + j * 97, 760);
                            c.fillRect(rx, ry, 3, 16);
                        }
                    }
                }
            });
        });
        ding(s, 'ballon', 'himmel', null, {
            hoch: 0, vy: 0, flamme: -100,
            pos: function (s, d) { return { x: mod(900 + s.t * 11 - s.kx * 0.35, s.w + 700) - 350, y: 250 + Math.sin(s.t * 0.6) * 16 + d.hoch }; },
            bf: function (s, d) { var p = d.pos(s, d); return [p.x - 75, p.y - 95, 150, 210]; },
            tipp: function (s, d) {
                d.flamme = s.t; d.vy = -150;
                AF.ton.spiel('zisch'); AF.ton.spiel('spray');
            },
            schritt: function (s, dt, d) {
                d.vy += 60 * dt; d.hoch += d.vy * dt;
                if (d.hoch > 0) { d.hoch = 0; d.vy = 0; }
                if (d.hoch < -150) { d.hoch = -150; d.vy = Math.max(0, d.vy); }
            },
            male: function (s, c, d) { var p = d.pos(s, d); ballonMalen(c, p.x, p.y, s.t, s.t - d.flamme < 1.4); }
        });
        ding(s, 'flugzeug', 'himmel', null, {
            start: 8, loop: -100,
            pos: function (s, d) {
                var u = s.t - d.start, x = s.w + 120 - u * 230, y = 118, w = 0;
                var l = s.t - d.loop;
                if (l >= 0 && l < 1.8) {
                    var a = l / 1.8 * TAU;
                    var lx = d.loopX - Math.sin(a) * 90, ly = d.loopY - (1 - Math.cos(a)) * 90;
                    return { x: lx, y: ly, w: -a, sicht: true };
                }
                return { x: x - (d.versatz || 0), y: y, w: w, sicht: x - (d.versatz || 0) > -150 && u >= 0 };
            },
            bf: function (s, d) { var p = d.pos(s, d); return p.sicht ? [p.x - 80, p.y - 40, 160, 70] : [-9999, -9999, 1, 1]; },
            tipp: function (s, d) {
                var p = d.pos(s, d);
                if (s.t - d.loop < 1.8) { return; }
                d.loopX = p.x; d.loopY = p.y; d.loop = s.t;
                // after the loop the plane continues from where it was
                d.versatz = (d.versatz || 0) - 1.8 * 230;
                AF.ton.spiel('whoosh'); AF.ton.spiel('stern');
            },
            schritt: function (s, dt, d) {
                var p = d.pos(s, d);
                if (!p.sicht && s.t - d.start > 3 && s.t - d.loop > 2) { d.start = s.t + AF.zz(18, 30); d.versatz = 0; }
            },
            male: function (s, c, d) { var p = d.pos(s, d); if (p.sicht) { flugzeugMalen(c, p.x, p.y, p.w, s.t); } }
        });
        ding(s, 'sonne', 'himmel', null, {
            bf: function (s) { return [s.w - 255, 18, 200, 190]; },
            tipp: function (s) { tagNacht(s); }
        });

        // ---------------- farm ----------------
        ding(s, 'windrad', 'hinten', [22, 222, 120, 418], {
            a: 0, v: 0.6,
            tipp: function (s, d) { d.v = 7; schleifeFuer(s, 'wind', { laut: 1 }, 3); s.fx.spritz('blatt', 80, 330, 6, { streu: 200 }); },
            schritt: function (s, dt, d) { d.a += d.v * dt; d.v = AF.hin(d.v, 0.6, dt, 0.5); },
            male: function (s, c, d) {
                for (var i = 0; i < 3; i++) {
                    var a = d.a + i * TAU / 3;
                    c.save(); c.translate(80, 330); c.rotate(a);
                    M.ellipse(c, 0, -54, 9, 52, '#ffffff', 4);
                    c.restore();
                }
                M.box(c, 66, 320, 30, 18, 6, '#e9ecef', 4);
                M.kreis(c, 80, 330, 9, '#ced4da', 4);
            }
        });
        ding(s, 'scheune', 'hinten', [130, 386, 190, 254], {
            tipp: function (s, d) { if (lauf(s, d) < 2.8) { AF.ton.spiel('miau'); return; } d.t0 = s.t; AF.ton.spiel('tuer'); nach(s, 0.5, function () { AF.ton.spiel('miau'); }); },
            male: function (s, c, d) {
                var t = lauf(s, d), o = t < 0.3 ? t / 0.3 : (t < 2.3 ? 1 : Math.max(0, 1 - (t - 2.3) / 0.35));
                if (t > 0.25 && t < 2.4) {
                    var hop = Math.abs(Math.sin((t - 0.25) * 5)) * 10;
                    M.katze(c, 225 + Math.min(1, (t - 0.25) * 3) * 40 - Math.max(0, t - 1.9) * 80, GY - hop, 0.55, { t: s.t, mundAuf: t > 0.5 && t < 1.1 });
                }
                [[175, 1], [275, -1]].forEach(function (f) {
                    var w = 50 * (1 - o * 0.85);
                    var x = f[1] > 0 ? f[0] : f[0] - w;
                    M.box(c, x, 530, w, 110, 3, '#a93226', 4);
                    if (w > 12) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 4, 536); c.lineTo(x + w - 4, 634); c.moveTo(x + w - 4, 536); c.lineTo(x + 4, 634); c.stroke(); }
                });
            }
        });
        ding(s, 'kuh', 'hinten', [322, 548, 112, 96], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('muh'); s.fx.spritz('herz', 425, 560, 4, { streu: 60, vy: -40 }); },
            male: function (s, c, d) { kuh(c, 375, 644, 0.95, s.t, lauf(s, d) < 1.3); }
        });
        ding(s, 'kueken', 'hinten', [424, 604, 100, 44], {
            k: [{ x: 440, d: 1 }, { x: 462, d: -1 }, { x: 485, d: 1 }, { x: 505, d: -1 }],
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('piep'); nach(s, 0.5, function () { AF.ton.spiel('piep'); }); },
            schritt: function (s, dt, d) {
                var aktiv = lauf(s, d) < 2.6;
                d.k.forEach(function (k, i) {
                    var tempo = aktiv ? 90 : 6;
                    k.x += k.d * tempo * dt;
                    if (k.x < 428) { k.d = 1; } if (k.x > 520) { k.d = -1; }
                    if (aktiv && Math.random() < dt * 1.5) { k.d = -k.d; }
                    if (!aktiv && Math.random() < dt * 0.3) { k.d = -k.d; }
                });
            },
            male: function (s, c, d) {
                var aktiv = lauf(s, d) < 2.6;
                d.k.forEach(function (k, i) { M.ente(c, k.x, 646, 0.36, { farbe: '#ffe066', blick: k.d, geht: aktiv, t: s.t + i }); });
            }
        });
        ding(s, 'hahn', 'hinten', [490, 520, 70, 80], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('kikeriki'); },
            male: function (s, c, d) { hahn(c, 525, 598, 0.95, s.t, lauf(s, d) < 1.1); }
        });
        ding(s, 'traktor', 'hinten', null, {
            x: 590, dir: 1, rad: 0,
            bf: function (s, d) { return [d.x - 50, 560, 100, 82]; },
            tipp: function (s, d) {
                if (lauf(s, d) < 6) { AF.ton.spiel('hupe', { art: 'bagger' }); return; }
                d.t0 = s.t; AF.ton.spiel('motorstart');
                var m = AF.ton.schleife('motor', { art: 'traktor', gas: 0.6 });
                nach(s, 6, function () { m.stop(0.5); });
            },
            schritt: function (s, dt, d) {
                var t = lauf(s, d);
                if (t < 6 && t > 0.5) {
                    var u = (t - 0.5) * 1.15, nx = 585 + 58 * Math.sin(u);
                    d.dir = Math.cos(u) >= 0 ? 1 : -1;
                    d.rad += Math.abs(nx - d.x) / 12; d.x = nx;
                    if (Math.random() < dt * 8) { s.fx.spritz('staub', d.x - d.dir * 40, 636, 1, { streu: 20, vy: -20 }); }
                } else { d.x = AF.hin(d.x, 585, dt, 2); d.dir = 1; }
            },
            male: function (s, c, d) { FZ.male(c, 'traktor', d.x, GY, 0.3, { rad: d.rad, richtung: d.dir, federn: lauf(s, d) < 6 ? Math.sin(s.t * 20) * 1.5 : 0, licht: lauf(s, d) < 6 ? s.t : null }); }
        });

        // ---------------- fire station ----------------
        garage(s, { id: 'tor1', typ: 'feuerwehr', tx: 800, oben: 480, b: 200, h: 160, y0: GY, sirene: 'feuerwehr', satz: 'Tatütata, die Feuerwehr kommt!' });
        garage(s, { id: 'tor2', typ: 'leiter', tx: 1040, oben: 480, b: 200, h: 160, y0: GY, sirene: 'feuerwehr', satz: 'Die Drehleiter fährt los!' });
        ding(s, 'glocke', 'hinten', [880, 412, 80, 62], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('glocke', { n: 14 }); },
            male: function (s, c, d) {
                var t = lauf(s, d), sw = t < 1.4 ? Math.sin(t * 30) * 0.5 * (1 - t / 1.4) : 0;
                M.box(c, 902, 414, 36, 8, 3, '#6c757d', 3);
                c.save(); c.translate(920, 420); c.rotate(sw);
                c.beginPath(); c.moveTo(-16, 36); c.quadraticCurveTo(-18, 4, 0, 4); c.quadraticCurveTo(18, 4, 16, 36); c.closePath(); M.fuell(c, '#ffd23f', 4);
                M.kreis(c, 0, 40, 5, '#b08968', 3);
                c.restore();
            }
        });
        ding(s, 'turm', 'hinten', [1160, 165, 100, 285], { nachLicht: true,
            tipp: function (s, d) {
                if (lauf(s, d) < 2.6) { return; }
                d.t0 = s.t; schleifeFuer(s, 'wasser', { laut: 0.8 }, 2.6);
            },
            schritt: function (s, dt, d) {
                if (lauf(s, d) < 2.6 && lauf(s, d) > 0.3) { s.fx.spritz('wasser', 1236, 330, 5, { vx: 380, vy: -300, streu: 50, farbe: '#2f80ed' }); }
            },
            male: function (s, c, d) {
                // flag waves on the roof; faster while the hose sprays
                var schnell = lauf(s, d) < 2.6 ? 3 : 1;
                M.linie(c, 1210, 205, 1210, 158, '#6c757d', 4);
                c.beginPath(); c.moveTo(1212, 160);
                for (var i = 0; i <= 6; i++) { c.lineTo(1212 + i * 8, 160 + Math.sin(s.t * 6 * schnell + i) * 3); }
                for (i = 6; i >= 0; i--) { c.lineTo(1212 + i * 8, 184 + Math.sin(s.t * 6 * schnell + i) * 3); }
                c.closePath(); M.fuell(c, '#ffd23f', 3);
                if (lauf(s, d) < 2.6) {
                    c.save(); M.rr(c, 1185, 290, 50, 46, 5); c.clip();
                    M.person(c, 1210, 360, 0.42, 'feuerwehr', { arme: 'vorne', t: s.t });
                    c.restore();
                }
            }
        });
        ding(s, 'stange', 'hinten', [1172, 456, 76, 184], {
            tipp: function (s, d) {
                if (lauf(s, d) < 3) { AF.ton.spiel('boing'); return; }
                d.t0 = s.t; AF.ton.spiel('whoosh'); nach(s, 0.85, function () { AF.ton.spiel('boing'); });
            },
            male: function (s, c, d) {
                var t = lauf(s, d);
                if (t > 3) { return; }
                c.save(); M.rr(c, 1178, 458, 64, 182, 8); c.clip();
                var y = 480 + 158 * AF.ease.rein(seg(t, 0, 0.85));
                M.person(c, 1210, y, 0.5, 'feuerwehr', { arme: t < 0.85 ? 'hoch' : null, winken: t > 1 ? 1 : 0, t: s.t });
                c.restore();
            }
        });

        // ---------------- houses ----------------
        ding(s, 'haus1', 'hinten', [1300, 300, 220, 200], { nachLicht: true,
            tipp: function (s, d) { d.t0 = s.t; s.licht.h1 = !s.licht.h1; AF.ton.spiel('klick'); AF.ton.spiel('lachen'); },
            male: function (s, c, d) {
                if (lauf(s, d) < 3.2) {
                    c.save(); M.rr(c, 1388, 410, 44, 54, 5); c.clip();
                    M.person(c, 1410, 474 + Math.max(0, 1 - lauf(s, d) * 4) * 40, 0.42, 'kind', { winken: 1, t: s.t });
                    c.restore();
                }
            }
        });
        tuer(s, 'tuer1', 1388, 'kind');
        ding(s, 'hundehuette', 'hinten', [1530, 556, 96, 84], {
            tipp: function (s, d) { if (lauf(s, d) > 3) { d.t0 = s.t; } AF.ton.spiel('wuff'); d.bell = s.t; },
            male: function (s, c, d) {
                var t = lauf(s, d);
                if (t < 3) {
                    var x = 1575 + Math.sin(Math.min(1, t / 3) * Math.PI) * 70, hop = Math.abs(Math.sin(t * 7)) * 12;
                    M.hund(c, x, GY + 4 - hop, 0.5, { t: s.t, mundAuf: s.t - (d.bell || -9) < 0.4, blick: t < 1.5 ? 1 : -1 });
                } else {
                    c.save(); c.beginPath(); c.arc(1575, 640, 18, Math.PI, TAU); c.closePath(); c.clip();
                    M.hund(c, 1568, 646, 0.42, { t: s.t }); c.restore();
                }
            }
        });
        ding(s, 'apfelbaum', 'hinten', [1600, 410, 160, 230], {
            aepfel: [], voegel: [],
            tipp: function (s, d) {
                AF.ton.spiel('knacks');
                for (var i = 0; i < 3; i++) { d.aepfel.push({ x: 1640 + Math.random() * 80, y: 480 + Math.random() * 50, vy: 0, vx: AF.zz(-20, 20), boden: 0, t: 0 }); }
                d.voegel.push({ x: 1680, y: 470, vx: AF.zz(-160, 160) || 80, vy: -140, t: 0 });
                s.fx.spritz('blatt', 1680, 480, 6, { streu: 120 });
                AF.ton.spiel('piep');
            },
            schritt: function (s, dt, d) {
                d.aepfel.forEach(function (a) {
                    a.t += dt; a.vy += 1000 * dt; a.y += a.vy * dt; a.x += a.vx * dt;
                    if (a.y > 650) { a.y = 650; if (a.vy > 120) { AF.ton.spiel('plopp', { f: 300 + Math.random() * 200 }); } a.vy = -a.vy * 0.35; a.vx *= 0.6; }
                });
                d.aepfel = d.aepfel.filter(function (a) { return a.t < 4; });
                d.voegel.forEach(function (v) { v.t += dt; v.x += v.vx * dt; v.y += v.vy * dt; });
                d.voegel = d.voegel.filter(function (v) { return v.t < 5; });
            },
            male: function (s, c, d) {
                d.aepfel.forEach(function (a) { c.globalAlpha = a.t > 3.4 ? (4 - a.t) / 0.6 : 1; M.kreis(c, a.x, a.y - 9, 9, '#e63946', 3); c.globalAlpha = 1; });
                d.voegel.forEach(function (v) { M.vogel(c, v.x, v.y, 0.8, { fliegt: true, t: s.t, blick: v.vx > 0 ? 1 : -1 }); });
            }
        });
        ding(s, 'haus2', 'hinten', [1740, 340, 170, 150], { nachLicht: true,
            tipp: function (s, d) { d.t0 = s.t; s.licht.h2 = !s.licht.h2; AF.ton.spiel('miau'); },
            male: function (s, c, d) {
                if (lauf(s, d) < 3.4) { c.save(); M.rr(c, 1845, 446, 44, 58, 5); c.clip(); M.katze(c, 1867, 504, 0.42, { t: s.t, mundAuf: lauf(s, d) < 0.6 }); c.restore(); }
            }
        });
        tuer(s, 'tuer2', 1840, 'oma');
        ding(s, 'tonnen', 'hinten', [1918, 620, 82, 74], {
            tipp: function (s, d) {
                d.t0 = s.t; AF.ton.spiel('klong');
                s.tonnenVoll = true;
                s.fz.forEach(function (v) { if (v.typ === 'muell') { v.boost = true; v.halteAus = 0; } });
                sag(s, 'Das Müllauto kommt!');
            },
            male: function (s, c, d) {
                if (s.tonnenWeg) { return; }
                var t = lauf(s, d), dk = t < 0.8 ? Math.sin(t * Math.PI / 0.8) * 0.9 : 0;
                tonne(c, 1940, 692, '#2a9d8f', dk);
                tonne(c, 1976, 692, '#1d4ed8', dk * 0.7);
                if (s.tonnenVoll) { c.strokeStyle = 'rgba(80,120,40,.5)'; c.lineWidth = 3; for (var i = 0; i < 2; i++) { c.beginPath(); c.moveTo(1952 + i * 14, 630); c.quadraticCurveTo(1946 + i * 14 + Math.sin(s.t * 3 + i) * 6, 616, 1954 + i * 14, 600); c.stroke(); } }
            }
        });

        // ---------------- police ----------------
        garage(s, { id: 'polizeitor', typ: 'polizei', tx: 2310, oben: 490, b: 180, h: 150, y0: GY, sirene: 'polizei', satz: 'Die Polizei fährt los!' });
        ding(s, 'polizeilampe', 'hinten', [2050, 470, 62, 80], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('ding'); },
            male: function (s, c, d) {
                var an = !s.ding.polizeitor.g.daheim || lauf(s, d) < 3;
                var blink = an && Math.sin(s.t * 12) > 0;
                M.box(c, 2068, 512, 24, 18, 6, blink ? '#7fb0ff' : '#3a6fd8', 3);
                s.polizeiLicht = blink;
            }
        });
        ding(s, 'polizeihund', 'hinten', [2110, 578, 80, 64], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('wuff'); },
            male: function (s, c, d) { var t = lauf(s, d), hop = t < 0.8 ? Math.sin(t / 0.8 * Math.PI) * 22 : 0; M.hund(c, 2140, GY + 2 - hop, 0.46, { t: s.t * (t < 2 ? 2 : 1), mundAuf: t < 0.5, farbe: '#5c4033', halsband: '#1d4ed8' }); }
        });
        heli(s, 'heli1', 2160, 398, 'polizei');
        ding(s, 'polizist', 'hinten', [2420, 594, 66, 102], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('pfiff', { lang: true }); },
            male: function (s, c, d) { var t = lauf(s, d); M.person(c, 2450, 696, 0.62, 'polizei', { arme: t < 1.4 ? 'hoch' : null, winken: 0, t: s.t }); }
        });
        ding(s, 'ampel', 'hinten', [2558, 520, 64, 180], {
            tipp: function (s, d) {
                AF.ton.spiel('tack');
                if (s.ampel.z === 'gruen') { s.ampel.z = 'gelb'; s.ampel.t = 0; sag(s, 'Rot! Die Autos halten an.'); }
                else if (s.ampel.z === 'rot') { s.ampel.t = Math.max(s.ampel.t, 5); }
            },
            male: function (s, c, d) { M.ampel(c, 2590, 700, 0.66, s.ampel.z); }
        });

        // ---------------- park ----------------
        ding(s, 'parkbaum', 'hinten', [2580, 420, 160, 210], {
            voegel: [],
            tipp: function (s, d) {
                s.fx.spritz('blatt', 2660, 500, 10, { streu: 160 });
                for (var i = 0; i < 2; i++) { d.voegel.push({ x: 2660, y: 470 + i * 20, vx: i ? -150 : 170, vy: -120, t: 0, f: ['#4cc9f0', '#f15bb5'][i] }); }
                AF.ton.spiel('piep'); AF.ton.spiel('knacks');
            },
            schritt: function (s, dt, d) { d.voegel.forEach(function (v) { v.t += dt; v.x += v.vx * dt; v.y += v.vy * dt; }); d.voegel = d.voegel.filter(function (v) { return v.t < 5; }); },
            male: function (s, c, d) { d.voegel.forEach(function (v) { M.vogel(c, v.x, v.y, 0.8, { fliegt: true, t: s.t, blick: v.vx > 0 ? 1 : -1, farbe: v.f }); }); }
        });
        ding(s, 'maus', 'hinten', [2676, 604, 50, 38], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('plopp', { f: 1500 }); nach(s, 0.4, function () { AF.ton.spiel('tipp'); }); },
            male: function (s, c, d) {
                var t = lauf(s, d);
                if (t > 2.6) { return; }
                var raus = t < 0.3 ? t / 0.3 : (t < 2.2 ? 1 : 1 - (t - 2.2) / 0.4);
                maus(c, 2698 + raus * 26, 640, 0.9, 1);
            }
        });
        ding(s, 'busch', 'hinten', [2702, 594, 116, 48], {
            tipp: function (s, d) { if (lauf(s, d) < 3.4) { return; } d.t0 = s.t; AF.ton.spiel('plopp'); AF.ton.spiel('knacks'); },
            male: function (s, c, d) {
                var t = lauf(s, d);
                if (t < 3.4) { var x = 2770 + Math.sin(Math.min(1, t / 3.4) * Math.PI) * 80; M.igel(c, x, 644 + Math.abs(Math.sin(t * 9)) * -2, 0.5); }
                if (t < 0.4) { M.busch(c, 2760 + Math.sin(t * 50) * 3, 642, 1.0); }
            }
        });
        ding(s, 'teich', 'hinten', [2764, 590, 252, 52], {
            enten: [{ x: 2810, d: 1 }, { x: 2880, d: -1 }, { x: 2950, d: 1 }],
            tipp: function (s, d) {
                d.t0 = s.t; AF.ton.spiel('quak');
                var e = AF.wahl(d.enten); e.tauch = s.t;
                nach(s, 0.3, function () { AF.ton.spiel('platsch'); s.fx.spritz('wasser', e.x, 620, 10, { vy: -220, streu: 90 }); });
            },
            schritt: function (s, dt, d) {
                var schnell = lauf(s, d) < 2.5 ? 4 : 1;
                d.enten.forEach(function (e) { e.x += e.d * 14 * schnell * dt; if (e.x < 2790) { e.d = 1; } if (e.x > 2990) { e.d = -1; } });
            },
            male: function (s, c, d) {
                d.enten.forEach(function (e, i) {
                    var tauch = s.t - (e.tauch || -9), dip = tauch < 1 ? Math.sin(tauch * Math.PI) : 0;
                    c.save(); c.beginPath(); c.rect(e.x - 40, 560, 80, 66); c.clip();
                    c.translate(e.x, 628); c.rotate(dip * 1.1 * e.d);
                    M.ente(c, 0, 18 * dip, 0.5, { schwimmt: true, blick: e.d, farbe: i === 1 ? '#ffffff' : '#ffd23f' });
                    c.restore();
                });
            }
        });
        ding(s, 'eiswagen', 'hinten', [2864, 594, 140, 100], {
            tipp: function (s, d) {
                if (lauf(s, d) < 4) { AF.ton.spiel('ding', { f: 1600 }); return; }
                d.t0 = s.t; AF.ton.spiel('eis');
                nach(s, 2.2, function () { AF.ton.spiel('lachen'); s.fx.spritz('herz', 2872, 610, 5, { streu: 60, vy: -60 }); sag(s, 'Mmh, lecker Eis!'); });
            },
            male: function (s, c, d) {
                var t = lauf(s, d), aktiv = t < 4.4;
                FZ.male(c, 'auto', 2940, 694, GS, { form: 2, farbe: '#ff8fab', fahrer: false });
                c.save(); c.translate(2934, 694 - 176 * GS - 4 + (aktiv ? -Math.abs(Math.sin(t * 6)) * 6 : 0)); c.rotate(aktiv ? Math.sin(t * 8) * 0.2 : 0);
                eisTuete(c, 0, 0, 1.3); c.restore();
                M.person(c, 3004, 694, 0.46, 'koch', { winken: aktiv ? 1 : 0, t: s.t, blick: -1 });
                if (aktiv) {
                    var k = sanft(seg(t, 0.2, 1.8)), x = AF.misch(2810, 2872, k);
                    M.person(c, x, 694, 0.45, 'kind2', { geht: k < 1 && k > 0, t: s.t, winken: t > 2.2 ? 1 : 0 });
                    if (t > 2.1) { eisTuete(c, x + 17, 694 - 52, 0.8); }
                }
            }
        });
        ding(s, 'brunnen', 'hinten', [2984, 540, 112, 100], {
            tipp: function (s, d) { if (lauf(s, d) > 3.5) { d.t0 = s.t; schleifeFuer(s, 'wasser', { laut: 0.7 }, 3.5); } else { AF.ton.spiel('spritzer'); } },
            schritt: function (s, dt, d) {
                var gross = lauf(s, d) < 3.5;
                if (gross || Math.random() < dt * 10) {
                    s.fx.spritz('wasser', 3040, 578, gross ? 4 : 1, { vy: gross ? -520 : -260, streu: gross ? 70 : 26, g: 900, farbe: '#2f80ed' });
                    if (gross) { s.fx.spritz('wasser', 3000, 612, 1, { vx: -60, vy: -300, streu: 30, farbe: '#2f80ed' }); s.fx.spritz('wasser', 3080, 612, 1, { vx: 60, vy: -300, streu: 30, farbe: '#2f80ed' }); }
                }
            }
        });
        ding(s, 'bank', 'hinten', [3096, 540, 100, 100], {
            voegel: [],
            tipp: function (s, d) {
                if (lauf(s, d) < 4.5) { AF.ton.spiel('piep'); return; }
                d.t0 = s.t; AF.ton.spiel('lachen');
                s.fx.spritz('erde', 3180, 585, 10, { vx: 100, vy: -120, streu: 60, r: 0.4 });
                d.voegel = [0, 1, 2].map(function (i) { return { ziel: 3200 + i * 26, x: 2900 - i * 80, y: 300 - i * 40, ph: i }; });
                nach(s, 0.8, function () { AF.ton.spiel('piep'); });
                nach(s, 3.6, function () { AF.ton.spiel('piep'); });
            },
            male: function (s, c, d) {
                var t = lauf(s, d);
                sitzOma(c, 3134, 628, s.t, t < 0.7);
                M.box(c, 3098, 598, 94, 12, 3, '#a0673a', 3); M.box(c, 3104, 609, 82, 18, 3, '#8a5530', 3);
                if (t < 4.8) {
                    d.voegel.forEach(function (v) {
                        var an = sanft(seg(t, 0.3, 1.6)), weg = seg(t, 3.6, 4.8);
                        var x = AF.misch(v.x, v.ziel, an) + weg * 300, y = AF.misch(v.y, 638, an) - weg * 400;
                        var pick = an >= 1 && weg <= 0 ? Math.max(0, Math.sin(s.t * 9 + v.ph)) * 5 : 0;
                        M.vogel(c, x, y + pick - 8, 0.55, { fliegt: an < 1 || weg > 0, t: s.t, blick: weg > 0 ? 1 : 1 });
                    });
                }
            }
        });
        ding(s, 'luftballon', 'hinten', null, {
            fliegt: -100,
            bf: function (s, d) { var t = s.t - d.fliegt; if (t < 12) { return [3170, 480 - Math.max(0, t) * 70, 60, 80]; } return [3166, 480, 64, 90]; },
            tipp: function (s, d) {
                if (s.t - d.fliegt < 12) { AF.ton.spiel('pop'); return; }
                d.fliegt = s.t; AF.ton.spiel('whoosh'); AF.ton.spiel('lachen');
            },
            male: function (s, c, d) {
                var t = s.t - d.fliegt, x = 3200, y = 520, wachs = 1;
                if (t < 12) { y = 520 - t * 70 - t * t * 2; x = 3200 + Math.sin(t * 1.5) * 20 + t * 12; }
                else if (t < 13) { wachs = sanft(t - 12); }
                else { x = 3200 + Math.sin(s.t * 1.3) * 4; }
                if (t >= 12) { M.linie(c, 3190, 606, x, y + 32, M.LINIE, 2); }
                c.save(); c.translate(x, y); c.scale(wachs, wachs);
                M.ellipse(c, 0, 0, 22, 28, '#e63946', 4);
                M.poly(c, [-4, 28, 4, 28, 0, 34], '#e63946', 2);
                M.ellipse(c, -7, -9, 5, 8, 'rgba(255,255,255,.55)', 0);
                c.restore();
            }
        });
        ding(s, 'schaukel', 'hinten', [3226, 516, 90, 126], {
            amp: 0.25,
            tipp: function (s, d) { d.amp = 0.95; AF.ton.spiel('lachen'); AF.ton.spiel('whoosh'); },
            schritt: function (s, dt, d) { d.amp = AF.hin(d.amp, 0.25, dt, 0.35); },
            male: function (s, c, d) {
                var a = d.amp * Math.sin(s.t * 2.6);
                c.save(); c.translate(3270, 524); c.rotate(a);
                M.linie(c, -14, 0, -14, 86, M.LINIE, 3); M.linie(c, 14, 0, 14, 86, M.LINIE, 3);
                M.person(c, 0, 84, 0.42, 'kind', { arme: 'hoch', t: s.t });
                M.box(c, -20, 84, 40, 8, 3, '#a0673a', 3);
                c.restore();
            }
        });

        // ---------------- building site ----------------
        ding(s, 'erdhaufen', 'hinten', [3300, 520, 160, 120], {
            tipp: function (s, d) { AF.ton.spiel('steine'); s.fx.spritz('erde', 3400, 560, 8, { vx: 80, vy: -200, streu: 80 }); s.fx.spritz('staub', 3380, 600, 4, { streu: 40 }); }
        });
        ding(s, 'bagger', 'hinten', [3420, 470, 210, 175], {
            tipp: function (s, d) {
                var b = s.bau.bagger;
                if (b.t >= 0) { AF.ton.spiel('hupe', { art: 'bagger' }); return; }
                b.t = 0; b.e1 = false; b.e2 = false;
                b.ton = AF.ton.schleife('hydraulik', { laut: 0.9 });
                AF.ton.spiel('motorstart');
            },
            schritt: function (s, dt, d) {
                var b = s.bau.bagger;
                if (b.t < 0) { return; }
                b.t += dt;
                var p = baggerPose(b.t);
                if (b.ton) { var arbeit = b.t < 5.6 ? 0.5 + 0.4 * Math.abs(Math.sin(b.t * 3)) : 0; b.ton.setze('wert', arbeit); }
                var lp = FZ.punkt('bagger', 'loeffel', { arm1: p.arm1, arm2: p.arm2, loeffel: p.loeffel });
                var wx = 3510 + lp.x * GS * p.sx, wy = 646 + lp.y * GS;
                if (b.t > 1.9 && !b.e1) { b.e1 = true; AF.ton.spiel('erde'); s.fx.spritz('staub', wx, wy, 6, { streu: 60 }); }
                if (b.t > 4.25 && !b.e2) {
                    b.e2 = true; AF.ton.spiel('steine');
                    s.fx.spritz('erde', wx, wy + 10, 12, { vy: 60, streu: 40, dauer: 0.3 });
                    s.bau.kipperLadung = Math.min(1, s.bau.kipperLadung + 0.34);
                }
                if (Math.random() < dt * 2.5) { s.fx.spritz('rauch', 3510 - 88 * GS * (p.sx > 0 ? 1 : -1), 646 - 200 * GS, 1, { vy: -50, streu: 12, r: 0.4, dauer: 0.5 }); }
                if (b.t > 5.7) { b.t = -1; if (b.ton) { b.ton.stop(0.4); b.ton = null; } if (s.bau.kipperLadung > 0.99) { s.ding.kipper.tipp(s, s.ding.kipper); } }
            },
            male: function (s, c, d) {
                var p = baggerPose(s.bau.bagger.t);
                var sx = Math.abs(p.sx) < 0.05 ? (p.sx < 0 ? -0.05 : 0.05) : p.sx;
                c.save(); c.translate(3510, 646); c.scale(sx, 1);
                FZ.male(c, 'bagger', 0, 0, GS, { arm1: p.arm1, arm2: p.arm2, loeffel: p.loeffel, ladung: p.ladung, federn: s.bau.bagger.t >= 0 ? Math.sin(s.t * 24) * 1.2 : 0 });
                c.restore();
            }
        });
        ding(s, 'kipper', 'hinten', [3568, 612, 172, 84], {
            tipp: function (s, d) {
                var k = s.bau.kipp;
                if (k.t >= 0) { return; }
                if (s.bau.kipperLadung < 0.05) { AF.ton.spiel('hupe', { art: 'lkw' }); d.t0 = s.t; return; }
                k.t = 0; k.e = false; schleifeFuer(s, 'hydraulik', { laut: 0.8 }, 3).setze('wert', 0.7);
            },
            schritt: function (s, dt, d) {
                var k = s.bau.kipp;
                if (k.t < 0) { return; }
                k.t += dt;
                if (k.t > 1 && !k.e) { k.e = true; AF.ton.spiel('steine'); AF.ton.spiel('erde'); }
                if (k.t > 1 && k.t < 2) { s.bau.kipperLadung = Math.max(0, s.bau.kipperLadung - dt); s.fx.spritz('erde', 3574, 650, 2, { vx: -60, vy: 40, streu: 30 }); }
                if (k.t > 3) { k.t = -1; s.bau.kipperLadung = 0; }
            },
            male: function (s, c, d) {
                var k = s.bau.kipp, kipp = k.t < 0 ? 0 : (k.t < 1 ? sanft(k.t) : (k.t < 2 ? 1 : 1 - sanft(k.t - 2)));
                var hupf = lauf(s, d) < 0.4 ? Math.sin(lauf(s, d) * 25) * 2 : 0;
                FZ.male(c, 'kipper', 3650, 694, GS, { kipp: kipp, ladung: s.bau.kipperLadung, federn: hupf });
            }
        });
        ding(s, 'kran', 'hinten', [3700, 160, 130, 480], {
            tipp: function (s, d) {
                var k = s.bau.kran;
                if (k.t >= 0) { AF.ton.spiel('klick'); return; }
                if (s.bau.fertig) { s.bau.etagen = 1; s.bau.fertig = false; AF.ton.spiel('whoosh'); sag(s, 'Wir bauen ein neues Haus!', true); }
                k.t = 0; k.relY = null; k.los = false; k.fest = false;
                k.ton = AF.ton.schleife('hydraulik', { laut: 0.7 });
            },
            schritt: function (s, dt, d) {
                var k = s.bau.kran;
                if (k.t < 0) { return; }
                k.t += dt;
                if (k.ton) { k.ton.setze('wert', 0.45 + 0.2 * Math.sin(k.t * 4)); }
                if (k.t > 2.25 && !k.fest) { k.fest = true; AF.ton.spiel('schnapp'); }
                if (k.t >= 4.4 && k.relY == null) { k.relY = GY - 14 - s.bau.etagen * 60 - 34; }
                if (k.t > 5.45 && !k.los) {
                    k.los = true; AF.ton.spiel('klong');
                    if (s.bau.etagen < 5) { s.bau.etagen++; s.bau.neu = s.t; }
                    var oben = GY - 14 - s.bau.etagen * 60;
                    if (s.bau.etagen >= 5) {
                        s.bau.fertig = true;
                        AF.feier({ x: weltNachSchirm(s, KRAN_BAU), y: Math.max(150, oben - 60), gross: true, lob: false });
                        sag(s, 'Das Haus ist fertig!', true);
                    } else {
                        AF.feier({ x: weltNachSchirm(s, KRAN_BAU), y: oben, gross: false });
                        sag(s, 'Noch ein Stockwerk!');
                    }
                }
                if (k.t > 7.6) { k.t = -1; if (k.ton) { k.ton.stop(0.4); k.ton = null; } }
            },
            male: function (s, c, d) {
                var p = kranPos(s);
                // pallet waiting at the pick-up point
                if (!p.traegt && (s.bau.kran.t < 2.3 || s.bau.kran.t > 5.4)) { palette(c, KRAN_PICK, GY); }
                M.box(c, p.x - 14, 226, 28, 14, 3, '#495057', 3);
                M.linie(c, p.x - 4, 240, p.x - 4, p.y, '#343a40', 2); M.linie(c, p.x + 4, 240, p.x + 4, p.y, '#343a40', 2);
                M.box(c, p.x - 10, p.y - 4, 20, 12, 3, '#ffd23f', 3);
                c.beginPath(); c.arc(p.x, p.y + 16, 7, -0.4 * Math.PI, 1.1 * Math.PI); c.lineWidth = 4; c.strokeStyle = '#495057'; c.stroke();
                if (p.traegt) {
                    M.linie(c, p.x, p.y + 18, p.x - 26, p.y + 22, M.LINIE, 2); M.linie(c, p.x, p.y + 18, p.x + 26, p.y + 22, M.LINIE, 2);
                    palette(c, p.x, p.y + 44);
                }
            }
        });
        ding(s, 'neubau', 'hinten', null, {
            bf: function (s) { var top = GY - 14 - s.bau.etagen * 60; return [3840, top - 60, 200, GY - top + 60]; },
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('lachen'); AF.ton.spiel('hupe', { art: 'klein' }); },
            male: function (s, c, d) {
                var n = s.bau.etagen, i, x0 = 3850, w = 180;
                for (i = 0; i < n; i++) {
                    var y = GY - 14 - (i + 1) * 60, pop = (i === n - 1 && s.t - (s.bau.neu || -9) < 0.5) ? AF.ease.feder((s.t - s.bau.neu) / 0.5) : 1;
                    c.save(); c.translate(x0 + w / 2, y + 60); c.scale(1, pop); c.translate(-(x0 + w / 2), -(y + 60));
                    M.box(c, x0, y, w, 60, 2, s.bau.fertig ? '#e9c46a' : '#ced4da', 4);
                    for (var j = 0; j < 3; j++) { M.box(c, x0 + 18 + j * 56, y + 14, 34, 32, 4, s.bau.fertig ? '#bde0fe' : '#6c757d', 3); }
                    c.restore();
                }
                var top = GY - 14 - n * 60;
                if (s.bau.fertig) {
                    M.poly(c, [x0 - 14, top + 2, x0 + w / 2, top - 60, x0 + w + 14, top + 2], '#c0392b');
                } else {
                    // scaffold on the right
                    c.strokeStyle = '#f4a300'; c.lineWidth = 4;
                    c.beginPath(); c.moveTo(x0 + w + 8, GY - 14); c.lineTo(x0 + w + 8, top - 30); c.moveTo(x0 + w + 30, GY - 14); c.lineTo(x0 + w + 30, top - 30); c.stroke();
                    for (i = 0; i <= n; i++) { M.box(c, x0 + w + 2, GY - 14 - i * 60 - 6, 36, 6, 2, '#a0673a', 2); }
                    var t = lauf(s, d);
                    M.person(c, x0 + 40, top, 0.45, 'bau', { winken: t < 2.5 ? 1 : 0, t: s.t });
                }
            }
        });
        ding(s, 'arbeiter', 'hinten', [3738, 590, 76, 106], {
            tipp: function (s, d) { if (lauf(s, d) < 1.6) { return; } d.t0 = s.t; schleifeFuer(s, 'presslufthammer', { laut: 0.8 }, 1.6); },
            schritt: function (s, dt, d) { if (lauf(s, d) < 1.6 && Math.random() < dt * 20) { s.fx.spritz(Math.random() < 0.5 ? 'staub' : 'erde', 3792, 690, 1, { vy: -160, streu: 70, r: 0.7 }); } },
            male: function (s, c, d) {
                var an = lauf(s, d) < 1.6, z = an ? Math.sin(s.t * 70) * 2.5 : 0;
                M.person(c, 3770 + z, 696, 0.6, 'bau', { arme: 'vorne', t: s.t });
                M.box(c, 3786 + z, 636 + z, 14, 46, 4, '#6c757d', 3);
                M.box(c, 3778 + z, 630 + z, 30, 8, 3, '#343a40', 3);
                M.linie(c, 3793 + z, 682 + z, 3793 + z, 696, '#adb5bd', 4);
            }
        });
        ding(s, 'huetchen', 'hinten', [3800, 640, 64, 56], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('klong'); },
            male: function (s, c, d) {
                var t = lauf(s, d), w = t < 1.2 ? Math.sin(t * 18) * 0.35 * (1 - t / 1.2) : 0;
                [3815, 3848].forEach(function (x, i) {
                    c.save(); c.translate(x, 696); c.rotate(i ? -w : w);
                    M.box(c, -16, -6, 32, 6, 2, '#e63946', 3);
                    M.poly(c, [-11, -6, -3, -40, 3, -40, 11, -6], '#f77f00', 3);
                    c.fillStyle = '#fff'; c.fillRect(-7, -26, 14, 6);
                    c.restore();
                });
            }
        });
        ding(s, 'mischer', 'hinten', [3890, 610, 168, 86], {
            a: 0,
            tipp: function (s, d) { if (lauf(s, d) < 3) { return; } d.t0 = s.t; schleifeFuer(s, 'mischer', { laut: 1 }, 3); },
            schritt: function (s, dt, d) {
                var an = lauf(s, d) < 3;
                d.a += dt * (an ? 6 : 0.8);
                if (an && lauf(s, d) > 1.8 && Math.random() < dt * 25) { s.fx.spritz('erde', 3970 - 245 * GS, 694 - 58 * GS, 1, { vx: -40, vy: 30, streu: 20, farbe: '#adb5bd', r: 0.8 }); }
            },
            male: function (s, c, d) { FZ.male(c, 'betonmischer', 3970, 694, GS, { trommel: d.a, federn: lauf(s, d) < 3 ? Math.sin(s.t * 30) : 0 }); }
        });

        // ---------------- hospital ----------------
        ding(s, 'krankenhaus', 'hinten', [4100, 370, 380, 110], { nachLicht: true,
            tipp: function (s, d) { d.t0 = s.t; d.f = AF.ganz(0, 4); AF.ton.spiel('ding'); s.licht.kh = !s.licht.kh; },
            male: function (s, c, d) {
                if (lauf(s, d) < 3) {
                    var fx = 4120 + d.f * 70;
                    c.save(); M.rr(c, fx, 386, 44, 36, 5); c.clip();
                    M.person(c, fx + 22, 440, 0.36, 'sani', { winken: 1, t: s.t }); c.restore();
                }
            }
        });
        garage(s, { id: 'krankentor', typ: 'kranken', tx: 4395, oben: 490, b: 150, h: 150, y0: GY, sirene: 'kranken', satz: 'Der Krankenwagen fährt los!' });
        heli(s, 'heli2', 4210, 336, 'rettung');

        // ---------------- petrol station + garage ----------------
        [4592, 4690].forEach(function (px, i) {
            ding(s, 'zapfsaeule' + (i + 1), 'hinten', [px - 24, 566, 48, 76], {
                zahl: 0,
                tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('klick'); nach(s, 1.9, function () { AF.ton.spiel('ding'); }); },
                schritt: function (s, dt, d) { if (lauf(s, d) < 1.9) { d.zahl += dt * 7; if (Math.random() < dt * 12) { AF.ton.spiel('tack', { abstand: 60 }); } } },
                male: function (s, c, d) {
                    var n = Math.floor(d.zahl) % 100;
                    c.fillStyle = lauf(s, d) < 1.9 ? '#7CFC9A' : '#52b788';
                    c.font = '900 13px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
                    c.fillText((n < 10 ? '0' : '') + n, px, 587);
                    var w = lauf(s, d) < 0.6 ? Math.sin(lauf(s, d) * 20) * 0.3 : 0;
                    c.save(); c.translate(px + 17, 598); c.rotate(w);
                    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(18, 10, 10, 34); c.lineWidth = 4; c.strokeStyle = M.LINIE; c.stroke();
                    M.box(c, 4, 30, 14, 8, 3, '#343a40', 0);
                    c.restore();
                }
            });
        });
        ding(s, 'hebebuehne', 'hinten', [4790, 466, 160, 174], {
            h: 0, ziel: 0,
            tipp: function (s, d) { d.ziel = d.ziel > 0.5 ? 0 : 1; schleifeFuer(s, 'hydraulik', { laut: 0.8 }, 1.3).setze('wert', 0.8); nach(s, 1.3, function () { AF.ton.spiel('klong'); }); },
            schritt: function (s, dt, d) { d.h = d.ziel > d.h ? Math.min(d.ziel, d.h + dt / 1.3) : Math.max(d.ziel, d.h - dt / 1.3); },
            male: function (s, c, d) {
                var y = GY - sanft(d.h) * 86;
                M.box(c, 4812, y - 6, 136, 8, 2, '#ffd23f', 3);
                FZ.male(c, 'auto', 4880, y - 6, 0.36, { form: 1, farbe: '#4cc9f0', fahrer: false, rad: d.h * 3 });
            }
        });
        ding(s, 'mechaniker', 'hinten', [4936, 560, 52, 80], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('ratsche'); nach(s, 0.5, function () { AF.ton.spiel('schrauber'); }); s.fx.spritz('funke', 4950, 600, 6, { streu: 120, vy: -100 }); },
            male: function (s, c, d) {
                var t = lauf(s, d), w = t < 1.2 ? Math.sin(t * 22) * 0.6 : 0;
                M.person(c, 4962, GY, 0.5, 'mann', { arme: 'vorne', t: s.t, blick: -1 });
                c.save(); c.translate(4940, 600); c.rotate(-0.8 + w);
                M.box(c, -3, -24, 6, 30, 3, '#ced4da', 3); M.kreis(c, 0, -26, 6, '#ced4da', 3);
                c.restore();
            }
        });
        garage(s, { id: 'abschlepp', typ: 'abschlepp', tx: 4880, oben: 0, b: 0, h: 0, y0: 694, satz: 'Der Abschleppwagen hilft!' });

        // ---------------- station ----------------
        ding(s, 'uhr', 'hinten', [5200, 200, 80, 140], {
            voegel: [],
            tipp: function (s, d) {
                d.t0 = s.t; AF.ton.spiel('uhr');
                d.voegel.push({ x: 5240, y: 250, vx: 140, vy: -90, t: 0 }, { x: 5240, y: 250, vx: -150, vy: -110, t: 0 });
                nach(s, 0.2, function () { AF.ton.spiel('piep'); });
            },
            schritt: function (s, dt, d) { d.voegel.forEach(function (v) { v.t += dt; v.x += v.vx * dt; v.y += v.vy * dt; }); d.voegel = d.voegel.filter(function (v) { return v.t < 5; }); },
            male: function (s, c, d) {
                var t = lauf(s, d), dreh = t < 2 ? sanft(t / 2) * TAU * 2 : 0;
                var std = s.t * 0.01 + dreh, minu = s.t * 0.12 + dreh * 12;
                M.linie(c, 5240, 304, 5240 + Math.sin(std) * 14, 304 - Math.cos(std) * 14, M.LINIE, 5);
                M.linie(c, 5240, 304, 5240 + Math.sin(minu) * 21, 304 - Math.cos(minu) * 21, M.LINIE, 3.5);
                M.kreis(c, 5240, 304, 3, '#e63946', 0);
                d.voegel.forEach(function (v) { M.vogel(c, v.x, v.y, 0.7, { fliegt: true, t: s.t, blick: v.vx > 0 ? 1 : -1 }); });
            }
        });
        ding(s, 'bahnhof', 'hinten', [5080, 430, 320, 210], {
            tipp: function (s, d) { if (!s.zug) { zugKommt(s); } else { AF.ton.spiel('zugpfeife'); } }
        });

        // ---------------- street lamps ----------------
        LAMPEN.forEach(function (lx, i) {
            ding(s, 'lampe' + (i + 1), 'hinten', [lx - 8, 494, 64, 48], {
                um: false,
                tipp: function (s, d) { d.um = !d.um; AF.ton.spiel('klick'); },
                male: function (s, c, d) { laterne(c, lx, lampeAn(s, d)); }
            });
        });

        // ---------------- front strip ----------------
        ding(s, 'haltestelle', 'vorn', [4686, 756, 112, 120], {
            tipp: function (s, d) {
                d.t0 = s.t; AF.ton.spiel('ding');
                s.fz.forEach(function (v) { if (v.typ === 'bus' && v.halteAus <= 0) { v.boost = true; } });
            },
            male: function (s, c, d) {
                var t = lauf(s, d), hop = t < 0.6 ? Math.sin(t / 0.6 * Math.PI) * 18 : 0;
                var wechsel = s.t - (s.haltestelle.wechsel || -9);
                M.box(c, 4692, 782, 90, 70, 6, 'rgba(189,224,254,.45)', 4);
                M.box(c, 4704, 836, 56, 8, 2, '#a0673a', 2);
                if (wechsel > 2.5 || wechsel < 0.6) {
                    M.person(c, 4740, VORN - hop, 0.5, s.haltestelle.art, { winken: t < 2 ? 1 : 0, t: s.t });
                }
                if (wechsel > 0.6 && wechsel < 0.7) { s.haltestelle.art = AF.wahl(['frau', 'opa', 'kind', 'mann', 'oma']); }
                M.box(c, 4686, 770, 106, 14, 4, '#577590', 4);
                M.box(c, 4790, 770, 8, VORN - 770, 3, '#6c757d', 3);
                M.kreis(c, 4794, 760, 16, '#ffd23f', 4); M.text(c, 'H', 4794, 761, 20, '#2a9d8f');
            }
        });
        ding(s, 'schranke', 'vorn', [KREUZUNG - 80, 860, 160, 110], {
            tipp: function (s, d) { if (!s.zug) { zugKommt(s); } else { AF.ton.spiel('bahnglocke'); } },
            male: function (s, c, d) {
                var zu = s.schranke, px = KREUZUNG - 44, py = 902;
                M.box(c, px - 6, py, 12, 940 - py, 3, '#6c757d', 3);
                c.save(); c.translate(px, py); c.rotate(-Math.PI / 2 * (1 - zu));
                M.box(c, 0, -5, 92, 10, 4, '#ffffff', 3);
                c.fillStyle = '#e63946'; for (var i = 10; i < 90; i += 24) { c.fillRect(i, -4, 12, 8); }
                c.restore();
                M.kreis(c, px, py, 7, '#495057', 3);
                // St Andrew's cross with two lights
                var kx = KREUZUNG + 46;
                M.box(c, kx - 4, 870, 8, 76, 3, '#6c757d', 3);
                [0.7, -0.7].forEach(function (a) { c.save(); c.translate(kx, 878); c.rotate(a); M.box(c, -26, -5, 52, 10, 2, '#ffffff', 3); c.fillStyle = '#e63946'; c.fillRect(-24, -3, 10, 6); c.fillRect(14, -3, 10, 6); c.restore(); });
                var blink = zu > 0.05 && Math.sin(s.t * 8) > 0;
                M.kreis(c, kx - 10, 902, 6, zu > 0.05 && blink ? '#ff3b30' : '#6b2b2b', 3);
                M.kreis(c, kx + 10, 902, 6, zu > 0.05 && !blink ? '#ff3b30' : '#6b2b2b', 3);
            }
        });
        ding(s, 'bahnsteig', 'vorn', [5200, 860, 180, 100], {
            tipp: function (s, d) { d.t0 = s.t; AF.ton.spiel('lachen'); if (!s.zug) { zugKommt(s); } },
            male: function (s, c, d) {
                if (s.bahnsteigLeer) { return; }
                var t = lauf(s, d);
                M.person(c, 5260, 958, 0.44, 'oma', { winken: t < 2 ? 1 : 0, t: s.t });
                M.person(c, 5330, 958, 0.4, 'kind', { winken: t < 2 ? 1 : 0, t: s.t + 1 });
            }
        });
        ding(s, 'zug', 'vorn', null, {
            bf: function (s) { return s.zug ? [s.zug.x - 15, 860, ZUG_LAENGE, 118] : [-9999, -9999, 1, 1]; },
            tipp: function (s, d) { AF.ton.spiel('zugpfeife'); if (s.zug) { s.fx.spritz('dampf', s.zug.x + 35, 860, 6, { vy: -80, streu: 40 }); } },
            male: function (s, c, d) { if (s.zug) { zugMalen(c, s.zug.x, GLEIS, s.zug.rad, true); } }
        });
    }

    function tuer(s, id, x, art) {
        ding(s, id, 'hinten', [x - 6, 540, 56, 100], {
            tipp: function (s, d) {
                if (lauf(s, d) < 3.4) { AF.ton.spiel('ding'); return; }
                d.t0 = s.t; AF.ton.spiel('dingdong');
                nach(s, 0.7, function () { AF.ton.spiel(art === 'oma' ? 'lachen' : 'lachen'); });
            },
            male: function (s, c, d) {
                var t = lauf(s, d), o = t < 0.6 ? 0 : (t < 0.9 ? (t - 0.6) / 0.3 : (t < 2.9 ? 1 : Math.max(0, 1 - (t - 2.9) / 0.4)));
                if (o > 0) {
                    c.fillStyle = '#ffe8a3'; c.fillRect(x + 2, GY - 90, 40, 90);
                    if (t > 0.8 && t < 3.2) { M.person(c, x + 22, GY, 0.5, art, { winken: 1, t: s.t }); }
                }
                var w = 44 * (1 - o * 0.8);
                M.box(c, x, GY - 92, w, 92, 5, '#8d5524', 4);
                if (w > 20) { M.kreis(c, x + w - 9, GY - 46, 4, '#ffd23f', 0); }
            }
        });
    }

    function lampeAn(s, d) { var nacht = s.nacht > 0.5; return d.um ? !nacht : nacht; }

    // =====================================================================================================
    // Day / night, train, idle hints
    // =====================================================================================================
    function tagNacht(s) {
        var nachts = s.nachtZiel < 0.5;
        s.nachtZiel = nachts ? 1 : 0;
        s.licht = {};
        s.dinge.forEach(function (d) { if (d.id.indexOf('lampe') === 0) { d.um = false; } });
        AF.ton.spiel('stern');
        if (nachts) { sag(s, 'Gute Nacht, Stadt!', true); }
        else { sag(s, 'Guten Morgen!', true); nach(s, 0.7, function () { AF.ton.spiel('kikeriki'); }); }
    }
    function zugKommt(s) {
        if (s.zug) { return; }
        s.zug = { x: CW + 500, v: 330, phase: 'kommt', halt: 0, rad: 0, pfiff: false, dampf: 0 };
        s.zug.ton = AF.ton.schleife('zug', { laut: 0.1 });
        sag(s, 'Der Zug kommt!', true);
        AF.ton.spiel('zugpfeife');
    }
    function zugSchritt(s, dt) {
        var z = s.zug;
        if (!z) { if (s.t > s.zugNaechst) { zugKommt(s); } return; }
        if (z.phase === 'kommt') {
            var d = z.x - ZUG_HALT;
            z.v = Math.min(330, Math.max(22, d * 1.1));
            if (d < 2) { z.phase = 'halt'; z.halt = 0; z.v = 0; AF.ton.spiel('zisch'); }
        } else if (z.phase === 'halt') {
            z.halt += dt;
            if (z.halt > 0.6 && !s.bahnsteigLeer) { s.bahnsteigLeer = true; sag(s, 'Alles einsteigen!'); }
            if (z.halt > 2.8 && !z.pfiff) { z.pfiff = true; AF.ton.spiel('zugpfeife'); }
            if (z.halt > 3.4) { z.phase = 'faehrt'; }
        } else {
            z.v = Math.min(400, z.v + 120 * dt);
        }
        z.x -= z.v * dt;
        z.rad -= z.v * dt / 22;
        if (z.ton) { z.ton.setze('laut', z.v < 5 ? 0.0001 : naehe(s, z.x + ZUG_LAENGE / 2)); }
        z.dampf -= dt;
        if (z.dampf <= 0) { z.dampf = z.v > 20 ? 0.12 : 0.5; s.fx.spritz('dampf', z.x + 35, GLEIS - 118, 1, { vx: z.v * 0.4, vy: -70, streu: 20 }); }
        if (z.x < -ZUG_LAENGE - 300) {
            if (z.ton) { z.ton.stop(0.3); }
            s.zug = null; s.zugNaechst = s.t + AF.zz(45, 70); s.bahnsteigLeer = false;
        }
    }
    function schrankeSchritt(s, dt) {
        var z = s.zug, zu = !!(z && z.x < KREUZUNG + 1000 && z.x + ZUG_LAENGE > KREUZUNG - 120);
        if (zu && !s.schrankeZu) { AF.ton.spiel('bahnglocke'); }
        s.schrankeZu = zu;
        s.schranke = zu ? Math.min(1, s.schranke + dt / 1.2) : Math.max(0, s.schranke - dt / 1.2);
    }
    var TIPPS = ['Tipp mal die Sonne an!', 'Tipp auf das Feuerwehrhaus!', 'Wo ist der Zug? Tipp auf den Bahnhof!', 'Tipp auf die Ampel!',
        'Tipp auf eine Wolke!', 'Was macht der Kran?', 'Tipp auf die Kuh!', 'Tipp auf den Hubschrauber!'];

    // =====================================================================================================
    // Scene
    // =====================================================================================================
    function zeige(s, x) { s.kx = AF.klemm(x, 0, Math.max(0, CW - s.w)); s.vx = 0; }

    AF.spiel('stadt', {
        name: 'Die Stadt!',
        kachel: { platz: 4, farbe: '#52b788', male: kachel },
        start: function (s) {
            s.kx = 600; s.vx = 0; s.pan = null; s.druck = {};
            s.fx = AF.fx.neu();
            s.nacht = 0; s.nachtZiel = 0; s.licht = {};
            s.spaeter = []; s.stimmeT = -10; s.ruhe = 0; s.tippN = 0;
            s.ampel = { z: 'gruen', t: 0, naechst: 22 };
            s.fuss = { y: STR, ziel: STR, art: 'kind' };
            s.wellen = [];
            s.regenBis = -1; s.regenTon = null; s.bogen = -100; s.tropfen = [];
            s.tonnenVoll = true; s.tonnenWeg = false; s.tonnenWieder = 0;
            s.zug = null; s.zugNaechst = 32; s.schranke = 0; s.schrankeZu = false; s.bahnsteigLeer = false;
            s.haltestelle = { art: 'frau', wechsel: -9 };
            s.bau = { etagen: 2, fertig: false, kran: { t: -1 }, bagger: { t: -1 }, kipp: { t: -1 }, kipperLadung: 0.34, neu: -9 };
            s.boxVon = function (d) { return boxVon(s, d); };
            s.zeige = function (x) { zeige(s, x); };
            s.tippAuf = function (wx, wy) { return tippe(s, wx - s.kx, wy, wx, wy); };
            baueDinge(s);
            verkehr(s);
            baueKacheln(s);
            nach(s, 0.7, function () { sag(s, 'Das ist die Stadt. Tipp alles an!', true); });
        },
        groesse: function (s) { baueKacheln(s); zeige(s, s.kx); },
        ende: function (s) {
            s.chunks = null;
            s.fz.forEach(function (v) { if (v.ton) { v.ton.stop(0.1); } });
        },
        demo: function (s, name) {
            var t = { bauernhof: 0, feuerwache: 600, haeuser: 1250, polizei: 2000, park: 2600, baustelle: 3300, krankenhaus: 4000, werkstatt: 4400, bahnhof: 4900, rechts: CW };
            if (t[name] != null) { zeige(s, t[name]); }
            if (name === 'feuerwache') { s.ding.tor1.tipp(s, s.ding.tor1); s.ding.stange.tipp(s, s.ding.stange); }
            if (name === 'polizei' || name === 'heli') { zeige(s, 1650); s.ding.heli1.tipp(s, s.ding.heli1); s.ding.ampel.tipp(s, s.ding.ampel); }
            if (name === 'baustelle') { s.ding.kran.tipp(s, s.ding.kran); s.ding.bagger.tipp(s, s.ding.bagger); s.ding.mischer.tipp(s, s.ding.mischer); }
            if (name === 'park') { s.ding.eiswagen.tipp(s, s.ding.eiswagen); s.ding.brunnen.tipp(s, s.ding.brunnen); s.ding.bank.tipp(s, s.ding.bank); s.ding.schaukel.tipp(s, s.ding.schaukel); }
            if (name === 'bahnhof') { s.zug = { x: ZUG_HALT + 250, v: 200, phase: 'kommt', halt: 0, rad: 0, dampf: 0 }; }
            if (name === 'krankenhaus') { s.ding.krankentor.tipp(s, s.ding.krankentor); s.ding.heli2.tipp(s, s.ding.heli2); }
            if (name === 'nacht') { zeige(s, 1200); s.nacht = 1; s.nachtZiel = 1; }
            if (name === 'regen') { zeige(s, 2400); s.ding.wolke2.tipp(s, s.ding.wolke2); s.bogen = s.t - 1; }
            if (name === 'haeuser') { s.ding.tuer1.tipp(s, s.ding.tuer1); s.ding.hundehuette.tipp(s, s.ding.hundehuette); s.ding.haus2.tipp(s, s.ding.haus2); s.ding.apfelbaum.tipp(s, s.ding.apfelbaum); }
            if (name === 'bauernhof') { s.ding.kuh.tipp(s, s.ding.kuh); s.ding.scheune.tipp(s, s.ding.scheune); s.ding.traktor.tipp(s, s.ding.traktor); s.ding.hahn.tipp(s, s.ding.hahn); }
            if (name === 'werkstatt') { s.ding.hebebuehne.tipp(s, s.ding.hebebuehne); s.ding.mechaniker.tipp(s, s.ding.mechaniker); }
            // &vor=<seconds>: run the scene forward (headless screenshots are taken right after loading)
            var vor = parseFloat(AF.param('vor', '0')) || 0, def = AF.spiele.stadt, kx = s.kx;
            for (var i = 0; i < vor * 30; i++) { def.schritt(s, 1 / 30); s.t += 1 / 30; }
            if (vor) { s.kx = kx; }
        },
        schritt: function (s, dt) {
            var i;
            // deferred actions
            for (i = 0; i < s.spaeter.length; i++) {
                if (s.t >= s.spaeter[i].t) { var f = s.spaeter[i].fn; s.spaeter.splice(i, 1); i--; try { f(); } catch (e) { AF.fehl(e, 'stadt.spaeter'); } }
            }
            // camera momentum and soft edges
            var max = Math.max(0, CW - s.w);
            if (!s.pan) {
                s.kx += s.vx * dt;
                s.vx *= Math.exp(-3.2 * dt);
                if (s.kx < 0) { s.kx = AF.hin(s.kx, 0, dt, 9); s.vx *= Math.exp(-10 * dt); }
                if (s.kx > max) { s.kx = AF.hin(s.kx, max, dt, 9); s.vx *= Math.exp(-10 * dt); }
            }
            s.nacht = AF.hin(s.nacht, s.nachtZiel, dt, 2.2);
            // traffic light cycle
            var a = s.ampel;
            a.t += dt;
            if (a.z === 'gelb' && a.t > 1.3) { a.z = 'rot'; a.t = 0; s.fuss.ziel = s.fuss.y < 790 ? VORN : STR; s.fuss.art = AF.wahl(['kind', 'kind2', 'oma', 'mann']); }
            else if (a.z === 'rot' && a.t > 6.5) { a.z = 'rotgelb'; a.t = 0; }
            else if (a.z === 'rotgelb' && a.t > 1) { a.z = 'gruen'; a.t = 0; a.naechst = AF.zz(24, 34); }
            else if (a.z === 'gruen' && a.t > a.naechst) { a.z = 'gelb'; a.t = 0; }
            if (Math.abs(s.fuss.y - s.fuss.ziel) > 1) { s.fuss.y += Math.sign(s.fuss.ziel - s.fuss.y) * Math.min(Math.abs(s.fuss.ziel - s.fuss.y), 48 * dt); }
            if (s.tonnenWieder && s.t > s.tonnenWieder) { s.tonnenWieder = 0; s.tonnenVoll = true; }
            fahre(s, dt);
            s.dinge.forEach(function (d) { if (d.schritt) { try { d.schritt(s, dt, d); } catch (e) { AF.fehl(e, 'stadt.' + d.id); } } });
            zugSchritt(s, dt);
            schrankeSchritt(s, dt);
            // rain
            if (s.regenTon && s.t > s.regenBis) {
                s.regenTon.stop(0.8); s.regenTon = null;
                s.bogen = s.t; nach(s, 0.6, function () { sag(s, 'Ein Regenbogen!', true); AF.ton.spiel('stern'); });
            }
            s.fx.schritt(dt);
            for (i = 0; i < s.wellen.length; i++) { s.wellen[i].t += dt; if (s.wellen[i].t > 0.45) { s.wellen.splice(i, 1); i--; } }
            // a bird now and then (day), an idle hint when nothing was tapped for a while
            if (s.nacht < 0.5 && Math.random() < dt * 0.06) { AF.ton.spiel('piep'); }
            s.ruhe += dt;
            if (s.ruhe > 22 && s.t - s.stimmeT > 20) { s.ruhe = 8; sag(s, AF.wahl(TIPPS), true); }
        },
        male: function (s, c) { maleStadt(s, c); },
        runter: function (s, p) {
            s.ruhe = 0;
            s.druck[p.id] = { x: p.x, y: p.y, weg: 0 };
            s.wellen.push({ x: p.x, y: p.y, t: 0 });
            if (!s.pan) { s.pan = { id: p.id, v: 0, lastT: s.t }; s.vx = 0; }
        },
        zieh: function (s, p) {
            var d = s.druck[p.id]; if (!d) { return; }
            d.weg += Math.abs(p.dx) + Math.abs(p.dy);
            if (s.pan && s.pan.id === p.id && d.weg > 14) {
                var max = Math.max(0, CW - s.w), dx = -p.dx;
                if ((s.kx < 0 && dx < 0) || (s.kx > max && dx > 0)) { dx *= 0.35; }
                s.kx += dx;
                var zeit = Math.max(0.008, s.t - s.pan.lastT);
                s.pan.v = s.pan.v * 0.55 + AF.klemm(dx / zeit, -4000, 4000) * 0.45;
                s.pan.lastT = s.t;
            }
        },
        hoch: function (s, p) {
            var d = s.druck[p.id];
            delete s.druck[p.id];
            if (s.pan && s.pan.id === p.id) {
                s.vx = (s.t - s.pan.lastT < 0.1 && d && d.weg > 14) ? s.pan.v : 0;
                s.pan = null;
            }
            if (d && d.weg < 30) { tippe(s, p.x, p.y, p.x + s.kx, p.y); }
        }
    });

    // tap at screen point (sx, sy) = world point (wx, wy)
    function tippe(s, sx, sy, wx, wy) {
        s.tippN++;
        var kandidaten = [], i;
        function rein(liste, schirm) { liste.forEach(function (d) { kandidaten.push({ d: d, schirm: schirm }); }); }
        var him = s.dinge.filter(function (d) { return d.ebene === 'himmel'; }).reverse();
        var luft = s.dinge.filter(function (d) { return d.ebene === 'luft'; }).reverse();
        var vorn = s.dinge.filter(function (d) { return d.ebene === 'vorn'; }).reverse();
        var hinten = s.dinge.filter(function (d) { return d.ebene === 'hinten'; }).reverse();
        rein(him, true); rein(luft, false); rein(vorn, false);
        var fz = s.fz.slice().sort(function (a, b) { return (b.y + b.platz) - (a.y + a.platz); });
        fz.forEach(function (v) { kandidaten.push({ v: v }); });
        rein(hinten, false);
        // pass 1: exact boxes, pass 2: boxes grown to at least 110 x 110 (small things are easy to hit)
        for (var pass = 0; pass < 2; pass++) {
            for (i = 0; i < kandidaten.length; i++) {
                var k = kandidaten[i], b = k.v ? fzBox(k.v) : boxVon(s, k.d);
                var x = k.schirm ? sx : wx, y = k.schirm ? sy : wy;
                if (pass === 0 ? (x >= b[0] - 8 && x <= b[0] + b[2] + 8 && y >= b[1] - 8 && y <= b[1] + b[3] + 8) : wachsTreffer(b, x, y)) {
                    if (k.v) { fzTipp(s, k.v); return 'fz:' + k.v.typ; }
                    k.d.n++;
                    try { k.d.tipp(s, k.d, wx, wy); } catch (e) { AF.fehl(e, 'stadt.tipp.' + k.d.id); }
                    return k.d.id;
                }
            }
        }
        AF.ton.spiel('plopp');
        s.fx.spritz('stern', wx, wy, 5, { streu: 160, r: 0.6, g: 100 });
        return null;
    }
    function wachsTreffer(b, x, y) {
        var w = Math.max(b[2], 110), h = Math.max(b[3], 110), cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
        return Math.abs(x - cx) <= w / 2 + 10 && Math.abs(y - cy) <= h / 2 + 10;
    }

    // =====================================================================================================
    // Drawing per frame
    // =====================================================================================================
    function maleStadt(s, c) {
        var w = s.w, kx = s.kx, n = s.nacht, i;
        // sky (screen)
        M.himmel(c, w, AF.H, n);
        M.sterne(c, w, 560, s.t, n);
        var sx = w - 155, sy = 115;
        if (n < 0.98) { c.save(); c.globalAlpha = 1 - n; M.sonne(c, sx, sy + n * 80, 56, s.t); c.restore(); }
        if (n > 0.02) { c.save(); c.globalAlpha = n; mond(c, sx, sy + (1 - n) * 80, 48); c.restore(); }
        var bogen = s.t - s.bogen;
        if (bogen >= 0 && bogen < 9) {
            var al = Math.min(1, bogen / 1.2, (9 - bogen) / 1.5) * 0.7 * (1 - n);
            c.save(); c.globalAlpha = al;
            ['#e63946', '#f77f00', '#ffd23f', '#52b788', '#4cc9f0', '#1d4ed8', '#9b5de5'].forEach(function (f, j) {
                c.beginPath(); c.arc(w * 0.5, 760, 600 - j * 14, Math.PI, TAU); c.lineWidth = 15; c.strokeStyle = f; c.stroke();
            });
            c.restore();
        }
        s.dinge.forEach(function (d) { if (d.ebene === 'himmel' && d.male) { d.male(s, c, d); } });

        // world
        c.save(); c.translate(-kx, 0);
        if (s.chunks) {
            s.chunks.forEach(function (ch) {
                if (ch.x0 + ch.wu < kx - 2 || ch.x0 > kx + w + 2) { return; }
                c.drawImage(ch.cv, ch.x0, Y0, ch.wu, AF.H - Y0);
            });
        }
        s.dinge.forEach(function (d) {
            if (d.ebene !== 'hinten' || !d.male || d.nachLicht) { return; }
            var b = boxVon(s, d);
            if (!sicht(s, b[0] - 120, b[0] + b[2] + 120)) { return; }
            try { d.male(s, c, d); } catch (e) { AF.fehl(e, 'stadt.male.' + d.id); d.male = null; }
        });
        // road: vehicles and the pedestrian on the zebra crossing, back to front
        var liste = s.fz.slice();
        liste.push({ fuss: true, y: s.fuss.y });
        liste.sort(function (a, b) { return (a.y + (a.platz || 0)) - (b.y + (b.platz || 0)); });
        liste.forEach(function (v) {
            if (v.fuss) {
                if (sicht(s, 2480, 2580)) { M.person(c, 2527, s.fuss.y, 0.5, s.fuss.art, { geht: Math.abs(s.fuss.y - s.fuss.ziel) > 1, t: s.t }); }
                return;
            }
            var hv = halb(v) + 60;
            if (!sicht(s, v.x - hv, v.x + hv)) { return; }
            var hupf = s.t - v.huepf, federn = hupf < 0.5 ? -Math.sin(hupf / 0.5 * Math.PI * 3) * 6 * (1 - hupf / 0.5) : 0;
            v.z.federn = federn;
            if (n > 0.5 && v.typ !== 'muell') { v.z.scheinwerfer = true; } else if (n <= 0.5 && v.z.scheinwerfer && s.t - v.huepf > 0.6) { v.z.scheinwerfer = false; }
            FZ.male(c, v.typ, v.x, v.y + v.platz, v.s, v.z);
        });
        s.dinge.forEach(function (d) {
            if (d.ebene !== 'vorn' || !d.male) { return; }
            var b = boxVon(s, d);
            if (d.id !== 'zug' && !sicht(s, b[0] - 120, b[0] + b[2] + 120)) { return; }
            d.male(s, c, d);
        });
        s.dinge.forEach(function (d) { if (d.ebene === 'luft' && d.male) { d.male(s, c, d); } });
        s.fx.male(c);
        c.restore();

        // night
        if (n > 0.01) {
            var g = c.createLinearGradient(0, 150, 0, 520);
            g.addColorStop(0, 'rgba(8,16,52,0)'); g.addColorStop(1, 'rgba(8,16,52,' + (0.55 * n) + ')');
            c.fillStyle = g; c.fillRect(0, 150, w, AF.H - 150);
        }
        lichter(s, c);
        // things that sit inside windows are drawn after the window lights
        c.save(); c.translate(-kx, 0);
        s.dinge.forEach(function (d) { if (d.nachLicht && d.male && sicht(s, d.b[0], d.b[0] + d.b[2])) { d.male(s, c, d); } });
        c.restore();
        // touch ripples (immediate feedback)
        s.wellen.forEach(function (q) {
            var k = q.t / 0.45;
            c.beginPath(); c.arc(q.x, q.y, 18 + k * 46, 0, TAU);
            c.lineWidth = 6 * (1 - k); c.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - k)) + ')'; c.stroke();
        });
    }

    function lichter(s, c) {
        var n = s.nacht, kx = s.kx, w = s.w, nacht = n > 0.5;
        c.save(); c.translate(-kx, 0);
        // windows
        if (s.fenster) {
            s.fenster.forEach(function (f) {
                if (f.x + f.w < kx || f.x > kx + w) { return; }
                var an = (nacht && f.an) !== !!s.licht[f.g];
                if (!an) { return; }
                c.fillStyle = '#ffe066'; c.globalAlpha = nacht ? 0.95 : 0.85;
                c.fillRect(f.x + 3, f.y + 3, f.w - 6, f.h - 6);
                if (nacht) { c.globalAlpha = 0.25; c.fillRect(f.x - 6, f.y - 6, f.w + 12, f.h + 12); }
                c.globalAlpha = 1;
                c.fillStyle = M.LINIE; c.fillRect(f.x + f.w / 2 - 1.5, f.y + 3, 3, f.h - 6);
            });
        }
        // street lamps
        s.dinge.forEach(function (d) {
            if (d.id.indexOf('lampe') !== 0) { return; }
            var lx = d.b[0] + 8;
            if (lx < kx - 150 || lx > kx + w + 150 || !lampeAn(s, d)) { return; }
            var g = c.createRadialGradient(lx + 29, 524, 4, lx + 29, 524, 110);
            g.addColorStop(0, 'rgba(255,240,160,.75)'); g.addColorStop(1, 'rgba(255,240,160,0)');
            c.fillStyle = g; c.beginPath(); c.arc(lx + 29, 524, 110, 0, TAU); c.fill();
            c.fillStyle = 'rgba(255,240,160,' + (nacht ? 0.18 : 0.1) + ')';
            c.beginPath(); c.moveTo(lx + 14, 526); c.lineTo(lx + 44, 526); c.lineTo(lx + 90, 700); c.lineTo(lx - 32, 700); c.closePath(); c.fill();
            laterne(c, lx, true);
        });
        if (nacht) {
            // headlights of the road vehicles
            s.fz.forEach(function (v) {
                if (v.typ === 'muell' || !sicht(s, v.x - 300, v.x + 300)) { return; }
                var m = FZ.mass[v.typ], fx = v.x + v.dir * m.r * v.s, fy = v.y + v.platz + m.o * v.s * 0.42;
                var g = c.createLinearGradient(fx, 0, fx + v.dir * 240, 0);
                g.addColorStop(0, 'rgba(255,240,150,.55)'); g.addColorStop(1, 'rgba(255,240,150,0)');
                c.fillStyle = g; c.beginPath(); c.moveTo(fx, fy - 6); c.lineTo(fx + v.dir * 240, fy - 40); c.lineTo(fx + v.dir * 240, fy + 36); c.lineTo(fx, fy + 6); c.fill();
                if (v.sonder && Math.sin(s.t * 12.5) > 0) {
                    var gb = c.createRadialGradient(v.x, fy - 40, 4, v.x, fy - 40, 120);
                    gb.addColorStop(0, v.typ === 'abschlepp' ? 'rgba(255,159,28,.45)' : 'rgba(40,110,255,.5)'); gb.addColorStop(1, 'rgba(40,110,255,0)');
                    c.fillStyle = gb; c.beginPath(); c.arc(v.x, fy - 40, 120, 0, TAU); c.fill();
                }
            });
            if (s.zug) {
                var zx = s.zug.x + 10, zy = GLEIS - 60;
                var gz = c.createLinearGradient(zx, 0, zx - 260, 0);
                gz.addColorStop(0, 'rgba(255,240,150,.6)'); gz.addColorStop(1, 'rgba(255,240,150,0)');
                c.fillStyle = gz; c.beginPath(); c.moveTo(zx, zy - 6); c.lineTo(zx - 260, zy - 40); c.lineTo(zx - 260, zy + 30); c.lineTo(zx, zy + 6); c.fill();
            }
            // station clock glows
            if (sicht(s, 5200, 5280)) { c.fillStyle = 'rgba(255,240,160,.35)'; c.beginPath(); c.arc(5240, 304, 36, 0, TAU); c.fill(); }
        }
        if (s.polizeiLicht && sicht(s, 2040, 2120)) {
            var gp = c.createRadialGradient(2080, 521, 3, 2080, 521, 60);
            gp.addColorStop(0, 'rgba(60,120,255,.6)'); gp.addColorStop(1, 'rgba(60,120,255,0)');
            c.fillStyle = gp; c.beginPath(); c.arc(2080, 521, 60, 0, TAU); c.fill();
        }
        c.restore();
    }

    // =====================================================================================================
    // Start-screen tile: a little city strip with traffic and a blinking traffic light
    // =====================================================================================================
    function kachel(c, w, h, t) {
        M.himmel(c, w, h, 0);
        M.wolke(c, mod(t * 14, w + 160) - 80, h * 0.16, 0.42, 0.95);
        M.sonne(c, w - 52, 50, 28, t);
        var gy = h * 0.62;
        c.fillStyle = '#a5dc92'; c.fillRect(0, gy - 30, w, 40);
        // fire station
        M.box(c, 12, gy - 96, 140, 96, 5, '#e63946', 4);
        c.fillStyle = '#c1121f'; c.fillRect(14, gy - 94, 136, 14);
        M.box(c, 24, gy - 64, 54, 64, 4, '#3d405b', 4);
        M.box(c, 86, gy - 64, 54, 64, 4, '#3d405b', 4);
        var auf = (Math.sin(t * 0.9) + 1) / 2;
        M.box(c, 88, gy - 62, 50, 60 * (1 - auf) + 1, 3, '#e9ecef', 3);
        FZ.male(c, 'feuerwehr', 52, gy - 1, 0.1, { licht: t });
        // house and police
        M.poly(c, [160, gy - 76, 205, gy - 116, 250, gy - 76], '#577590');
        M.box(c, 168, gy - 78, 74, 78, 4, '#90be6d', 4);
        M.box(c, 180, gy - 64, 20, 22, 3, '#bde0fe', 3); M.box(c, 212, gy - 64, 20, 22, 3, '#bde0fe', 3);
        M.box(c, 196, gy - 32, 18, 32, 3, '#8d5524', 3);
        M.box(c, 262, gy - 92, 120, 92, 5, '#e9eef5', 4);
        c.fillStyle = '#1d4ed8'; c.fillRect(264, gy - 90, 116, 12);
        M.box(c, 276, gy - 60, 30, 26, 3, '#bde0fe', 3); M.box(c, 320, gy - 60, 48, 60, 3, '#3d405b', 3);
        // road
        M.gehweg(c, 0, w, gy, 14);
        M.strasse(c, 0, w, gy + 14, h - gy - 14, t * 40);
        var rx = mod(t * 90, w + 140) - 70;
        FZ.male(c, 'auto', rx, gy + 58, 0.24, { form: 1, farbe: '#ffb703', rad: t * 6 });
        var px = w + 70 - mod(t * 120 + 150, w + 140);
        FZ.male(c, 'polizei', px, h - 14, 0.26, { richtung: -1, licht: t, rad: t * 8 });
        // traffic light
        var phase = mod(t, 6), z = phase < 2.6 ? 'gruen' : (phase < 3.2 ? 'gelb' : (phase < 5.4 ? 'rot' : 'rotgelb'));
        M.ampel(c, w - 30, gy + 6, 0.42, z);
    }
})();
