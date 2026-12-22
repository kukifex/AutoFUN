/* AutoFUN - t-cockpit.js: plays the cockpit like a child would and reports.
   Loaded by index.html?spiel=cockpit&test=1&testname=cockpit&bericht=1 (tools\Test-Seite.ps1). Not in the offline list. */
(function () {
    'use strict';
    var AF = window.AF;
    var log = [], schlecht = 0;
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    function warte(ms) { return new Promise(function (ja) { setTimeout(ja, ms); }); }
    function s() { return AF.jetzt; }
    function runter(x, y, id) { AF.testZeiger('pointerdown', x, y, id || 1); }
    function hoch(x, y, id) { AF.testZeiger('pointerup', x, y, id || 1); }
    function tippe(x, y, id) { runter(x, y, id); hoch(x, y, id); }
    function knopf(id) { var k = s().knoepfe.filter(function (q) { return q.id === id; })[0]; return k; }
    function tippeKnopf(id) { var k = knopf(id); if (!k) { pruef('Knopf ' + id + ' vorhanden', false); return; } tippe(k.x, k.y); }

    warte(600).then(function () {
        pruef('Szene cockpit läuft', s() && s().id === 'cockpit', s() && s().id);
        log.push('info hinweis ' + JSON.stringify(s().hinweis) + ' gas ' + JSON.stringify(s().L.gas) + ' w ' + s().w.toFixed(0));
        // gas pedal
        var g = s().L.gas;
        runter(g.x, g.y, 1);
        return warte(1500).then(function () {
            pruef('Gaspedal macht schneller', s().v > 3, 'v ' + s().v.toFixed(1));
            // steer while holding gas (second finger)
            var r = s().L.rad, x0 = s().camX;
            runter(r.x, r.y - r.r, 2);
            var i; for (i = 1; i <= 8; i++) { AF.testZeiger('pointermove', r.x + Math.sin(i * 0.15) * r.r, r.y - Math.cos(i * 0.15) * r.r, 2); }
            return warte(700).then(function () {
                pruef('Lenkrad dreht sich', s().lenk > 0.5, 'lenk ' + s().lenk.toFixed(2));
                pruef('Auto fährt zur Seite', Math.abs(s().camX - x0) > 0.05, 'camX ' + x0.toFixed(2) + ' -> ' + s().camX.toFixed(2));
                pruef('Gas bleibt gedrückt beim Lenken', s().gas === true);
                hoch(r.x + r.r, r.y, 2);
                hoch(g.x, g.y, 1);
            });
        });
    }).then(function () {
        var b = s().L.bremse;
        runter(b.x, b.y, 3);
        return warte(1200).then(function () { pruef('Bremse hält an', s().v < 1, 'v ' + s().v.toFixed(1)); hoch(b.x, b.y, 3); });
    }).then(function () {
        // horn
        var r = s().L.rad;
        tippe(r.x, r.y);
        pruef('Hupe in der Mitte', s().t - s().hupt < 0.5);
        // every common button
        tippeKnopf('sirene'); pruef('Sirene an', s().an.sirene === true);
        tippeKnopf('sirene'); pruef('Sirene aus', s().an.sirene === false);
        tippeKnopf('wischer'); pruef('Wischer an', s().an.wischer === true);
        tippeKnopf('licht'); pruef('Licht an', s().an.licht === true);
        tippeKnopf('radio'); pruef('Radio spielt', s().radioStueck === 0);
        tippeKnopf('blinkL'); pruef('Blinker links', s().an.blinkL === true);
        tippeKnopf('blinkR'); pruef('Blinker rechts schaltet links aus', s().an.blinkR === true && !s().an.blinkL);
        tippeKnopf('funk');
        return warte(800);
    }).then(function () {
        // weather buttons
        var w = s().L.wetter;
        return w.reduce(function (p, q) {
            return p.then(function () { tippe(q.x, q.y); return warte(250).then(function () { pruef('Wetter ' + q.id, s().wetter === q.id); }); });
        }, Promise.resolve());
    }).then(function () {
        // every vehicle and its extras
        var wahl = s().L.wahl;
        return wahl.reduce(function (p, q) {
            return p.then(function () {
                tippe(q.x, q.y);
                return warte(400).then(function () {
                    pruef('Fahrzeug ' + q.typ, s().fz === q.typ);
                    var extras = s().knoepfe.filter(function (k) { return ['sirene', 'wischer', 'licht', 'radio', 'blinkL', 'blinkR', 'funk'].indexOf(k.id) < 0; });
                    extras.forEach(function (k) {
                        runter(k.x, k.y, 4);
                        hoch(k.x, k.y, 4);
                    });
                    if (q.typ === 'feuerwehr') {
                        var wk = knopf('wasser'); runter(wk.x, wk.y, 5);
                        return warte(600).then(function () { pruef('Wasser spritzt beim Halten', s().spritzt === true && !!s().strahl); hoch(wk.x, wk.y, 5); pruef('Wasser hört auf', s().spritzt === false); });
                    }
                    if (q.typ === 'bagger') {
                        var h = s().hebel[0];
                        runter(h.x, h.y0, 6); AF.testZeiger('pointermove', h.x, h.y1, 6);
                        return warte(900).then(function () { pruef('Hebel senkt den Arm', s().arm[0] > 0.6, 'arm ' + s().arm[0].toFixed(2)); hoch(h.x, h.y1, 6); });
                    }
                    return warte(200);
                });
            });
        }, Promise.resolve());
    }).then(function () {
        // events: each one placed close, with gas held
        var namen = ['enten', 'reh', 'ampel', 'bahn', 'tunnel', 'bruecke', 'tankstelle'];
        return namen.reduce(function (p, n) {
            return p.then(function () {
                try { s().def.demo(s(), n); } catch (e) { AF.fehl(e, 'demo ' + n); }
                return warte(700).then(function () { pruef('Ereignis ' + n + ' läuft ohne Fehler', AF.fehler.length === 0, AF.fehler.join(' / ')); });
            });
        }, Promise.resolve());
    }).then(function () {
        ['feuer', 'erde', 'patient', 'nacht', 'regen', 'schnee', 'polizei', 'kranken', 'feuerwehr', 'bagger'].forEach(function (n) {
            try { s().def.demo(s(), n); } catch (e) { AF.fehl(e, 'demo ' + n); }
        });
        return warte(800);
    }).then(function () {
        // tapping storm everywhere, with several fingers
        var w = s().w, i;
        for (i = 0; i < 300; i++) {
            var id = 10 + (i % 4), x = Math.random() * w, y = Math.random() * 1000;
            runter(x, y, id);
            AF.testZeiger('pointermove', x + (Math.random() - 0.5) * 200, y + (Math.random() - 0.5) * 200, id);
            if (i % 3) { hoch(x, y, id); }
        }
        for (i = 10; i < 14; i++) { hoch(10, 10, i); }
        return warte(1500);
    }).then(function () {
        pruef('Keine Skriptfehler', AF.fehler.length === 0, AF.fehler.slice(0, 5).join(' / '));
        pruef('Szene noch da', s() && s().id === 'cockpit');
        log.push('info leiterAus ' + s().leiterAus + ' objekte ' + s().obj.length + ' autos ' + s().autos.length);
        AF.bericht({ fertig: true, ok: schlecht === 0, schlecht: schlecht, fehler: AF.fehler, log: log });
    }).catch(function (e) {
        AF.bericht({ fertig: true, ok: false, fehler: AF.fehler.concat([String(e && e.stack || e)]), log: log });
    });
})();
