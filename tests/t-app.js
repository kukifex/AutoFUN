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

    var SPIELE = ['alarm', 'cockpit', 'waschanlage', 'stadt'];
    var kette = bis(function () { return AF.jetzt && AF.jetzt.id === 'start'; }, 5000).then(function (ok) {
        pruef('Startbildschirm läuft', ok);
        var platz = {};
        Object.keys(AF.spiele).forEach(function (id) { var k = AF.spiele[id].kachel; if (k) { platz[k.platz] = id; } });
        pruef('Kacheln 1-4 belegt', platz[1] === 'alarm' && platz[2] === 'cockpit' && platz[3] === 'waschanlage' && platz[4] === 'stadt', JSON.stringify(platz));
        pruef('Kacheln 5 und 6 frei (grau)', !platz[5] && !platz[6]);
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
                return warte(1200);
            }).then(function () {
                var vor = AF.fehler.length;
                return wild(9).then(function () { return warte(800); }).then(function () {
                    var b = bildprobe();
                    pruef(id + ': Bild ist gemalt', b.streu > 8, 'Streuung ' + b.streu.toFixed(0));
                    pruef(id + ': keine Fehler beim wilden Spielen', AF.fehler.length === vor, AF.fehler.slice(vor).join(' / '));
                    document.getElementById('heim').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
                    return bis(function () { return AF.jetzt.id === 'start'; }, 3000);
                }).then(function (ok) { pruef(id + ': Haus-Knopf führt zum Start', ok); return warte(600); });
            });
        });
    });
    kette.then(function () {
        pruef('keine Skriptfehler insgesamt', AF.fehler.length === 0, AF.fehler.join(' / '));
        AF.bericht({ fertig: true, ok: schlecht === 0, schlecht: schlecht, log: log, fehler: AF.fehler });
    }).catch(function (e) {
        AF.bericht({ fertig: true, ok: false, log: log.concat(['ABBRUCH ' + (e && e.message)]), fehler: AF.fehler });
    });
})();
