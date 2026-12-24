/* AutoFUN - galerie.js: developer contact sheet (galerie.html). Two poses per vehicle, then people, animals, icons. */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal, FZ = AF.fz;
    var cv = document.getElementById('blatt'), c = cv.getContext('2d');
    var W = window.innerWidth, H = window.innerHeight;
    cv.width = W; cv.height = H;
    var t = parseFloat(AF.param('t', '0.1'));
    var k = W / 1900;
    c.scale(k, k);
    c.lineJoin = 'round'; c.lineCap = 'round';
    // galerie.html?teile=kabine,dach (or alle) : the parts of the workshop; ?wagen=20 : random vehicles
    if (AF.param('teile') || AF.param('wagen')) {
        var B = AF.bau, liste = [], n0 = +AF.param('wagen', '0'), sp0 = +AF.param('spalten', '8'), r;
        if (n0) { for (r = 0; r < n0; r++) { liste.push(B.zufall()); } }
        else { (AF.param('teile') === 'alle' ? B.FAECHER : AF.param('teile').split(',')).forEach(function (f) { B.TEILE[f].forEach(function (q) { liste.push([f, q.id]); }); }); }
        var zb = 1900 / sp0, zh = +AF.param('zh', '0') || zb * 0.85;
        liste.forEach(function (e, i) {
            var x = (i % sp0) * zb, y = Math.floor(i / sp0) * zh, z = { t: t + i * 0.13, v: 0.4, rad: t, f: { rumpf: 'pritsche', farbe: '#f77f00', muster: 'keins', fahrer: 'kind', raeder: 'normal' }, a: {} };
            c.fillStyle = (i + Math.floor(i / sp0)) % 2 ? '#cfe3f3' : '#dcebd6'; c.fillRect(x, y, zb, zh);
            if (AF.param('aktiv')) { B.FAECHER.forEach(function (f) { z.a[f] = +AF.param('aktiv'); }); }
            if (n0) { c.save(); c.beginPath(); c.rect(x, y, zb, zh); c.clip(); B.male(c, e, x + zb * 0.52, y + zh * 0.94, zb / 640, z); c.restore(); return; }
            c.save(); c.beginPath(); c.rect(x, y, zb, zh); c.clip(); B.passend(c, e[0], e[1], x + zb / 2, y + zh / 2 + 6, zb * 0.76, zh * 0.74, z); c.restore();
            c.fillStyle = '#2b2d42'; c.font = '13px sans-serif'; c.textAlign = 'left'; c.fillText(e.join(' '), x + 5, y + 14);
        });
        c.fillStyle = '#c00'; c.font = '16px monospace'; c.fillText(liste.length + ' von ' + B.anzahl() + ' Teilen, ' + B.moeglich() + ' Fahrzeuge  ' + AF.fehler.join(' | '), 10, H / k - 10);
        return;
    }
    var POSEN = {
        feuerwehr: [{ licht: t, werfer: 0.3 }, { licht: t + 0.2, scheinwerfer: true }],
        leiter: [{ licht: t }, { licht: t, winkel: 0.9, aus: 0.6, korbPerson: 'oma' }],
        polizei: [{ licht: t }, { scheinwerfer: true, richtung: -1 }],
        kranken: [{ licht: t }, {}],
        bagger: [{}, { arm1: 1.1, arm2: 1.2, loeffel: -0.3, ladung: 1 }],
        kipper: [{ ladung: 1 }, { kipp: 1, ladung: 0.4, ladungFarbe: '#adb5bd' }],
        abschlepp: [{}, { arm: 1.1, seil: 140 }],
        radlader: [{}, { schaufel: 1, kipp: 0.8, ladung: 1 }],
        betonmischer: [{ trommel: 0 }, { trommel: 1.3 }],
        muell: [{}, { heben: 1 }],
        hubschrauber: [{ rotor: 0.4, licht: t }, { rotor: 1.2, art: 'rettung' }],
        auto: [{ form: 0, farbe: '#e63946' }, { form: 1, farbe: '#2a9d8f' }],
        bus: [{}, { fahrer: false }],
        traktor: [{}, { farbe: '#e63946' }]
    };
    var spalten = 4, bw = 1900 / spalten, bh = 330, i = 0;
    FZ.TYPEN.forEach(function (typ) {
        POSEN[typ].forEach(function (z, j) {
            var sp = i % spalten, ze = Math.floor(i / spalten);
            var x = sp * bw, y = ze * bh;
            c.fillStyle = (sp + ze) % 2 ? '#eef3f8' : '#e4ecf4'; c.fillRect(x, y, bw, bh);
            var m = FZ.mass[typ], s = Math.min(0.8, (bw - 40) / (m.r - m.l), (bh - 60) / -m.o);
            var gx = x + bw / 2 - (m.l + m.r) / 2 * s * (z.richtung === -1 ? -1 : 1);
            M.schatten(c, x + bw / 2, y + bh - 30, (m.r - m.l) * s / 2);
            FZ.male(c, typ, gx, y + bh - 30, s, z);
            c.fillStyle = '#2b2d42'; c.font = '16px sans-serif'; c.textAlign = 'left'; c.fillText(typ + ' ' + (j + 1), x + 8, y + 20);
            i++;
        });
    });
    var y0 = Math.ceil(i / spalten) * bh + 10;
    var leute = ['feuerwehr', 'polizei', 'bau', 'sani', 'kind', 'kind2', 'oma', 'opa', 'mann', 'frau', 'koch'];
    leute.forEach(function (a, n) { M.person(c, 70 + n * 165, y0 + 190, 1, a, { winken: n % 3 === 0 ? 1 : 0, t: t, arme: n === 4 ? 'hoch' : null }); });
    var y1 = y0 + 230;
    M.katze(c, 90, y1 + 140, 1, { t: t }); M.hund(c, 280, y1 + 140, 1, { t: t }); M.ente(c, 470, y1 + 140, 1.2, {}); M.vogel(c, 620, y1 + 100, 1.4, { fliegt: true, t: t });
    M.igel(c, 760, y1 + 140, 1); M.feuer(c, 950, y1 + 140, 1, t, 1); M.feuer(c, 1080, y1 + 140, 1, t, 0.4);
    M.baum(c, 1220, y1 + 150, 0.6, 0); M.baum(c, 1330, y1 + 150, 0.6, 1); M.baum(c, 1440, y1 + 150, 0.6, 2); M.busch(c, 1560, y1 + 150, 0.9); M.ampel(c, 1680, y1 + 150, 0.6, 'gruen'); M.sonne(c, 1820, y1 + 70, 40, t);
    var y2 = y1 + 200;
    ['haus', 'hupe', 'sirene', 'pfeilL', 'pfeilR', 'note', 'stern', 'licht', 'funk', 'wischer', 'sonne', 'regen', 'schnee', 'mond', 'wasser', 'pause'].forEach(function (n, j) {
        var yy = M.knopf(c, 70 + j * 112, y2 + 60, 44, ['#e63946', '#1d4ed8', '#2a9d8f', '#f77f00'][j % 4], j % 5 === 0);
        M.icon(c, n, 70 + j * 112, yy, 30);
    });
    M.haus(c, 30, y2 + 380, 260, 220, { licht: 0.8 }); M.haus(c, 340, y2 + 380, 200, 160, { farbe: '#90be6d', dach: '#577590' });
    M.strasse(c, 600, 900, y2 + 300, 80, t * 50); M.hand(c, 1600, y2 + 250, 1, t);
    c.fillStyle = '#2b2d42'; c.font = '14px monospace'; c.fillText('Fehler: ' + (AF.fehler.join(' | ') || 'keine'), 10, y2 + 420);
})();
