/* AutoFUN - t-stadt.js: plays the city like a child would and reports. Loaded only with
   index.html?spiel=stadt&test=1&testname=stadt&bericht=1 (tools\Test-Seite.ps1). Not part of the offline list.
   Starts the long runs first (fire truck lap, crane, train), then pans across the city, taps every hotspot and every
   road vehicle, drags past both edges, switches day and night, taps wildly, and checks the long runs at the end. */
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
    function zieh(x0, y0, x1, y1, schritte) {
        schritte = schritte || 8;
        AF.testZeiger('pointerdown', x0, y0, 1);
        for (var i = 1; i <= schritte; i++) { AF.testZeiger('pointermove', x0 + (x1 - x0) * i / schritte, y0 + (y1 - y0) * i / schritte, 1); }
        AF.testZeiger('pointerup', x1, y1, 1);
    }
    function s() { return AF.jetzt; }

    // tap a hotspot through the real pointer path; try a few points of its box until it reacts
    function tippeDing(d) {
        var st = s(), vor = d.n, b = st.zonenVon(d)[0];
        if (!b || b[0] < -9000) { return Promise.resolve(false); }
        var punkte = [[0.5, 0.5], [0.5, 0.3], [0.3, 0.5], [0.7, 0.5], [0.5, 0.75], [0.25, 0.25], [0.75, 0.25]];
        var i = 0;
        function versuch() {
            if (d.n > vor) { return Promise.resolve(true); }
            if (i >= punkte.length) { return Promise.resolve(false); }
            var p = punkte[i++], b2 = st.zonenVon(d)[0];
            var wx = b2[0] + b2[2] * p[0], wy = b2[1] + b2[3] * p[1];
            if (d.ebene !== 'himmel') { st.zeige(wx - st.w / 2); tipp(wx - st.kx, wy); }
            else { tipp(wx, wy); }
            return warte(90).then(versuch);
        }
        return versuch();
    }

    bis(function () { return s() && s().id === 'stadt' && s().chunks; }, 10000).then(function (da) {
        pruef('Stadt läuft, Ebenen vorgerendert', da, da ? s().chunks.length + ' Kacheln, ' + s().dinge.length + ' Dinge, ' + s().fz.length + ' Fahrzeuge' : '');
        var zahl = s().dinge.filter(function (d) { return d.ebene !== 'deko'; }).length;
        pruef('Mindestens 35 Dinge zum Antippen', zahl >= 35, zahl);
        pruef('Keine zwei festen Trefferzonen überlappen', s().ueberlappungen().length === 0, s().ueberlappungen().join(', '));
        pruef('Jedes Ding hat eine Zone von mindestens 105 x 105', s().zuKlein().length === 0, s().zuKlein().join(', '));
        // long runs first
        var st = s();
        st.ding.tor1.tipp(st, st.ding.tor1);
        st.ding.kran.tipp(st, st.ding.kran);
        st.ding.bahnhof.tipp(st, st.ding.bahnhof);
        st.ding.bagger.tipp(st, st.ding.bagger);
        pruef('Zug kommt nach Tipp auf den Bahnhof', !!st.zug);
        return warte(300);
    }).then(function () {
        // panning: drag to the left moves the camera to the right
        var st = s();
        st.zeige(1000);
        var vor = st.kx;
        zieh(900, 500, 300, 500, 10);
        return warte(60).then(function () {
            pruef('Ziehen verschiebt die Stadt', st.kx > vor + 400, Math.round(vor) + ' -> ' + Math.round(st.kx));
            st.zeige(30);
            zieh(300, 500, 1100, 500, 10);
            return warte(1400);
        }).then(function () {
            pruef('Weicher Rand links: federt zurück auf 0', st.kx > -2 && st.kx < 40, Math.round(st.kx));
            st.zeige(99999);
            var max = st.kx;
            zieh(1100, 500, 200, 500, 10);
            return warte(1400).then(function () { pruef('Weicher Rand rechts: federt zurück', Math.abs(st.kx - max) < 40, Math.round(st.kx) + ' / ' + Math.round(max)); });
        });
    }).then(function () {
        // every hotspot
        var st = s(), liste = st.dinge.filter(function (d) { return d.ebene !== 'deko'; }), fehlt = [];
        st.ding.flugzeug.start = st.t - 2;
        var i = 0;
        function naechstes() {
            if (i >= liste.length) { return Promise.resolve(); }
            var d = liste[i++];
            if (d.id === 'flugzeug') { d.start = st.t - 1.5; d.versatz = 0; }
            if (d.id === 'zug' && !st.zug) { st.ding.bahnhof.tipp(st, st.ding.bahnhof); }
            return tippeDing(d).then(function (ok) { if (!ok) { fehlt.push(d.id); } return warte(40); }).then(naechstes);
        }
        return naechstes().then(function () {
            pruef('Jedes Ding reagiert auf Antippen (' + liste.length + ')', fehlt.length === 0, fehlt.length ? 'nicht erreicht: ' + fehlt.join(', ') : '');
        });
    }).then(function () {
        // every road vehicle
        var st = s(), n = 0, ok = 0, i;
        var fz = st.fz.filter(function (v) { return v.phase === 'fahrt'; });
        function eins(v) {
            st.zeige(v.x - st.w / 2);
            var vor = v.huepf;
            return warte(40).then(function () {
                var m = AF.fz.mass[v.typ], y = v.y + v.platz + m.o * v.s * 0.5;
                tipp(v.x - st.kx, y);
                return warte(60);
            }).then(function () { n++; if (v.huepf !== vor) { ok++; } });
        }
        var p = Promise.resolve();
        for (i = 0; i < fz.length; i++) { p = p.then(eins.bind(null, fz[i])); }
        return p.then(function () { pruef('Fahrzeuge hupen beim Antippen', ok >= n - 1, ok + ' von ' + n); });
    }).then(function () {
        // the turntable ladder from its garage, looked at from the fire station: out, empty garage tapped (crew waves),
        // back again within about ten seconds
        var st = s(), d = st.ding.tor2, g = d.g, t0;
        st.zeige(600);
        return bis(function () { return g.daheim && !g.phase; }, 30000).then(function () {
            st.zeige(600); t0 = Date.now();
            return tippeDing(d);
        }).then(function () {
            return bis(function () { return !g.daheim && st.fz.some(function (v) { return v.g === g && v.phase === 'fahrt'; }); }, 6000);
        }).then(function (raus) {
            pruef('Drehleiter fährt aus der Garage', raus);
            var w0 = g.winkT;
            return tippeDing(d).then(function () {
                pruef('Leere Garage antippen: Feuerwehrmann winkt', g.winkT > w0 && !g.daheim);
                return bis(function () { return g.daheim && !g.phase; }, 16000);
            });
        }).then(function (zurueck) {
            var sek = (Date.now() - t0) / 1000;
            pruef('Drehleiter ist nach ihrer Runde zurück (höchstens 12 s)', zurueck && sek <= 12, sek.toFixed(1) + ' s');
        });
    }).then(function () {
        // day and night
        var st = s(), sonne = st.ding.sonne;
        st.nachtZiel = 0; st.nacht = 0;           // the hotspot round tapped the sun once already: start from day
        tippeDing(sonne);
        return warte(1600).then(function () {
            pruef('Sonne antippen macht Nacht', st.nachtZiel === 1 && st.nacht > 0.8, st.nacht.toFixed(2));
            return tippeDing(sonne);
        }).then(function () { return warte(1600); }).then(function () { pruef('Mond antippen macht Tag', st.nachtZiel === 0 && st.nacht < 0.2, st.nacht.toFixed(2)); });
    }).then(function () {
        // a child: taps and drags everywhere for a while, also with two fingers
        var st = s(), ende = Date.now() + 12000;
        return new Promise(function (ja) {
            (function r() {
                if (Date.now() > ende) { ja(); return; }
                var x = 140 + Math.random() * (st.w - 180), y = 30 + Math.random() * 940, a = Math.random();
                if (a < 0.6) { tipp(x, y); }
                else if (a < 0.85) { zieh(x, y, x + (Math.random() - 0.5) * 900, y + (Math.random() - 0.5) * 200, 6); }
                else { AF.testZeiger('pointerdown', x, y, 2); tipp(st.w - x, y, 3); AF.testZeiger('pointerup', x, y, 2); }
                setTimeout(r, 40 + Math.random() * 90);
            })();
        });
    }).then(function () {
        // long runs
        var st = s();
        return bis(function () { return st.ding.tor1.g.daheim && !st.ding.tor1.g.phase; }, 30000).then(function (ok) {
            pruef('Feuerwehr fährt eine Runde und kommt zurück in die Garage', ok, 'Fahrzeuge unterwegs: ' + st.fz.filter(function (v) { return v.sonder; }).length);
            return bis(function () { return !st.zug; }, 40000);
        }).then(function (ok) {
            pruef('Zug hält am Bahnhof und fährt durch die Stadt davon', ok);
            pruef('Kran hat ein Stockwerk gebaut', st.bau.etagen >= 3, st.bau.etagen + ' Stockwerke');
            pruef('Schranke wieder offen', st.schranke < 0.05, st.schranke.toFixed(2));
            pruef('Verkehr fließt (alle Fahrzeuge in der Stadt)', st.fz.every(function (v) { return v.x > -400 && v.x < 5760 + 400 && isFinite(v.v); }));
            pruef('Keine Skriptfehler', AF.fehler.length === 0, AF.fehler.slice(0, 5).join(' | '));
        });
    }).catch(function (e) { pruef('Test lief durch', false, e && e.message); }).then(function () {
        AF.bericht({ fertig: true, ok: schlecht === 0, schlecht: schlecht, fehler: AF.fehler, log: log });
    });
})();
