/* AutoFUN - t-alarm.js: plays "Alarm!" like a child would and reports. Loaded by
   index.html?spiel=alarm&test=1&testname=alarm&bericht=1 (tools\Test-Seite.ps1). Runs the game at tempo 3.
   Two full rounds (wrong choice, right choice, drive with taps, mission, back home, star), then every other mission
   via its demo jump, with tapping storms in between. Not part of the offline list. */
(function () {
    'use strict';
    var AF = window.AF, log = [], schlecht = 0, t0 = Date.now(), geloest = {};
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    function warte(ms) { return new Promise(function (ja) { setTimeout(ja, ms); }); }
    function bis(fn, ms) {
        var t1 = Date.now();
        return new Promise(function (ja) {
            (function r() {
                var ok = false;
                try { ok = fn(); } catch (e) { ok = false; }
                if (ok) { ja(true); } else if (Date.now() - t1 > ms) { ja(false); } else { setTimeout(r, 40); }
            })();
        });
    }
    function S() { return AF.jetzt; }
    // mission scenes are zoomed: positions of the game state are converted to the screen here
    function Z(art, x, y, id) {
        var s = S(), p = (s && s.phase === 'einsatz' && s.m && s.zuBild) ? s.zuBild(x, y) : { x: x, y: y };
        AF.testZeiger(art, p.x, p.y, id || 1);
    }
    function tipp(x, y, id) { Z('pointerdown', x, y, id); Z('pointerup', x, y, id); }
    // hold a finger at (x, y) (with a little jitter) until fn() is true or ms passed
    function halte(x, y, ms, fn, id) {
        id = id || 1;
        Z('pointerdown', x, y, id);
        var t1 = Date.now();
        return new Promise(function (ja) {
            (function r() {
                Z('pointermove', x + Math.sin(Date.now() / 90) * 6, y + Math.cos(Date.now() / 110) * 6, id);
                if ((fn && fn()) || Date.now() - t1 > ms) { Z('pointerup', x, y, id); ja(); } else { setTimeout(r, 40); }
            })();
        });
    }
    function ziehe(x0, y0, x1, y1, ms, id) {
        id = id || 1;
        Z('pointerdown', x0, y0, id);
        var n = Math.max(4, Math.round(ms / 40)), i = 0;
        return new Promise(function (ja) {
            (function r() {
                i++;
                Z('pointermove', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, id);
                if (i >= n) { Z('pointerup', x1, y1, id); ja(); } else { setTimeout(r, 40); }
            })();
        });
    }
    function sturm(n) {
        var w = S().w, i;
        for (i = 0; i < n; i++) { var x = 150 + Math.random() * (w - 200), y = 150 + Math.random() * 820; tipp(x, y, 7 + (i % 3)); }
    }

    // ---- solvers per mechanic ----
    function loese(id) {
        var s = S(), m = s.m, art = m.def.art;
        if (art === 'loeschen') {
            var kette = Promise.resolve();
            m.flammen.forEach(function (fl) { kette = kette.then(function () { if (!fl.aus) { return halte(fl.x, fl.y - 50 * fl.s, 6000, function () { return fl.aus; }); } }); });
            return kette;
        }
        if (art === 'leiter') {
            sturm(3);
            return halte(m.R.x, m.R.y, 9000, function () { return m.zustand !== 'warten'; });
        }
        if (art === 'verkehr') {
            var spur = 0;
            return bis(function () {
                var V = s.m; if (!V || V.durch >= 6) { return true; }
                var a = V.autos.filter(function (q) { return q.spur === spur && !q.faehrt && !q.weg; }).sort(function (p, q) { return p.slot - q.slot; })[0];
                if (a) { tipp(a.x, a.y - 30); }
                spur = 1 - spur;
                return false;
            }, 30000);
        }
        if (art === 'enten') {
            return bis(function () {
                var E = s.m; if (!E) { return true; }
                var e = E.enten.filter(function (q) { return q.zustand === 'warten'; })[0];
                if (e) { tipp(e.x, e.y - 30); }
                return E.enten.every(function (q) { return q.zustand === 'schwimmt'; });
            }, 20000);
        }
        if (art === 'suchen') {
            var bs = m.buesche.slice(), i = 0;
            Z('pointerdown', bs[0].x, bs[0].y - 40, 1);
            return bis(function () {
                if (!s.m || s.m.zustand !== 'suchen') { Z('pointerup', 0, 0, 1); return true; }
                var b = bs[Math.floor(i / 12) % bs.length]; i++;
                Z('pointermove', b.x + Math.sin(i) * 10, b.y - 40, 1);
                return false;
            }, 25000);
        }
        if (art === 'pflaster') {
            tipp(m.ding.x, m.ding.y);                                  // spray: a plain tap
            return bis(function () { return s.m.schritt2 === 'pflaster' && s.m.ding.auf >= 1; }, 8000).then(function (ok) {
                pruef(id + ': Spray wirkt, Pflaster erscheint', ok);
                return ziehe(s.m.ding.x, s.m.ding.y, s.m.wunde.x, s.m.wunde.y, 500);
            }).then(function () { return bis(function () { return s.m.pflasterDran; }, 5000); }).then(function (ok) { pruef(id + ': Pflaster per Ziehen aufgeklebt', ok); });
        }
        if (art === 'baggern') {
            return bis(function () {
                var B = s.m; if (!B) { return true; }
                var frei = B.dinge.filter(function (d) { return !d.weg && !d.imLoeffel && !d.fall && B.akt !== d && B.warte.indexOf(d) < 0; });
                if (frei.length && !B.warte.length) { tipp(frei[0].x, frei[0].y - frei[0].r); }
                return B.erledigt;
            }, 45000);
        }
        if (art === 'abschleppen') {
            var hk = function () { var f = s.m.fz, p = AF.fz.welt(f.x, f.y, f.s, 1, AF.fz.punkt('abschlepp', 'haken', f.z)); return p; };
            var h = hk(), ziel = { x: h.x, y: h.y + 200 };
            return ziehe(h.x, h.y, ziel.x, ziel.y, 700).then(function () {
                return bis(function () { return s.m.zustand !== 'runter'; }, 3000);
            }).then(function (ok) {
                if (!ok) { tipp(h.x, h.y + 100); }                          // a tap lowers it by itself
                return bis(function () { return s.m.zustand === 'haengt'; }, 6000);
            }).then(function (ok) {
                pruef(id + ': Haken eingehakt', ok);
                var h2 = hk();
                return halte(h2.x, h2.y + 40, 6000, function () { return s.m.zustand === 'zieht'; });
            });
        }
        return Promise.resolve();
    }

    function vollerDurchgang(nr, mitKnopf) {
        var id;
        return (mitKnopf ? bis(function () { return S().phase === 'wache' && !S().blende && !S().flug; }, 15000).then(function () {
            tipp(S().knopf.x, S().knopf.y);
            return true;
        }) : Promise.resolve(true)).then(function () {
            return bis(function () { return !!S().alarm; }, 15000);
        }).then(function (ok) {
            pruef('Runde ' + nr + ': Alarm kommt', ok);
            id = S().alarm.id;
            var mis = id;
            log.push('     Mission ' + mis);
            var falsch = S().buchten.filter(function (b) { return S().alarm && b.typ !== missionFz(mis); })[0];
            tipp(falsch.x + falsch.w / 2, falsch.y + falsch.h / 2);
            return warte(300).then(function () {
                pruef('Runde ' + nr + ': falsches Fahrzeug wird freundlich abgelehnt', S().alarm && S().alarm.falsch === 1 && S().phase === 'wache');
                sturm(4);
                return warte(200);
            }).then(function () {
                var f = missionFz(mis);
                if (f === 'hubschrauber') { tipp(S().heliPos.x, S().heliPos.y - 60); }
                else { var b = S().buchten.filter(function (q) { return q.typ === f; })[0]; tipp(b.x + b.w / 2, b.y + b.h / 2); }
                return bis(function () { return S().phase === 'raus'; }, 2000);
            }).then(function (ok) {
                pruef('Runde ' + nr + ': richtiges Fahrzeug fährt los', ok);
                return bis(function () { return S().phase === 'fahrt'; }, 6000);
            }).then(function (ok) {
                pruef('Runde ' + nr + ': Fahrt beginnt', ok);
                var f = S().fahrt;
                if (f) { tipp(f.x, 940); tipp(S().w * 0.7, 400); tipp(S().w * 0.5, 300); }
                return bis(function () { return S().phase === 'einsatz' && S().m && S().m.bereit; }, 10000);
            }).then(function (ok) {
                pruef('Runde ' + nr + ': Einsatz ' + mis + ' beginnt', ok);
                return loese(mis);
            }).then(function () {
                return bis(function () { return S().m && S().m.erledigt || S().phase !== 'einsatz'; }, 15000);
            }).then(function (ok) {
                pruef('Runde ' + nr + ': Einsatz ' + mis + ' geschafft', ok);
                geloest[mis] = true;
                var vor = S().sterne;
                return bis(function () { return S().phase === 'wache' && S().sterne === vor + 1; }, 15000);
            }).then(function (ok) { pruef('Runde ' + nr + ': zurück in der Wache, Stern im Regal', ok, 'Sterne ' + S().sterne); });
        });
    }
    function missionFz(id) {
        var tab = { haus: 'feuerwehr', huette: 'feuerwehr', tonne: 'feuerwehr', katze: 'leiter', oma: 'leiter', drachen: 'leiter', ampel: 'polizei', enten: 'polizei',
            hund: 'hubschrauber', knie: 'kranken', pfote: 'kranken', steine: 'bagger', aeste: 'bagger', auto: 'abschlepp', graben: 'abschlepp' };
        return tab[id];
    }
    var ALLE = ['haus', 'huette', 'tonne', 'katze', 'oma', 'drachen', 'ampel', 'enten', 'hund', 'knie', 'pfote', 'steine', 'aeste', 'auto', 'graben'];
    function direkt(id) {
        return bis(function () { return !S().blende && !S().flug; }, 8000).then(function () {
            S().def.demo(S(), id);
            return bis(function () { return S().phase === 'einsatz' && S().m && S().m.bereit; }, 3000);
        }).then(function (ok) {
            pruef(id + ': Einsatz geladen', ok);
            sturm(5);
            return loese(id);
        }).then(function () {
            return bis(function () { return S().m && S().m.erledigt || S().phase !== 'einsatz'; }, 20000);
        }).then(function (ok) {
            pruef(id + ': geschafft', ok, ok ? '' : 'Zustand ' + (S().m ? (S().m.zustand || S().m.schritt2 || '') : S().phase));
            geloest[id] = true;
            return bis(function () { return S().phase === 'wache' || S().phase === 'heim'; }, 12000);
        }).then(function (ok) { pruef(id + ': zurück zur Wache', ok); });
    }

    bis(function () { return S() && S().id === 'alarm' && S().buchten; }, 8000).then(function (ok) {
        pruef('Szene Alarm gestartet', ok);
        S().tempo = 3;
        return vollerDurchgang(1, false);
    }).then(function () { return vollerDurchgang(2, true); }).then(function () {
        var kette = Promise.resolve();
        ALLE.forEach(function (id) { kette = kette.then(function () { if (!geloest[id]) { return direkt(id); } }); });
        return kette;
    }).then(function () {
        sturm(20);
        return warte(500);
    }).then(function () {
        pruef('Alle 15 Einsätze geschafft', ALLE.every(function (id) { return geloest[id]; }), Object.keys(geloest).length + ' von 15');
        pruef('Keine Skriptfehler', AF.fehler.length === 0, AF.fehler.join(' | '));
        AF.heim();
        return warte(1200);
    }).then(function () {
        pruef('Zurück zum Startbildschirm', AF.jetzt.id === 'start');
        AF.bericht({ fertig: true, ok: schlecht === 0 && AF.fehler.length === 0, sekunden: Math.round((Date.now() - t0) / 1000), fehler: AF.fehler, log: log });
    }).catch(function (e) {
        AF.bericht({ fertig: true, ok: false, abbruch: String(e && e.stack || e), fehler: AF.fehler, log: log });
    });
})();
