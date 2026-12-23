/* AutoFUN - t-baustelle.js: plays the digging game in fast motion (the test advances the app itself, so 5 minutes of play
   take seconds and the result does not depend on the speed of the browser).
   Test-Seite.ps1 -Seite 'index.html?spiel=baustelle&test=1&testname=baustelle&bericht=1' */
(function () {
    'use strict';
    var AF = window.AF, log = [], schlecht = 0, DT = 1 / 30;
    AF.film = true;
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr != null ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    function lauf(sek, bis) { var t = 0; while (t < sek) { AF.testBild(DT); t += DT; if (bis && bis()) { return true; } } return !bis; }
    function tipp(x, y) { AF.testZeiger('pointerdown', x, y, 1); AF.testZeiger('pointerup', x, y, 1); }
    function gesamt(s) {       // all sand there is: field + bucket + grains + truck
        var v = 0, i; for (i = 0; i < s.n; i++) { v += (958 - s.h[i]) * 8; }
        s.korn.forEach(function (k) { v += k.v; }); return v + s.last * 11500 + (s.lkw.bringt ? 0 : s.lkw.ladung * 11500 * 3 * 0.9);
    }
    try {
        localStorage.removeItem('af-bau-schaetze'); AF.testSzene('baustelle', '');
        var s = AF.jetzt;
        pruef('Kipper fährt rückwärts vor und wartet', lauf(9, function () { return s.lkw.phase === 'wartet'; }));
        pruef('Drei Schätze stecken im Sand', s.schaetze.length === 3);
        var v0 = gesamt(s), h0 = s.h[Math.round(620 / 8)];
        tipp(700, 850);
        pruef('Tippen: Schaufel füllt sich', lauf(6, function () { return s.last > 0.9; }), s.last.toFixed(2));
        pruef('Tippen: Ladung landet im Kipper', lauf(9, function () { return s.lkw.ladung > 0.2 && s.last === 0; }), s.lkw.ladung.toFixed(2));
        lauf(1);
        pruef('Kein Sand verschwindet', Math.abs(gesamt(s) - v0) / v0 < 0.03, ((gesamt(s) - v0) / v0 * 100).toFixed(1) + ' %');
        // by hand: into the sand, up, let go in the air -> a hill
        AF.testZeiger('pointerdown', 760, 700, 1); AF.testZeiger('pointermove', 760, 850, 1); lauf(1.6);
        AF.testZeiger('pointermove', 860, 850, 1); lauf(1.4);
        pruef('Ziehen: Schaufel folgt dem Finger und gräbt', s.last > 0.6, s.last.toFixed(2));
        AF.testZeiger('pointermove', 900, 430, 1); lauf(1.4);
        pruef('Schaufel ist beim Finger', AF.abst(s.ist.x, s.ist.y, 900, 430) < 40, Math.round(AF.abst(s.ist.x, s.ist.y, 900, 430)));
        var hv = s.h[Math.round(905 / 8)]; AF.testZeiger('pointerup', 900, 430, 1); lauf(2);
        pruef('Loslassen in der Luft: Sandhügel wächst', s.h[Math.round(905 / 8)] < hv - 8, Math.round(hv - s.h[Math.round(905 / 8)]));
        var n = 0; while (s.fuhren < 1 && n++ < 8) { tipp(AF.zz(560, 1000), 850); lauf(10, function () { return !s.jobs.length && s.last === 0; }); lauf(0.8); }
        pruef('Voller Kipper fährt ab', s.fuhren === 1, n + ' weitere Schaufeln');
        // long play: loads, fresh sand, all treasures
        n = 0; var gebracht = false, voll = false;
        while (n++ < 70 && !(gebracht && voll)) {
            var q = s.schaetze[0]; tipp(q ? q.x : AF.zz(560, 1100), 880); lauf(9, function () { return !s.jobs.length && s.last === 0; });
            if (s.lkw.bringt) { gebracht = true; } if (s.alle) { voll = true; }
        }
        pruef('Leerer Kasten: ein Kipper bringt neuen Sand', gebracht, 'nach ' + n + ' Schaufeln, ' + s.fuhren + ' Fuhren');
        pruef('Alle acht Schätze gefunden', voll);
        lauf(10);
        pruef('Sand bleibt im Kasten', s.h.every(function (y) { return y > 330 && y <= 959; }), Math.round(Math.min.apply(null, s.h)) + ' bis ' + Math.round(Math.max.apply(null, s.h)));
        pruef('Regal ist wieder leer für die nächste Runde', !s.regal.ball || !s.regal.truhe || !s.regal.knochen);
        // storm
        for (n = 0; n < 500; n++) {
            var x = Math.random() * s.w, y = Math.random() * 1000, z = Math.random();
            if (z < 0.6) { tipp(x, y); } else { AF.testZeiger('pointerdown', x, y, 1); AF.testZeiger('pointermove', Math.random() * s.w, Math.random() * 1000, 1); lauf(0.3); if (z < 0.95) { AF.testZeiger('pointerup', x, y, 1); } }
            lauf(0.15);
        }
        pruef('Wildes Spielen: Zahlen bleiben gültig', isFinite(s.basis + s.tip.x + s.tip.y + s.last + s.wink) && s.h.every(isFinite), 'Körner ' + s.korn.length + ', Teilchen ' + s.fx.anzahl());
        pruef('Schätze liegen im Bild', s.schaetze.every(function (q) { return q.y > 300 && q.y < 960; }));
    } catch (e) { pruef('ABBRUCH ' + (e && e.stack), false); }
    pruef('keine Skriptfehler', !AF.fehler.length, AF.fehler.join(' / '));
    AF.bericht({ fertig: true, ok: !schlecht, schlecht: schlecht, log: log, fehler: AF.fehler });
})();
