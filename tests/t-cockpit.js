/* AutoFUN - t-cockpit.js: plays the cockpit like a child would and reports.
   Every vehicle is chosen through the garage, then its controls are used: pedals or levers, wheel, every button and
   every prop; then all demos run once, then a tapping storm.
   Loaded by index.html?spiel=cockpit&test=1&testname=cockpit&bericht=1 (tools\Test-Seite.ps1). Not in the offline list. */
(function () {
    'use strict';
    var AF = window.AF;
    var log = [], schlecht = 0;
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    function warte(ms) { return new Promise(function (ja) { setTimeout(ja, ms); }); }
    // headless Edge draws without a graphics card: simulation time can lag behind real time, so wait for a condition
    function bis(fn, ms) { var t0 = Date.now(); return new Promise(function (ja) { (function r() { if (fn()) { ja(true); } else if (Date.now() - t0 > ms) { ja(false); } else { setTimeout(r, 80); } })(); }); }
    function s() { return AF.jetzt; }
    function runter(x, y, id) { AF.testZeiger('pointerdown', x, y, id || 1); }
    function zieh(x, y, id) { AF.testZeiger('pointermove', x, y, id || 1); }
    function hoch(x, y, id) { AF.testZeiger('pointerup', x, y, id || 1); }
    function tippe(x, y, id) { runter(x, y, id); hoch(x, y, id); }
    function kachel(id) {
        var W = s().w, liste = AF.cockpitFahrzeuge(), i = liste.indexOf(id), sp = 4, ze = Math.ceil(liste.length / sp), oben = 120, rand = 40, luecke = 22;
        var kw = (W - 2 * rand - (sp - 1) * luecke) / sp, kh = (1000 - oben - 26 - (ze - 1) * luecke) / ze;
        return { x: rand + (i % sp) * (kw + luecke) + kw / 2, y: oben + Math.floor(i / sp) * (kh + luecke) + kh / 2 };
    }
    function waehle(id) {
        var g = s().L.garage;
        tippe(g.x, g.y);
        return warte(500).then(function () {
            pruef('Garage geht auf (' + id + ')', !!s().garage);
            var k = kachel(id);
            tippe(k.x, k.y);
            return warte(2300);
        }).then(function () { pruef('Fahrzeug ' + id + ' ist gewählt', s().fz === id && !s().garage && !s().wechsel, s().fz); });
    }
    function fahren(id) {
        var L = s().L, fz = id;
        if (L.gas) {
            runter(L.gas.x, L.gas.y, 2);
            return warte(1200).then(function () {
                pruef(fz + ': Gaspedal macht schneller', s().v > 1, 'v ' + s().v.toFixed(1));
                if (L.rad) {
                    var r = L.rad, ry = r.ry || 1, l0 = s().lenk;
                    runter(r.x, r.y - r.r * ry, 3);
                    for (var i = 1; i <= 6; i++) { zieh(r.x + Math.sin(i * 0.2) * r.r, r.y - Math.cos(i * 0.2) * r.r * ry, 3); }
                    pruef(fz + ': Lenkrad dreht sich', Math.abs(s().lenk - l0) > 0.3, 'lenk ' + s().lenk.toFixed(2));
                    hoch(r.x, r.y, 3);
                }
                hoch(L.gas.x, L.gas.y, 2);
                if (L.bremse) { runter(L.bremse.x, L.bremse.y, 4); return bis(function () { return s().v < 1.5; }, 6000).then(function () { pruef(fz + ': Bremse hält an', s().v < 1.5, 'v ' + s().v.toFixed(1)); hoch(L.bremse.x, L.bremse.y, 4); }); }
            });
        }
        if (L.fahr) {
            runter(L.fahr.x, L.fahr.y, 2); zieh(L.fahr.x + 30, L.fahr.y - 90, 2);
            return warte(1200).then(function () {
                pruef(fz + ': Steuerhebel nach vorne fährt', s().v > 0.5, 'v ' + s().v.toFixed(2));
                hoch(L.fahr.x, L.fahr.y, 2);
            });
        }
        var r2 = s().hebel.filter(function (h) { return h.id === 'regler'; })[0];
        if (r2) {
            runter(r2.x, r2.y1, 2); zieh(r2.x, r2.y0, 2); hoch(r2.x, r2.y0, 2);
            return warte(1800).then(function () { pruef(fz + ': Fahrhebel nach vorne fährt die Lok', s().v > 1, 'v ' + s().v.toFixed(1)); });
        }
        return warte(10);
    }
    function hebelTest(id) {
        return s().hebel.reduce(function (p, h) {
            return p.then(function () {
                if (h.id === 'regler') { return warte(10); }
                var vor = s().hebelWert[h.id];
                runter(h.x, h.y0, 5); zieh(h.x, h.y1, 5); hoch(h.x, h.y1, 5);
                pruef(id + ': Hebel ' + h.id + ' geht nach unten', s().hebelWert[h.id] > 0.9, vor.toFixed(2) + ' -> ' + s().hebelWert[h.id].toFixed(2));
                runter(h.x, h.y1, 5); zieh(h.x, h.y0, 5); hoch(h.x, h.y0, 5);
                return warte(300);
            });
        }, Promise.resolve());
    }
    function alleKnoepfe(id) {
        var liste = s().knoepfe.slice(), props = s().props.slice();
        liste.forEach(function (k) { runter(k.x, k.y, 6); hoch(k.x, k.y, 6); });
        props.forEach(function (q) { runter(q.x, q.y, 7); if (q.zug) { zieh(q.x, q.y + 160, 7); } hoch(q.x, q.y + (q.zug ? 160 : 0), 7); });
        pruef(id + ': ' + liste.length + ' Knöpfe und ' + props.length + ' Dinge angetippt', AF.fehler.length === 0, AF.fehler.slice(0, 3).join(' / '));
        return warte(400);
    }

    var fahrzeuge;
    warte(800).then(function () {
        pruef('Szene cockpit läuft', s() && s().id === 'cockpit');
        fahrzeuge = AF.cockpitFahrzeuge();
        pruef('12 Fahrzeuge in der Garage', fahrzeuge.length === 12, fahrzeuge.join(','));
        // weather once
        return s().L.wetter.reduce(function (p, q) { return p.then(function () { tippe(q.x, q.y); return warte(200).then(function () { pruef('Wetter ' + q.id, s().wetter === q.id); }); }); }, Promise.resolve());
    }).then(function () {
        return fahrzeuge.reduce(function (p, id) {
            return p.then(function () {
                return waehle(id).then(function () { return fahren(id); }).then(function () { return hebelTest(id); }).then(function () { return alleKnoepfe(id); });
            });
        }, Promise.resolve());
    }).then(function () {
        // special checks
        return waehle('lkw').then(function () {
            var hp = s().props.filter(function (q) { return q.id === 'horn'; })[0];
            runter(hp.x, hp.y, 8); zieh(hp.x, hp.y + 150, 8);
            pruef('LKW: Hupenzug lässt sich ziehen', s().horn.zug > 0.5 && s().horn.troet, 'zug ' + s().horn.zug.toFixed(2));
            hoch(hp.x, hp.y + 150, 8);
            return warte(300);
        });
    }).then(function () {
        // loading dock: reversing with the rear camera, then the forklift
        var st = s(); st.def.demo(st, 'rueckwaerts');
        var rampen = st.obj.filter(function (o) { return o.typ === 'rampe'; }), r = rampen[rampen.length - 1];   // the one the demo just made (a random ramp on the road may already exist)
        pruef('LKW: Rückwärts an die Rampe beginnt', r && r.phase === 'rueck');
        return bis(function () { return r.phase === 'laden' || r.phase === 'fertig'; }, 12000).then(function () { pruef('LKW: Gabelstapler lädt ab', r.phase === 'laden' || r.phase === 'fertig', r.phase); });
    }).then(function () {
        // railway switch: choose right with the button, the train takes that branch
        return waehle('lok').then(function () {
            var st = s(); st.def.demo(st, 'weiche');
            var w = st.obj.filter(function (o) { return o.typ === 'weiche' && o.phase === 'kommt'; }).sort(function (a, b) { return a.d - b.d; })[0], k = st.knoepfe.filter(function (q) { return q.id === 'weicheR'; })[0];
            tippe(k.x, k.y);
            pruef('Lok: Weichenknopf rechts stellt die Weiche', w && w.wahl === 'R', w && w.wahl);
            st.autoGas = true;
            return bis(function () { return s().weicheNach && s().zone === 'berge'; }, 15000).then(function () {
                pruef('Lok: Zug fährt nach rechts in die Berge', s().weicheNach && s().weicheNach.wahl === 'R' && s().zone === 'berge', s().zone);
            });
        });
    }).then(function () {
        var demos = ['weiche', 'hafen', 'berge', 'rueckwaerts', 'wechsel', 'garage', 'nacht', 'regen', 'schnee', 'tunnel', 'bruecke', 'enten', 'reh', 'ampel', 'bahn', 'tankstelle', 'feuer', 'hydrant', 'zebra', 'kelle',
            'krankenhaus', 'patient', 'kipper', 'rampe', 'hupe', 'heuballen', 'kuehe', 'landen', 'suche', 'tonne', 'haltestelle', 'panne', 'werkstatt', 'schalung', 'signal', 'bahnhof'];
        return demos.reduce(function (p, n) {
            return p.then(function () {
                var st = s(); st.wechsel = null; st.wechselStopp = null; st.garage = null;
                try { st.def.demo(st, n); } catch (e) { AF.fehl(e, 'demo ' + n); }
                return warte(400).then(function () { pruef('Demo ' + n + ' ohne Fehler', AF.fehler.length === 0, AF.fehler.slice(0, 2).join(' / ')); });
            });
        }, Promise.resolve());
    }).then(function () {
        var st = s(); st.wechsel = null; st.wechselStopp = null; st.garage = null;
        var w = st.w, i;
        for (i = 0; i < 300; i++) {
            var id = 20 + (i % 4), x = Math.random() * w, y = Math.random() * 1000;
            runter(x, y, id); zieh(x + (Math.random() - 0.5) * 200, y + (Math.random() - 0.5) * 200, id);
            if (i % 3) { hoch(x, y, id); }
        }
        for (i = 20; i < 24; i++) { hoch(10, 10, i); }
        return warte(3000);
    }).then(function () {
        pruef('Keine Skriptfehler', AF.fehler.length === 0, AF.fehler.slice(0, 5).join(' / '));
        pruef('Szene noch da', s() && s().id === 'cockpit');
        AF.bericht({ fertig: true, ok: schlecht === 0, schlecht: schlecht, fehler: AF.fehler, log: log });
    }).catch(function (e) {
        AF.bericht({ fertig: true, ok: false, fehler: AF.fehler.concat([String(e && e.stack || e)]), log: log });
    });
})();
