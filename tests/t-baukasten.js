/* AutoFUN - t-baukasten.js: the vehicle workshop in fast motion (the test advances the app itself).
   teil=1 workshop: every part is mounted by touch, shows its trick, has a spoken name; dice, shelf, help, storm of taps
   teil=2 ride: nobody touches anything for four minutes; every feature; every button; a small child tapping about
   Test-Seite.ps1 -Seite 'index.html?spiel=baukasten&test=1&testname=baukasten&bericht=1&teil=1' */
(function () {
    'use strict';
    var AF = window.AF, B = AF.bau, log = [], schlecht = 0, DT = 1 / 30, teil = AF.param('teil', '1');
    AF.film = true; AF.einst.stimme = false;             // texts are still checked for their clips
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr != null ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    // most steps without drawing: twice as fast; every sixth picture is drawn
    var n0 = 0;
    function takt() { var s = AF.jetzt, m; if (n0++ % 6) { m = s.def.male; s.def.male = null; AF.testBild(DT); s.def.male = m; } else { AF.testBild(DT); } }
    function lauf(sek, bis) { var t = 0; while (t < sek) { takt(); t += DT; if (bis && bis()) { return true; } } return !bis; }
    function tipp(x, y) { AF.testZeiger('pointerdown', x, y, 1); takt(); AF.testZeiger('pointerup', x, y, 1); }
    function gueltig(s) { return !s.d || isFinite(s.d.x + s.d.y + s.d.v + s.d.w + s.d.vy + s.d.kam + s.d.kamy); }
    try {
        ['bau-fahrzeug', 'bau-garage', 'bau-welt'].forEach(function (k) { localStorage.removeItem('af-' + k); });
        AF.testSzene('baukasten', ''); var s = AF.jetzt, L = s.L, i, n, t;
        if (teil === '1') {
            pruef('Viel Auswahl', B.anzahl() >= 170, B.anzahl() + ' Teile, ' + B.moeglich().toExponential(1) + ' Fahrzeuge');
            var stumm = [], leer = [], fehlt = [], taub = [];
            L.faecher.forEach(function (q) {
                tipp(q.x, q.y); if (s.fach !== q.id) { fehlt.push('Fach ' + q.id); }
                B.TEILE[q.id].forEach(function (e, j) {
                    if (!/[.!?]$/.test(e.sag || '')) { stumm.push(e.id); }
                    var k = B.kasten(q.id, e.id); if (!(k.b > 25 && k.h > 15)) { leer.push(q.id + ' ' + e.id); }
                    // turn the pages with the arrows until the card is there, then tap it
                    var g = 0; while (g++ < 12 && (j * L.kb < s.rollZiel - 5 || (j + 1) * L.kb > s.rollZiel + L.feld + 5)) { tipp(j * L.kb < s.rollZiel ? L.ta.x + 40 : L.ta.x + L.ta.b - 40, L.ta.y + 100); lauf(0.1); }
                    lauf(0.9, function () { return Math.abs(s.roll - s.rollZiel) < 2; });
                    var war = s.f[q.id] === e.id; tipp(L.kx + (j + 0.5) * L.kb - s.roll, L.ta.y + 100);
                    if (!lauf(0.8, function () { return s.f[q.id] === e.id; })) { fehlt.push(q.id + ' ' + e.id); }
                    if (e.aktion) { if (!lauf(1.2, function () { return s.lauf[q.id]; })) { taub.push(q.id + ' ' + e.id + (war ? ' (war drin)' : '')); } lauf(0.4); }
                });
            });
            pruef('Jedes Teil lässt sich mit Antippen einbauen', !fehlt.length, fehlt.join(', ') || B.anzahl());
            pruef('Jedes Teil hat einen gesprochenen Namen', !stumm.length, stumm.join(', '));
            pruef('Jedes Teil ist zu sehen', !leer.length, leer.join(', '));
            pruef('Jedes Teil mit Trick zeigt ihn nach dem Einbau', !taub.length, taub.join(', '));
            var vor = JSON.stringify(s.f); tipp(L.wuerfel.x, L.wuerfel.y); lauf(3);
            pruef('Würfel: neues Fahrzeug aus allen Fächern', JSON.stringify(s.f) !== vor && !s.wurf);
            pruef('Fahrzeug wird gemerkt', JSON.stringify(AF.lies('bau-fahrzeug')) === JSON.stringify(s.f));
            var b = L.buehne, faecher = {}; [[-140, -30], [140, -30], [-110, -260], [110, -330], [100, -160], [300, -90], [-270, -90]].forEach(function (q) { tipp(b.x + q[0] * 1.15, b.y + q[1] * 1.15); faecher[s.fach] = 1; lauf(0.5); });
            pruef('Tippen aufs Fahrzeug öffnet das passende Fach', Object.keys(faecher).length >= 5, Object.keys(faecher).join(', '));
            tipp(L.garage.x, L.garage.y); lauf(0.6); pruef('Garage zeigt acht Fahrzeuge', s.regal && s.regal.feld.length === 8);
            var g3 = s.regal.feld[2]; tipp(g3.x + 60, g3.y + 100); lauf(1.5); pruef('Fahrzeug aus der Garage geholt', !s.regal && s.f.rumpf === g3.f.rumpf && s.f.fahrer === g3.f.fahrer, s.f.rumpf);
            // swipe: scrolls, mounts nothing
            tipp(L.faecher[0].x, L.faecher[0].y); lauf(0.5); s.rollZiel = s.roll = 0; vor = s.f.rumpf;
            AF.testZeiger('pointerdown', L.kx + L.feld - 40, 880, 1); for (i = 0; i < 8; i++) { AF.testZeiger('pointermove', L.kx + L.feld - 40 - i * 60, 880, 1); takt(); } AF.testZeiger('pointerup', L.kx + L.feld - 460, 880, 1); lauf(0.6);
            pruef('Wischen blättert und baut nichts ein', s.roll > 200 && s.f.rumpf === vor, Math.round(s.roll));
            // nobody plays
            n = s.gebaut; s.ruhe = 0; lauf(36); pruef('Niemand tippt: der Roboter baut selbst vor, dann zeigt die Hand auf Los', s.gebaut >= n + 3 && s.hand === s.L.los, s.gebaut - n);
            for (n = 0; n < 500; n++) { tipp(Math.random() * s.w, Math.random() * 1000); lauf(Math.random() * 0.25); }
            pruef('Wildes Tippen: Zustand bleibt gültig', B.FAECHER.every(function (k) { return B.teil(k, s.f[k]).id === s.f[k]; }) && gueltig(s), s.phase);
            localStorage.setItem('af-bau-fahrzeug', '{"rumpf":"gibtsnicht","raeder":7}'); AF.testSzene('baukasten', ''); lauf(0.5);
            pruef('Kaputter Speicher: es geht trotzdem los', AF.jetzt.f.rumpf === 'pritsche' && AF.jetzt.f.hupe === 'troet');
        } else {
            lauf(0.5); tipp(L.los.x, L.los.y); pruef('Los: Fahrzeug fährt hinaus, die Probefahrt beginnt', lauf(4, function () { return s.phase === 'fahrt'; }));
            pruef('Fahrzeug steht in der Garage', AF.lies('bau-garage', []).length === 1);
            var typen = {}, steht = 0, maxSteht = 0, tief = 0, loop = 0, salto = 0, feste = 0, alteFeier = AF.feier; AF.feier = function () { feste++; };
            for (t = 0; t < 240; t += DT) { takt(); s.d.hind.forEach(function (h) { if (h.x < s.d.x) { typen[h.typ] = 1; } }); steht = s.d.v < 40 ? steht + DT : 0; maxSteht = Math.max(maxSteht, steht); if (s.d.y > 790) { tief++; } if (s.d.loop) { loop++; } if (s.d.salto) { salto++; } if (!gueltig(s)) { break; } }
            pruef('Vier Minuten ganz allein: fährt durch die Welten', s.d.tore >= 8 && gueltig(s), s.d.tore + ' Tore, ' + Math.round(s.d.meter) + ' Einheiten');
            pruef('Alle elf Hindernisse kamen vor', Object.keys(typen).length === 11, Object.keys(typen).join(', '));
            pruef('Looping und Salto gefahren', loop > 20 && salto > 20);
            pruef('Bleibt nirgends stecken', maxSteht < 8, maxSteht.toFixed(1) + ' s');
            pruef('Fährt nie im Boden', tief === 0, tief);
            pruef('Zwölf Sterne geben ein Fest, auch ohne Tippen', feste >= 1, feste + ' Feste, ' + s.d.anzahl + ' Sterne');
            pruef('Listen bleiben klein', s.d.hind.length < 14 && s.d.sterne.length < 60 && s.d.zeug.length < 40 && Object.keys(s.welten).length <= 3, [s.d.hind.length, s.d.sterne.length, s.d.zeug.length, Object.keys(s.welten).length].join('/'));
            // every vehicle trick on the road, on every world
            var schlimm = [];
            AF.bauWelten.forEach(function (w, j) {
                AF.testSzene('baukasten', w.id); s = AF.jetzt; s.f = B.zufall(); lauf(0.4); var a = Math.min(214, (s.w - 60) / 6);
                for (i = 0; i < 6; i++) { tipp(s.w / 2 + (i - 2.5) * a, 902); takt(); if (i < 4 && !s.lauf[['aufbau', 'dach', 'front', 'antrieb'][i]]) { schlimm.push(w.id + ' Knopf ' + i); } lauf(1.1); }
                tipp(s.w * 0.6, 300); if (!s.d.luft && !s.d.loop) { schlimm.push(w.id + ' springt nicht'); } lauf(6); if (!gueltig(s) || s.d.y > 790) { schlimm.push(w.id + ' ' + s.d.y); }
            });
            pruef('In jeder Welt: jeder Knopf wirkt, Tippen springt', !schlimm.length, schlimm.join(', '));
            AF.testSzene('baukasten', 'tier'); s = AF.jetzt; pruef('Tier auf der Straße: das Auto hält', lauf(8, function () { return s.d.halt && s.d.v < 30; }));
            var h = s.d.halt, vx = s.d.x; pruef('Es hält davor, nicht darin', h && h.x - s.d.x > 230, h && Math.round(h.x - s.d.x)); tipp(s.w / 2 + 1.5 * Math.min(214, (s.w - 60) / 6), 902); lauf(3); pruef('Hupen: das Tier hüpft weg, es geht weiter', h && h.weg > 0 && s.d.x > vx + 400);
            // a small child: taps anywhere, ten vehicles
            for (n = 0; n < 10; n++) { AF.testSzene('baukasten', ['looping', 'trampolin', 'schanze', 'kisten', 'fontaene', 'senke', 'wellen', 'turbo', 'bogen', 'huegel'][n]); s = AF.jetzt; s.f = B.zufall(); for (t = 0; t < 9 && s.phase === 'fahrt'; t += 0.5) { tipp(140 + Math.random() * (s.w - 320), 120 + Math.random() * 860); lauf(0.45); if (!gueltig(s) || s.d && s.d.y > 790) { schlimm.push(n + ':' + (s.d && s.d.y)); } } }
            pruef('Kleinkind tippt wild während der Fahrt: alles heil', !schlimm.length, schlimm.join(', '));
            AF.testSzene('baukasten', 'mond'); s = AF.jetzt; lauf(1); tipp(s.w - 78, 78); pruef('Schraubenschlüssel: zurück in die Werkstatt', lauf(3, function () { return s.phase === 'bau' && !s.tor; }) && !s.d);
            AF.feier = alteFeier;
        }
    } catch (e) { pruef('ABBRUCH ' + (e && e.stack), false); }
    pruef('keine Skriptfehler', !AF.fehler.length, AF.fehler.slice(0, 5).join(' / '));
    AF.bericht({ fertig: true, ok: !schlecht, schlecht: schlecht, log: log, fehler: AF.fehler });
})();
