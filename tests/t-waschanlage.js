/* AutoFUN - t-waschanlage.js: plays the car wash like a child would and reports.
   Loaded by index.html?spiel=waschanlage&test=1&testname=waschanlage&bericht=1 (tools\Test-Seite.ps1).
   Four vehicles (with ?folge=kranken,hubschrauber,... the chosen ones) from dirty to the flag (every tool, rubbing until each step completes), the funny things, a tap fill,
   then a tapping storm. Not part of the offline list. */
(function () {
    'use strict';
    var AF = window.AF;
    var log = [], schlecht = 0, start = Date.now();
    function pruef(text, ok, mehr) { log.push((ok ? 'ok   ' : 'FEHL ') + text + (mehr ? ' (' + mehr + ')' : '')); if (!ok) { schlecht++; } }
    function warte(ms) { return new Promise(function (ja) { setTimeout(ja, ms); }); }
    function bis(fn, ms) {
        var t0 = Date.now();
        return new Promise(function (ja) { (function r() { var ok = false; try { ok = fn(); } catch (e) { ok = false; } if (ok) { ja(true); } else if (Date.now() - t0 > ms) { ja(false); } else { setTimeout(r, 50); } })(); });
    }
    function S() { return AF.jetzt; }
    function tipp(x, y, id) { AF.testZeiger('pointerdown', x, y, id || 1); AF.testZeiger('pointerup', x, y, id || 1); }
    function knopf(i) { var k = S().knoepfe[i]; tipp(k.x, k.y); }
    function rechteck() {
        var s = S(), f = s.fz;
        var x0 = f.X + f.m.l * f.V, x1 = f.X + f.m.r * f.V, y0 = f.Y + s.lift + f.m.o * f.V, y1 = f.Y + s.lift;
        var rw = x1 - x0, rh = y1 - y0;
        return { x0: x0 + rw * 0.03, x1: x1 - rw * 0.03, y0: y0 + rh * 0.03, y1: y1 - rh * 0.03 };
    }
    // zigzag over the whole vehicle with one finger
    function rubbeln() {
        var r = rechteck(), y, x, rechts = true;
        AF.testZeiger('pointerdown', r.x0, r.y0, 1);
        for (y = r.y0; y <= r.y1; y += 28) {
            if (rechts) { for (x = r.x0; x <= r.x1; x += 22) { AF.testZeiger('pointermove', x, y, 1); } }
            else { for (x = r.x1; x >= r.x0; x -= 22) { AF.testZeiger('pointermove', x, y, 1); } }
            rechts = !rechts;
        }
        AF.testZeiger('pointerup', r.x1, r.y1, 1);
    }
    function stufe(i, maxDurchgaenge) {
        knopf(i);
        var n = 0;
        function runde() {
            if (S().fertig[i] || n >= maxDurchgaenge) { return Promise.resolve(S().fertig[i]); }
            n++; rubbeln();
            return warte(380).then(runde);
        }
        return warte(150).then(runde).then(function (ok) {
            pruef('Fahrzeug ' + nr + ': Schritt ' + i + ' (' + ['Schlauch', 'Schwamm', 'Bürste', 'Dusche', 'Föhn', 'Glanz'][i] + ') fertig nach ' + n + ' Durchgängen', ok);
            pruef('Fahrzeug ' + nr + ': Ton-Schleife aus nach dem Loslassen', !S().loop);
        });
    }
    var nr = 0;
    function einFahrzeug(tippFuellen) {
        nr++;
        var f0 = S().fz, typ;
        return bis(function () { return S().fahrt === 'steht'; }, 9000).then(function (ok) {
            typ = S().fz.typ;
            pruef('Fahrzeug ' + nr + ' (' + typ + ') fährt rein und hält', ok);
            pruef('Fahrzeug ' + nr + ': Schlauch ist schon in der Hand', S().werkzeug === 0);
            // the funny thing on the roof flies off when tapped
            var s = S(), f = s.fz, lustig = f.extras.filter(function (e) { return e.art !== 'blatt'; })[0];
            if (lustig) {
                tipp(f.X + lustig.x * f.V, f.Y + s.lift + lustig.y * f.V);
                pruef('Fahrzeug ' + nr + ': ' + lustig.art + ' fliegt beim Antippen weg', !!lustig.weg);
            }
            return warte(300);
        }).then(function () { return stufe(0, 14); })
            .then(function () { return stufe(1, 14); })
            .then(function () { return stufe(2, 14); })
            .then(function () { return stufe(3, 14); })
            .then(function () { return stufe(4, 14); })
            .then(function () { return stufe(5, 14); })
            .then(function () {
                pruef('Fahrzeug ' + nr + ': alle Blätter weggespült', S().fz.extras.filter(function (e) { return e.art === 'blatt' && !e.weg; }).length === 0);
                knopf(6);
                return bis(function () { return Math.abs(S().lift - (-58)) < 4; }, 4000);
            }).then(function (ok) {
                pruef('Fahrzeug ' + nr + ': Werkstatt, Hebebühne fährt hoch', ok && S().ort === 'werk');
                var s = S(), f = s.fz;
                f.loecher.forEach(function (l) { tipp(f.X + l.x * f.V, f.Y + s.lift + l.y * f.V); });
                return bis(function () { return S().fertig[6]; }, 6000);
            }).then(function (ok) {
                pruef('Fahrzeug ' + nr + ': fehlende Räder angeschraubt (' + S().fz.loecher.length + ')', ok);
                knopf(7);
                var q = S().palette[nr % 8]; tipp(q.x, q.y);
                var farbe = ['#e63946', '#1d4ed8', '#ffd23f', '#43aa8b', '#f77f00', '#9b5de5', '#f15bb5', '#4cc9f0'][nr % 8];
                if (tippFuellen) {
                    var r = rechteck();
                    return warte(200).then(function () {
                        // find a point on the body and tap it once
                        var s = S(), x, y, gefunden = false;
                        for (y = r.y1 - (r.y1 - r.y0) * 0.35; y > r.y0 && !gefunden; y -= 20) {
                            for (x = r.x0 + 30; x < r.x1 - 30 && !gefunden; x += 20) {      // whole width: the tow truck has an empty bed in the middle
                                if (AF.abst(x, y, s.knoepfe[0].x, s.knoepfe[0].y) > 0 && aufFahrzeug(x, y)) { tipp(x, y); gefunden = true; }
                            }
                        }
                        return bis(function () { return S().fertig[7]; }, 4000);
                    }).then(function (ok) { pruef('Fahrzeug ' + nr + ': Antippen mit Farbe füllt das Fahrzeug', ok && S().fz.lackFarbe === farbe, S().fz.lackFarbe); });
                }
                var n = 0;
                function runde() { if (S().fertig[7] || n > 10) { return Promise.resolve(S().fertig[7]); } n++; rubbeln(); return warte(380).then(runde); }
                return runde().then(function (ok) { pruef('Fahrzeug ' + nr + ': Sprühen lackiert das Fahrzeug neu', ok && S().fz.lackFarbe === farbe, S().fz.lackFarbe); });
            }).then(function () {
                knopf(8);
                var q = S().palette[(nr + 3) % 8]; tipp(q.x, q.y);
                var r = rechteck(), x, y, vor = S().fz.sticker.length;
                for (y = r.y0 + (r.y1 - r.y0) * 0.3; y < r.y1 && S().fz.sticker.length < vor + 5; y += 45) {
                    for (x = r.x0 + 40; x < r.x1 && S().fz.sticker.length < vor + 5; x += 90) { if (aufFahrzeug(x, y)) { tipp(x, y); } }
                }
                pruef('Fahrzeug ' + nr + ': Sticker kleben (' + S().fz.sticker.length + ')', S().fz.sticker.length >= 3 && S().fertig[8]);
                return warte(300);
            }).then(function () {
                pruef('Fahrzeug ' + nr + ': alle Schritte bis zur Flagge erledigt', S().fertig.slice(0, 9).every(function (x) { return x; }));
                knopf(9);
                pruef('Fahrzeug ' + nr + ': Flagge startet die Ausfahrt', S().fahrt === 'raus');
                return bis(function () { return S().fz !== f0 && S().fahrt === 'rein'; }, 12000);
            }).then(function (ok) { pruef('Fahrzeug ' + nr + ' fährt raus, das nächste kommt', ok); });
    }
    function aufFahrzeug(x, y) {
        var s = S(), f = s.fz;
        var px = Math.round(f.gx + (x - f.X) * 0.7), py = Math.round(f.gy + (y - (f.Y + s.lift + s.wipp)) * 0.7);
        if (px < 0 || py < 0 || px >= f.W || py >= f.H) { return false; }
        return f.koerperAlpha[py * f.W + px] > 60;
    }
    function sturm() {
        var s = S(), i;
        for (i = 0; i < 120; i++) {
            var x = AF.zz(150, s.w - 20), y = AF.zz(150, 1000);
            if (i % 9 === 0) { knopf(AF.ganz(0, 8)); continue; }
            AF.testZeiger('pointerdown', x, y, 1 + (i % 3));
            AF.testZeiger('pointermove', x + AF.zz(-60, 60), y + AF.zz(-60, 60), 1 + (i % 3));
            AF.testZeiger('pointerup', x, y, 1 + (i % 3));
        }
        return warte(1500);
    }
    function bildPruefen() {
        var cv = AF.leinwand(), k = document.createElement('canvas'); k.width = 32; k.height = 24;
        var g = k.getContext('2d'); g.drawImage(cv, 0, 0, 32, 24);
        var d = g.getImageData(0, 0, 32, 24).data, sum = 0, q = 0, i;
        for (i = 0; i < d.length; i += 4) { var v = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += v; q += v * v; }
        var n = d.length / 4, m = sum / n;
        pruef('Bild ist nicht leer', m > 20 && Math.sqrt(q / n - m * m) > 10, 'hell ' + m.toFixed(0));
    }

    bis(function () { return S() && S().id === 'waschanlage' && S().fz; }, 5000)
        .then(function (ok) { pruef('Szene Waschanlage läuft', ok); return einFahrzeug(false); })
        .then(function () { return einFahrzeug(true); })
        .then(function () { return einFahrzeug(false); })
        .then(function () { return einFahrzeug(true); })
        .then(function () { return bis(function () { return S().fahrt === 'steht'; }, 9000); })
        .then(function () { return sturm(); })
        .then(function () {
            bildPruefen();
            pruef('Keine Skriptfehler', AF.fehler.length === 0, AF.fehler.slice(0, 5).join(' / '));
            pruef('Teilchen bleiben begrenzt', S().fx.anzahl() <= 451, S().fx.anzahl());
        })
        .catch(function (e) { pruef('Test lief durch', false, e && e.message); })
        .then(function () {
            AF.bericht({ fertig: true, ok: schlecht === 0, fehlerzahl: schlecht, sekunden: Math.round((Date.now() - start) / 1000), fehler: AF.fehler, log: log });
        });
})();
