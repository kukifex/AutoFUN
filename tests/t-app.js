/* AutoFUN - t-app.js: plays the whole app like a child would and reports. Loaded only with index.html?test=1
   (tools\Test-Seite.ps1 -Seite 'index.html?test=1&bericht=1'). Not part of the offline list.
   Start screen -> every tile -> wild tapping, dragging and two-finger touches -> home button -> next tile. */
(function () {
    'use strict';
    var AF = window.AF;
    var log = [], schlecht = 0;
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    function warte(ms) { return new Promise(function (ja) { setTimeout(ja, ms); }); }
    function bis(fn, ms) {
        var t0 = Date.now();
        return new Promise(function (ja) { (function r() { if (fn()) { ja(true); } else if (Date.now() - t0 > ms) { ja(false); } else { setTimeout(r, 50); } })(); });
    }
    function tipp(x, y, id) { AF.testZeiger('pointerdown', x, y, id || 1); AF.testZeiger('pointerup', x, y, id || 1); }
    function zieh(x0, y0, x1, y1, id) {
        AF.testZeiger('pointerdown', x0, y0, id || 1);
        for (var i = 1; i <= 8; i++) { AF.testZeiger('pointermove', x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8, id || 1); }
        AF.testZeiger('pointerup', x1, y1, id || 1);
    }
    // is something drawn? (not one flat colour)
    function bildprobe() {
        var cv = AF.leinwand(), k = document.createElement('canvas'); k.width = 32; k.height = 24;
        var g = k.getContext('2d'); g.drawImage(cv, 0, 0, 32, 24);
        var d = g.getImageData(0, 0, 32, 24).data, s = 0, q = 0, i;
        for (i = 0; i < d.length; i += 4) { var v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; q += v * v; }
        var n = d.length / 4, m = s / n;
        return { hell: m, streu: Math.sqrt(Math.max(0, q / n - m * m)) };
    }
    function wild(sek) {          // a child: taps everywhere, drags, two fingers at once
        var ende = Date.now() + sek * 1000, w = AF.welt();
        return new Promise(function (ja) {
            (function r() {
                if (Date.now() > ende) { ja(); return; }
                var x = 140 + Math.random() * (w.w - 180), y = 140 + Math.random() * 820, art = Math.random();
                if (art < 0.55) { tipp(x, y); }
                else if (art < 0.85) { zieh(x, y, x + (Math.random() - 0.5) * 500, y + (Math.random() - 0.5) * 400); }
                else { AF.testZeiger('pointerdown', x, y, 2); tipp(w.w - x, y, 3); AF.testZeiger('pointerup', x, y, 2); }
                setTimeout(r, 60 + Math.random() * 120);
            })();
        });
    }

    var SPIELE = ['alarm', 'cockpit', 'waschanlage', 'stadt', 'baustelle', 'baukasten'];
    var kette = bis(function () { return AF.jetzt && AF.jetzt.id === 'start'; }, 5000).then(function (ok) {
        pruef('Startbildschirm läuft', ok);
        var platz = {};
        Object.keys(AF.spiele).forEach(function (id) { var k = AF.spiele[id].kachel; if (k) { platz[k.platz] = id; } });
        pruef('Kacheln 1-4 belegt', platz[1] === 'alarm' && platz[2] === 'cockpit' && platz[3] === 'waschanlage' && platz[4] === 'stadt', JSON.stringify(platz));
        pruef('Kachel 5 Baustelle, Kachel 6 Fahrzeug-Werkstatt', platz[5] === 'baustelle' && platz[6] === 'baukasten');
        // the first frame may come late on a slow (software-rendered) browser: wait for it
        return bis(function () { return bildprobe().streu > 10; }, 3000).then(function (ok) {
            pruef('Startbildschirm ist gemalt', ok, 'Streuung ' + bildprobe().streu.toFixed(0));
            return warte(300);
        });
    });
    SPIELE.forEach(function (id) {
        kette = kette.then(function () {
            var k = AF.jetzt.kacheln.filter(function (q) { return q.def && q.def.id === id; })[0];
            if (!k) { pruef('Kachel ' + id + ' gefunden', false); return; }
            tipp(k.x + k.w / 2, k.y + k.h / 2);
            return bis(function () { return AF.jetzt.id === id; }, 3000).then(function (ok) {
                pruef(id + ': Kachel startet das Spiel', ok);
                if (id === 'cockpit') { pruef('cockpit: zuerst kommt die Fahrzeugwahl (Garage)', !!AF.jetzt.garage); }
                return warte(1200);
            }).then(function () {
                var vor = AF.fehler.length;
                return wild(6).then(function () { return warte(800); }).then(function () {
                    var b = bildprobe();
                    pruef(id + ': Bild ist gemalt', b.streu > 8, 'Streuung ' + b.streu.toFixed(0));
                    pruef(id + ': keine Fehler beim wilden Spielen', AF.fehler.length === vor, AF.fehler.slice(vor).join(' / '));
                    ['pointerdown', 'pointerup'].forEach(function (a) { document.getElementById('heim').dispatchEvent(new PointerEvent(a, { bubbles: true, cancelable: true })); });
                    return bis(function () { return AF.jetzt.id === 'start'; }, 3000);
                }).then(function (ok) { pruef(id + ': Haus-Knopf führt zum Start', ok); return warte(600); });
            });
        });
    });
    // home button: a resting hand must not leave the game
    function heimKnopf(art) { document.getElementById('heim').dispatchEvent(new PointerEvent(art, { bubbles: true, cancelable: true })); }
    kette = kette.then(function () { AF.geh('baustelle'); return warte(2500); }).then(function () {
        heimKnopf('pointerdown'); return warte(2200).then(function () { heimKnopf('pointerup'); return warte(900); });
    }).then(function () {
        pruef('Haus-Knopf: aufliegende Hand (2 s) wirft nicht raus', AF.jetzt.id === 'baustelle');
        AF.testZeiger('pointerdown', 700, 800, 5); heimKnopf('pointerdown'); heimKnopf('pointerup'); return warte(900);
    }).then(function () {
        pruef('Haus-Knopf: wirkt nicht, solange ein Finger spielt', AF.jetzt.id === 'baustelle');
        AF.testZeiger('pointerup', 700, 800, 5);
        // end of the playing time
        AF.einst.feierabend = 10; var d = new Date();
        AF.merk('gespielt', { tag: d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), sek: 598, extra: 0 });
        AF.testZeiger('pointerdown', 700, 800, 1); AF.testZeiger('pointerup', 700, 800, 1); AF.feierabend.takt(); return warte(700);
    }).then(function () {
        pruef('Feierabend: das laufende Spiel darf fertig gespielt werden', AF.feierabend.vorbei() && AF.jetzt.id === 'baustelle', AF.feierabend.rest() + ' s');
        heimKnopf('pointerdown'); heimKnopf('pointerup'); return warte(1500);
    }).then(function () {
        pruef('Feierabend: danach schlafen die Autos', AF.jetzt.id === 'feierabend');
        AF.feierabend.verlaengern(10); AF.geh('start'); return warte(1500);
    }).then(function () {
        pruef('Feierabend: „Noch 10 Minuten“ öffnet die App wieder', AF.jetzt.id === 'start' && AF.feierabend.rest() > 500, AF.feierabend.rest() + ' s');
        AF.einst.feierabend = 0;
        AF.geh('feierabend'); return warte(1200);
    }).then(function () { AF.testZeiger('pointerdown', AF.jetzt.w - 52, 54, 1); return warte(3600); }).then(function () {
        AF.testZeiger('pointerup', AF.jetzt.w - 52, 54, 1);
        pruef('Zahnrad 3 s halten öffnet den Elternbereich auch nachts', !document.getElementById('eltern').hidden);
        AF.schliesseEltern(); return warte(1200);
    }).then(function () { pruef('Feierabend aus: zurück zum Start', AF.jetzt.id === 'start'); });
    kette.then(function () {
        pruef('keine Skriptfehler insgesamt', AF.fehler.length === 0, AF.fehler.join(' / '));
        AF.bericht({ fertig: true, ok: schlecht === 0, schlecht: schlecht, log: log, fehler: AF.fehler });
    }).catch(function (e) {
        AF.bericht({ fertig: true, ok: false, log: log.concat(['ABBRUCH ' + (e && e.message)]), fehler: AF.fehler });
    });
})();
