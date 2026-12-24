/* AutoFUN - fahrzeuge.js: every vehicle, side view, one cartoon style. Own designs only (no brands, no faces on cars).
   AF.fz.male(c, typ, x, y, s, z)    x, y = ground point under the middle of the vehicle; s = scale (1 = about 450 units long)
   z (all optional): richtung 1 (faces right) | -1, rad (wheel angle, radians), licht (seconds; blue lights flash while set),
     scheinwerfer (bool), federn (body offset in units, for bounce), farbe (main colour), fahrer (false = empty cab),
     plus parts per type:
       feuerwehr  werfer (water-cannon angle, rad; null = no cannon)
       leiter     winkel (0 = lying .. 1.3 rad), aus (extension 0..1), korb (bool), korbPerson (art or null)
       bagger     arm1 (boom, rad up from horizontal), arm2 (stick fold 0..2.6), loeffel (bucket curl -0.6..2.2), ladung 0..1, kette (track offset)
       kipper     kipp 0..1, ladung 0..1, ladungFarbe
       abschlepp  arm (boom angle), seil (rope length), haken (bool)
       radlader   schaufel 0..1 (arm up), kipp 0..1 (bucket tip), ladung 0..1
       betonmischer trommel (drum angle)
       muell      heben 0..1 (bin lift)
       hubschrauber rotor (rotor angle), art 'polizei'|'rettung'
       auto       form 0 small | 1 saloon | 2 van
   AF.fz.punkt(typ, name, z) -> {x, y} local point (werfer, spitze, korb, loeffel, haken, schaufel, mulde) at s = 1, facing right
   AF.fz.welt(x, y, s, richtung, p) -> the same point in world units for a vehicle drawn at x, y, s
   AF.fz.mass[typ] = { l, r, o } extents at s = 1 (left, right, top; bottom is 0)
   AF.fz.TYPEN = list of all types; AF.fz.EINSATZ = the ones with blue lights */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal, FZ = AF.fz = {};
    var TAU = Math.PI * 2, L = M.LINIE, LW = 6;
    var GLAS = '#bde0fe', GUMMI = '#2b2d42', FELGE = '#d7dde4', CHASSIS = '#4a4e69';

    FZ.TYPEN = ['feuerwehr', 'leiter', 'polizei', 'kranken', 'bagger', 'kipper', 'abschlepp', 'radlader', 'betonmischer', 'muell', 'hubschrauber', 'auto', 'bus', 'traktor'];
    FZ.EINSATZ = ['feuerwehr', 'leiter', 'polizei', 'kranken', 'hubschrauber'];
    FZ.NAME = { feuerwehr: 'Feuerwehr', leiter: 'Drehleiter', polizei: 'Polizei', kranken: 'Krankenwagen', bagger: 'Bagger', kipper: 'Kipplaster',
        abschlepp: 'Abschleppwagen', radlader: 'Radlader', betonmischer: 'Betonmischer', muell: 'Müllauto', hubschrauber: 'Hubschrauber', auto: 'Auto', bus: 'Bus', traktor: 'Traktor' };
    FZ.mass = {
        feuerwehr: { l: -235, r: 240, o: -235 }, leiter: { l: -265, r: 268, o: -225 }, polizei: { l: -182, r: 184, o: -188 },
        kranken: { l: -208, r: 222, o: -250 }, bagger: { l: -180, r: 420, o: -330 }, kipper: { l: -220, r: 240, o: -215 },
        abschlepp: { l: -250, r: 232, o: -230 }, radlader: { l: -200, r: 260, o: -295 }, betonmischer: { l: -230, r: 245, o: -245 },
        muell: { l: -230, r: 240, o: -245 }, hubschrauber: { l: -250, r: 215, o: -175 }, auto: { l: -165, r: 168, o: -140 },
        bus: { l: -275, r: 278, o: -250 }, traktor: { l: -120, r: 150, o: -225 }
    };

    var richtung = 1;          // of the vehicle being drawn (text must not be mirrored)

    // ---------- parts ----------
    function rad(c, x, y, r, winkel, felge) {
        M.kreis(c, x, y, r, GUMMI, LW);
        M.kreis(c, x, y, r * 0.58, felge || FELGE, 4);
        c.fillStyle = M.ton(felge || FELGE, -0.35);
        for (var i = 0; i < 5; i++) {
            var a = winkel + i * TAU / 5;
            c.beginPath(); c.arc(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36, r * 0.07, 0, TAU); c.fill();
        }
        M.kreis(c, x, y, r * 0.16, M.ton(felge || FELGE, -0.2), 3);
        // tread marks: show the turning even on plain tyres
        c.strokeStyle = '#454a63'; c.lineWidth = 3;
        for (var j = 0; j < 8; j++) {
            var b = winkel + j * TAU / 8;
            c.beginPath(); c.moveTo(x + Math.cos(b) * r * 0.72, y + Math.sin(b) * r * 0.72); c.lineTo(x + Math.cos(b) * r * 0.9, y + Math.sin(b) * r * 0.9); c.stroke();
        }
    }
    function radkasten(c, x, y, r) {      // dark arch behind a wheel
        c.beginPath(); c.arc(x, y, r * 1.18, Math.PI, TAU); c.closePath(); c.fillStyle = '#23263a'; c.fill();
    }
    function glas(c, x, y, w, h, r) {
        M.box(c, x, y, w, h, r, GLAS, 5);
        c.save(); M.rr(c, x, y, w, h, r); c.clip();
        c.fillStyle = 'rgba(255,255,255,.55)';
        c.beginPath(); c.moveTo(x + w * 0.15, y + h); c.lineTo(x + w * 0.45, y); c.lineTo(x + w * 0.6, y); c.lineTo(x + w * 0.3, y + h); c.fill();
        c.restore();
    }
    function glasPoly(c, p) {
        M.poly(c, p, GLAS, 5);
        c.save(); c.beginPath(); c.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) { c.lineTo(p[i], p[i + 1]); } c.closePath(); c.clip();
        var minX = Math.min(p[0], p[2], p[4]), maxY = Math.max(p[1], p[3], p[5]), minY = Math.min(p[1], p[3], p[5]);
        c.fillStyle = 'rgba(255,255,255,.55)';
        c.beginPath(); c.moveTo(minX + 15, maxY); c.lineTo(minX + 45, minY); c.lineTo(minX + 62, minY); c.lineTo(minX + 32, maxY); c.fill();
        c.restore();
    }
    function fahrer(c, z, x, y, r, art) { if (z.fahrer !== false) { M.kopf(c, x, y, r, art, { blick: 0.6 }); } }
    // blue (or orange) light dome; when on it flashes with a soft glow
    function blaulicht(c, x, y, z, versatz, farbe) {
        farbe = farbe || '#1e6bff';
        var an = z.licht != null && z.licht !== false && Math.sin((+z.licht) * 12.5 + versatz * Math.PI) > 0;
        if (an) {
            var g = c.createRadialGradient(x, y - 8, 2, x, y - 8, 70);
            g.addColorStop(0, M.rgba(farbe, 0.75)); g.addColorStop(1, M.rgba(farbe, 0));
            c.fillStyle = g; c.beginPath(); c.arc(x, y - 8, 70, 0, TAU); c.fill();
        }
        c.beginPath(); c.moveTo(x - 15, y); c.quadraticCurveTo(x - 15, y - 22, x, y - 22); c.quadraticCurveTo(x + 15, y - 22, x + 15, y); c.closePath();
        M.fuell(c, an ? M.ton(farbe, 0.55) : M.ton(farbe, -0.1), 4);
        M.box(c, x - 19, y - 2, 38, 8, 3, '#555b6e', 3);
    }
    // flat light bar of today's patrol cars and ambulances: two blue halves flash in turn
    function lichtbalken(c, x, y, b, z) {
        [-1, 1].forEach(function (seite, i) {
            var an = z.licht != null && z.licht !== false && Math.sin((+z.licht) * 12.5 + i * Math.PI) > 0, mx = x + seite * b * 0.27;
            if (an) {
                var g = c.createRadialGradient(mx, y, 2, mx, y, 72);
                g.addColorStop(0, 'rgba(30,107,255,.75)'); g.addColorStop(1, 'rgba(30,107,255,0)');
                c.fillStyle = g; c.beginPath(); c.arc(mx, y, 72, 0, TAU); c.fill();
            }
            M.box(c, seite < 0 ? x - b / 2 : x + 5, y - 9, b / 2 - 5, 17, 7, an ? '#a9c8ff' : '#1558d6', 4);
        });
        M.box(c, x - 9, y - 7, 18, 14, 3, '#dfe6ee', 3);
    }
    function scheinwerfer(c, x, y, z, gross) {
        var r = gross ? 13 : 10;
        if (z.scheinwerfer) {
            var g = c.createLinearGradient(x, y, x + 260, y);
            g.addColorStop(0, 'rgba(255,240,150,.55)'); g.addColorStop(1, 'rgba(255,240,150,0)');
            c.fillStyle = g; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + 260, y - 60); c.lineTo(x + 260, y + 50); c.lineTo(x, y + r); c.fill();
        }
        M.ellipse(c, x, y, r * 0.7, r, z.scheinwerfer ? '#fff7b0' : '#fff3c4', 3);
    }
    function ruecklicht(c, x, y) { M.box(c, x - 6, y - 10, 12, 20, 3, '#e63946', 3); }
    function streifen(c, x, y, w, h, farbe) { c.fillStyle = farbe; c.fillRect(x, y, w, h); }
    function warnstreifen(c, x, y, w, h) {      // red-white or black-yellow diagonal warning stripes
        c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
        c.fillStyle = '#fff'; c.fillRect(x, y, w, h); c.fillStyle = '#e63946';
        for (var i = -h; i < w; i += 22) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + 11, y + h); c.lineTo(x + i + 11 + h, y); c.lineTo(x + i + h, y); c.fill(); }
        c.restore(); c.strokeStyle = L; c.lineWidth = 3; c.strokeRect(x, y, w, h);
    }
    function schrift(c, text, x, y, groesse, farbe) {
        c.save(); c.translate(x, y); c.scale(richtung, 1);
        c.font = '900 ' + groesse + 'px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = farbe; c.fillText(text, 0, 0);
        c.restore();
    }
    function chassis(c, x1, x2, y) { M.box(c, x1, y - 14, x2 - x1, 16, 6, CHASSIS, 4); }
    function stossstange(c, x, y, w) { M.box(c, x, y - 22, w, 22, 6, '#8d99ae', 4); }
    // standard truck cab facing right: front edge at x2
    function lkwKabine(c, z, x1, x2, oben, unten, farbe, kopfArt) {
        c.beginPath();
        c.moveTo(x1, unten); c.lineTo(x1, oben + 14); c.quadraticCurveTo(x1, oben, x1 + 14, oben);
        c.lineTo(x2 - 30, oben); c.quadraticCurveTo(x2, oben, x2, oben + 30); c.lineTo(x2, unten); c.closePath();
        M.fuell(c, farbe);
        var fw = (x2 - x1) * 0.68;
        c.save(); M.rr(c, x2 - fw - 10, oben + 16, fw, (unten - oben) * 0.4, 10); c.clip();
        c.fillStyle = GLAS; c.fillRect(x2 - fw - 10, oben + 16, fw, 200);
        fahrer(c, z, x2 - fw * 0.55 - 10, oben + 16 + (unten - oben) * 0.32, 22, kopfArt);
        c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(x2 - fw * 0.5, oben + 16); c.lineTo(x2 - fw * 0.3, oben + 16); c.lineTo(x2 - fw * 0.6, oben + 120); c.lineTo(x2 - fw * 0.8, oben + 120); c.fill();
        c.restore();
        M.rr(c, x2 - fw - 10, oben + 16, fw, (unten - oben) * 0.4, 10); c.lineWidth = 5; c.strokeStyle = L; c.stroke();
        M.linie(c, x1 + 12, oben + (unten - oben) * 0.6, x1 + 34, oben + (unten - oben) * 0.6, L, 5);   // door handle
    }

    // ---------- vehicles (local units, ground y = 0, facing right) ----------
    var MAL = {};

    // Look of the emergency vehicles: Germany. Fire: red RAL 3000 with white, two axles, roller shutters,
    // FEUERWEHR / 112. Police: estate car in silver and traffic blue (RAL 5017) with a neon yellow line. Ambulance: box body
    // on a van, white with bright red and bright yellow. '#fffffe' = white lettering the paint shop must not colour.
    var NEON = '#e6f032';
    MAL.feuerwehr = function (c, z) {
        var rot = z.farbe || '#c8202a', f = z.federn || 0;
        radkasten(c, 160, -40, 42); radkasten(c, -118, -40, 42);
        c.save(); c.translate(0, f);
        chassis(c, -225, 225, -30);
        M.box(c, -228, -196, 335, 158, 10, rot);
        schrift(c, 'FEUERWEHR', -60, -179, 25, '#fffffe');
        [-214, -108, -2].forEach(function (x) {            // aluminium roller shutters with a bar handle
            M.box(c, x, -162, 96, 84, 5, '#e4e8ec', 4);
            c.strokeStyle = '#b8c0c8'; c.lineWidth = 3;
            for (var y = -152; y < -90; y += 11) { c.beginPath(); c.moveTo(x + 4, y); c.lineTo(x + 92, y); c.stroke(); }
            M.box(c, x + 26, -89, 44, 6, 3, '#6c757d', 0);
        });
        lkwKabine(c, z, 108, 232, -208, -38, rot, 'feuerwehr');
        schrift(c, '112', 176, -104, 24, '#fffffe');
        streifen(c, -226, -70, 456, 11, '#fffffe'); streifen(c, -226, -59, 456, 6, NEON);
        M.linie(c, 108, -200, 108, -40, L, 5);
        M.box(c, 206, -52, 36, 22, 6, '#f1f3f5', 4);        // white bumper
        scheinwerfer(c, 228, -88, z, true);
        ruecklicht(c, -226, -110);
        // aluminium ladder on the roof
        M.box(c, -205, -212, 290, 12, 4, '#ced4da', 4);
        c.strokeStyle = L; c.lineWidth = 3;
        for (var x = -195; x < 80; x += 22) { c.beginPath(); c.moveTo(x, -212); c.lineTo(x, -200); c.stroke(); }
        if (z.werfer != null) {
            var p = FZ.punkt('feuerwehr', 'werferFuss', z);
            M.box(c, p.x - 18, p.y - 4, 36, 18, 6, '#adb5bd', 4);
            c.save(); c.translate(p.x, p.y); c.rotate(-z.werfer);
            M.box(c, -6, -8, 62, 16, 6, '#ced4da', 4); M.box(c, 52, -10, 14, 20, 4, '#868e96', 4);
            c.restore();
        }
        blaulicht(c, 132, -208, z, 0); blaulicht(c, 206, -208, z, 1);
        c.restore();
        rad(c, 160, -40, 42, z.rad || 0); rad(c, -118, -40, 42, z.rad || 0);
    };

    MAL.leiter = function (c, z) {
        var rot = z.farbe || '#c8202a', f = z.federn || 0;
        radkasten(c, 180, -40, 42); radkasten(c, -132, -40, 42);
        c.save(); c.translate(0, f);
        chassis(c, -250, 250, -30);
        M.box(c, -258, -140, 400, 102, 10, rot);
        [-242, -158, 56].forEach(function (x) { M.box(c, x, -128, 72, 50, 5, '#e4e8ec', 4); M.box(c, x + 18, -88, 36, 5, 2, '#6c757d', 0); });
        schrift(c, 'FEUERWEHR', -14, -103, 21, '#fffffe');
        lkwKabine(c, z, 136, 262, -200, -38, rot, 'feuerwehr');
        schrift(c, '112', 204, -98, 24, '#fffffe');
        streifen(c, -256, -68, 516, 11, '#fffffe'); streifen(c, -256, -57, 516, 6, NEON);
        M.linie(c, 136, -192, 136, -40, L, 5);
        M.box(c, 236, -52, 36, 22, 6, '#f1f3f5', 4);
        scheinwerfer(c, 258, -86, z, true);
        ruecklicht(c, -256, -100);
        // turntable
        M.box(c, -215, -170, 100, 34, 10, '#adb5bd');
        M.kreis(c, -165, -170, 26, '#868e96', 5);
        blaulicht(c, 156, -200, z, 0); blaulicht(c, 242, -200, z, 1);
        // ladder: base section + fly section
        var w = z.winkel || 0, aus = z.aus || 0, laenge = 380 + aus * 560;
        c.save(); c.translate(-165, -170); c.rotate(-w);
        // hydraulic ram
        M.box(c, 30, 6, 90, 14, 6, '#ced4da', 4);
        function teil(x0, len, farbe) {
            M.box(c, x0, -20, len, 26, 6, farbe, 5);
            c.strokeStyle = L; c.lineWidth = 3;
            for (var x = x0 + 14; x < x0 + len - 6; x += 24) { c.beginPath(); c.moveTo(x, -17); c.lineTo(x, 3); c.stroke(); }
        }
        if (aus > 0.01) { teil(380 * 0.85 - 10, laenge - 380 * 0.85 + 10, '#f1f3f5'); }
        teil(-10, 390, '#dee2e6');
        c.restore();
        // basket at the tip stays level
        if (z.korb !== false) {
            var k = FZ.punkt('leiter', 'korb', z);
            if (z.korbPerson) { M.person(c, k.x, k.y - 6, 0.55, z.korbPerson, { winken: 1, t: z.licht || 0 }); }
            M.box(c, k.x - 40, k.y - 46, 80, 46, 8, M.rgba('#f1f3f5', 0.85), 5);
            c.strokeStyle = L; c.lineWidth = 3;
            [-20, 0, 20].forEach(function (d) { c.beginPath(); c.moveTo(k.x + d, k.y - 44); c.lineTo(k.x + d, k.y - 2); c.stroke(); });
        }
        c.restore();
        rad(c, 180, -40, 42, z.rad || 0); rad(c, -132, -40, 42, z.rad || 0);
    };

    MAL.polizei = function (c, z) {
        var f = z.federn || 0, blau = z.farbe || '#005fa3';
        function karosse() {
            c.beginPath();
            c.moveTo(-174, -40); c.lineTo(-174, -98); c.quadraticCurveTo(-174, -112, -166, -118); c.lineTo(-146, -154); c.quadraticCurveTo(-141, -162, -128, -162);
            c.lineTo(34, -162); c.quadraticCurveTo(50, -162, 60, -153); c.lineTo(104, -112); c.lineTo(158, -103); c.quadraticCurveTo(178, -99, 178, -80); c.lineTo(178, -40); c.closePath();
        }
        radkasten(c, 110, -33, 34); radkasten(c, -108, -33, 34);
        c.save(); c.translate(0, f);
        karosse(); M.fuell(c, '#cfd6de');                                  // silver
        c.save(); c.clip();
        c.fillStyle = blau;
        c.fillRect(-180, -94, 370, 46);                                      // blue flank
        c.beginPath(); c.moveTo(70, -94); c.lineTo(104, -114); c.lineTo(190, -104); c.lineTo(190, -80); c.lineTo(70, -80); c.fill();      // blue bonnet
        c.fillStyle = NEON; c.fillRect(-180, -48, 370, 7); c.fillRect(-180, -97, 250, 4);
        c.restore();
        karosse(); c.lineWidth = LW; c.strokeStyle = L; c.stroke();
        schrift(c, 'POLIZEI', -14, -70, 31, '#fffffe');
        // windows of an estate car
        c.save(); c.beginPath(); c.moveTo(8, -150); c.lineTo(36, -150); c.lineTo(80, -112); c.lineTo(8, -112); c.closePath(); c.clip();
        c.fillStyle = GLAS; c.fillRect(0, -154, 90, 50); fahrer(c, z, 36, -122, 19, 'polizei'); c.restore();
        c.beginPath(); c.moveTo(8, -150); c.lineTo(36, -150); c.lineTo(80, -112); c.lineTo(8, -112); c.closePath(); c.lineWidth = 5; c.strokeStyle = L; c.stroke();
        glasPoly(c, [-4, -150, -66, -150, -66, -112, -4, -112]);
        glasPoly(c, [-78, -150, -126, -150, -146, -112, -78, -112]);
        M.linie(c, 2, -154, 2, -46, L, 4); M.linie(c, -72, -154, -72, -78, L, 4);
        M.linie(c, 16, -101, 34, -101, L, 4); M.linie(c, -58, -101, -40, -101, L, 4);
        scheinwerfer(c, 170, -88, z);
        ruecklicht(c, -170, -104);
        M.box(c, 152, -48, 30, 14, 5, '#8d99ae', 3); M.box(c, -180, -48, 28, 14, 5, '#8d99ae', 3);
        M.linie(c, -110, -166, 20, -166, '#6c757d', 4);                      // roof rail
        lichtbalken(c, -4, -174, 92, z);
        c.restore();
        rad(c, 110, -33, 34, z.rad || 0); rad(c, -108, -33, 34, z.rad || 0);
    };

    MAL.kranken = function (c, z) {
        var f = z.federn || 0, LEUCHTROT = '#f5331f';
        radkasten(c, 140, -34, 35); radkasten(c, -125, -34, 35);
        c.save(); c.translate(0, f);
        chassis(c, -195, 200, -28);
        M.box(c, -204, -226, 302, 188, 12, '#ffffff');
        c.save(); M.rr(c, -204, -226, 302, 188, 12); c.clip();
        c.fillStyle = LEUCHTROT; c.fillRect(-206, -132, 310, 36);
        c.fillStyle = NEON; c.fillRect(-206, -140, 310, 8); c.fillRect(-206, -96, 310, 8);
        for (var x = -206; x < 110; x += 36) { c.fillStyle = LEUCHTROT; c.beginPath(); c.moveTo(x, -38); c.lineTo(x + 18, -38); c.lineTo(x + 34, -56); c.lineTo(x + 16, -56); c.fill(); }      // slanted warning marks along the sill
        c.restore();
        M.rr(c, -204, -226, 302, 188, 12); c.lineWidth = LW; c.strokeStyle = L; c.stroke();
        schrift(c, 'RETTUNGSDIENST', -53, -113, 29, '#fffffe');
        schrift(c, '112', 52, -176, 34, LEUCHTROT);
        M.herz(c, -52, -180, 28, LEUCHTROT, 4);
        c.beginPath(); c.moveTo(-76, -180); c.lineTo(-62, -180); c.lineTo(-56, -193); c.lineTo(-48, -165); c.lineTo(-42, -180); c.lineTo(-28, -180);
        c.strokeStyle = '#fffffe'; c.lineWidth = 4; c.stroke();
        glas(c, -184, -206, 62, 48, 8);
        // van cab with a short bonnet
        function kabine() { c.beginPath(); c.moveTo(96, -38); c.lineTo(96, -178); c.lineTo(130, -178); c.quadraticCurveTo(142, -178, 149, -168); c.lineTo(182, -112); c.lineTo(202, -103); c.quadraticCurveTo(212, -98, 212, -84); c.lineTo(212, -38); c.closePath(); }
        kabine(); M.fuell(c, '#ffffff');
        c.save(); c.clip(); c.fillStyle = LEUCHTROT; c.fillRect(94, -88, 130, 22); c.fillStyle = NEON; c.fillRect(94, -66, 130, 7); c.restore();
        kabine(); c.lineWidth = LW; c.strokeStyle = L; c.stroke();
        function scheibe() { c.beginPath(); c.moveTo(108, -166); c.lineTo(134, -166); c.lineTo(166, -112); c.lineTo(108, -112); c.closePath(); }
        c.save(); scheibe(); c.clip(); c.fillStyle = GLAS; c.fillRect(100, -170, 90, 70); fahrer(c, z, 131, -128, 18, 'sani'); c.restore();
        scheibe(); c.lineWidth = 5; c.strokeStyle = L; c.stroke();
        M.linie(c, 112, -99, 128, -99, L, 4);
        M.box(c, 192, -50, 28, 18, 6, '#6c757d', 4);
        scheinwerfer(c, 205, -80, z);
        ruecklicht(c, -202, -80);
        lichtbalken(c, 60, -234, 74, z); blaulicht(c, -184, -226, z, 1);
        c.restore();
        rad(c, 140, -34, 35, z.rad || 0); rad(c, -125, -34, 35, z.rad || 0);
    };

    MAL.bagger = function (c, z) {
        var gelb = z.farbe || '#ffc300', f = z.federn || 0;
        // tracks
        M.box(c, -165, -74, 330, 74, 37, '#3d405b');
        var off = ((z.kette != null ? z.kette : (z.rad || 0) * 30) % 30 + 30) % 30;
        c.save(); M.rr(c, -165, -74, 330, 74, 37); c.clip();
        c.fillStyle = '#2b2d42';
        for (var x = -200 + off; x < 200; x += 30) { c.fillRect(x, -76, 12, 10); c.fillRect(x, -10, 12, 12); }
        c.restore();
        M.rr(c, -165, -74, 330, 74, 37); c.lineWidth = LW; c.strokeStyle = L; c.stroke();
        [-122, -60, 0, 60, 122].forEach(function (x, i) { M.kreis(c, x, -37, i === 0 || i === 4 ? 28 : 16, '#8d99ae', 4); M.kreis(c, x, -37, 6, '#4a4e69', 0); });
        c.save(); c.translate(0, f);
        // turntable and upper body
        M.box(c, -60, -92, 140, 22, 6, '#4a4e69', 4);
        c.beginPath(); c.moveTo(-170, -90); c.lineTo(-170, -150); c.quadraticCurveTo(-170, -168, -150, -168); c.lineTo(134, -168); c.quadraticCurveTo(154, -168, 154, -148); c.lineTo(154, -90); c.closePath();
        M.fuell(c, gelb);
        M.box(c, -178, -160, 40, 70, 16, M.ton(gelb, -0.2));        // counterweight
        c.strokeStyle = M.ton(gelb, -0.35); c.lineWidth = 4;
        for (var g = -125; g < -40; g += 16) { c.beginPath(); c.moveTo(g, -150); c.lineTo(g, -112); c.stroke(); }
        M.box(c, -95, -196, 14, 30, 4, '#555b6e', 4);              // exhaust
        // cab
        M.box(c, 20, -262, 104, 172, 14, gelb);
        c.save(); M.rr(c, 34, -248, 78, 92, 10); c.clip(); c.fillStyle = GLAS; c.fillRect(30, -250, 90, 100);
        fahrer(c, z, 70, -192, 23, 'bau');
        c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(80, -248); c.lineTo(96, -248); c.lineTo(66, -156); c.lineTo(50, -156); c.fill(); c.restore();
        M.rr(c, 34, -248, 78, 92, 10); c.lineWidth = 5; c.strokeStyle = L; c.stroke();
        blaulicht(c, 72, -262, z, 0, '#ff9f1c');
        // boom, stick, bucket
        var p = FZ.punkt('bagger', 'alle', z);
        // boom cylinder
        M.linie(c, 146, -98, (p.b0.x + p.b1.x) / 2, (p.b0.y + p.b1.y) / 2 + 10, '#555b6e', 16);
        M.linie(c, 146, -98, (p.b0.x * 0.4 + p.b1.x * 0.6), (p.b0.y * 0.4 + p.b1.y * 0.6) + 8, '#dee2e6', 7);
        balken(c, p.b0, p.b1, 40, 30, gelb);
        balken(c, p.b1, p.b2, 30, 22, gelb);
        M.linie(c, (p.b0.x + p.b1.x) / 2, (p.b0.y + p.b1.y) / 2 - 12, p.b1.x + Math.cos(p.a2) * 50, p.b1.y - Math.sin(p.a2) * 50 - 6, '#dee2e6', 7);
        loeffel(c, p.b2.x, p.b2.y, p.a3, z.ladung || 0);
        M.kreis(c, p.b1.x, p.b1.y, 12, '#8d99ae', 4);
        M.kreis(c, p.b2.x, p.b2.y, 10, '#8d99ae', 4);
        M.kreis(c, p.b0.x, p.b0.y, 13, '#8d99ae', 4);
        c.restore();
    };
    function balken(c, a, b, d0, d1, farbe) {     // tapered beam from a to b
        var dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l;
        c.beginPath();
        c.moveTo(a.x + nx * d0 / 2, a.y + ny * d0 / 2); c.lineTo(b.x + nx * d1 / 2, b.y + ny * d1 / 2);
        c.arc(b.x, b.y, d1 / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true);
        c.lineTo(a.x - nx * d0 / 2, a.y - ny * d0 / 2);
        c.arc(a.x, a.y, d0 / 2, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI, true);
        c.closePath(); M.fuell(c, farbe);
    }
    // bucket at the end of the stick; winkel = direction the opening points (world angle, up positive)
    function loeffel(c, x, y, winkel, ladung) {
        c.save(); c.translate(x, y); c.rotate(-winkel);
        // in local coords the bucket hangs along +x, opening towards -y
        c.beginPath(); c.moveTo(-8, -14); c.lineTo(70, -30); c.quadraticCurveTo(84, 30, 20, 34); c.quadraticCurveTo(-12, 30, -8, -14); c.closePath();
        M.fuell(c, '#ffc300');
        if (ladung > 0.02) {
            c.beginPath(); c.moveTo(4, -16); c.quadraticCurveTo(36, -30 - 26 * ladung, 68, -30); c.lineTo(66, -22); c.quadraticCurveTo(36, -18, 4, -10); c.closePath();
            M.fuell(c, '#8d5524', 4);
        }
        c.fillStyle = '#adb5bd';
        for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(66 - i * 2, -30 + i * 13); c.lineTo(84 - i * 2, -26 + i * 13); c.lineTo(68 - i * 2, -20 + i * 13); c.fill(); }
        c.restore();
    }

    MAL.kipper = function (c, z) {
        var farbe = z.farbe || '#f77f00', f = z.federn || 0;
        radkasten(c, 175, -38, 38); radkasten(c, -95, -38, 38); radkasten(c, -170, -38, 38);
        c.save(); c.translate(0, f);
        chassis(c, -215, 230, -30);
        lkwKabine(c, z, 118, 236, -205, -36, farbe, 'bau');
        stossstange(c, 220, -30, 24);
        scheinwerfer(c, 232, -84, z, true);
        blaulicht(c, 180, -205, z, 0, '#ff9f1c');
        // dump body around its hinge at the back
        var k = (z.kipp || 0) * 0.95;
        if (k > 0.02) {   // hydraulic ram
            var hx = -40, hy = -58, ex = -210 + Math.cos(k) * 160, ey = -54 - Math.sin(k) * 160;
            M.linie(c, hx, hy, ex, ey, '#555b6e', 14); M.linie(c, hx, hy, hx + (ex - hx) * 0.55, hy + (ey - hy) * 0.55, '#dee2e6', 7);
        }
        c.save(); c.translate(-214, -54); c.rotate(-k);
        // load
        if ((z.ladung || 0) > 0.02) {
            var hh = 18 + 60 * z.ladung;
            c.beginPath(); c.moveTo(12, -100); c.quadraticCurveTo(80, -100 - hh, 160, -100 - hh * 0.9); c.quadraticCurveTo(250, -100 - hh, 316, -100); c.closePath();
            M.fuell(c, z.ladungFarbe || '#8d5524', 4);
            c.fillStyle = M.ton(z.ladungFarbe || '#8d5524', -0.25);
            [[60, -112], [140, -100 - hh * 0.7], [230, -116], [190, -104]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 7, 0, TAU); c.fill(); });
        }
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -112); c.lineTo(330, -112); c.lineTo(330, -10); c.lineTo(310, 0); c.closePath();
        M.fuell(c, '#ffc300');
        c.strokeStyle = M.ton('#ffc300', -0.3); c.lineWidth = 5;
        [60, 125, 190, 255].forEach(function (x) { c.beginPath(); c.moveTo(x, -104); c.lineTo(x, -8); c.stroke(); });
        M.box(c, 300, -130, 46, 30, 6, '#ffc300');      // cab guard
        c.restore();
        c.restore();
        rad(c, 175, -38, 38, z.rad || 0); rad(c, -95, -38, 38, z.rad || 0); rad(c, -170, -38, 38, z.rad || 0);
    };

    MAL.abschlepp = function (c, z) {
        var farbe = z.farbe || '#ffb703', f = z.federn || 0;
        radkasten(c, 165, -38, 38); radkasten(c, -140, -38, 38);
        c.save(); c.translate(0, f);
        chassis(c, -215, 220, -30);
        M.box(c, -222, -96, 330, 58, 8, '#495057');
        warnstreifen(c, -220, -94, 60, 22);
        lkwKabine(c, z, 104, 226, -200, -36, farbe, 'mann');
        streifen(c, 105, -72, 120, 10, '#2b2d42');
        stossstange(c, 210, -30, 24);
        scheinwerfer(c, 222, -84, z, true);
        blaulicht(c, 126, -200, z, 0, '#ff9f1c'); blaulicht(c, 204, -200, z, 1, '#ff9f1c');
        // crane
        var p = FZ.punkt('abschlepp', 'alle', z);
        M.box(c, -150, -140, 50, 46, 8, farbe);
        balken(c, { x: -125, y: -130 }, p.spitze, 34, 24, farbe);
        M.kreis(c, -125, -130, 11, '#8d99ae', 4);
        M.kreis(c, p.spitze.x, p.spitze.y, 9, '#8d99ae', 4);
        M.linie(c, p.spitze.x, p.spitze.y, p.haken.x, p.haken.y, '#343a40', 4);
        if (z.haken !== false) {
            c.beginPath(); c.arc(p.haken.x, p.haken.y + 14, 13, -0.4 * Math.PI, 1.1 * Math.PI); c.lineWidth = 7; c.strokeStyle = '#495057'; c.stroke();
            M.box(c, p.haken.x - 8, p.haken.y - 6, 16, 14, 4, '#adb5bd', 3);
        }
        c.restore();
        rad(c, 165, -38, 38, z.rad || 0); rad(c, -140, -38, 38, z.rad || 0);
    };

    MAL.radlader = function (c, z) {
        var gelb = z.farbe || '#ffc300', f = z.federn || 0;
        c.save(); c.translate(0, f);
        // rear body with engine
        c.beginPath(); c.moveTo(-195, -70); c.lineTo(-195, -165); c.quadraticCurveTo(-195, -180, -180, -180); c.lineTo(-20, -180); c.lineTo(-20, -70); c.closePath();
        M.fuell(c, gelb);
        c.strokeStyle = M.ton(gelb, -0.35); c.lineWidth = 4;
        for (var g = -175; g < -110; g += 15) { c.beginPath(); c.moveTo(g, -166); c.lineTo(g, -126); c.stroke(); }
        M.box(c, -150, -210, 14, 32, 4, '#555b6e', 4);
        // cab
        M.box(c, -80, -292, 120, 120, 14, gelb);
        c.save(); M.rr(c, -66, -280, 92, 90, 10); c.clip(); c.fillStyle = GLAS; c.fillRect(-70, -284, 100, 100);
        fahrer(c, z, -22, -226, 22, 'bau'); c.restore();
        M.rr(c, -66, -280, 92, 90, 10); c.lineWidth = 5; c.strokeStyle = L; c.stroke();
        blaulicht(c, -20, -292, z, 0, '#ff9f1c');
        // front frame
        M.box(c, -30, -150, 170, 74, 12, M.ton(gelb, -0.1));
        // arm and bucket
        var p = FZ.punkt('radlader', 'alle', z);
        balken(c, { x: 40, y: -150 }, p.schaufel, 34, 28, gelb);
        M.kreis(c, 40, -150, 12, '#8d99ae', 4);
        c.save(); c.translate(p.schaufel.x, p.schaufel.y); c.rotate((z.kipp || 0) * 1.4 - (z.schaufel || 0) * 0.4);
        c.beginPath(); c.moveTo(-10, -60); c.lineTo(40, -64); c.quadraticCurveTo(80, -40, 84, 30); c.lineTo(-10, 30); c.closePath();
        M.fuell(c, gelb);
        if ((z.ladung || 0) > 0.02) { c.beginPath(); c.moveTo(0, -60); c.quadraticCurveTo(30, -60 - 34 * z.ladung, 60, -50); c.lineTo(40, -50); c.closePath(); M.fuell(c, '#8d5524', 4); }
        c.fillStyle = '#adb5bd'; c.fillRect(78, 20, 14, 10);
        c.restore();
        M.kreis(c, p.schaufel.x, p.schaufel.y, 10, '#8d99ae', 4);
        c.restore();
        rad(c, 120, -56, 56, z.rad || 0, '#ffd166'); rad(c, -120, -56, 56, z.rad || 0, '#ffd166');
    };

    MAL.betonmischer = function (c, z) {
        var farbe = z.farbe || '#e9ecef', f = z.federn || 0;
        radkasten(c, 180, -38, 38); radkasten(c, -110, -38, 38); radkasten(c, -180, -38, 38);
        c.save(); c.translate(0, f);
        chassis(c, -220, 235, -30);
        lkwKabine(c, z, 128, 240, -205, -36, '#e63946', 'bau');
        stossstange(c, 224, -30, 24);
        scheinwerfer(c, 236, -84, z, true);
        // drum stand
        M.poly(c, [-200, -56, -180, -120, -160, -56], '#868e96', 4);
        M.poly(c, [80, -56, 96, -150, 112, -56], '#868e96', 4);
        // drum: barrel tilted up to the back
        c.save(); c.translate(-50, -150); c.rotate(0.12);
        c.beginPath(); c.moveTo(-170, -40); c.quadraticCurveTo(-60, -100, 60, -86); c.quadraticCurveTo(160, -70, 170, 0);
        c.quadraticCurveTo(160, 70, 60, 86); c.quadraticCurveTo(-60, 100, -170, 40); c.closePath();
        M.fuell(c, farbe);
        c.save(); c.clip();
        var off = ((z.trommel || 0) * 40) % 80;
        c.fillStyle = '#f77f00';
        for (var x = -260 + off; x < 220; x += 80) { c.beginPath(); c.moveTo(x, -110); c.lineTo(x + 34, -110); c.lineTo(x + 94, 110); c.lineTo(x + 60, 110); c.fill(); }
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-200, -70, 400, 22);
        c.restore();
        c.beginPath(); c.moveTo(-170, -40); c.quadraticCurveTo(-60, -100, 60, -86); c.quadraticCurveTo(160, -70, 170, 0);
        c.quadraticCurveTo(160, 70, 60, 86); c.quadraticCurveTo(-60, 100, -170, 40); c.closePath(); c.lineWidth = LW; c.strokeStyle = L; c.stroke();
        M.ellipse(c, -172, 0, 16, 40, '#adb5bd', 5);
        c.restore();
        M.poly(c, [-228, -120, -250, -60, -236, -56, -214, -112], '#868e96', 4);   // chute
        c.restore();
        rad(c, 180, -38, 38, z.rad || 0); rad(c, -110, -38, 38, z.rad || 0); rad(c, -180, -38, 38, z.rad || 0);
    };

    MAL.muell = function (c, z) {
        var farbe = z.farbe || '#f77f00', f = z.federn || 0;
        radkasten(c, 180, -38, 38); radkasten(c, -130, -38, 38);
        c.save(); c.translate(0, f);
        chassis(c, -220, 235, -30);
        c.beginPath(); c.moveTo(-226, -40); c.lineTo(-226, -200); c.quadraticCurveTo(-226, -236, -190, -236); c.lineTo(110, -236); c.lineTo(122, -40); c.closePath();
        M.fuell(c, farbe);
        streifen(c, -224, -100, 344, 12, '#ffffff');
        c.strokeStyle = M.ton(farbe, -0.25); c.lineWidth = 5;
        [-150, -70, 10, 90].forEach(function (x) { c.beginPath(); c.moveTo(x, -226); c.lineTo(x, -112); c.stroke(); });
        lkwKabine(c, z, 124, 240, -200, -36, farbe, 'mann');
        streifen(c, 125, -72, 114, 10, '#ffffff');
        stossstange(c, 224, -30, 24);
        scheinwerfer(c, 236, -84, z, true);
        blaulicht(c, 146, -200, z, 0, '#ff9f1c');
        // rear loader with a bin
        var hb = z.heben || 0;
        M.box(c, -238, -150, 22, 110, 6, '#495057');
        if (z.tonne !== false) {
            c.save(); c.translate(-250, -60 - hb * 140); c.rotate(hb * 2.2);
            M.box(c, -40, -70, 44, 70, 6, '#2a9d8f'); M.box(c, -44, -78, 52, 12, 4, '#21867a');
            c.restore();
        }
        warnstreifen(c, -236, -60, 26, 20);
        c.restore();
        rad(c, 180, -38, 38, z.rad || 0); rad(c, -130, -38, 38, z.rad || 0);
    };

    MAL.hubschrauber = function (c, z) {
        var pol = z.art !== 'rettung', haupt = z.farbe || (pol ? '#005fa3' : '#e63946'), neben = pol ? '#cfd6de' : '#ffffff';
        var r = z.rotor || 0;
        // skids
        M.linie(c, -60, -28, -48, -8, L, 7); M.linie(c, 60, -28, 70, -8, L, 7);
        c.beginPath(); c.moveTo(-110, -6); c.lineTo(110, -6); c.quadraticCurveTo(130, -6, 134, -22); c.lineWidth = 9; c.strokeStyle = L; c.stroke();
        // tail
        c.beginPath(); c.moveTo(-50, -120); c.lineTo(-215, -112); c.lineTo(-215, -94); c.lineTo(-50, -70); c.closePath(); M.fuell(c, neben);
        M.poly(c, [-195, -110, -235, -170, -215, -170, -175, -112], haupt);
        M.ellipse(c, -222, -118, 10 + 22 * Math.abs(Math.cos(r * 1.7)), 30, 'rgba(70,70,90,.35)', 0);
        M.kreis(c, -222, -118, 6, '#555b6e', 3);
        // pod
        c.beginPath(); c.moveTo(-70, -60); c.quadraticCurveTo(-80, -140, -10, -148); c.lineTo(70, -148); c.quadraticCurveTo(140, -140, 150, -76); c.quadraticCurveTo(150, -34, 100, -32); c.lineTo(-40, -32); c.quadraticCurveTo(-70, -34, -70, -60); c.closePath();
        M.fuell(c, neben);
        c.save(); c.clip(); c.fillStyle = haupt; c.fillRect(-90, -88, 260, 60); c.restore();
        c.beginPath(); c.moveTo(-70, -60); c.quadraticCurveTo(-80, -140, -10, -148); c.lineTo(70, -148); c.quadraticCurveTo(140, -140, 150, -76); c.quadraticCurveTo(150, -34, 100, -32); c.lineTo(-40, -32); c.quadraticCurveTo(-70, -34, -70, -60); c.closePath();
        c.lineWidth = LW; c.strokeStyle = L; c.stroke();
        // cockpit bubble
        c.save(); c.beginPath(); c.moveTo(60, -140); c.quadraticCurveTo(128, -136, 140, -90); c.lineTo(60, -90); c.closePath(); c.clip();
        c.fillStyle = GLAS; c.fillRect(50, -150, 100, 70); fahrer(c, z, 92, -110, 18, pol ? 'polizei' : 'sani'); c.restore();
        c.beginPath(); c.moveTo(60, -140); c.quadraticCurveTo(128, -136, 140, -90); c.lineTo(60, -90); c.closePath(); c.lineWidth = 5; c.strokeStyle = L; c.stroke();
        glas(c, -20, -134, 60, 40, 8);
        if (pol) { schrift(c, 'POLIZEI', 40, -60, 20, '#fff'); } else { M.herz(c, 40, -62, 14, '#fff', 0); }
        blaulicht(c, 10, -32 + 14, z, 0);
        // rotor
        M.box(c, 2, -172, 16, 26, 4, '#555b6e', 4);
        var a1 = Math.cos(r) * 210, a2 = Math.cos(r + Math.PI / 2) * 210;
        c.fillStyle = '#343a40';
        [a1, a2].forEach(function (a) { M.box(c, 10 + Math.min(0, a), -180, Math.abs(a) + 1, 9, 4, '#343a40', 0); M.box(c, 10 - Math.max(0, a), -180, Math.abs(a) + 1, 9, 4, '#343a40', 0); });
        c.fillStyle = 'rgba(52,58,64,.12)'; c.fillRect(-200, -182, 420, 13);
        M.kreis(c, 10, -176, 9, '#868e96', 3);
    };

    var AUTOFARBEN = ['#e63946', '#4cc9f0', '#ffb703', '#2a9d8f', '#9b5de5', '#f15bb5', '#43aa8b', '#f77f00', '#577590'];
    var TAXI = '#ecdcb9';           // light ivory, RAL 1015: the colour of German taxis
    AUTOFARBEN.push(TAXI);
    FZ.AUTOFARBEN = AUTOFARBEN; FZ.TAXI = TAXI;
    MAL.auto = function (c, z) {
        var farbe = z.farbe || '#4cc9f0', form = z.form || 0, f = z.federn || 0;
        var vx = form === 2 ? 110 : 100, hx = form === 2 ? -110 : -100;
        radkasten(c, vx, -30, 30); radkasten(c, hx, -30, 30);
        c.save(); c.translate(0, f);
        c.beginPath();
        if (form === 0) {             // small hatchback
            c.moveTo(-150, -40); c.lineTo(-150, -96); c.quadraticCurveTo(-148, -140, -110, -142); c.lineTo(10, -142); c.quadraticCurveTo(40, -140, 70, -100); c.lineTo(140, -92); c.quadraticCurveTo(160, -88, 160, -66); c.lineTo(160, -40);
        } else if (form === 1) {      // saloon
            c.moveTo(-165, -40); c.lineTo(-165, -84); c.quadraticCurveTo(-160, -98, -130, -100); c.lineTo(-90, -102); c.lineTo(-56, -138); c.lineTo(40, -138); c.lineTo(80, -102); c.lineTo(150, -96); c.quadraticCurveTo(168, -92, 168, -70); c.lineTo(168, -40);
        } else {                      // van
            c.moveTo(-160, -40); c.lineTo(-160, -160); c.quadraticCurveTo(-160, -176, -140, -176); c.lineTo(80, -176); c.quadraticCurveTo(110, -176, 130, -130); c.lineTo(160, -104); c.lineTo(164, -40);
        }
        c.closePath(); M.fuell(c, farbe);
        if (farbe === TAXI) { var ty = form === 0 ? -142 : form === 1 ? -138 : -176; M.box(c, -44, ty - 19, 60, 20, 6, '#ffd23f', 4); schrift(c, 'TAXI', -14, ty - 8, 16, '#2b2d42'); }
        if (form === 0) { glasPoly(c, [-136, -100, -132, -130, -60, -130, -60, -100]); glasPoly(c, [-48, -100, -48, -130, 8, -130, 52, -100]); fahrer(c, z, 4, -112, 15, 'mann'); }
        else if (form === 1) { glasPoly(c, [-80, -104, -52, -128, -12, -128, -12, -104]); glasPoly(c, [0, -104, 0, -128, 36, -128, 66, -104]); fahrer(c, z, 22, -114, 14, 'frau'); }
        else { glas(c, -146, -160, 60, 46, 8); glas(c, -72, -160, 60, 46, 8); glasPoly(c, [0, -116, 0, -160, 80, -160, 116, -116]); fahrer(c, z, 46, -134, 16, 'mann'); }
        M.linie(c, form === 2 ? -10 : -8, -46, form === 2 ? -10 : -8, form === 2 ? -112 : -100, L, 4);
        scheinwerfer(c, form === 1 ? 160 : 154, -78, z);
        ruecklicht(c, form === 1 ? -160 : -154, -80);
        M.box(c, 140, -48, 30, 12, 5, '#adb5bd', 3); M.box(c, -168, -48, 30, 12, 5, '#adb5bd', 3);
        c.restore();
        rad(c, vx, -30, 30, z.rad || 0); rad(c, hx, -30, 30, z.rad || 0);
    };

    MAL.bus = function (c, z) {         // low-floor city bus: one long band of glass, two double doors, line number in lights
        var farbe = z.farbe || '#00897b', f = z.federn || 0, x, i;
        radkasten(c, 190, -36, 37); radkasten(c, -178, -36, 37);
        c.save(); c.translate(0, f);
        M.box(c, -274, -236, 552, 202, 20, '#f4f6f8');
        c.save(); M.rr(c, -274, -236, 552, 202, 20); c.clip();
        c.fillStyle = farbe; c.fillRect(-280, -96, 570, 70);
        c.beginPath(); c.moveTo(-280, -236); c.lineTo(-170, -236); c.lineTo(-236, -96); c.lineTo(-280, -96); c.fill();      // swoosh at the back
        c.restore();
        M.rr(c, -274, -236, 552, 202, 20); c.lineWidth = LW; c.strokeStyle = L; c.stroke();
        M.box(c, -200, -212, 472, 96, 10, '#33415c', 5);                                                                          // dark band
        for (x = -192, i = 0; x < 190; x += 74, i++) {
            glas(c, x, -204, 66, 80, 5);
            if (z.fahrer !== false && i !== 2 && i < 5) { c.save(); M.rr(c, x, -204, 66, 80, 5); c.clip(); M.kopf(c, x + 33, -146, 17, ['kind', 'oma', '', 'kind2', 'opa'][i]); c.restore(); }
        }
        c.save(); M.rr(c, 184, -204, 82, 92, 8); c.clip(); c.fillStyle = GLAS; c.fillRect(184, -204, 82, 92); fahrer(c, z, 224, -146, 20, 'mann'); c.restore();
        M.rr(c, 184, -204, 82, 92, 8); c.lineWidth = 5; c.strokeStyle = L; c.stroke();
        [-44, 104].forEach(function (tx) { M.box(c, tx, -204, 66, 162, 5, GLAS, 5); M.linie(c, tx + 33, -204, tx + 33, -42, L, 5); });      // double doors down to the floor
        M.box(c, 20, -233, 80, 19, 4, '#15171f', 3); schrift(c, '5 ZOO', 60, -223, 15, '#ffb703');
        scheinwerfer(c, 270, -62, z, true);
        ruecklicht(c, -270, -120);
        c.restore();
        rad(c, 190, -36, 37, z.rad || 0); rad(c, -178, -36, 37, z.rad || 0);
    };

    MAL.traktor = function (c, z) {
        var farbe = z.farbe || '#2a9d8f', f = z.federn || 0;
        c.save(); c.translate(0, f);
        M.box(c, -40, -126, 186, 60, 14, farbe);
        c.strokeStyle = M.ton(farbe, -0.3); c.lineWidth = 4;
        for (var g = 60; g < 140; g += 14) { c.beginPath(); c.moveTo(g, -116); c.lineTo(g, -80); c.stroke(); }
        M.box(c, 100, -170, 12, 48, 4, '#555b6e', 4);
        // cab frame
        M.box(c, -100, -220, 104, 110, 10, M.rgba('#bde0fe', 0.7));
        M.box(c, -108, -226, 120, 16, 6, farbe);
        M.linie(c, -96, -212, -96, -110, farbe, 10); M.linie(c, 0, -212, 0, -110, farbe, 10);
        fahrer(c, z, -48, -150, 22, 'opa');
        M.box(c, -110, -112, 120, 30, 8, farbe);
        scheinwerfer(c, 146, -100, z);
        blaulicht(c, -50, -226, z, 0, '#ff9f1c');
        c.restore();
        rad(c, -60, -74, 74, z.rad || 0, '#ffd166');
        rad(c, 110, -42, 42, (z.rad || 0) * 1.7, '#ffd166');
    };

    // ---------- geometry of the moving parts (local, s = 1, facing right) ----------
    FZ.punkt = function (typ, name, z) {
        z = z || {};
        var f = z.federn || 0, a, p;
        if (typ === 'feuerwehr') {
            var fuss = { x: -10, y: -214 + f };
            if (name === 'werferFuss') { return fuss; }
            a = z.werfer || 0;
            return { x: fuss.x + Math.cos(a) * 66, y: fuss.y - Math.sin(a) * 66 };        // 'werfer': nozzle tip
        }
        if (typ === 'leiter') {
            a = z.winkel || 0;
            var len = 380 + (z.aus || 0) * 560;
            p = { x: -165 + Math.cos(a) * len, y: -170 + f - Math.sin(a) * len };
            if (name === 'korb') { return { x: p.x + 10, y: p.y + 36 }; }
            return p;                                                                     // 'spitze'
        }
        if (typ === 'bagger') {
            var a1 = z.arm1 != null ? z.arm1 : 0.75, a2 = a1 - (z.arm2 != null ? z.arm2 : 1.9), a3 = a2 - (z.loeffel != null ? z.loeffel : 0.6);
            var b0 = { x: 140, y: -132 + f }, b1 = { x: b0.x + Math.cos(a1) * 230, y: b0.y - Math.sin(a1) * 230 };
            var b2 = { x: b1.x + Math.cos(a2) * 165, y: b1.y - Math.sin(a2) * 165 };
            if (name === 'alle') { return { b0: b0, b1: b1, b2: b2, a1: a1, a2: a2, a3: a3 }; }
            // 'loeffel': middle of the bucket
            return { x: b2.x + Math.cos(a3) * 40 - Math.sin(a3) * 6, y: b2.y - Math.sin(a3) * 40 - Math.cos(a3) * 6 };
        }
        if (typ === 'abschlepp') {
            a = z.arm != null ? z.arm : 0.75;
            var sp = { x: -125 - Math.cos(a) * 150, y: -130 + f - Math.sin(a) * 150 };
            var hk = { x: sp.x, y: sp.y + (z.seil != null ? z.seil : 70) };
            if (name === 'alle') { return { spitze: sp, haken: hk }; }
            return name === 'spitze' ? sp : { x: hk.x, y: hk.y + 24 };                    // 'haken': inside of the hook
        }
        if (typ === 'radlader') {
            a = -0.25 + (z.schaufel || 0) * 1.15;
            var sch = { x: 40 + Math.cos(a) * 150, y: -150 + f - Math.sin(a) * 150 };
            if (name === 'alle') { return { schaufel: sch }; }
            return { x: sch.x + 40, y: sch.y - 10 };
        }
        if (typ === 'kipper') {
            var k = (z.kipp || 0) * 0.95;
            if (name === 'mulde') { return { x: -214 + Math.cos(k) * 170 - Math.sin(k) * -110, y: -54 + f - Math.sin(k) * 170 - Math.cos(k) * 110 }; }
            return { x: -214, y: -54 + f };                                                // 'kante': back edge where the load pours out
        }
        if (typ === 'muell') { return { x: -250, y: -60 - (z.heben || 0) * 140 }; }
        return { x: 0, y: -100 };
    };
    FZ.welt = function (x, y, s, rich, p) { return { x: x + p.x * s * (rich || 1), y: y + p.y * s }; };

    // ---------- draw ----------
    FZ.male = function (c, typ, x, y, s, z) {
        var fn = MAL[typ];
        if (!fn) { AF.fehl('Unbekanntes Fahrzeug ' + typ); return; }
        z = z || {};
        richtung = z.richtung === -1 ? -1 : 1;
        c.save();
        c.translate(x, y); c.scale(s * richtung, s);
        c.lineJoin = 'round'; c.lineCap = 'round';
        try { fn(c, z); } catch (e) { AF.fehl(e, 'fz.' + typ); }
        c.restore();
        richtung = 1;
    };
    // the vehicle drawn once into its own canvas (for masks: dirt, foam, paint in the car wash)
    FZ.bild = function (typ, s, z, rand) {
        var m = FZ.mass[typ], r = rand || 20;
        var w = Math.ceil((m.r - m.l) * s + 2 * r), h = Math.ceil(-m.o * s + 2 * r);
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var c = cv.getContext('2d');
        FZ.male(c, typ, r - m.l * s, h - r, s, z);
        return { canvas: cv, x: r - m.l * s, y: h - r };       // x, y = ground point inside the canvas
    };
})();
