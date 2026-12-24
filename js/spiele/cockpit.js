/* AutoFUN - cockpit.js: tile 2 "Ich fahre selbst". Twelve completely different driver's seats, chosen in the garage:
     feuerwehr     high truck cab, two-part windscreen, truck mirrors, colleague, rocker switches, water cannon + tank
     polizei       low patrol car, long bonnet, small curved windscreen, navigation, signal paddle, police dog in the mirror
     bagger        excavator cabin, two joysticks + drive lever, arm always in view, fill the waiting tipper lorry
     kranken       ambulance van, window into the patient compartment, ECG, navigation to the hospital
     lkw           long-haul truck, curtain, many gauges, CB radio, pull-cord air horn, trailer in the mirrors, motorway
     traktor       thin glass cab, huge rear wheels beside you, narrow bonnet with exhaust, front loader, plough, farm
     hubschrauber  flying: bubble canopy to the floor, stick + up/down lever, land on the H, searchlight at night
     muell         rear camera monitor with the bin lifter and the worker, LIFT button, bins counted
     bus           low windscreen to the floor, flat wheel, ticket machine, long interior mirror, doors, bus stops
     abschlepp     winch lever, monitor with the towed car, broken cars, workshop
     betonmischer  turning drum in the mirrors, drum button, chute lever, pour concrete into the formwork
     lok           locomotive: no steering wheel, rails, throttle, whistle, bell, signals, stations
   Every vehicle is one entry of the registry FZG (geometry, cab, outside parts, controls, events, sounds).
   Nothing can go wrong: the vehicle brakes by itself, other cars make room.
   Demo names (?spiel=cockpit&demo=<name>): one per vehicle id (feuerwehr ... lok), garage, wechsel, stand, nacht, regen,
   schnee, tunnel, bruecke, enten, reh, ampel, bahn, tankstelle, feuer, hydrant, zebra, kelle, krankenhaus, patient,
   kipper, rampe, hupe, heuballen, kuehe, landen, suche, tonne, haltestelle, panne, werkstatt, schalung, signal, bahnhof
   Road maths: depth d (1 = one half road width ahead of the camera), lateral x in half road widths (0 = centre line).
   Screen y = HOR + H0 / d, screen x = middle + (curve + x - camX) * F / d. HOR / H0 / FUSS come from the vehicle. */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal;
    var TAU = Math.PI * 2;
    var F = 840, DNAH = 0.58, DFERN = 72;
    var HOR = 290, H0 = 324, FUSS = 560;       // camera of the current vehicle (setzeKamera)
    var FZG = {};                              // vehicle registry, filled below
    var REIHE = ['feuerwehr', 'polizei', 'bagger', 'kranken', 'lkw', 'traktor', 'hubschrauber', 'muell', 'bus', 'abschlepp', 'betonmischer', 'lok'];
    var WETTER = [['sonne', 'sonne', '#ffb703'], ['regen', 'regen', '#4361ee'], ['schnee', 'schnee', '#48cae4'], ['nacht', 'mond', '#3a0ca3']];
    var WELT = {
        land: { spuren: [-0.5, 0.5], seite: 0.9, verkehr: true, start: 0.5 },
        stadt: { spuren: [-0.5, 0.5], seite: 0.9, verkehr: true, start: 0.5 },
        autobahn: { spuren: [-1, 0, 1], seite: 1.3, verkehr: true, start: 1 },
        feld: { spuren: [0], seite: 0.25, verkehr: false, start: 0 },
        schiene: { spuren: [0], seite: 0, verkehr: false, start: 0 },
        baustelle: { spuren: null, seite: 2.6, verkehr: false, start: 0 },
        luft: { spuren: null, seite: 6, verkehr: false, start: 0 }
    };
    var FUNK = {
        feuerwehr: ['Hier ist die Leitstelle. Alles in Ordnung!', 'Leitstelle an Löschzug: Gute Fahrt!'],
        polizei: ['Hier ist die Zentrale. Alles ruhig!', 'Zentrale an Streife: Pass gut auf alle auf!'],
        bagger: ['Hier ist der Bauleiter. Weiter so!', 'Baustelle an Bagger: Der Kipper wartet!'],
        kranken: ['Hier ist das Krankenhaus. Wir warten auf euch!', 'Krankenhaus an Rettungswagen: Gute Fahrt!'],
        lkw: ['Hallo Trucker! Gute Fahrt auf der Autobahn!', 'Achtung, da vorne wartet eine Rampe!'],
        hubschrauber: ['Hier ist der Tower. Guten Flug!', 'Rettungshubschrauber, bitte auf dem H landen!'],
        lok: ['Hier ist der Bahnhof. Gute Fahrt!', 'Zugfunk: Achtet auf die Signale!'],
        anders: ['Hier ist die Zentrale. Alles in Ordnung!', 'Zentrale an Fahrer: Gute Fahrt!']
    };

    // ---------- geometry ----------
    function yV(d) { return HOR + H0 / d; }
    function xV(s, d, x) { return s.w / 2 + (0.5 * s.kurve * d * d + x - s.camX) * F / d; }
    function setzeKamera(s) {
        var k = FZG[s.fz].kamera;
        HOR = k.hor; H0 = k.h0; FUSS = k.fuss;
        if (s.fz === 'hubschrauber') { H0 = 120 + s.hoehe * 820; HOR = k.hor + (1 - s.hoehe) * 60; }
    }
    function weltVon(s) { return WELT[FZG[s.fz].welt]; }
    function pp(s, id) { for (var i = 0; i < s.props.length; i++) { if (s.props[i].id === id) { return s.props[i]; } } return null; }

    // ---------- layout helpers ----------
    function kn(s, id, x, y, r, icon, farbe, art, stil, mehr) {
        var o = { id: id, x: x, y: y, r: r, icon: icon, farbe: farbe, art: art || 'tap', stil: stil || 'rund' }, e;
        for (e in mehr || {}) { o[e] = mehr[e]; }
        s.knoepfe.push(o); return o;
    }
    function prop(s, id, x, y, r, mehr) { var o = { id: id, x: x, y: y, r: r }, e; for (e in mehr || {}) { o[e] = mehr[e]; } s.props.push(o); return o; }
    function hebel(s, id, x, y0, y1, farbe, bild, stil, wert) {
        s.hebel.push({ id: id, x: x, y0: y0, y1: y1, farbe: farbe, bild: bild, stil: stil || 'joy' });
        if (s.hebelWert[id] == null) { s.hebelWert[id] = wert != null ? wert : 0.2; }
    }
    function reihe(W, n, rechts, abstand) { var a = []; for (var i = 0; i < n; i++) { a.push(W - rechts - (n - 1 - i) * abstand); } return a; }
    // wheel + pedals block for road vehicles (left part of the dashboard)
    function radUndPedale(s, L, W, rechts, rad, pedalY) {
        L.gas = { x: rechts - 140, y: pedalY || 905, w: 96, h: 160 };
        L.bremse = { x: L.gas.x - 112, y: (pedalY || 905) + 14, w: 96, h: 134 };
        var platz = L.bremse.x - 60 - rad.r - 180;
        rad.x = Math.max(180 + rad.r * 0.7, Math.min(rad.x || 9999, 180 + rad.r + platz / 2));
        L.rad = rad;
    }
    function layout(s) {
        var W = s.w, L = {};
        L.garage = { x: 86, y: 912, r: 66 };
        L.wetter = WETTER.map(function (w, i) { return { id: w[0], icon: w[1], farbe: w[2], x: W - 62 - (3 - i) * 104, y: 66, r: 44 }; });
        s.L = L; s.knoepfe = []; s.hebel = []; s.props = [];
        FZG[s.fz].bau(s, L, W);
        s.armaturen = null;
    }
    function knopf(s, id) { for (var i = 0; i < s.knoepfe.length; i++) { if (s.knoepfe[i].id === id) { return s.knoepfe[i]; } } return null; }
    function hebelVon(s, id) { for (var i = 0; i < s.hebel.length; i++) { if (s.hebel[i].id === id) { return s.hebel[i]; } } return null; }

    // ---------- world: scenery ----------
    function neueWelt(s) {
        s.obj = []; s.autos = [];
        s.strecke = 0; s.naechstPfosten = 2; s.naechstDeko = 1.5; s.naechstLampe = 3;
        s.zone = 'land'; s.zoneBis = 90;
        s.naechsteKurve = 30; s.kurveZiel = 0; s.kurve = 0;
        s.naechstesEreignis = 40; s.ereignis = null; s.letztesEreignis = ''; s.erzwingen = null;
        s.naechstesAuto = 3;
        s.tunnel = null; s.bruecke = null; s.arbeit = null;
        fuellen(s);
        var wt = FZG[s.fz].welt;
        if (wt === 'baustelle') { neueArbeit(s, 3.3, false); }
        if (WELT[wt].verkehr) {
            var sp = WELT[wt].spuren;
            neuesAuto(s, 25, sp[sp.length - 1]); neuesAuto(s, 47, sp[0]);
        }
    }
    function obj(s, typ, P, x, mehr) {
        var o = { typ: typ, P: P, x: x, d: P - s.strecke }, e;
        for (e in mehr || {}) { o[e] = mehr[e]; }
        s.obj.push(o); return o;
    }
    function imIntervall(iv, P) { return iv && P >= iv.a && P <= iv.b; }
    function frei(s, P) { return !imIntervall(s.tunnel, P) && !imIntervall(s.bruecke, P); }
    function hausFarbe() { return AF.wahl(['#f4a261', '#e9c46a', '#90be6d', '#f28482', '#a2d2ff', '#cdb4db', '#ffd6a5']); }
    function dachFarbe() { return AF.wahl(['#c0392b', '#577590', '#6d4c41']); }
    var FUELL = {
        land: function (s, bis) {
            var P, r, seite;
            while (s.naechstPfosten < bis) {
                P = s.naechstPfosten;
                if (frei(s, P)) { obj(s, 'pfosten', P, -1.14); obj(s, 'pfosten', P, 1.14); }
                if (imIntervall(s.bruecke, P)) { obj(s, 'gelaender', P, -1.16); obj(s, 'gelaender', P, 1.16); }
                s.naechstPfosten += imIntervall(s.bruecke, P) ? 2 : 4.5;
            }
            while (s.naechstDeko < bis) {
                P = s.naechstDeko; seite = Math.random() < 0.5 ? -1 : 1;
                if (P > s.zoneBis) { s.zone = AF.wahl(['land', 'dorf', 'wald'].filter(function (z) { return z !== s.zone; })); s.zoneBis = P + AF.zz(70, 110); }
                if (frei(s, P)) {
                    r = Math.random();
                    if (s.zone === 'wald') { obj(s, r < 0.8 ? 'tanne' : 'baum', P, seite * AF.zz(1.6, 3.6), { art: 0 }); }
                    else if (s.zone === 'dorf') {
                        if (r < 0.55) { obj(s, 'haus', P, seite * AF.zz(2.2, 3.0), { farbe: hausFarbe(), dach: dachFarbe() }); }
                        else if (r < 0.8) { obj(s, 'baum', P, seite * AF.zz(1.7, 2.8), { art: Math.random() < 0.5 ? 0 : 2 }); }
                        else { obj(s, 'busch', P, seite * AF.zz(1.5, 2.4)); }
                    } else {
                        if (r < 0.5) { obj(s, 'baum', P, seite * AF.zz(1.7, 3.4), { art: Math.random() < 0.7 ? 0 : 2 }); }
                        else if (r < 0.72) { obj(s, 'busch', P, seite * AF.zz(1.5, 3.0)); }
                        else if (r < 0.9) { obj(s, 'blumen', P, seite * AF.zz(1.4, 2.6)); }
                        else { obj(s, 'schild', P, 1.32, { art: 'pfeil' }); }
                    }
                } else if (imIntervall(s.bruecke, P) && Math.random() < 0.12) { obj(s, 'boot', P, seite * AF.zz(2.6, 4)); }
                s.naechstDeko += s.zone === 'wald' ? 2.2 : (s.zone === 'dorf' ? 3.4 : 4.4);
            }
            while (s.naechstLampe < bis) {
                if (s.zone === 'dorf' && frei(s, s.naechstLampe)) { obj(s, 'laterne', s.naechstLampe, (Math.floor(s.naechstLampe / 9) % 2 ? -1 : 1) * 1.3); }
                s.naechstLampe += 9;
            }
        },
        stadt: function (s, bis) {
            var P, r, seite;
            while (s.naechstPfosten < bis) {
                P = s.naechstPfosten;
                if (imIntervall(s.bruecke, P)) { obj(s, 'gelaender', P, -1.16); obj(s, 'gelaender', P, 1.16); }
                s.naechstPfosten += 2;
            }
            while (s.naechstDeko < bis) {
                P = s.naechstDeko; seite = Math.random() < 0.5 ? -1 : 1;
                if (frei(s, P)) {
                    r = Math.random();
                    if (r < 0.72) { obj(s, 'haus', P, seite * AF.zz(2.05, 2.3), { farbe: hausFarbe(), dach: dachFarbe(), laden: Math.random() < 0.4, stock: AF.ganz(2, 3) }); }
                    else if (r < 0.9) { obj(s, 'baum', P, seite * 1.4, { art: 0, klein: true }); }
                    else { obj(s, 'busch', P, seite * 1.5); }
                }
                s.naechstDeko += AF.zz(1.6, 2.4);
            }
            while (s.naechstLampe < bis) {
                if (frei(s, s.naechstLampe)) { obj(s, 'laterne', s.naechstLampe, (Math.floor(s.naechstLampe / 7) % 2 ? -1 : 1) * 1.3); }
                s.naechstLampe += 7;
            }
        },
        autobahn: function (s, bis) {
            var P, seite;
            while (s.naechstPfosten < bis) {
                P = s.naechstPfosten;
                if (frei(s, P)) { obj(s, 'pfosten', P, -1.95); obj(s, 'pfosten', P, 1.95); }
                if (imIntervall(s.bruecke, P)) { obj(s, 'gelaender', P, -1.9, { breit: true }); obj(s, 'gelaender', P, 1.9, { breit: true }); }
                s.naechstPfosten += imIntervall(s.bruecke, P) ? 2 : 5;
            }
            while (s.naechstDeko < bis) {
                P = s.naechstDeko; seite = Math.random() < 0.5 ? -1 : 1;
                if (frei(s, P)) {
                    var r = Math.random();
                    if (r < 0.45) { obj(s, Math.random() < 0.5 ? 'baum' : 'tanne', P, seite * AF.zz(2.5, 5), { art: 0 }); }
                    else if (r < 0.65) { obj(s, 'laermschutz', P, seite * 2.3); }
                    else if (r < 0.8) { obj(s, 'busch', P, seite * AF.zz(2.3, 3.5)); }
                    else { obj(s, 'windrad', P, seite * AF.zz(6, 9)); }
                }
                s.naechstDeko += AF.zz(2.6, 4.2);
            }
            while (s.naechstLampe < bis) {
                if (frei(s, s.naechstLampe)) { obj(s, 'abSchild', s.naechstLampe, 2.2, { art: AF.wahl(['pfeile', 'rast', 'ausfahrt']) }); }
                s.naechstLampe += AF.zz(30, 45);
            }
        },
        feld: function (s, bis) {
            var P, seite;
            while (s.naechstPfosten < bis) {
                P = s.naechstPfosten;
                obj(s, 'weidezaun', P, -1.35); obj(s, 'weidezaun', P, 1.35);
                s.naechstPfosten += 3;
            }
            while (s.naechstDeko < bis) {
                P = s.naechstDeko; seite = Math.random() < 0.5 ? -1 : 1;
                var r = Math.random();
                if (r < 0.3) { obj(s, 'heuDeko', P, seite * AF.zz(2, 4.5)); }
                else if (r < 0.52) { obj(s, 'kuhDeko', P, seite * AF.zz(2.2, 4.5), { blick: Math.random() < 0.5 ? 1 : -1, farbe: Math.random() < 0.5 ? '#ffffff' : '#a0673a' }); }
                else if (r < 0.75) { obj(s, 'baum', P, seite * AF.zz(2.2, 4), { art: Math.random() < 0.5 ? 0 : 2 }); }
                else if (r < 0.88) { obj(s, 'huhnDeko', P, seite * AF.zz(1.6, 2.4)); }
                else { obj(s, 'scheune', P, seite * AF.zz(3.5, 4.5)); }
                s.naechstDeko += AF.zz(2.4, 4);
            }
        },
        schiene: function (s, bis) {
            var P, seite;
            while (s.naechstPfosten < bis) {
                P = s.naechstPfosten;
                if (frei(s, P)) { obj(s, 'mast', P, 1.35); }
                if (imIntervall(s.bruecke, P)) { obj(s, 'gelaender', P, -1.0); obj(s, 'gelaender', P, 1.0); }
                s.naechstPfosten += imIntervall(s.bruecke, P) ? 2 : 6;
            }
            while (s.naechstDeko < bis) {
                P = s.naechstDeko; seite = Math.random() < 0.5 ? -1 : 1;
                if (P > s.zoneBis) { s.zone = AF.wahl(['land', 'dorf', 'wald'].filter(function (z) { return z !== s.zone; })); s.zoneBis = P + AF.zz(70, 110); }
                if (frei(s, P)) {
                    var r = Math.random();
                    if (s.zone === 'hafen') {
                        // after the switch to the left: water with ships and cranes on the left, container stacks on the right
                        if (r < 0.35) { obj(s, 'schiff', P, -AF.zz(3.4, 5), { farbe: AF.wahl(['#1d4ed8', '#e63946', '#2a9d8f']) }); }
                        else if (r < 0.6) { obj(s, 'hafenkran', P, -AF.zz(2.3, 2.8)); }
                        else { obj(s, 'containerStapel', P, AF.zz(2.2, 3.4)); }
                    } else if (s.zone === 'berge') {
                        // after the switch to the right: mountains and pine forest, a tunnel follows
                        if (r < 0.45) { obj(s, 'berg', P, seite * AF.zz(4.5, 8), { schnee: Math.random() < 0.7 }); }
                        else { obj(s, 'tanne', P, seite * AF.zz(1.8, 3.6)); }
                    }
                    else if (s.zone === 'wald') { obj(s, 'tanne', P, seite * AF.zz(1.8, 3.6)); }
                    else if (s.zone === 'dorf' && r < 0.6) { obj(s, 'haus', P, seite * AF.zz(2.4, 3.4), { farbe: hausFarbe(), dach: dachFarbe() }); }
                    else if (r < 0.75) { obj(s, 'baum', P, seite * AF.zz(1.9, 3.6), { art: Math.random() < 0.6 ? 0 : 2 }); }
                    else { obj(s, 'kuhDeko', P, seite * AF.zz(2.5, 4), { blick: 1, farbe: '#ffffff' }); }
                }
                s.naechstDeko += s.zone === 'wald' ? 2.2 : 3.6;
            }
        },
        baustelle: function (s, bis) {
            var P, r, seite;
            while (s.naechstDeko < bis) {
                P = s.naechstDeko; r = Math.random(); seite = Math.random() < 0.5 ? -1 : 1;
                if (r < 0.32) { obj(s, 'kegel', P, seite * AF.zz(1.4, 3.2)); }
                else if (r < 0.5) { obj(s, 'steine', P, seite * AF.zz(1.8, 4)); }
                else if (r < 0.64) { obj(s, 'haufenDeko', P, seite * AF.zz(2.4, 4.5), { farbe: AF.wahl(['#a0673a', '#8d5524', '#c9a227', '#adb5bd']) }); }
                else if (r < 0.76) { obj(s, 'container', P, seite * AF.zz(3, 4.5), { farbe: AF.wahl(['#2a9d8f', '#f77f00', '#577590']) }); }
                else if (r < 0.86) { obj(s, 'bauschild', P, seite * 2.6); }
                else { obj(s, 'kegel', P, seite * AF.zz(1.2, 2)); obj(s, 'kegel', P + 0.8, seite * AF.zz(1.2, 2)); }
                s.naechstDeko += AF.zz(2.2, 3.6);
            }
            while (s.naechstPfosten < bis) { obj(s, 'zaun', s.naechstPfosten, -5); obj(s, 'zaun', s.naechstPfosten, 5); s.naechstPfosten += 2.5; }
        },
        luft: function (s, bis) {
            var P;
            while (s.naechstDeko < bis) {
                P = s.naechstDeko;
                var r = Math.random(), x = AF.zz(-7, 7);
                if (r < 0.35) { obj(s, 'haus', P, x, { farbe: hausFarbe(), dach: dachFarbe() }); if (Math.random() < 0.6) { obj(s, 'haus', P + 0.6, x + AF.zz(1.6, 2.4), { farbe: hausFarbe(), dach: dachFarbe() }); } }
                else if (r < 0.7) { obj(s, 'baum', P, x, { art: Math.random() < 0.5 ? 0 : 2 }); obj(s, 'baum', P + 0.4, x + 0.8, { art: 0 }); }
                else if (r < 0.82) { obj(s, 'kuhDeko', P, x, { blick: 1, farbe: '#ffffff' }); }
                else { obj(s, 'tanne', P, x); obj(s, 'tanne', P + 0.5, x - 0.9); obj(s, 'tanne', P + 0.2, x + 0.9); }
                s.naechstDeko += AF.zz(0.7, 1.4);
            }
        }
    };
    function fuellen(s) { FUELL[FZG[s.fz].welt](s, s.strecke + DFERN); }

    // ---------- traffic ----------
    function neuesAuto(s, d, spur) {
        var sp = weltVon(s).spuren || [0.5], ab = FZG[s.fz].welt === 'autobahn';
        var r = Math.random(), typ = r < (ab ? 0.4 : 0.62) ? 'auto' : (r < (ab ? 0.55 : 0.82) ? 'bus' : 'lkw');
        if (spur == null) { spur = AF.wahl(sp); }
        var a = { d: d != null ? d : DFERN - 6, spur: spur, typ: typ, v: AF.zz(5, 10) * (ab && typ === 'lkw' ? 0.7 : 1), farbe: AF.wahl(AF.fz.AUTOFARBEN), huepf: -9 };
        a.ziel = a.spur;
        s.autos.push(a);
        return a;
    }
    var VERKEHR_HALT = { ampel: 1, enten: 1, reh: 1, zebra: 1, bahn: 1, uebergang: 1, kuehe: 1, huehner: 1 };
    function verkehr(s, dt) {
        var wt = weltVon(s);
        if (!wt.verkehr) { s.autos.length = 0; return; }
        var platz = s.an.sirene && FZG[s.fz].sirene, halt = s.t < s.kelleBis, rand = wt.spuren[wt.spuren.length - 1] + 0.72;
        if (s.t > s.naechstesAuto) {
            s.naechstesAuto = s.t + AF.zz(6, 12) * (FZG[s.fz].welt === 'land' ? 1 : 0.55);
            if (s.autos.length < 4 && s.v > 2 && !s.tunnel) { neuesAuto(s); }
        }
        for (var i = s.autos.length - 1; i >= 0; i--) {
            var a = s.autos[i];
            if ((platz || halt) && a.d > 0 && a.d < 40 && !a.platzGemacht) {
                a.platzGemacht = true; a.altSpur = a.ziel; a.ziel = a.spur >= 0 ? rand : -rand; a.vAlt = a.v; a.v *= halt ? 0 : 0.35;
                a.huepf = s.t;
            }
            if (!platz && !halt && a.platzGemacht && a.d > 6) { a.platzGemacht = false; a.ziel = a.altSpur; a.v = a.vAlt || a.v; }
            a.spur = AF.hin(a.spur, a.ziel, dt, 1.8);
            var vz = a.v;
            // other cars wait at traffic lights, crossings and for animals - not at MY bin, bus stop or broken car: there they
            // would block the way and both would wait for ever (dead end found 2026-12-23)
            s.obj.forEach(function (o) { if (o.halt != null && !HILFE[o.typ] && VERKEHR_HALT[o.typ] && blockiert(o) && o.d > a.d && o.d - a.d < 9) { vz = 0; } });
            a.steht = vz === 0 && s.v < 0.3 && a.d < 6 ? (a.steht || 0) + dt : 0;
            if (a.steht > 7 || a.frei) { a.frei = true; vz = Math.max(6, a.v); }        // whatever the reason: nobody stands in the way for long
            a.vJetzt = AF.hin(a.vJetzt != null ? a.vJetzt : a.v, vz, dt, 2);
            a.d += (a.vJetzt - s.v) * dt;
            if (Math.abs(a.spur - s.camX) < 0.55 && a.d < 3 && a.d > 0.4) { a.d = 3; }
            if (a.d > DFERN + 10 || a.d < 0.6) { s.autos.splice(i, 1); }
        }
    }

    // ---------- particles that live in the world: anchored to a road position, they pass by with the scenery ----------
    var WFX = {
        rauch: { dauer: [1.6, 2.6], r: [0.16, 0.3], vh: 0.55, wachs: 0.3, farbe: ['#6c757d', '#868e96', '#adb5bd'], alpha: 0.55 },
        dampf: { dauer: [1.0, 1.7], r: [0.12, 0.22], vh: 0.6, wachs: 0.35, farbe: ['#ffffff', '#f1f3f5'], alpha: 0.85 },
        wasser: { dauer: [0.5, 0.9], r: [0.03, 0.06], vh: 1.4, g: 4.5, farbe: ['#4cc9f0', '#90e0ef', '#48cae4'], alpha: 1 },
        staub: { dauer: [0.7, 1.2], r: [0.12, 0.22], vh: 0.15, wachs: 0.3, farbe: ['#c9a27c', '#b08968'], alpha: 0.6 }
    };
    function weltFx(s, typ, d, x, h, n, o) {
        var a = WFX[typ], i;
        o = o || {};
        if (!s.wfx) { s.wfx = []; }
        for (i = 0; i < n; i++) {
            if (s.wfx.length > 260) { s.wfx.shift(); }
            s.wfx.push({
                typ: typ, P: s.strecke + d + AF.zz(-0.08, 0.08), x: x + AF.zz(-1, 1) * (o.streu || 0.12), h: h,
                vx: AF.zz(-1, 1) * (o.seit || 0.12), vd: AF.zz(-1, 1) * (o.seit || 0.12) * 0.5, vh: a.vh * AF.zz(0.6, 1.3) * (o.hoch || 1),
                r: AF.zz(a.r[0], a.r[1]) * (o.r || 1), t: 0, dauer: AF.zz(a.dauer[0], a.dauer[1]), farbe: AF.wahl(a.farbe)
            });
        }
    }
    function weltFxSchritt(s, dt) {
        if (!s.wfx) { return; }
        s.wfx = s.wfx.filter(function (p) {
            var a = WFX[p.typ];
            p.t += dt; p.x += p.vx * dt; p.P += p.vd * dt; p.h += p.vh * dt;
            if (a.g) { p.vh -= a.g * dt; }
            if (a.wachs) { p.r += a.wachs * dt * 0.4; }
            return p.t < p.dauer && p.h > -0.05 && p.P - s.strecke > DNAH;
        });
    }
    function weltFxMale(s, c) {
        if (!s.wfx || !s.wfx.length) { return; }
        s.wfx.forEach(function (p) {
            var d = p.P - s.strecke; if (d < DNAH || d > DFERN) { return; }
            var a = WFX[p.typ], U = F / d, k = p.t / p.dauer;
            c.globalAlpha = (a.alpha || 1) * (k > 0.7 ? (1 - k) / 0.3 : 1);
            c.fillStyle = p.farbe;
            c.beginPath(); c.arc(xV(s, d, p.x), yV(d) - p.h * U * (FZG[s.fz].welt === 'luft' ? 0.4 : 1), Math.max(1.5, p.r * U), 0, TAU); c.fill();
        });
        c.globalAlpha = 1;
    }

    // ---------- events ----------
    function steht(s, o) { return s.v < 0.4 && o.halt != null && o.d - o.halt < 1.2; }
    function aktion(s, o, satz, ziel) { o.phase = 'aktion'; o.zeit = 0; if (satz) { AF.stimme.sag(satz, { vorrang: true }); } if (ziel) { zeige(s, ziel, 6); } }
    function erinnern(s, o, dt, satz, ziel) {
        o.erinnern = (o.erinnern || 0) + dt;
        if (o.erinnern > 9) { o.erinnern = 0; AF.stimme.sag(satz); zeige(s, ziel, 4); }
    }
    function nichtFertig(o) { return o.phase !== 'fertig'; }
    // ---- nobody gets stuck: an event that waits for one certain lever or button can also be solved by tapping the picture
    // (the bin, the car, the bale ...), and after 15 s without progress the vehicle helps by itself ----
    var HILFE = {
        tonne: { aktion: 'heben' }, haltestelle: { aktion: 'tuer', zu: 'tuer' }, bahnhof: { aktion: 'tuer', zu: 'tuer' },
        ballen: { aktion: 'ab-auf' }, panne: { aktion: 'ab-auf', haken: 'auf' }, schalung: { aktion: 'ab' }, landeplatz: { ueber: 'ab' }
    };
    function hilfeFuer(s) {
        var o = s.ereignis, h = o && HILFE[o.typ];
        if (o && o.typ === 'feuer') { return s.fz === 'feuerwehr' && o.staerke > 0 && o.d < 9 && !s.spritzt ? { o: o, art: 'spritz' } : null; }
        return h && h[o.phase] && s.v < 0.6 ? { o: o, art: h[o.phase] } : null;
    }
    function helfe(s) {
        var h = hilfeFuer(s); if (!h || s.selbst) { return false; }
        s.wartet = 0; s.hinweis = null;
        if (h.art === 'tuer' || h.art === 'heben') { s.druck[h.art] = s.t; drueck(s, h.art, knopf(s, h.art)); return true; }
        if (h.art === 'spritz') { s.tank = Math.max(s.tank, 0.55); s.druck.wasser = s.t; FZG.feuerwehr.knopf(s, 'wasser'); s.spritztFuer = h.o; return true; }
        if (!s.hebel.length) { return false; }
        s.selbst = { id: s.hebel[0].id, o: h.o, phase: h.o.phase, auf: h.art === 'auf', dann: h.art === 'ab-auf', t: 0 };
        return true;
    }
    function hilfeSchritt(s, dt) {
        if (s.spritztFuer && s.spritztFuer.staerke <= 0) { s.spritztFuer = null; s.spritzt = false; stopp(s, 'wasserTon'); }      // the tapped fire is out
        var id, z = s.selbst;
        for (id in s.griffe) { if (s.griffe[id].art === 'hebel') { s.selbst = null; s.wartet = 0; return; } }      // the child takes over
        if (z) {
            z.t += dt;
            s.hebelWert[z.id] = AF.hin(s.hebelWert[z.id], z.auf ? 0 : 1, dt, 5);
            if (!z.auf && (z.o.phase !== z.phase || z.t > (z.dann ? 1.6 : 12))) { if (z.dann || z.o.typ !== 'landeplatz') { z.auf = true; z.t = 0; } else { s.selbst = null; } }
            else if (z.auf && z.t > 1.6) { s.selbst = null; }
            return;
        }
        var h = hilfeFuer(s);
        if (!h || s.wartetAuf !== h.o || s.wartetPhase !== h.o.phase) { s.wartet = 0; s.wartetAuf = h && h.o; s.wartetPhase = h && h.o.phase; return; }
        s.wartet += dt;
        if (s.wartet > 15) { AF.stimme.sag('Ich helf dir!'); helfe(s); }
    }
    function feierKlein(s) { AF.feier({ gross: false, x: s.w / 2, y: HOR + 40 }); }
    function feierGross(s, satz) {
        AF.feier({ gross: true, x: s.w / 2, y: Math.max(200, HOR) });
        if (satz) { AF.stimme.sag(satz, { vorrang: true }); }
        if (AF.nutzung && s.fz) { AF.nutzung.ereignis('fahrzeug', s.fz, 'Aufgabe geschafft', FZG[s.fz].name); }
    }
    // animals or people crossing the road: x moves from one side to the other while the vehicle waits
    function querung(s, o, dt, tempo, satzStart, satzEnde, ton, tonAbstand) {
        if (o.phase === 'warten' && o.d < 19) { o.phase = 'laufen'; o.laut = 0; AF.stimme.sag(satzStart, { vorrang: true }); }
        if (o.phase === 'laufen') {
            o.quer += o.richtung * tempo * (s.t < (o.eilig || 0) ? 2.2 : 1) * dt;
            o.laut -= dt;
            if (o.laut < 0 && ton) { o.laut = AF.zz(tonAbstand * 0.7, tonAbstand * 1.3); AF.ton.spiel(ton); }
            if ((o.richtung < 0 && o.quer < -o.weit) || (o.richtung > 0 && o.quer > o.weit)) { o.phase = 'fertig'; feierKlein(s); AF.stimme.sag(satzEnde); }
        }
    }
    var EV = {
        enten: {
            neu: function (s, P) { obj(s, 'schild', P - 14, 1.3, { art: 'ente' }); return obj(s, 'enten', P, 1.6, { quer: 1.6, weit: 1.6, phase: 'warten', richtung: -1, halt: 5 }); },
            schritt: function (s, o, dt) { querung(s, o, dt, 0.42, 'Oh, Enten! Wir warten.', 'Danke fürs Warten! Tschüss, Enten!', 'quak', 1.2); },
            blockiert: nichtFertig
        },
        reh: {
            neu: function (s, P) { obj(s, 'schild', P - 14, 1.3, { art: 'reh' }); return obj(s, 'reh', P, -1.7, { quer: -1.7, weit: 1.75, phase: 'warten', richtung: 1, halt: 6 }); },
            schritt: function (s, o, dt) { querung(s, o, dt, 0.9, 'Ein Reh! Wir warten.', 'Tschüss, Reh!'); },
            blockiert: nichtFertig
        },
        kuehe: {
            neu: function (s, P) { return obj(s, 'kuehe', P, 1.5, { quer: 1.5, weit: 1.6, phase: 'warten', richtung: -1, halt: 5 }); },
            schritt: function (s, o, dt) { querung(s, o, dt, 0.3, 'Kühe auf dem Weg! Wir warten.', 'Tschüss, Kühe!', 'muh', 2.2); },
            blockiert: nichtFertig
        },
        huehner: {
            neu: function (s, P) { return obj(s, 'huehner', P, -1.4, { quer: -1.4, weit: 1.5, phase: 'warten', richtung: 1, halt: 4.5 }); },
            schritt: function (s, o, dt) { querung(s, o, dt, 0.7, 'Hühner! Vorsicht!', 'Tschüss, Hühner!', 'piep', 0.8); if (o.phase === 'laufen' && !o.kraeht) { o.kraeht = true; AF.ton.spiel('kikeriki'); } },
            blockiert: nichtFertig
        },
        zebra: {
            neu: function (s, P) {
                var leute = AF.mische(['kind', 'oma', 'mann', 'kind2', 'frau']).slice(0, AF.ganz(2, 3));
                return obj(s, 'zebra', P, 0, { phase: 'warten', halt: 4.2, leute: leute.map(function (a, i) { return { art: a, quer: 1.7 + i * 0.45 }; }) });
            },
            schritt: function (s, o, dt) {
                if (o.phase === 'warten' && o.d < 17) { o.phase = 'laufen'; AF.stimme.sag('Da wollen Leute über die Straße. Wir warten!', { vorrang: true }); }
                if (o.phase === 'laufen') {
                    var alle = true;
                    o.leute.forEach(function (p) { p.quer -= 0.6 * dt; if (p.quer > -1.75) { alle = false; } });
                    if (alle) { o.phase = 'fertig'; AF.ton.spiel('erfolg'); AF.stimme.sag('Danke! Tschüss!'); feierKlein(s); }
                }
            },
            blockiert: nichtFertig
        },
        ampel: {
            neu: function (s, P) { return obj(s, 'ampel', P, weltVon(s).spuren[weltVon(s).spuren.length - 1] + 1.95, { zustand: 'rot', warte: 0, halt: 7 }); },
            schritt: function (s, o, dt) {
                if (o.zustand === 'rot' && o.d < 30 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Die Ampel ist rot. Wir warten.'); }
                if (o.zustand !== 'gruen' && o.d < 15 && s.v < 0.4) {
                    o.warte += dt;
                    if (o.zustand === 'rot' && o.warte > 2.4) { o.zustand = 'rotgelb'; AF.ton.spiel('klick'); }
                    if (o.zustand === 'rotgelb' && o.warte > 3.3) { o.zustand = 'gruen'; AF.ton.spiel('ding'); AF.stimme.sag('Grün! Los geht\'s!'); zeige(s, 'gas', 2.5); }
                }
            },
            blockiert: function (o) { return o.zustand !== 'gruen'; }
        },
        bahn: {
            neu: function (s, P) { obj(s, 'schild', P - 14, 1.3, { art: 'zug' }); return obj(s, 'bahn', P, 0, { phase: 'offen', schranke: 0, zugX: 4, halt: 4.5 }); },
            schritt: function (s, o, dt) {
                if (o.phase === 'offen' && o.d < 24) { o.phase = 'zu'; o.zeit = 0; AF.ton.spiel('bahnglocke'); AF.stimme.sag('Ein Zug kommt! Wir warten.', { vorrang: true }); }
                if (o.phase === 'zu') { o.zeit += dt; o.schranke = AF.klemm(o.zeit / 1.5, 0, 1); if (o.zeit > 2.2) { o.phase = 'zug'; o.zugX = 4.5; s.zugTon = AF.ton.schleife('zug'); AF.ton.spiel('makrofon'); } }
                if (o.phase === 'zug') { o.zugX -= 2.4 * dt; if (o.zugX < -12) { o.phase = 'auf'; o.zeit = 0; stopp(s, 'zugTon'); } }
                if (o.phase === 'auf') { o.zeit += dt; o.schranke = 1 - AF.klemm(o.zeit / 1.2, 0, 1); if (o.zeit > 1.3) { o.phase = 'fertig'; AF.stimme.sag('Tschüss, Zug!'); feierKlein(s); } }
            },
            blockiert: nichtFertig
        },
        tunnel: {
            neu: function (s, P) {
                s.tunnel = { a: P, b: P + 46 };
                var o = obj(s, 'portal', P, 0);
                for (var q = P + 2; q < P + 46; q += 3.2) { obj(s, 'tunnellampe', q, -0.62); obj(s, 'tunnellampe', q, 0.62); }
                s.obj = s.obj.filter(function (x) { return !(x.P > P - 1 && x.P < P + 46 && /^(pfosten|baum|tanne|haus|busch|laterne|blumen|schild|mast|laermschutz|abSchild|windrad|kuhDeko)$/.test(x.typ)); });
                return o;
            },
            schritt: function (s, o) {
                if (o.typ === 'portal' && o.d < 14 && !o.gesagt) {
                    o.gesagt = true;
                    AF.stimme.sag(s.an.licht ? 'Ein Tunnel!' : 'Ein Tunnel! Mach das Licht an!', { vorrang: true });
                    if (!s.an.licht && knopf(s, 'licht')) { zeige(s, 'licht'); }
                }
            }
        },
        bruecke: {
            neu: function (s, P) {
                s.bruecke = { a: P, b: P + 40 };
                var o = obj(s, 'brueckenkopf', P, 0);
                s.obj = s.obj.filter(function (x) { return !(x.P > P && x.P < P + 40 && x.typ !== 'brueckenkopf'); });
                s.naechstPfosten = Math.min(s.naechstPfosten, P);
                return o;
            }
        },
        tankstelle: { neu: function (s, P) { return obj(s, 'tankstelle', P, 2.7); } },
        rastplatz: { neu: function (s, P) { obj(s, 'abSchild', P - 12, 2.2, { art: 'rast' }); return obj(s, 'rastplatz', P, 3.4); } },
        hof: { neu: function (s, P) { return obj(s, 'scheune', P, -3.2, { gross: true }); } },
        uebergang: { neu: function (s, P) { return obj(s, 'uebergang', P, 0); } },
        // railway switch: the track forks; the child picks left (harbour) or right (mountains), else a random default
        weiche: {
            neu: function (s, P) { s.an.weicheL = s.an.weicheR = false; return obj(s, 'weiche', P, 0, { phase: 'kommt', wahl: null }); },
            schritt: function (s, o) {
                if (o.phase !== 'kommt') { return; }
                if (o.d < 30 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Eine Weiche! Willst du nach links oder nach rechts?', { vorrang: true }); zeige(s, 'weicheL', 5); }
                if (o.d < 2.4 && !o.wahl) { o.wahl = Math.random() < 0.5 ? 'L' : 'R'; s.an.weicheL = o.wahl === 'L'; s.an.weicheR = o.wahl === 'R'; AF.ton.spiel('klong'); }
                if (o.d < 0.8) {
                    var links = o.wahl === 'L';
                    o.phase = 'vorbei';
                    s.weicheNach = { P: o.P, wahl: o.wahl };
                    s.kurveZiel = (links ? -1 : 1) * 0.008; s.naechsteKurve = s.strecke + 45;
                    s.zone = links ? 'hafen' : 'berge'; s.zoneBis = s.strecke + 130;
                    s.obj = s.obj.filter(function (x) { return !(DEKO[x.typ] && x.typ !== 'mast' && x.P > s.strecke + 9); });
                    s.naechstDeko = s.strecke + 9;
                    if (!links) { s.erzwingen = 'tunnel'; }
                    AF.ton.spiel('klong');
                    AF.stimme.sag(links ? 'Wir fahren zum Hafen!' : 'Wir fahren in die Berge!', { vorrang: true });
                    feierKlein(s);
                }
            }
        },
        feuer: {
            neu: function (s, P) { return obj(s, 'feuer', P, 1.7, { art: Math.random() < 0.5 ? 'tonne' : 'heu', staerke: 1, halt: 5.5, rauch: 0 }); },
            schritt: function (s, o, dt) {
                if (o.staerke <= 0) { return; }
                o.rauch -= dt;
                if (o.rauch < 0 && o.d < 40) { o.rauch = 0.25; weltFx(s, 'rauch', o.d, o.x, 0.9 * o.staerke, 1, { r: 1.3 }); }
                if (o.d < 12 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Da brennt was! Spritz mit Wasser!', { vorrang: true }); zeige(s, 'wasser', 6); }
                if (s.fz !== 'feuerwehr' && o.d < 30) { o.staerke = 0; }
            },
            blockiert: function (o) { return o.staerke > 0; }
        },
        hydrant: {
            neu: function (s, P) { return obj(s, 'hydrant', P, 1.32, { phase: 'warten', halt: 3.6 }); },
            schritt: function (s, o, dt) {
                if (o.phase === 'warten' && steht(s, o)) { o.phase = 'tanken'; AF.stimme.sag('Ein Hydrant! Wir tanken Wasser.', { vorrang: true }); s.tankTon = AF.ton.schleife('wasser', { laut: 0.6 }); }
                if (o.phase === 'tanken') {
                    s.tank = Math.min(1, s.tank + dt * 0.4);
                    if (Math.random() < 0.4) { weltFx(s, 'wasser', o.d, o.x, 0.6, 2, { seit: 0.5 }); }
                    if (s.tank >= 1) { o.phase = 'fertig'; stopp(s, 'tankTon'); AF.ton.spiel('erfolg'); AF.stimme.sag('Der Tank ist voll!'); }
                }
            },
            blockiert: nichtFertig
        },
        krankenhaus: {
            neu: function (s, P) { return obj(s, 'krankenhaus', P, 2.75, { phase: 'anfahrt', zeit: 0, halt: 2.6 }); },
            schritt: function (s, o, dt) {
                if (o.phase === 'anfahrt' && o.d < 25 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Da vorne ist das Krankenhaus!', { vorrang: true }); }
                if (o.phase === 'anfahrt' && steht(s, o)) { o.phase = 'da'; o.zeit = 0; AF.ton.spiel('dingdong'); }
                if (o.phase === 'da') {
                    o.zeit += dt;
                    if (o.zeit > 0.6 && !o.gefeiert) { o.gefeiert = true; feierGross(s, 'Wir sind im Krankenhaus! Gut gemacht!'); s.gast = { art: 'patient', ab: s.t, bis: s.t + 3 }; }
                    if (o.zeit > 3.6) { o.phase = 'fertig'; zeige(s, 'gas', 3); }
                }
            },
            blockiert: nichtFertig
        },
        rampe: {
            neu: function (s, P) { return obj(s, 'rampe', P, 2.9, { phase: 'anfahrt', zeit: 0, halt: 3.4, kisten: 0 }); },
            schritt: function (s, o, dt) {
                if (o.phase === 'anfahrt' && o.d < 25 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Da vorne ist die Laderampe!', { vorrang: true }); }
                if (o.phase === 'anfahrt' && steht(s, o)) { o.phase = 'rueck'; o.zeit = 0; AF.stimme.sag('Rückwärts an die Rampe! Piep, piep, piep.', { vorrang: true }); s.rueckTon = AF.ton.schleife('rueckwarn'); }
                if (o.phase === 'rueck') { o.zeit += dt; s.anhRueck = AF.klemm(o.zeit / 2.6, 0, 1); if (o.zeit > 2.8) { stopp(s, 'rueckTon'); o.phase = 'laden'; o.zeit = 0; AF.ton.spiel('klong'); } }
                if (o.phase === 'laden') {
                    o.zeit += dt;
                    var k = Math.floor(o.zeit / 1.1);
                    if (k > o.kisten && o.kisten < 4) { o.kisten = k; AF.ton.spiel('klick'); AF.ton.spiel('plopp'); }
                    if (o.zeit > 4.8) { o.phase = 'fertig'; s.anhRueck = 0; feierGross(s, 'Alles abgeladen! Super, Trucker!'); zeige(s, 'gas', 3); }
                }
            },
            blockiert: nichtFertig
        },
        heuballen: {
            neu: function (s, P) {
                var o = obj(s, 'ballen', P, 0, { phase: 'anfahrt', halt: 3.1, da: true, ladung: 0 });
                o.anh = obj(s, 'anhaenger', P + 2.2, 1.55, { ladung: 0 });
                return o;
            },
            schritt: function (s, o) {
                if (o.phase === 'anfahrt' && steht(s, o)) { aktion(s, o, 'Ein Heuballen! Nimm ihn mit der Gabel!', 'hebel'); }
            },
            blockiert: nichtFertig
        },
        landeplatz: {
            neu: function (s, P) { return obj(s, 'landeplatz', P, s.camX + AF.zz(-0.5, 0.5), { phase: 'anflug', zeit: 0 }); },
            schritt: function (s, o, dt) {
                if (o.phase === 'anflug' && o.d < 22 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Da ist das Krankenhaus mit dem H! Lande dort!', { vorrang: true }); zeige(s, 'hebel', 5); }
                if (o.phase === 'anflug' && o.d < 6.5 && Math.abs(o.x - s.camX) < 2.2) { o.phase = 'ueber'; AF.ton.spiel('ding'); AF.stimme.sag('Jetzt den Hebel nach unten!', { vorrang: true }); zeige(s, 'hebel', 5); }
                if (o.phase === 'ueber') {
                    s.camX = AF.hin(s.camX, o.x, dt, 1.2);
                    if (s.hoehe < 0.06) { o.phase = 'gelandet'; o.zeit = 0; AF.ton.spiel('klong'); feierGross(s, 'Gelandet! Super geflogen!'); }
                    erinnern(s, o, dt, 'Drück den Hebel nach unten!', 'hebel');
                }
                if (o.phase === 'gelandet') { o.zeit += dt; if (o.zeit > 3.5) { o.phase = 'fertig'; AF.stimme.sag('Und wieder hoch! Hebel nach oben!'); zeige(s, 'hebel2', 4); } }
            },
            halt: function (o) { return o.phase === 'ueber' || o.phase === 'gelandet' ? 4.4 : null; }
        },
        suche: {
            neu: function (s, P) { return obj(s, 'wanderer', P, s.camX + AF.wahl([-2.4, 2.4]), { phase: 'suchen' }); },
            schritt: function (s, o) {
                if (o.phase === 'suchen' && o.d < 25 && !o.gesagt) { o.gesagt = true; AF.stimme.sag(s.wetter === 'nacht' ? 'Da unten winkt jemand! Mach den Scheinwerfer an!' : 'Da unten winkt jemand! Flieg hin!', { vorrang: true }); if (s.wetter === 'nacht' && !s.an.such) { zeige(s, 'such', 5); } }
                var gesehen = s.wetter !== 'nacht' || s.an.such;
                if (o.phase === 'suchen' && o.d < 6 && Math.abs(o.x - s.camX) < 1.6 && gesehen) { o.phase = 'fertig'; feierGross(s, 'Gefunden! Wir helfen dir!'); }
            }
        },
        tonne: {
            neu: function (s, P) { return obj(s, 'tonne', P, 1.3, { phase: 'anfahrt', halt: 2.8, farbe: AF.wahl(['#2a9d8f', '#577590', '#6c757d', '#e9c46a']) }); },
            schritt: function (s, o, dt) {
                if (o.phase === 'anfahrt' && steht(s, o)) { aktion(s, o, 'Eine Mülltonne! Drück den grünen Knopf!', 'heben'); }
                if (o.phase === 'aktion') { erinnern(s, o, dt, 'Drück den grünen Knopf!', 'heben'); }
            },
            blockiert: nichtFertig
        },
        haltestelle: {
            neu: function (s, P) {
                var n = AF.ganz(2, 3), leute = [];
                for (var i = 0; i < n; i++) { leute.push({ art: AF.wahl(['kind', 'oma', 'mann', 'frau', 'kind2', 'opa']), x: 1.55 + i * 0.32, weg: 0 }); }
                return obj(s, 'haltestelle', P, 1.6, { phase: 'anfahrt', halt: 2.6, leute: leute, aus: AF.ganz(0, Math.min(2, s.fahrgaeste)) });
            },
            schritt: function (s, o, dt) {
                if (o.phase === 'anfahrt' && steht(s, o)) { aktion(s, o, 'Haltestelle! Mach die Tür auf!', 'tuer'); }
                if (o.phase === 'aktion') {
                    if (s.tuer > 0.9) { o.phase = 'einsteigen'; o.zeit = 0; }
                    else { erinnern(s, o, dt, 'Mach die Tür auf!', 'tuer'); }
                }
                if (o.phase === 'einsteigen') {
                    o.zeit += dt;
                    if (o.aus > 0 && o.zeit > 0.6) { o.aus--; s.fahrgaeste = Math.max(0, s.fahrgaeste - 1); o.zeit = 0.2; o.raus = (o.raus || 0) + 1; AF.ton.spiel('tipp'); }
                    else if (o.aus === 0) {
                        var naechster = o.leute.filter(function (p) { return p.weg < 1; })[0];
                        if (naechster) { naechster.weg = Math.min(1, naechster.weg + dt * 1.2); if (naechster.weg >= 1) { s.fahrgaeste++; AF.ton.spiel('plopp'); } }
                        else { o.phase = 'zu'; AF.stimme.sag('Alle drin! Tür zu!', { vorrang: true }); zeige(s, 'tuer', 4); }
                    }
                }
                if (o.phase === 'zu') {
                    if (s.tuer < 0.1) { o.phase = 'fertig'; feierKlein(s); AF.stimme.sag('Weiter geht\'s!'); zeige(s, 'gas', 3); }
                    else { erinnern(s, o, dt, 'Mach die Tür zu!', 'tuer'); }
                }
            },
            blockiert: nichtFertig
        },
        panne: {
            neu: function (s, P) { return obj(s, 'panne', P, 1.35, { phase: 'anfahrt', halt: 3.0, farbe: AF.wahl(AF.fz.AUTOFARBEN), dampf: 0 }); },
            schritt: function (s, o, dt) {
                if (o.phase === 'anfahrt' && o.d < 24 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Da ist ein Auto kaputt! Wir helfen!', { vorrang: true }); }
                if (o.phase !== 'fertig') {
                    o.dampf -= dt;
                    if (o.dampf < 0 && o.d < 30) { o.dampf = 0.3; weltFx(s, 'dampf', o.d, o.x + 0.15, 0.35, 1); }
                }
                if (o.phase === 'anfahrt' && steht(s, o)) { aktion(s, o, 'Lass den Haken runter! Hebel nach unten!', 'hebel'); }
                if (o.phase === 'aktion') { erinnern(s, o, dt, 'Hebel nach unten!', 'hebel'); }
            },
            blockiert: nichtFertig
        },
        werkstatt: {
            neu: function (s, P) { return obj(s, 'werkstatt', P, 2.8, { phase: s.abgeschleppt ? 'anfahrt' : 'fertig', halt: 3.0, zeit: 0 }); },
            schritt: function (s, o, dt) {
                if (o.phase === 'anfahrt' && o.d < 24 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Da ist die Werkstatt!', { vorrang: true }); }
                if (o.phase === 'anfahrt' && steht(s, o)) { o.phase = 'ab'; o.zeit = 0; AF.ton.spiel('ratsche'); o.auto = s.abgeschleppt; }
                if (o.phase === 'ab') {
                    o.zeit += dt;
                    if (o.zeit > 0.8 && s.abgeschleppt) { s.abgeschleppt = null; AF.ton.spiel('klong'); }
                    if (o.zeit > 2.4) { o.phase = 'fertig'; feierGross(s, 'Das Auto ist in der Werkstatt! Gut gemacht!'); zeige(s, 'gas', 3); }
                }
            },
            blockiert: nichtFertig
        },
        schalung: {
            neu: function (s, P) { return obj(s, 'schalung', P, 1.75, { phase: 'anfahrt', halt: 2.8, fuell: 0, zeit: 0 }); },
            schritt: function (s, o, dt) {
                if (o.phase === 'anfahrt' && o.d < 24 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Da ist die Baustelle! Die brauchen Beton!', { vorrang: true }); }
                if (o.phase === 'anfahrt' && steht(s, o)) { aktion(s, o, 'Schieb die Rutsche raus! Hebel nach unten!', 'hebel'); }
                if (o.phase === 'aktion') { erinnern(s, o, dt, 'Hebel nach unten!', 'hebel'); }
                if (o.phase === 'glatt') { o.zeit += dt; if (o.zeit > 2.6) { o.phase = 'fertig'; feierGross(s, 'Fertig betoniert! Super!'); zeige(s, 'gas', 3); } }
            },
            blockiert: nichtFertig
        },
        signal: {
            neu: function (s, P) { return obj(s, 'signal', P, 0.95, { zustand: 'rot', warte: 0, halt: 5 }); },
            schritt: function (s, o, dt) {
                if (o.zustand === 'rot' && o.d < 30 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Das Signal ist rot. Wir warten.'); }
                if (o.zustand === 'rot' && o.d < 9 && s.v < 0.4) { o.warte += dt; if (o.warte > 2.8) { o.zustand = 'gruen'; AF.ton.spiel('ding'); AF.stimme.sag('Grün! Abfahrt!'); zeige(s, 'hebel', 3); } }
            },
            blockiert: function (o) { return o.zustand !== 'gruen'; }
        },
        bahnhof: {
            neu: function (s, P) {
                var leute = [];
                for (var i = 0; i < AF.ganz(3, 4); i++) { leute.push({ art: AF.wahl(['kind', 'oma', 'mann', 'frau', 'kind2', 'opa']), x: 1.5 + (i % 2) * 0.4, dz: i * 0.6, weg: 0 }); }
                return obj(s, 'bahnhof', P, 1.4, { phase: 'anfahrt', halt: 2.2, leute: leute });
            },
            schritt: function (s, o, dt) {
                if (o.phase === 'anfahrt' && o.d < 26 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Gleich kommt der Bahnhof!', { vorrang: true }); }
                if (o.phase === 'anfahrt' && steht(s, o)) { aktion(s, o, 'Bahnhof! Mach die Türen auf!', 'tuer'); }
                if (o.phase === 'aktion') { if (s.tuer > 0.9) { o.phase = 'einsteigen'; } else { erinnern(s, o, dt, 'Mach die Türen auf!', 'tuer'); } }
                if (o.phase === 'einsteigen') {
                    var n = o.leute.filter(function (p) { return p.weg < 1; })[0];
                    if (n) { n.weg = Math.min(1, n.weg + dt * 1.1); if (n.weg >= 1) { s.fahrgaeste++; AF.ton.spiel('plopp'); } }
                    else { o.phase = 'zu'; AF.stimme.sag('Alle eingestiegen! Türen zu!', { vorrang: true }); zeige(s, 'tuer', 4); }
                }
                if (o.phase === 'zu') { if (s.tuer < 0.1) { o.phase = 'fertig'; AF.ton.spiel('makrofon'); feierKlein(s); AF.stimme.sag('Abfahrt!'); zeige(s, 'hebel', 3); } else { erinnern(s, o, dt, 'Mach die Türen zu!', 'tuer'); } }
            },
            blockiert: nichtFertig
        }
    };
    function blockiert(o) { var e = EV[o.typ]; return !!(e && e.blockiert && e.blockiert(o)); }
    function haltVon(o) { var e = EV[o.typ]; if (e && e.halt) { return e.halt(o); } return o.halt; }
    // object types whose drawing / logic name differs from the event name
    EV.portal = { schritt: EV.tunnel.schritt };
    EV.ballen = EV.heuballen;
    EV.wanderer = EV.suche;
    function neuesEreignis(s, typ, d) {
        var P = s.strecke + (d != null ? d : DFERN - 4), o, fz = FZG[s.fz];
        if (!typ) {
            if (s.erzwingen) { typ = s.erzwingen; s.erzwingen = null; }
            else {
                var pool = fz.pool.slice().filter(function (t) { return t !== s.letztesEreignis; });
                if (s.fz === 'feuerwehr' && s.tank < 0.5) { pool.push('hydrant', 'hydrant'); }
                if (s.fz === 'hubschrauber' && s.wetter === 'nacht') { pool.push('suche', 'suche'); }
                typ = AF.wahl(pool);
            }
        }
        s.letztesEreignis = typ;
        o = EV[typ].neu(s, P);
        if (o) {
            o.ereignis = typ; s.ereignis = o;
            if (o.x !== 0 && typ !== 'tunnel' && typ !== 'bruecke' && fz.welt !== 'luft') {
                var deko = { schild: 1, baum: 1, tanne: 1, busch: 1, haus: 1, blumen: 1, laterne: 1, mast: 1, laermschutz: 1, heuDeko: 1, kuhDeko: 1, huhnDeko: 1, scheune: 1 };
                s.obj = s.obj.filter(function (x) { return x === o || x === o.anh || !(deko[x.typ] && x.P > o.P - 9 && x.P < o.P + 3.5 && (x.x > 0) === (o.x > 0)); });
            }
        }
        return o;
    }
    function ereignisse(s, dt) { s.obj.forEach(function (o) { var e = EV[o.typ]; if (e && e.schritt) { e.schritt(s, o, dt); } }); }
    // construction site: a pile of earth and a tipper lorry waiting next to it
    function neueArbeit(s, d, anfahrt) {
        var P = s.strecke + d;
        var haufen = obj(s, 'haufen', P, s.camX - 0.55, { menge: 4, halt: anfahrt ? 3.3 : null, anfahrt: anfahrt });
        var kipper = obj(s, 'kipperW', P + 2.9, s.camX + 1.5, { ladung: 0, phase: 'kommt', zx: s.camX + 1.5, rad: 0, zeit: 0 });
        kipper.x = kipper.zx + 4;
        s.obj = s.obj.filter(function (x) { return x === haufen || x === kipper || !(x.P > P - 3 && x.P < P + 6 && Math.abs(x.x - s.camX) < 3.2); });
        s.arbeit = { haufen: haufen, kipper: kipper };
    }
    EV.haufen = { blockiert: function (o) { return !!o.anfahrt; } };

    // ---------- vehicle switch, garage, settings ----------
    function stopp(s, name) { if (s[name]) { s[name].stop(); s[name] = null; } }
    var SCHLEIFEN = ['motor', 'sireneTon', 'wasserTon', 'rueckwarnTon', 'rueckTon', 'tankTon', 'zugTon', 'rotorTon', 'mischerTon', 'fahrTon', 'hydraulik', 'blinkerTon'];
    function setzeFahrzeug(s, id) {
        var altWelt = s.fz ? FZG[s.fz].welt : null, fz = FZG[id];
        SCHLEIFEN.forEach(function (n) { stopp(s, n); });
        s.fz = id;
        AF.merk('cockpitFz', id);
        if (AF.nutzung) { AF.nutzung.aktiv('fahrzeug', id, fz.name); }
        s.hebelWert = {}; s.fahr = { ox: 0, oy: 0 }; s.griffe = {};
        s.spritzt = false; s.kelleBis = -1; s.kelleHoch = 0; s.anhRueck = 0; s.tuer = 0; s.tuerZiel = 0; s.gast = null;
        s.hoehe = 0.65; s.abgeschleppt = null; s.lenk = 0; s.gas = false; s.bremse = false; s.weiter = false; s.fahrBis = 0; s.selbst = null; s.wartet = 0;
        s.an.blinkL = s.an.blinkR = false; s.an.rueckwarn = false; s.an.such = false; s.an.pflug = false; s.an.trommel = false;
        setzeKamera(s);
        layout(s);
        if (altWelt !== fz.welt || !s.obj) { s.camX = WELT[fz.welt].start; neueWelt(s); }
        if (fz.motor) { s.motor = AF.ton.schleife('motor', { art: fz.motor, gas: 0 }); }
        if (fz.betreten) { fz.betreten(s); }
        if (s.an.sirene) { sireneAn(s, true); }
        if (s.v > fz.vmax) { s.v = fz.vmax; }
    }
    function starteWechsel(s, id) {
        if (s.wechsel) { return; }
        s.garage = null;
        s.wechsel = { typ: id, t: 0, fertig: false, tuer: false };
        s.griffe = {}; s.gas = false; s.bremse = false; s.spritzt = false;
        stopp(s, 'wasserTon');
        AF.ton.spiel('whoosh');
        AF.stimme.sag(FZG[id].satz, { vorrang: true });
        if (AF.nutzung) { AF.nutzung.ereignis('fahrzeug', id, 'gewählt', FZG[id].name); }
    }
    function oeffneGarage(s) {
        s.garage = { t: 0, druck: null };
        s.griffe = {}; s.gas = false; s.bremse = false; s.spritzt = false;
        AF.ton.spiel('tor');
        AF.stimme.sag('Welches Fahrzeug willst du fahren?', { vorrang: true });
    }
    function sireneAn(s, an) {
        stopp(s, 'sireneTon');
        s.an.sirene = an;
        if (an && FZG[s.fz].sirene) { s.sireneTon = AF.ton.schleife('sirene', { art: FZG[s.fz].sirene }); }
    }
    function setzeWetter(s, w, leise) {
        s.wetter = w;
        stopp(s, 'wetterTon');
        s.tropfen = []; s.flocken = [];
        if (w === 'regen') { s.wetterTon = AF.ton.schleife('regen'); }
        if (w === 'schnee') { s.wetterTon = AF.ton.schleife('wind', { laut: 0.7 }); }
        if (leise) { return; }
        AF.ton.spiel('whoosh');
        if (w === 'regen') { AF.stimme.sag(s.an.wischer || !knopf(s, 'wischer') ? 'Es regnet!' : 'Es regnet! Mach den Scheibenwischer an!', { vorrang: true }); if (!s.an.wischer && knopf(s, 'wischer')) { zeige(s, 'wischer'); } }
        else if (w === 'schnee') { AF.stimme.sag('Es schneit!', { vorrang: true }); }
        else if (w === 'nacht') {
            var lk = knopf(s, 'licht') ? 'licht' : (knopf(s, 'such') ? 'such' : null);
            AF.stimme.sag(s.an.licht || !lk ? 'Gute Nacht!' : 'Es ist dunkel. Mach das Licht an!', { vorrang: true }); if (!s.an.licht && lk) { zeige(s, lk); }
        } else { AF.stimme.sag('Die Sonne scheint!', { vorrang: true }); }
    }
    // hint hand: the target is a name, resolved every frame (the layout changes with the window size)
    function zeige(s, ziel, dauer) { s.hinweis = { ziel: ziel, bis: s.t + (dauer || 4) }; }
    function hinweisPunkt(s) {
        var z = s.hinweis.ziel, h;
        if (z === 'gas') { return s.L.gas || (s.L.fahr ? { x: s.L.fahr.x, y: s.L.fahr.y - 30 } : (hebelVon(s, 'regler') ? hinweisPunktHebel(hebelVon(s, 'regler'), 0) : null)); }
        if (z === 'erde') { h = armZiele(s).haufen; return { x: h.x, y: h.y + 20 }; }
        if (z === 'fahr') { return s.L.fahr ? { x: s.L.fahr.x, y: s.L.fahr.y - 30 } : null; }
        if (z === 'hebel') { h = s.hebel[0]; return h ? hinweisPunktHebel(h, FZG[s.fz].hebelHinweis || 1) : null; }
        if (z === 'hebel2') { h = s.hebel[1] || s.hebel[0]; return h ? hinweisPunktHebel(h, 0) : null; }
        if (z === 'hebelOben') { h = s.hebel[0]; return h ? hinweisPunktHebel(h, 0) : null; }
        return knopf(s, z) || pp(s, z);
    }
    function hinweisPunktHebel(h, unten) { return { x: h.x, y: unten ? h.y1 - 10 : h.y0 }; }

    // ---------- the scene ----------
    AF.spiel('cockpit', {
        name: 'Ich fahre!',
        kachel: { platz: 2, farbe: '#f77f00', male: kachel },
        start: function (s) {
            s.an = {}; s.druck = {}; s.griffe = {};
            s.v = 0; s.camX = 0.5; s.kurve = 0; s.gier = 0; s.lenk = 0; s.rollen = 0;
            s.gas = false; s.bremse = false; s.autoGas = false;
            s.wetter = 'sonne'; s.tropfen = []; s.flocken = [];
            s.wischPhase = 0; s.wischWinkel = 0; s.radioStueck = -1;
            s.tank = 1; s.fahrgaeste = 5; s.muellZahl = 0; s.trommel = 0;
            s.arm = { h1: 0.25, schwenk: 0, voll: false, curl: 0.5, amKipper: 0 };
            s.teddy = { a: 0, v: 0 };
            s.monitorPuls = -9; s.ruhe = 0; s.hinweis = null; s.naechsterHinweis = 6;
            s.fx = AF.fx.neu();
            var id = AF.lies('cockpitFz', 'feuerwehr');
            if (!FZG[id]) { id = 'feuerwehr'; }
            s.fz = null;
            setzeFahrzeug(s, id);
            // 2026-12-23: the driving game starts with the vehicle choice (the last vehicle waits behind the garage)
            if (!s.opts.demo && AF.param('testname') !== 'cockpit') { oeffneGarage(s); }
            setTimeout(function () {
                if (s.aus || s.garage || s.wechsel) { return; }
                var fz = FZG[s.fz];
                AF.stimme.sag(fz.antrieb === 'pedal' ? 'Steig ein! Drück aufs Gaspedal!' : 'Steig ein! Los geht\'s!');
                zeige(s, 'gas', 5);
            }, 700);
        },
        groesse: function (s) { layout(s); },
        ende: function (s) { s.aus = true; AF.stimme.stop(); },
        schritt: function (s, dt) { schritt(s, dt); },
        male: function (s, c) { male(s, c); },
        runter: function (s, p) { runter(s, p); },
        zieh: function (s, p) { zieh(s, p); },
        hoch: function (s, p) { hoch(s, p); },
        demo: function (s, name) { demo(s, name); }
    });

    // ---------- step ----------
    function schritt(s, dt) {
        var t = s.t, i, o;
        if (s.wechsel) {
            var w = s.wechsel;
            w.t = s.wechselStopp != null ? Math.min(w.t + dt, s.wechselStopp) : w.t + dt;
            if (!w.tuer && w.t > 0.8) { w.tuer = true; AF.ton.spiel('tuer'); }
            if (!w.fertig && w.t >= 1.35) { w.fertig = true; setzeFahrzeug(s, w.typ); AF.ton.spiel('motorstart'); }
            if (w.t >= 1.7) { s.wechsel = null; }
            s.fx.schritt(dt);
            return;
        }
        if (s.garage) { s.garage.t += dt; s.fx.schritt(dt); if (s.motor) { s.motor.setze('gas', 0); } if (s.rotorTon) { s.rotorTon.setze('laut', 0); } if (s.fahrTon) { s.fahrTon.setze('laut', 0); } return; }
        var fz = FZG[s.fz], wt = weltVon(s);
        if (fz.welt === 'luft') { setzeKamera(s); }
        // speed limit from events, traffic and work spots
        var grenze = 99;
        for (i = 0; i < s.obj.length; i++) {
            o = s.obj[i];
            var h = haltVon(o);
            if (h != null && (blockiert(o) || o.typ === 'landeplatz')) {
                var rest = o.d - h;
                grenze = Math.min(grenze, rest <= 0 ? 0 : Math.sqrt(2 * 10 * rest));
            }
        }
        s.autos.forEach(function (a) {
            if (Math.abs(a.spur - s.camX) < 0.55 && a.d > 0 && a.d < 14) {
                var rest = a.d - 3.2;
                grenze = Math.min(grenze, (a.vJetzt || a.v) + (rest <= 0 ? 0 : Math.sqrt(2 * 8 * rest)));
            }
        });
        // drive: pedals, drive lever, throttle or flying
        var gas = false, id;
        var haltFahr = false;
        for (id in s.griffe) { if (s.griffe[id].art === 'fahr') { haltFahr = true; } }
        if (!haltFahr && s.L.fahr) { s.fahr.ox = AF.hin(s.fahr.ox, 0, dt, 8); s.fahr.oy = AF.hin(s.fahr.oy, s.t < s.fahrBis ? -s.L.fahr.hub : 0, dt, 8); }
        if (fz.antrieb === 'pedal') {
            gas = s.gas || s.autoGas;
            // one tap on the gas is enough: the vehicle keeps rolling (s.weiter) until the brake is pressed, so both hands are
            // free for wheel, siren and buttons. Holding the pedal drives faster.
            var reise = s.weiter && !s.gas && !s.autoGas ? fz.vmax * 0.62 : fz.vmax;
            gas = gas || s.weiter;
            if (s.bremse) { s.v -= 24 * dt; s.weiter = false; }
            else if (gas && s.v < reise) { s.v += (fz.vmax * 0.35 + (fz.vmax - s.v) * 0.55) * dt; }
            else { s.v -= 1.6 * dt; }
        } else if (fz.antrieb === 'regler') {
            var ziel = s.autoGas ? 0.7 : (1 - s.hebelWert.regler);
            gas = ziel > 0.1;
            if (s.bremse) { s.v -= 16 * dt; } else { s.v = AF.hin(s.v, ziel * fz.vmax, dt, 0.6); }
        } else {
            var hub = s.L.fahr.hub, vor = Math.max(0, -s.fahr.oy / hub), dreh = s.fahr.ox / hub;
            gas = vor > 0.15 || s.autoGas;
            var basis = fz.antrieb === 'flug' ? 0.25 : 0;
            s.v = AF.hin(s.v, Math.max(basis, s.autoGas ? 0.7 : vor) * fz.vmax, dt, fz.antrieb === 'flug' ? 1.2 : 2.5);
            s.camX = AF.klemm(s.camX + dreh * (fz.antrieb === 'flug' ? 2.4 : 1.1) * dt, -wt.seite, wt.seite);
            s.gier += dreh * dt * 70;
            s.lenk = dreh;
        }
        if (s.v > grenze) { s.v = Math.max(grenze, s.v - 26 * dt); }
        s.v = AF.klemm(s.v, 0, fz.vmax);
        var vk = s.v / fz.vmax;
        if (s.motor) { s.motor.setze('gas', vk < 0.03 ? 0 : 0.22 + vk * 0.55 + (gas ? 0.15 : 0)); }

        // steering and lanes (wheel vehicles)
        var seitlich = s.lenk * 0.3;
        if (fz.antrieb === 'pedal') {
            var lenkt = false;
            for (id in s.griffe) { if (s.griffe[id].art === 'rad') { lenkt = true; } }
            if (!lenkt) { s.lenk = AF.hin(s.lenk, 0, dt, 3.5); }
            seitlich = s.lenk * 0.3 * Math.min(1, 0.12 + s.v / 7);
            s.camX = AF.klemm(s.camX + seitlich * dt, -wt.seite, wt.seite);
            if (!lenkt && s.v > 0.5 && wt.spuren) {
                var nah = wt.spuren.reduce(function (a, b) { return Math.abs(b - s.camX) < Math.abs(a - s.camX) ? b : a; });
                s.camX = AF.hin(s.camX, nah, dt, 0.9);
            }
            s.rollen = AF.hin(s.rollen, -s.lenk * 0.018 * Math.min(1, s.v / 8), dt, 4);
        } else if (fz.antrieb === 'flug') {
            s.rollen = AF.hin(s.rollen, -s.lenk * 0.12, dt, 3);
        } else { s.rollen = 0; }
        if (wt.seite === 0) { s.camX = 0; }

        // road ahead
        s.strecke += s.v * dt;
        if (fz.welt !== 'baustelle' && fz.welt !== 'luft' && s.strecke > s.naechsteKurve) {
            s.naechsteKurve = s.strecke + AF.zz(25, 55);
            s.kurveZiel = Math.random() < 0.3 ? 0 : AF.zz(-0.009, 0.009) * (fz.welt === 'stadt' ? 0.5 : 1);
        }
        var gerade = fz.welt === 'baustelle' || fz.welt === 'luft' || (s.ereignis && s.ereignis.d < 70) || s.tunnel || s.bruecke;
        s.kurve = AF.hin(s.kurve, gerade ? 0 : s.kurveZiel, dt, 0.5);
        s.gier += s.kurve * s.v * dt * 30;
        // over a copy: the switch (EV.weiche) replaces s.obj while it is being walked through (crash found 2026-12-23)
        s.obj.slice().forEach(function (o) {
            o.d = o.P - s.strecke;
            if (o.d < 0.55) {
                if (o.typ === 'weiche' && o.phase === 'kommt') { EV.weiche.schritt(s, o, 0); }
                if (o === s.ereignis) { s.ereignis = null; s.naechstesEreignis = s.strecke + AF.zz(28, 50); }
                if (s.arbeit && (o === s.arbeit.haufen || o === s.arbeit.kipper)) { s.arbeit = null; }
                var wo = s.obj.indexOf(o); if (wo >= 0) { s.obj.splice(wo, 1); }
            }
        });
        if (s.tunnel && s.strecke > s.tunnel.b + 2) { s.tunnel = null; }
        if (s.bruecke && s.strecke > s.bruecke.b + 2) { s.bruecke = null; }
        if (fz.pool && !s.ereignis && s.strecke + DFERN > s.naechstesEreignis) { neuesEreignis(s); }
        if (fz.welt === 'baustelle' && !s.arbeit) { neueArbeit(s, 15, true); }
        fuellen(s);
        hilfeSchritt(s, dt);
        ereignisse(s, dt);
        verkehr(s, dt);
        s.obj.sort(function (a, b) { return b.d - a.d; });

        wetter(s, dt);
        var alt = s.wischWinkel;
        if (s.an.wischer || s.wischPhase % 1 > 0.001) {
            var vorher = s.wischPhase;
            s.wischPhase += dt / 1.3;
            if (!s.an.wischer && Math.floor(s.wischPhase) > Math.floor(vorher)) { s.wischPhase = 0; }
            if (Math.floor(s.wischPhase * 2) > Math.floor(vorher * 2)) { AF.ton.spiel('whoosh', { abstand: 300 }); }
        }
        s.wischWinkel = 0.5 - 0.5 * Math.cos((s.wischPhase % 1) * TAU);
        wischen(s, alt, s.wischWinkel);
        s.tuer = AF.hin(s.tuer, s.tuerZiel, dt, 5);
        if (fz.schritt) { fz.schritt(s, dt); }

        var tb = s.teddy;
        tb.v += (-tb.a * 30 - tb.v * 1.6 + seitlich * 6 + Math.sin(t * 9) * s.v * 0.02) * dt;
        tb.a = AF.klemm(tb.a + tb.v * dt, -1.2, 1.2);
        ['blinkL', 'blinkR'].forEach(function (b) { if (s.an[b] && t - s.druck[b] > 7 && !s.an.warn) { s.an[b] = false; pruefeBlinker(s); } });
        if (s.v < 0.3 && !gas && grenze > 1 && !(s.arbeit && s.arbeit.haufen.d < 5)) { s.ruhe += dt; } else { s.ruhe = 0; }
        if (s.ruhe > 5 && t > s.naechsterHinweis) {
            s.naechsterHinweis = t + 18;
            AF.stimme.sag(fz.antrieb === 'pedal' ? 'Drück auf das Gaspedal!' : (fz.antrieb === 'regler' ? 'Schieb den Hebel nach vorne!' : 'Drück den Steuerknüppel nach vorne!'));
            zeige(s, 'gas');
        }
        if (s.gast && t > s.gast.bis) { s.gast = null; }
        weltFxSchritt(s, dt);
        s.fx.schritt(dt);
    }

    function wetter(s, dt) {
        var w = s.wetter, W = s.w, i;
        s.tunnelDrin = s.tunnel && s.strecke >= s.tunnel.a && s.strecke <= s.tunnel.b;
        if (w === 'regen' || w === 'schnee') {
            if (Math.random() < (w === 'regen' ? 7 : 4) * dt && s.tropfen.length < 70 && !s.tunnelDrin) {
                s.tropfen.push({ x: AF.zz(60, W - 60), y: AF.zz(40, FUSS - 20), r: w === 'regen' ? AF.zz(6, 13) : AF.zz(7, 14), schnee: w === 'schnee', rutsch: 0 });
            }
            while (s.flocken.length < (w === 'regen' ? 90 : 70)) { s.flocken.push({ x: AF.zz(-100, W + 100), y: AF.zz(-50, FUSS), z: AF.zz(0.3, 1) }); }
            var mx = W / 2, my = HOR;
            for (i = 0; i < s.flocken.length; i++) {
                var f = s.flocken[i], zoom = s.v * 0.06 * f.z;
                f.x += (f.x - mx) * zoom * dt + (w === 'schnee' ? Math.sin(s.t * 2 + i) * 20 * dt : 0);
                f.y += (w === 'regen' ? 900 : 90) * f.z * dt + (f.y - my) * zoom * dt;
                if (f.y > FUSS + 20 || f.x < -150 || f.x > W + 150) { f.x = AF.zz(-100, W + 100); f.y = AF.zz(-60, 0); }
            }
            s.tropfen.forEach(function (d) { if (!d.schnee) { d.rutsch += dt; d.y += Math.max(0, Math.sin(d.rutsch * 0.7 + d.x)) * 4 * dt; } });
        } else { s.flocken.length = 0; }
    }
    var WISCH_RUHE = Math.PI - 0.1, WISCH_OBEN = 0.42;
    function wischArme(s) { return (FZG[s.fz].wisch || []).map(function (q) { return { x: s.w * q[0], y: (q[2] || FUSS) - 6, l: q[1] }; }); }
    function wischWinkel(k) { return WISCH_RUHE - (WISCH_RUHE - WISCH_OBEN) * k; }
    function wischen(s, k0, k1) {
        if (Math.abs(k1 - k0) < 1e-4 || !s.tropfen.length) { return; }
        var a0 = wischWinkel(k0), a1 = wischWinkel(k1), lo = Math.min(a0, a1), hi = Math.max(a0, a1), arme = wischArme(s);
        s.tropfen = s.tropfen.filter(function (d) {
            for (var i = 0; i < arme.length; i++) {
                var dx = d.x - arme[i].x, dy = arme[i].y - d.y, r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
                if (r < arme[i].l + 10 && r > 30 && a >= lo - 0.05 && a <= hi + 0.05) { return false; }
            }
            return true;
        });
    }

    // ---------- input ----------
    function trifft(p, x, y, r) { return AF.abst(p.x, p.y, x, y) < r; }
    function wecken(s) {
        var fz = FZG[s.fz];
        if (fz.motor && (!s.motor || !s.motor.laeuft)) { s.motor = AF.ton.schleife('motor', { art: fz.motor, gas: 0 }); }
        if (fz.betreten && fz.wecken) { fz.wecken(s); }
        if (s.an.sirene && fz.sirene && (!s.sireneTon || !s.sireneTon.laeuft)) { sireneAn(s, true); }
    }
    function runter(s, p) {
        var L = s.L, i, fz = FZG[s.fz];
        if (s.wechsel) { return; }
        if (s.garage) { garageTipp(s, p); return; }
        wecken(s);
        for (i = 0; i < L.wetter.length; i++) {
            var w = L.wetter[i];
            if (trifft(p, w.x, w.y, w.r + 12)) { s.druck['w_' + w.id] = s.t; if (s.wetter !== w.id) { setzeWetter(s, w.id); } else { AF.ton.spiel('tipp'); } return; }
        }
        if (trifft(p, L.garage.x, L.garage.y, L.garage.r + 12)) { s.druck.garage = s.t; oeffneGarage(s); return; }
        var tp = maskottPos(s);
        if (tp && trifft(p, tp.x, tp.y, 50)) { s.teddy.v += (p.x < tp.x ? 1 : -1) * 6; AF.ton.spiel('boing'); s.fx.spritz('stern', tp.x, tp.y, 3, { streu: 80, r: 0.6 }); return; }
        var r = L.rad;
        if (r) {
            var ry = r.ry || 1, dx = (p.x - r.x) / r.r, dy = (p.y - r.y) / (r.r * ry), dn = Math.sqrt(dx * dx + dy * dy);
            if (dn < 0.3) { s.griffe[p.id] = { art: 'hupe' }; s.hupt = s.t; AF.ton.spiel('hupe', { art: fz.hupe, abstand: 150 }); hupWirkung(s); return; }
            if (dn < 1.18) { s.griffe[p.id] = { art: 'rad', w: Math.atan2(dy, dx) }; return; }
        }
        if (L.gas && inPedal(p, L.gas)) { s.griffe[p.id] = { art: 'gas' }; s.gas = true; s.weiter = true; AF.ton.spiel('klick'); s.hinweis = null; return; }
        if (L.bremse && inPedal(p, L.bremse)) { s.griffe[p.id] = { art: 'bremse' }; s.bremse = true; s.weiter = false; AF.ton.spiel(s.v > 7 ? 'quietsch' : 'klick'); return; }
        for (i = 0; i < s.hebel.length; i++) {
            var h = s.hebel[i];
            if (Math.abs(p.x - h.x) < 92 && p.y > h.y0 - 60 && p.y < h.y1 + 50) { s.griffe[p.id] = { art: 'hebel', id: h.id }; setzeHebel(s, h, p.y); AF.ton.spiel('klick'); s.hinweis = null; return; }
        }
        if (L.fahr && trifft(p, L.fahr.x + s.fahr.ox, L.fahr.y + s.fahr.oy, 95)) {
            s.griffe[p.id] = { art: 'fahr', x0: p.x - s.fahr.ox, y0: p.y - s.fahr.oy, px: p.x, py: p.y, ab: s.t }; AF.ton.spiel('klick'); s.hinweis = null; return;
        }
        for (i = 0; i < s.knoepfe.length; i++) {
            var k = s.knoepfe[i];
            var drin = k.breit ? (Math.abs(p.x - k.x) < k.breit / 2 + 12 && Math.abs(p.y - k.y) < k.r + 12) : trifft(p, k.x, k.y, k.r + 14);
            if (drin) {
                s.druck[k.id] = s.t;
                if (k.art === 'halten') { s.griffe[p.id] = { art: 'knopf', id: k.id }; }
                if (s.hinweis && s.hinweis.ziel === k.id) { s.hinweis = null; }
                drueck(s, k.id, k);
                return;
            }
        }
        for (i = 0; i < s.props.length; i++) {
            var q = s.props[i];
            if (trifft(p, q.x, q.y, q.r + 10)) {
                s.druck['p_' + q.id] = s.t;
                if (q.zug) { s.griffe[p.id] = { art: 'zug', id: q.id, y0: p.y }; }
                drueckProp(s, q);
                return;
            }
        }
        if (p.y < FUSS) {
            if (fz.welttipp && fz.welttipp(s, p)) { return; }
            if (helfe(s)) { AF.ton.spiel('plopp'); s.fx.spritz('stern', p.x, p.y, 7, { streu: 240 }); return; }
            var getroffen = false;
            s.autos.forEach(function (a) {
                var U = F / a.d, ax = xV(s, a.d, a.spur), ay = yV(a.d);
                if (Math.abs(p.x - ax) < U * 0.45 && p.y < ay && p.y > ay - U) { getroffen = true; a.huepf = s.t; AF.ton.spiel('hupe', { art: a.typ === 'auto' ? 'klein' : 'bus' }); }
            });
            if (!getroffen) { AF.ton.spiel('plopp'); s.fx.spritz('stern', p.x, p.y, 5, { streu: 200, r: 0.7 }); }
        }
    }
    function inPedal(p, q) { return Math.abs(p.x - q.x) < q.w / 2 + 16 && p.y > q.y - q.h / 2 - 16 && p.y < q.y + q.h / 2 + 20; }
    function setzeHebel(s, h, y) { s.hebelWert[h.id] = AF.klemm((y - h.y0) / (h.y1 - h.y0), 0, 1); }
    function zieh(s, p) {
        var g = s.griffe[p.id]; if (!g) { return; }
        if (g.art === 'rad') {
            var r = s.L.rad, a = Math.atan2((p.y - r.y) / (r.ry || 1), p.x - r.x), d = a - g.w;
            while (d > Math.PI) { d -= TAU; } while (d < -Math.PI) { d += TAU; }
            g.w = a;
            var vor = s.lenk;
            s.lenk = AF.klemm(s.lenk + d, -2.6, 2.6);
            if (Math.floor(vor * 3) !== Math.floor(s.lenk * 3)) { AF.ton.spiel('tack', { abstand: 60 }); }
        } else if (g.art === 'hebel') { setzeHebel(s, hebelVon(s, g.id), p.y); }
        else if (g.art === 'fahr') {
            var hub = s.L.fahr.hub;
            s.fahr.ox = AF.klemm(p.x - g.x0, -hub, hub);
            s.fahr.oy = AF.klemm(p.y - g.y0, -hub, hub * 0.2);
        } else if (g.art === 'zug') {
            var fz = FZG[s.fz];
            if (fz.ziehen) { fz.ziehen(s, g.id, p.y - g.y0); }
        }
    }
    function hoch(s, p) {
        var g = s.griffe[p.id]; if (!g) { return; }
        delete s.griffe[p.id];
        // the drive lever was only tapped, not pushed: it moves by itself for a while (a small child taps first)
        if (g.art === 'fahr' && s.t - g.ab < 0.5 && AF.abst(p.x, p.y, g.px, g.py) < 26) { s.fahrBis = s.t + (FZG[s.fz].antrieb === 'flug' ? 5 : 3); }
        if (g.art === 'gas') { s.gas = Object.keys(s.griffe).some(function (k) { return s.griffe[k].art === 'gas'; }); }
        if (g.art === 'bremse' || (g.art === 'knopf' && g.id === 'bremse')) { s.bremse = Object.keys(s.griffe).some(function (k) { return s.griffe[k].art === 'bremse' || s.griffe[k].id === 'bremse'; }); }
        if (g.art === 'knopf' && g.id === 'wasser') { s.spritzt = false; stopp(s, 'wasserTon'); }
        if (g.art === 'zug' && FZG[s.fz].loslassen) { FZG[s.fz].loslassen(s, g.id); }
    }
    function hupWirkung(s) {
        s.obj.forEach(function (o) { if (o.phase === 'laufen' && o.quer != null) { o.eilig = s.t + 1.2; } });
        s.autos.forEach(function (a) { if (a.d < 20) { a.huepf = s.t; } });
    }
    function pruefeBlinker(s) {
        if (s.an.blinkL || s.an.blinkR) { if (!s.blinkerTon || !s.blinkerTon.laeuft) { s.blinkerTon = AF.ton.schleife('blinker'); } }
        else { stopp(s, 'blinkerTon'); }
    }
    function gast(s, art, sprich) {
        s.gast = { art: art, ab: s.t, bis: s.t + 2.8 };
        if (art === 'hund') { AF.ton.spiel('wuff'); }
        else if (art === 'patient') { AF.ton.spiel('lachen'); if (sprich !== false) { AF.stimme.sag('Hallo! Mir geht es schon viel besser!', { vorrang: true }); } }
        else if (art === 'arbeiter') { AF.ton.spiel('pfiff'); if (sprich !== false) { AF.stimme.sag('Daumen hoch!', { vorrang: true }); } }
        else { AF.ton.spiel('tipp'); if (sprich !== false) { AF.stimme.sag(AF.wahl(['Alles klar, Chef!', 'Wir sind bereit!', 'Tatütata, los geht\'s!']), { vorrang: true }); } }
    }
    // buttons every vehicle may have; the vehicle's own knopf() handles the rest
    function drueck(s, id, k) {
        var fz = FZG[s.fz];
        if (fz.knopf && fz.knopf(s, id, k)) { return; }
        switch (id) {
        case 'sirene':
            sireneAn(s, !s.an.sirene);
            AF.ton.spiel(s.an.sirene ? 'klick' : 'tipp');
            if (s.an.sirene && !fz.sirene) { AF.ton.spiel('ding', { f: 880 }); }
            break;
        case 'wischer': s.an.wischer = !s.an.wischer; AF.ton.spiel('klick'); if (s.an.wischer && s.wischPhase % 1 < 0.001) { s.wischPhase = 0.0001; } break;
        case 'licht': s.an.licht = !s.an.licht; AF.ton.spiel('klick'); if (s.an.licht && k) { s.fx.spritz('glitzer', k.x, k.y - 30, 4, { streu: 90 }); } break;
        case 'radio':
            s.radioStueck++;
            stopp(s, 'musik');
            if (s.radioStueck > 3) { s.radioStueck = -1; AF.ton.spiel('klick'); }
            else { s.musik = AF.ton.schleife('musik', { stueck: s.radioStueck }); if (k) { s.fx.spritz('note', k.x, k.y - 40, 4, { streu: 90 }); } }
            break;
        case 'blinkL': case 'blinkR':
            var anders = id === 'blinkL' ? 'blinkR' : 'blinkL';
            s.an.warn = false;
            s.an[id] = !s.an[id]; if (s.an[id]) { s.an[anders] = false; }
            pruefeBlinker(s); AF.ton.spiel('klick');
            break;
        case 'warn':
            s.an.warn = !s.an.warn; s.an.blinkL = s.an.blinkR = s.an.warn; s.druck.blinkL = s.druck.blinkR = s.t;
            pruefeBlinker(s); AF.ton.spiel('klick');
            break;
        case 'funk': AF.ton.spiel('funk'); setTimeout(function () { if (!s.aus) { AF.stimme.sag(AF.wahl(FUNK[s.fz] || FUNK.anders), { vorrang: true }); } }, 450); break;
        case 'hupe': AF.ton.spiel('hupe', { art: fz.hupe, lang: true }); hupWirkung(s); break;
        case 'rueckwarn':
            s.an.rueckwarn = !s.an.rueckwarn;
            stopp(s, 'rueckwarnTon');
            if (s.an.rueckwarn) { s.rueckwarnTon = AF.ton.schleife('rueckwarn'); }
            break;
        case 'tuer':
            s.tuerZiel = s.tuerZiel > 0.5 ? 0 : 1;
            AF.ton.spiel('zisch'); AF.ton.spiel('klick');
            break;
        case 'bremse': s.bremse = true; AF.ton.spiel(s.v > 6 ? 'quietsch' : 'klick'); break;
        }
    }
    function drueckProp(s, q) {
        var fz = FZG[s.fz];
        if (fz.prop && fz.prop(s, q)) { return; }
        if (q.id === 'funk' || q.id === 'hoerer') { drueck(s, 'funk'); return; }
        AF.ton.spiel('boing'); s.fx.spritz('stern', q.x, q.y - 20, 4, { streu: 100, r: 0.6 });
    }

    // ---------- drawing: frame of every picture ----------
    function male(s, c) {
        var W = s.w, t = s.t, fz = FZG[s.fz];
        if (s.wechsel && s.wechsel.t < 1.35) { maleWechsel(s, c); s.fx.male(c); return; }
        setzeKamera(s);
        c.save();
        c.beginPath(); c.rect(0, 0, W, FUSS + 4); c.clip();
        var wackel = Math.sin(t * 13) * Math.min(1, s.v / 10) * 1.6;
        if (fz.rumpeln && s.v > 0.1) { wackel = Math.sin(t * 31) * 2.2 + Math.sin(t * 17) * 1.5; }
        c.translate(W / 2, FUSS); c.rotate(s.rollen); c.translate(-W / 2, -FUSS + wackel);
        WELTBILD[fz.welt](s, c);
        if (fz.vorne) { fz.vorne(s, c); }
        c.restore();
        maleScheibe(s, c);
        if (fz.rahmen) { fz.rahmen(s, c); }
        maleMaskott(s, c);
        maleWetterKnoepfe(s, c);
        maleArmaturen(s, c);
        if (s.hinweis && t < s.hinweis.bis && !s.garage) { var hp = hinweisPunkt(s); if (hp) { M.hand(c, hp.x + 12, hp.y + 44, 1, t); } }
        s.fx.male(c);
        if (s.wechsel) { var k = AF.klemm((s.wechsel.t - 1.35) / 0.35, 0, 1); c.fillStyle = 'rgba(255,255,255,' + (1 - k) + ')'; c.fillRect(0, 0, W, 1000); }
        if (s.garage) { maleGarage(s, c); }
    }

    // ---------- outside pictures of the vehicles (garage, switch) ----------
    function aussenMass(id) { var fz = FZG[id]; return fz.mass || AF.fz.mass[fz.aussen.typ]; }
    function maleAussen(c, id, x, y, sk, z) {
        var fz = FZG[id];
        if (fz.aussen.fn) { fz.aussen.fn(c, x, y, sk, z); return; }
        var zz = {}, e;
        for (e in fz.aussen.z || {}) { zz[e] = fz.aussen.z[e]; }
        for (e in z || {}) { zz[e] = z[e]; }
        if (!fz.sirene && fz.aussen.typ !== 'muell' && fz.aussen.typ !== 'abschlepp') { zz.licht = null; }
        AF.fz.male(c, fz.aussen.typ, x, y, sk, zz);
    }
    function maleWechsel(s, c) {
        var W = s.w, w = s.wechsel, id = w.typ, t = w.t, fz = FZG[id];
        var m = aussenMass(id), sk = Math.min(1.25, (W * 0.5) / (m.r - m.l)), boden = 760;
        var ein = AF.ease.raus(AF.klemm(t / 0.75, 0, 1));
        var x = AF.misch(-m.r * sk - 60, W / 2 - (m.l + m.r) / 2 * sk, ein), y = boden + 4;
        if (id === 'hubschrauber') { x = W / 2 - (m.l + m.r) / 2 * sk; y = AF.misch(-80, boden + 4, ein); }
        var zoom = t > 0.85 ? AF.ease.rein(AF.klemm((t - 0.85) / 0.5, 0, 1)) : 0;
        var fx = x + fz.aussen.fenster.x * sk, fy = y + fz.aussen.fenster.y * sk;
        c.save();
        var z = 1 + zoom * 7;
        c.translate(fx, fy); c.scale(z, z); c.translate(-fx, -fy);
        M.himmel(c, W, boden, s.wetter === 'nacht' ? 1 : 0);
        M.wolke(c, W * 0.2, 150, 0.8, 0.9); M.wolke(c, W * 0.75, 110, 0.6, 0.9);
        M.huegel(c, -50, W + 100, boden - 120, 60, '#8fca6a', 0, 3);
        var wt = fz.welt;
        if (wt === 'baustelle' || wt === 'feld') {
            c.fillStyle = wt === 'feld' ? '#e9c46a' : '#c49a6c'; c.fillRect(-50, boden - 30, W + 100, 400);
            M.baum(c, W * 0.12, boden - 30, 0.6, wt === 'feld' ? 2 : 1);
            if (wt === 'baustelle') { haufenSeite(c, W * 0.85, boden + 10, 1.2); } else { heuballen(c, W * 0.85, boden - 10, 1.3); }
        } else if (wt === 'schiene') {
            c.fillStyle = '#6cc551'; c.fillRect(-50, boden - 40, W + 100, 400);
            c.fillStyle = '#9c8f80'; c.fillRect(-50, boden - 12, W + 100, 34);
            c.fillStyle = '#6d4c41'; for (var q = -40; q < W + 60; q += 46) { c.fillRect(q - t * 200 * (1 - ein), boden - 4, 26, 12); }
            c.fillStyle = '#adb5bd'; c.fillRect(-50, boden - 2, W + 100, 6);
        } else {
            c.fillStyle = '#6cc551'; c.fillRect(-50, boden - 40, W + 100, 400);
            M.strasse(c, -50, W + 100, boden - 30, 90, -t * 200 * (1 - ein));
            M.baum(c, W * 0.1, boden - 40, 0.7, 0); M.baum(c, W * 0.9, boden - 40, 0.6, 2);
            if (wt === 'stadt') { M.haus(c, W * 0.62, boden - 40, 200, 160, { farbe: '#a2d2ff' }); }
        }
        M.schatten(c, x + (m.l + m.r) / 2 * sk, boden + 6, (m.r - m.l) * sk / 2);
        maleAussen(c, id, x, y, sk, { licht: fz.sirene || fz.rundum ? t : null, rad: -ein * 12, rotor: t * 30, arm1: 0.8, arm2: 1.8, trommel: t * 3 });
        if (t < 0.75 && id !== 'hubschrauber') { s.fx.spritz('staub', x + m.l * sk, boden, 1, { vx: -120, vy: -40, streu: 30 }); }
        c.restore();
    }
    // garage overlay: big tiles, 4 x 3 (more vehicles: more rows of the same grid)
    function garageKacheln(s) {
        var W = s.w, sp = 4, ze = Math.ceil(REIHE.length / sp), oben = 120, rand = 40, luecke = 22;
        var kw = (W - 2 * rand - (sp - 1) * luecke) / sp, kh = (1000 - oben - 26 - (ze - 1) * luecke) / ze;
        return REIHE.map(function (id, i) { return { id: id, x: rand + (i % sp) * (kw + luecke), y: oben + Math.floor(i / sp) * (kh + luecke), w: kw, h: kh }; });
    }
    function garageTipp(s, p) {
        var W = s.w;
        if (trifft(p, W - 70, 62, 54)) { s.garage = null; AF.ton.spiel('tor'); return; }
        var k = garageKacheln(s).filter(function (q) { return p.x > q.x && p.x < q.x + q.w && p.y > q.y && p.y < q.y + q.h; })[0];
        if (!k) { return; }
        s.garage.druck = { id: k.id, t: s.t };
        AF.ton.spiel('tipp');
        if (k.id === s.fz) { s.garage = null; AF.stimme.sag(FZG[k.id].name + '!', { vorrang: true }); return; }
        var g = s.garage;
        setTimeout(function () { if (!s.aus && s.garage === g) { starteWechsel(s, k.id); } }, 160);
    }
    function maleGarage(s, c) {
        var W = s.w, t = s.t, g = s.garage, auf = AF.ease.raus(AF.klemm(g.t / 0.35, 0, 1));
        c.save();
        c.translate(0, (1 - auf) * -1000);
        var gr = c.createLinearGradient(0, 0, 0, 1000);
        gr.addColorStop(0, '#5c677d'); gr.addColorStop(0.75, '#7d8597'); gr.addColorStop(1, '#4a4e69');
        c.fillStyle = gr; c.fillRect(0, 0, W, 1000);
        c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 3;
        for (var y = 30; y < 110; y += 20) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
        // roof light bar and a garage sign drawn with a door picture
        M.box(c, W / 2 - 70, 26, 140, 70, 14, '#ffd23f', 6);
        M.box(c, W / 2 - 50, 40, 100, 50, 6, '#6c757d', 4);
        for (var l = 48; l < 90; l += 10) { M.linie(c, W / 2 - 46, l, W / 2 + 46, l, '#adb5bd', 3); }
        garageKacheln(s).forEach(function (k) {
            var aktiv = k.id === s.fz, druck = g.druck && g.druck.id === k.id && t - g.druck.t < 0.2;
            var sc = druck ? 0.94 : 1, wack = Math.sin(t * 2 + k.x * 0.01) * 2;
            c.save(); c.translate(k.x + k.w / 2, k.y + k.h / 2 + wack); c.scale(sc, sc); c.translate(-k.w / 2, -k.h / 2);
            M.rr(c, 4, 8, k.w, k.h, 26); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill();
            M.box(c, 0, 0, k.w, k.h, 26, aktiv ? '#ffd23f' : '#f1f3f5', 6);
            c.save(); M.rr(c, 10, 10, k.w - 20, k.h - 20, 20); c.clip();
            var hg = c.createLinearGradient(0, 10, 0, k.h);
            hg.addColorStop(0, '#a5d8ff'); hg.addColorStop(0.68, '#dbeafe'); hg.addColorStop(0.69, FZG[k.id].boden || '#8fca6a'); hg.addColorStop(1, FZG[k.id].boden || '#8fca6a');
            c.fillStyle = hg; c.fillRect(10, 10, k.w - 20, k.h - 20);
            var m = aussenMass(k.id), sk = Math.min((k.w - 50) / (m.r - m.l), (k.h - 60) / -m.o);
            var gy = k.h * 0.86 - (k.id === 'hubschrauber' ? 26 + Math.sin(t * 2) * 6 : 0);
            M.schatten(c, k.w / 2, k.h * 0.87, (m.r - m.l) * sk / 2);
            maleAussen(c, k.id, k.w / 2 - (m.l + m.r) / 2 * sk, gy, sk, { licht: t, rad: t * 3, rotor: t * 20, trommel: t * 2, fahrer: true });
            c.restore();
            if (aktiv) { M.rr(c, 0, 0, k.w, k.h, 26); c.lineWidth = 10; c.strokeStyle = '#f77f00'; c.stroke(); }
            c.restore();
        });
        var zy = M.knopf(c, W - 70, 62, 42, '#e63946', false);
        c.save(); c.translate(W - 70, zy); c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-14, -14); c.lineTo(14, 14); c.moveTo(14, -14); c.lineTo(-14, 14); c.stroke(); c.restore();
        c.restore();
    }

    // ---------- the worlds outside ----------
    function nachtWert(s) { return s.wetter === 'nacht' ? 1 : 0; }
    function himmel(s, c) {
        var W = s.w, t = s.t, nacht = nachtWert(s), i;
        var g = c.createLinearGradient(0, 0, 0, HOR);
        var oben = s.wetter === 'regen' ? '#8d99ae' : s.wetter === 'schnee' ? '#b8c4d6' : M.mischFarbe('#4cb8ff', '#0b1b48', nacht);
        var unten = s.wetter === 'regen' ? '#c9d1dc' : s.wetter === 'schnee' ? '#e8eef5' : M.mischFarbe('#cfefff', '#2c3e7a', nacht);
        g.addColorStop(0, oben); g.addColorStop(1, unten);
        c.fillStyle = g; c.fillRect(-60, -60, W + 120, HOR + 70);
        var gx = -s.gier;
        if (nacht) { M.sterne(c, W, HOR, t, 1); M.mond(c, W * 0.72 + ((gx * 0.3) % 200), Math.max(60, Math.min(120, HOR - 60)), 36); }
        else if (s.wetter === 'sonne') { M.sonne(c, W * 0.2 + ((gx * 0.3) % 400 + 400) % 400 - 100, Math.max(70, Math.min(140, HOR - 70)), 42, t); }
        var wa = s.wetter === 'regen' ? 1 : (s.wetter === 'schnee' ? 0.95 : (nacht ? 0.25 : 0.9)), wf = s.wetter === 'regen' ? '#aab3c0' : '#ffffff';
        for (i = 0; i < 5; i++) {
            var wx = ((i * 380 + gx * 0.6 + t * 6) % (W + 400) + W + 400) % (W + 400) - 200;
            M.wolke(c, wx, Math.max(40, Math.min(70 + (i % 3) * 55, HOR - 50)), 0.55 + (i % 2) * 0.25, wa, wf);
        }
        return gx;
    }
    function bodenStreifen(s, c, farbe, farbeB, breite) {
        var W = s.w, k, d0, d1;
        c.fillStyle = farbe; c.fillRect(-60, HOR + 4, W + 120, 1100 - HOR);
        for (k = Math.floor(s.strecke / breite); k * breite < s.strecke + DFERN; k++) {
            if (k % 2) { continue; }
            d0 = Math.max(DNAH, k * breite - s.strecke); d1 = Math.min(DFERN, k * breite + breite - s.strecke);
            if (d1 > d0) { c.fillStyle = farbeB; c.fillRect(-60, yV(d1), W + 120, yV(d0) - yV(d1) + 1); }
        }
    }
    function strassenPunkte(s, dEnde, n) { var pts = [], i, d; for (i = 0; i <= n; i++) { d = DNAH * Math.pow(dEnde / DNAH, i / n); pts.push({ d: d, y: yV(d) }); } return pts; }
    function band(s, c, pts, x0, x1, farbe) {
        c.beginPath();
        pts.forEach(function (q, i) { var x = xV(s, q.d, x0); if (i === 0) { c.moveTo(x, q.y); } else { c.lineTo(x, q.y); } });
        for (var j = pts.length - 1; j >= 0; j--) { c.lineTo(xV(s, pts[j].d, x1), pts[j].y); }
        c.closePath(); c.fillStyle = farbe; c.fill();
    }
    function striche(s, c, x, lang, luecke, breite, dEnde, farbe) {
        var k, per = lang + luecke;
        for (k = Math.floor((s.strecke + DNAH) / per); k * per < s.strecke + dEnde; k++) {
            var a = Math.max(DNAH, k * per - s.strecke), b = Math.min(dEnde, k * per + lang - s.strecke);
            if (b <= a) { continue; }
            c.beginPath();
            c.moveTo(xV(s, a, x - breite), yV(a)); c.lineTo(xV(s, b, x - breite), yV(b)); c.lineTo(xV(s, b, x + breite), yV(b)); c.lineTo(xV(s, a, x + breite), yV(a));
            c.closePath(); c.fillStyle = farbe; c.fill();
        }
    }
    function landschaftHinten(s, c, farbeHuegel) {
        var gx = himmel(s, c), nacht = nachtWert(s);
        M.huegel(c, -200, s.w + 400, HOR + 4, 90, M.mischFarbe('#9bb7d4', '#1c2a55', nacht), gx * 0.004, 2);
        M.huegel(c, -200, s.w + 400, HOR + 6, 40, M.mischFarbe(s.wetter === 'schnee' ? '#e3ebf2' : (farbeHuegel || '#7fc66b'), '#1d3b2a', nacht), gx * 0.008 + 1, 4);
        return gx;
    }
    function wasserUnterBruecke(s, c) {
        if (!s.bruecke) { return; }
        var W = s.w, t = s.t, d0 = Math.max(DNAH, s.bruecke.a - s.strecke), d1 = Math.min(DFERN, s.bruecke.b - s.strecke), k;
        if (d1 <= d0) { return; }
        c.fillStyle = M.mischFarbe('#3fa7d6', '#173a5e', nachtWert(s)); c.fillRect(-60, yV(d1), W + 120, yV(d0) - yV(d1) + 1);
        c.fillStyle = 'rgba(255,255,255,.35)';
        for (k = 0; k < 14; k++) { var wd = d0 + ((k * 3.1 + s.strecke * 0.3) % (d1 - d0)); c.fillRect((k * 397 + t * 30) % (W + 200) - 100, yV(wd), 300 / wd, Math.max(1.5, 14 / wd)); }
    }
    function objekteUndLicht(s, c, drin) {
        var W = s.w, liste = objektListe(s);
        liste.forEach(function (o) {
            if (o.d < DNAH || o.d > DFERN) { return; }
            if (drin && o.P != null && o.P > s.tunnel.b) { return; }
            if (drin && o.typ !== 'tunnellampe' && o.typ !== 'auto' && o.P != null && o.P < s.tunnel.a) { return; }
            maleObjekt(s, c, o);
        });
        weltFxMale(s, c);
        wetterLuft(s, c, drin);
        var dunkel = drin ? 0.35 : nachtWert(s) * 0.5;
        if (dunkel > 0) { c.fillStyle = 'rgba(8,12,35,' + dunkel + ')'; c.fillRect(-60, -60, W + 120, 1100); }
        if (dunkel > 0 || s.an.licht || s.an.such) { maleLeuchten(s, c, liste, dunkel); }
    }
    function strassenWelt(s, c, art) {
        var drin = s.tunnelDrin, schnee = s.wetter === 'schnee', dEnde = drin ? Math.min(DFERN, s.tunnel.b - s.strecke) : DFERN;
        if (drin) { c.fillStyle = '#23233a'; c.fillRect(-60, -60, s.w + 120, 1100); }
        else {
            landschaftHinten(s, c);
            bodenStreifen(s, c, schnee ? '#eef3f8' : '#6cc551', schnee ? '#dfe7ef' : '#5fb646', 5);
            wasserUnterBruecke(s, c);
        }
        var pts = strassenPunkte(s, dEnde, 40), breit = art === 'autobahn' ? 1.5 : 1;
        var asphalt = schnee ? '#9aa3b2' : (drin ? '#4a4e63' : '#5c6370');
        if (drin) { band(s, c, pts, -breit - 0.5, breit + 0.5, '#3a3d55'); band(s, c, pts, -breit - 0.45, -breit - 0.38, '#f4d35e'); band(s, c, pts, breit + 0.38, breit + 0.45, '#f4d35e'); }
        else if (s.bruecke) {
            var teil = pts.filter(function (q) { var P = s.strecke + q.d; return P >= s.bruecke.a && P <= s.bruecke.b; });
            if (teil.length > 1) { band(s, c, teil, -breit - 0.3, breit + 0.3, '#9aa1ab'); }
        } else if (art === 'stadt') {
            band(s, c, pts, -1.75, -1.0, schnee ? '#e9edf2' : '#c9ced6'); band(s, c, pts, 1.0, 1.75, schnee ? '#e9edf2' : '#c9ced6');
            band(s, c, pts, -1.04, -1.0, '#8d939c'); band(s, c, pts, 1.0, 1.04, '#8d939c');
        } else if (art === 'autobahn') {
            band(s, c, pts, -1.85, -1.5, schnee ? '#d9dee5' : '#8fbf6e'); band(s, c, pts, 1.5, 1.85, schnee ? '#d9dee5' : '#8fbf6e');
        }
        band(s, c, pts, -breit, breit, asphalt);
        band(s, c, pts, -breit + 0.02, -breit + 0.07, '#ffffff'); band(s, c, pts, breit - 0.07, breit - 0.02, '#ffffff');
        if (art === 'autobahn') {
            striche(s, c, -0.5, 1.4, 2.4, 0.035, dEnde, '#ffffff'); striche(s, c, 0.5, 1.4, 2.4, 0.035, dEnde, '#ffffff');
            if (!drin && !s.bruecke) {     // crash barriers
                band(s, c, pts, -1.72, -1.66, '#ced4da'); band(s, c, pts, 1.66, 1.72, '#ced4da');
                band(s, c, pts, -1.66, -1.63, '#868e96'); band(s, c, pts, 1.63, 1.66, '#868e96');
            }
        } else { striche(s, c, 0, 1.4, 1.6, 0.035, dEnde, '#ffffff'); }
        if (drin && s.tunnel) { maleTunnelAusgang(s, c, breit); }
        objekteUndLicht(s, c, drin);
    }
    function maleTunnelAusgang(s, c, breit) {
        var de = s.tunnel.b - s.strecke;
        if (de > DFERN || de < DNAH) { return; }
        var U = F / de, x = xV(s, de, 0), y = yV(de), w = (breit + 0.6) * U, h = 1.25 * U;
        var g = c.createRadialGradient(x, y - h * 0.4, 5, x, y - h * 0.4, w);
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#fff3c4');
        c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h * 0.55); c.quadraticCurveTo(x - w / 2, y - h, x, y - h); c.quadraticCurveTo(x + w / 2, y - h, x + w / 2, y - h * 0.55); c.lineTo(x + w / 2, y); c.closePath();
        c.fillStyle = g; c.fill();
        c.beginPath(); c.moveTo(xV(s, de, -breit), y); c.lineTo(xV(s, de * 1.4, -breit), yV(de * 1.4)); c.lineTo(xV(s, de * 1.4, breit), yV(de * 1.4)); c.lineTo(xV(s, de, breit), y); c.closePath();
        c.fillStyle = '#8d93a3'; c.fill();
    }
    var WELTBILD = {
        land: function (s, c) { strassenWelt(s, c, 'land'); },
        stadt: function (s, c) { strassenWelt(s, c, 'stadt'); },
        autobahn: function (s, c) { strassenWelt(s, c, 'autobahn'); },
        feld: function (s, c) {
            var schnee = s.wetter === 'schnee', pts = strassenPunkte(s, DFERN, 34), i, k;
            landschaftHinten(s, c, '#a7c957');
            c.fillStyle = schnee ? '#eef3f8' : '#e9c46a'; c.fillRect(-60, HOR + 4, s.w / 2 + 60, 1100);
            c.fillStyle = schnee ? '#e4eaf1' : '#90be6d'; c.fillRect(s.w / 2, HOR + 4, s.w / 2 + 60, 1100);
            // crop rows running towards the horizon, both sides
            for (k = 1; k < 22; k++) {
                [-1, 1].forEach(function (sd) {
                    var x = sd * (0.75 + k * 0.42);
                    c.beginPath();
                    pts.forEach(function (q, j) { var px = xV(s, q.d, x); if (j === 0) { c.moveTo(px, q.y); } else { c.lineTo(px, q.y); } });
                    c.lineWidth = 3; c.strokeStyle = schnee ? 'rgba(160,170,190,.35)' : (sd < 0 ? 'rgba(170,120,40,.45)' : 'rgba(60,110,40,.45)'); c.stroke();
                });
            }
            // farm track: two dirt ruts with grass in the middle
            band(s, c, pts, -0.62, 0.62, schnee ? '#d8d2ca' : '#b08968');
            band(s, c, pts, -0.14, 0.14, schnee ? '#eef3f8' : '#7fb069');
            for (i = 0; i < 2; i++) { striche(s, c, i ? 0.36 : -0.36, 0.3, 0.9, 0.06, DFERN, 'rgba(90,60,30,.35)'); }
            objekteUndLicht(s, c, false);
        },
        schiene: function (s, c) {
            var drin = s.tunnelDrin, schnee = s.wetter === 'schnee', dEnde = drin ? Math.min(DFERN, s.tunnel.b - s.strecke) : DFERN;
            if (drin) { c.fillStyle = '#23233a'; c.fillRect(-60, -60, s.w + 120, 1100); }
            else { landschaftHinten(s, c); bodenStreifen(s, c, schnee ? '#eef3f8' : '#6cc551', schnee ? '#dfe7ef' : '#5fb646', 5); wasserUnterBruecke(s, c); }
            if (s.zone === 'hafen' && !drin) {     // harbour water on the left
                var wp = strassenPunkte(s, DFERN, 30);
                band(s, c, wp, -40, -1.9, '#3fa7d6');
                striche(s, c, -2.6, 0.8, 2.2, 0.25, DFERN, 'rgba(255,255,255,.35)'); striche(s, c, -4.2, 0.8, 2.8, 0.3, DFERN, 'rgba(255,255,255,.3)');
            }
            if (drin) { band(s, c, strassenPunkte(s, dEnde, 40), -1.3, 1.3, '#3a3d55'); }
            // a switch ahead: our track ends there and two branches fan out; the chosen one is drawn on top
            var weiche = null;
            s.obj.forEach(function (o) { if (o.typ === 'weiche' && o.phase === 'kommt' && o.d > DNAH && o.d < dEnde) { weiche = o; } });
            if (weiche) {
                var gew = weiche.wahl === 'L' ? -1 : (weiche.wahl === 'R' ? 1 : 0);
                [-1, 1].sort(function (a, b) { return (a === gew) - (b === gew); }).forEach(function (sg) {
                    gleis(s, c, weiche.d, dEnde, function (P) { return sg * Math.min(8, 0.035 * (P - weiche.P) * (P - weiche.P)); }, schnee, gew !== 0 && sg !== gew);
                });
            }
            // after the switch the other branch curves away beside us
            var wn = s.weicheNach;
            if (wn && s.strecke < wn.P + 50) {
                var sgA = wn.wahl === 'L' ? 1 : -1;
                gleis(s, c, Math.max(DNAH, wn.P - s.strecke), Math.min(dEnde, wn.P + 50 - s.strecke), function (P) { return sgA * Math.min(12, 0.04 * (P - wn.P) * (P - wn.P)); }, schnee, true);
            }
            gleis(s, c, DNAH, weiche ? weiche.d : dEnde, null, schnee, false);
            if (drin && s.tunnel) { maleTunnelAusgang(s, c, 0.9); }
            objekteUndLicht(s, c, drin);
        },
        baustelle: function (s, c) {
            var W = s.w, t = s.t, k, schnee = s.wetter === 'schnee';
            var gx = himmel(s, c);
            M.huegel(c, -200, W + 400, HOR + 4, 70, M.mischFarbe('#a9b8c9', '#1c2a55', nachtWert(s)), gx * 0.004, 2);
            var kx = ((W * 0.78 + gx * 0.15) % (W + 400) + W + 400) % (W + 400) - 200;
            turmkran(c, kx, HOR + 6, 0.9, t);
            bodenStreifen(s, c, schnee ? '#e8e2da' : '#c49a6c', schnee ? '#ddd5cb' : '#b5895c', 4);
            var pts = strassenPunkte(s, DFERN, 30);
            [-0.55, 0.55].forEach(function (mx) {
                band(s, c, pts, mx - 0.22, mx + 0.22, 'rgba(90,60,30,.25)');
                striche(s, c, mx, 0.25, 0.35, 0.2, 30, 'rgba(90,60,30,.28)');
            });
            objekteUndLicht(s, c, false);
        },
        luft: function (s, c) {
            var W = s.w, t = s.t, schnee = s.wetter === 'schnee', nacht = nachtWert(s);
            himmel(s, c);
            M.huegel(c, -200, W + 400, HOR + 4, 50, M.mischFarbe('#9bb7d4', '#1c2a55', nacht), -s.gier * 0.004, 2);
            c.fillStyle = schnee ? '#eef3f8' : '#7fb069'; c.fillRect(-60, HOR + 2, W + 120, 1100);
            // patchwork of fields
            var farben = schnee ? ['#eef3f8', '#e3e9f0', '#f6f8fb', '#dde4ec'] : ['#7fb069', '#a7c957', '#e9c46a', '#90be6d', '#c9a227', '#6a994e', '#b5895c'];
            var zl = 3, sw = 2.6, z0 = Math.floor(s.strecke / zl), zi, sj;
            for (zi = z0 + Math.ceil(DFERN / zl); zi >= z0; zi--) {
                var a = Math.max(DNAH, zi * zl - s.strecke), b = Math.min(DFERN, zi * zl + zl - s.strecke);
                if (b <= a) { continue; }
                for (sj = Math.floor((s.camX - 14) / sw); sj < Math.ceil((s.camX + 14) / sw); sj++) {
                    var h = Math.abs((zi * 73856093) ^ (sj * 19349663)) % farben.length;
                    c.beginPath();
                    c.moveTo(xV(s, a, sj * sw), yV(a)); c.lineTo(xV(s, b, sj * sw), yV(b)); c.lineTo(xV(s, b, sj * sw + sw), yV(b)); c.lineTo(xV(s, a, sj * sw + sw), yV(a));
                    c.closePath(); c.fillStyle = farben[h]; c.fill();
                }
            }
            // a river and a road winding through
            var pts = strassenPunkte(s, DFERN, 40);
            [['#4cc9f0', 0.45, 0.05], ['#8d939c', 0.3, 0.031]].forEach(function (f, j) {
                c.beginPath();
                pts.forEach(function (q, i) { var P = s.strecke + q.d, x = (j ? -4 : 3) + Math.sin(P * f[2]) * 4; c[i ? 'lineTo' : 'moveTo'](xV(s, q.d, x - f[1]), q.y); });
                for (var i2 = pts.length - 1; i2 >= 0; i2--) { var q2 = pts[i2], P2 = s.strecke + q2.d, x2 = (j ? -4 : 3) + Math.sin(P2 * f[2]) * 4; c.lineTo(xV(s, q2.d, x2 + f[1]), q2.y); }
                c.closePath(); c.fillStyle = nacht ? M.ton(f[0], -0.5) : f[0]; c.fill();
            });
            luftVerkehr(s, c);
            objekteUndLicht(s, c, false);
            // clouds drifting past, birds
            (s.luftWolken || []).forEach(function (w) { M.wolke(c, w.x, w.y, w.s, 0.75); });
            if (s.voegel) { s.voegel.forEach(function (v, i) { M.vogel(c, v.x + i * 40, v.y + (i % 2) * 24, 0.9, { fliegt: true, t: t + i, blick: v.r }); }); }
            // rotor shadow sweeps over the view
            c.save(); c.translate(W / 2, -260); c.rotate(t * 4.4);
            c.fillStyle = 'rgba(0,0,0,.08)';
            c.fillRect(-1400, -40, 2800, 80); c.rotate(Math.PI / 2); c.fillRect(-1400, -40, 2800, 80);
            c.restore();
        }
    };
    // one piece of track from depth d0 to d1; off(P) shifts it sideways (switch branches); blass = the branch not taken
    function gleis(s, c, d0, d1, off, schnee, blass) {
        if (d1 <= d0) { return; }
        var n = 34, pts = [], i, d;
        for (i = 0; i <= n; i++) { d = d0 * Math.pow(d1 / d0, i / n); pts.push({ d: d, y: yV(d), o: off ? off(s.strecke + d) : 0 }); }
        function bandO(x0, x1, farbe) {
            c.beginPath();
            pts.forEach(function (q, j) { var x = xV(s, q.d, x0 + q.o); if (j === 0) { c.moveTo(x, q.y); } else { c.lineTo(x, q.y); } });
            for (var j2 = pts.length - 1; j2 >= 0; j2--) { c.lineTo(xV(s, pts[j2].d, x1 + pts[j2].o), pts[j2].y); }
            c.closePath(); c.fillStyle = farbe; c.fill();
        }
        if (blass) { c.save(); c.globalAlpha = 0.75; }
        bandO(-0.78, 0.78, schnee ? '#c8c4c0' : '#9c8f80');
        // sleepers move towards us: that is the speed
        var k;
        for (k = Math.floor((s.strecke + d0) / 0.55); k * 0.55 < s.strecke + Math.min(d1, 40); k++) {
            var a = k * 0.55 - s.strecke, b = a + 0.2;
            if (a < d0) { continue; }
            var oa = off ? off(s.strecke + a) : 0, ob = off ? off(s.strecke + b) : 0;
            c.beginPath(); c.moveTo(xV(s, a, -0.62 + oa), yV(a)); c.lineTo(xV(s, b, -0.62 + ob), yV(b)); c.lineTo(xV(s, b, 0.62 + ob), yV(b)); c.lineTo(xV(s, a, 0.62 + oa), yV(a));
            c.closePath(); c.fillStyle = '#6d4c41'; c.fill();
        }
        bandO(-0.4, -0.34, '#e9ecef'); bandO(0.34, 0.4, '#e9ecef');
        bandO(-0.34, -0.32, '#6c757d'); bandO(0.32, 0.34, '#6c757d');
        if (blass) { c.restore(); }
    }
    // aerial view: little cars on the winding road and a boat on the river, seen from above
    function strasseLuft(P) { return -4 + Math.sin(P * 0.031) * 4; }
    function flussLuft(P) { return 3 + Math.sin(P * 0.05) * 4; }
    function luftVerkehr(s, c) {
        (s.luftAutos || []).forEach(function (a) {
            var d = a.P - s.strecke; if (d < DNAH || d > DFERN) { return; }
            var x = a.boot ? flussLuft(a.P) : strasseLuft(a.P) + a.spur, U = F / d, k = H0 / (d * F);
            var neig = (a.boot ? 0.2 * Math.cos(a.P * 0.05) : 0.124 * Math.cos(a.P * 0.031));
            c.save(); c.translate(xV(s, d, x), yV(d)); c.scale(U / 100, U / 100 * k); c.rotate(Math.atan2(-100, neig * 100) + Math.PI / 2); c.scale(a.boot ? 0.9 : 0.55, a.boot ? 0.9 : 0.55);
            if (a.boot) {
                c.beginPath(); c.moveTo(0, -60); c.quadraticCurveTo(28, -20, 22, 40); c.lineTo(-22, 40); c.quadraticCurveTo(-28, -20, 0, -60); c.closePath(); M.fuell(c, '#ffffff', 4);
                M.box(c, -12, -10, 24, 30, 4, '#e63946', 3);
                c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 4; c.beginPath(); c.moveTo(-26, 50); c.lineTo(-40, 90); c.moveTo(26, 50); c.lineTo(40, 90); c.stroke();
            } else {
                c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-12, -26, 34, 64);
                M.box(c, -18, -34, 36, 68, 10, a.farbe, 4);
                M.box(c, -13, -22, 26, 14, 4, '#bde0fe', 0); M.box(c, -13, 12, 26, 10, 4, '#bde0fe', 0);
                if (nachtWert(s)) { M.kreis(c, -10, a.dir > 0 ? -36 : 36, 5, '#fff3b0', 0); M.kreis(c, 10, a.dir > 0 ? -36 : 36, 5, '#fff3b0', 0); }
            }
            c.restore();
        });
    }
    function turmkran(c, x, y, sk, t) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        c.strokeStyle = '#e9a400'; c.lineWidth = 5;
        c.strokeRect(-10, -240, 20, 240);
        for (var i = -240; i < 0; i += 20) { c.beginPath(); c.moveTo(-10, i); c.lineTo(10, i + 20); c.stroke(); }
        c.fillStyle = '#ffc300'; c.fillRect(-180, -262, 320, 14);
        c.fillStyle = '#6c757d'; c.fillRect(100, -258, 40, 26);
        c.fillStyle = '#ffc300'; c.fillRect(-16, -278, 32, 18);
        var hx = -120 + Math.sin(t * 0.3) * 40;
        c.strokeStyle = '#343a40'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, -248); c.lineTo(hx, -150); c.stroke();
        c.fillStyle = '#e63946'; c.fillRect(hx - 30, -150, 60, 12);
        c.restore();
    }
    function objektListe(s) {
        var liste = s.obj.slice();
        s.autos.forEach(function (a) { liste.push({ typ: 'auto', d: a.d, x: a.spur, a: a }); });
        liste.sort(function (a, b) { return b.d - a.d; });
        return liste;
    }
    function wetterLuft(s, c, drin) {
        var W = s.w;
        if (s.wetter === 'regen' && !drin) {
            c.strokeStyle = 'rgba(220,235,255,.65)'; c.lineWidth = 2; c.beginPath();
            s.flocken.forEach(function (f) { c.moveTo(f.x, f.y); c.lineTo(f.x - 4 - (f.x - W / 2) * 0.02, f.y - 26 * f.z); });
            c.stroke();
        } else if (s.wetter === 'schnee' && !drin) {
            c.fillStyle = '#fff';
            s.flocken.forEach(function (f) { c.beginPath(); c.arc(f.x, f.y, 3 + f.z * 4, 0, TAU); c.fill(); });
        }
    }

    // ---------- things outside ----------
    function maleObjekt(s, c, o) {
        var U = F / o.d, x = xV(s, o.d, o.quer != null ? o.quer : o.x), y = yV(o.d);
        if (x < -U * 5 || x > s.w + U * 5) { return; }
        if (FZG[s.fz].welt === 'luft') {
            // seen from above: local x = lateral, local y = depth (negative = further away), squashed by the ground perspective
            var k = H0 / (o.d * F);
            c.save(); c.translate(x, y); c.scale(U / 100, U / 100 * k);
            try { (OBEN[o.typ] || OBEN.leer)(c, o, s); } catch (e1) { AF.fehl(e1, 'cockpit.oben.' + o.typ); }
            c.restore();
            return;
        }
        // roadside things fade out just before they pass, so nothing balloons over the screen
        var alpha = 1;
        if (DEKO[o.typ] && U > 480) { alpha = AF.klemm((900 - U) / 420, 0, 1); if (alpha <= 0) { return; } }
        c.save(); c.translate(x, y); c.scale(U / 100, U / 100);
        if (alpha < 1) { c.globalAlpha = alpha; }
        try { (ZEICHNE[o.typ] || ZEICHNE.leer)(c, o, s, U); } catch (e) { AF.fehl(e, 'cockpit.' + o.typ); }
        c.restore();
    }
    var DEKO = { pfosten: 1, schild: 1, laterne: 1, mast: 1, gelaender: 1, weidezaun: 1, baum: 1, tanne: 1, busch: 1, haus: 1, abSchild: 1, laermschutz: 1,
        windrad: 1, kuhDeko: 1, heuDeko: 1, huhnDeko: 1, scheune: 1, blumen: 1, kegel: 1, steine: 1, container: 1, bauschild: 1, zaun: 1, haufenDeko: 1, boot: 1,
        schiff: 1, containerStapel: 1, hafenkran: 1, berg: 1 };
    // aerial view: everything drawn from above (100 = one half road width, y negative = further away)
    function schattenOben(c, w, h) { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(16, 16, w, h, 0, 0, TAU); c.fill(); }
    var OBEN = {
        leer: function () { },
        haus: function (c, o) {
            c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(-80, -50, 180, 120);
            var dach = o.dach || '#c0392b';
            M.box(c, -92, -62, 184, 124, 6, M.ton(dach, -0.12), 5);
            c.fillStyle = M.ton(dach, 0.15); c.fillRect(-89, 0, 178, 59);
            c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3;
            for (var x = -70; x < 92; x += 24) { c.beginPath(); c.moveTo(x, -58); c.lineTo(x, 58); c.stroke(); }
            M.linie(c, -90, 0, 90, 0, M.ton(dach, -0.45), 7);
            M.box(c, 40, -46, 22, 22, 3, '#8d5524', 3);
        },
        baum: function (c, o) {
            schattenOben(c, 64, 64);
            M.kreis(c, 0, 0, 66, o.art === 2 ? '#43aa5b' : '#4caf50', 5);
            M.kreis(c, -16, -18, 30, 'rgba(255,255,255,.18)', 0);
            if (o.art === 2) { [[-30, 10], [20, -26], [24, 24], [-6, -40]].forEach(function (q) { M.kreis(c, q[0], q[1], 9, '#e63946', 0); }); }
        },
        tanne: function (c) {
            schattenOben(c, 52, 52);
            M.stern(c, 0, 0, 60, '#2d8a4e', 5, 8, 0.65, 0);
            M.kreis(c, 0, 0, 22, '#38a35c', 0);
        },
        kuhDeko: function (c, o) {
            schattenOben(c, 46, 30);
            M.ellipse(c, 0, 0, 50, 30, o.farbe || '#ffffff', 4);
            M.ellipse(c, -14, -6, 14, 10, '#2b2d42', 0); M.ellipse(c, 18, 8, 10, 8, '#2b2d42', 0);
            M.kreis(c, 58, 0, 18, o.farbe || '#ffffff', 4); M.ellipse(c, 74, 0, 8, 10, '#f4acb7', 0);
        },
        landeplatz: function (c, o, s) {
            // hospital seen from above: flat roof with the helipad and its H
            c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-170, -150, 380, 330);
            M.box(c, -190, -170, 380, 340, 10, '#ced4da', 6);
            M.box(c, -175, -155, 350, 310, 6, '#adb5bd', 0);
            [[-150, -130], [120, -130], [-150, 110], [120, 110]].forEach(function (q) { M.box(c, q[0], q[1], 30, 24, 3, '#868e96', 3); });
            M.kreis(c, 0, 0, 120, '#495057', 5);
            c.beginPath(); c.arc(0, 0, 100, 0, TAU); c.lineWidth = 10; c.strokeStyle = nachtWert(s) && Math.sin(s.t * 6) > 0 ? '#ffd23f' : '#ffffff'; c.stroke();
            c.fillStyle = '#ffffff'; c.fillRect(-50, -60, 22, 120); c.fillRect(28, -60, 22, 120); c.fillRect(-50, -11, 100, 22);
            if (o.phase === 'gelandet' || o.phase === 'fertig') { M.kreis(c, 150, 150, 16, M.F.haut, 3); M.box(c, 136, 166, 28, 30, 8, '#e63946', 3); }
        },
        wanderer: function (c, o, s) {
            if (nachtWert(s)) { c.fillStyle = 'rgba(255,250,200,.35)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(160, -80); c.lineTo(160, 80); c.closePath(); c.fill(); }
            schattenOben(c, 26, 26);
            M.ellipse(c, 0, 10, 22, 30, '#2a9d8f', 4);
            M.kreis(c, 0, -12, 16, '#8d5524', 4);
            var w = Math.sin(s.t * 9) * 0.6;
            c.save(); c.translate(18, 0); c.rotate(-1.2 + w); M.box(c, -5, -40, 10, 40, 5, '#2a9d8f', 3); c.restore();
        }
    };
    // a line across the road at the object's depth (stop lines, rails, zebra) in unit space of the object
    function quer(c, s, o, x0, x1, dd, dicke, farbe) {
        var U = F / o.d, d2 = o.d + dd;
        if (d2 < DNAH) { return; }
        c.save(); c.scale(100 / U, 100 / U);
        var bx = xV(s, o.d, o.quer != null ? o.quer : o.x), y2 = yV(d2) - yV(o.d);
        c.fillStyle = farbe; c.fillRect(xV(s, d2, x0) - bx, y2 - Math.max(2, dicke / d2), xV(s, d2, x1) - xV(s, d2, x0), Math.max(3, dicke * 1.8 / d2));
        c.restore();
    }
    function kuh(c, x, y, sk, farbe, blick, t) {
        c.save(); c.translate(x, y); c.scale(sk * (blick === -1 ? -1 : 1), sk);
        var b = Math.sin((t || 0) * 6) * 6, f = farbe || '#ffffff';
        [-46, -26, 26, 46].forEach(function (lx, i) { M.box(c, lx - 6 + (i % 2 ? b : -b) * 0.4, -54, 12, 54, 5, f, 4); });
        M.ellipse(c, 0, -76, 70, 38, f, 5);
        M.ellipse(c, -20, -86, 18, 12, '#2b2d42', 0); M.ellipse(c, 24, -70, 14, 10, '#2b2d42', 0);
        M.ellipse(c, 0, -46, 16, 10, '#f4acb7', 3);
        M.ellipse(c, 74, -96, 28, 24, f, 5);
        M.ellipse(c, 92, -88, 16, 12, '#f4acb7', 3);
        M.kreis(c, 70, -104, 4, M.LINIE, 0);
        M.poly(c, [60, -118, 54, -134, 66, -122], '#e9ecef', 3);
        M.linie(c, -68, -86, -80, -50, M.LINIE, 4);
        c.restore();
    }
    function huhn(c, x, y, sk, t, blick) {
        c.save(); c.translate(x, y); c.scale(sk * (blick === -1 ? -1 : 1), sk);
        var b = Math.abs(Math.sin((t || 0) * 12)) * 4;
        M.linie(c, -6, -14, -8, 0, '#f77f00', 4); M.linie(c, 6, -14, 8, 0, '#f77f00', 4);
        M.ellipse(c, 0, -26 - b, 22, 16, '#ffffff', 4);
        M.kreis(c, 16, -44 - b, 11, '#ffffff', 4);
        M.poly(c, [26, -46 - b, 36, -42 - b, 26, -38 - b], '#f77f00', 0);
        M.poly(c, [12, -54 - b, 16, -62 - b, 20, -54 - b], '#e63946', 0);
        M.kreis(c, 18, -46 - b, 2.5, M.LINIE, 0);
        c.restore();
    }
    function heuballen(c, x, y, sk) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        M.ellipse(c, 0, -46, 62, 46, '#e9c46a', 5);
        c.strokeStyle = '#c9a227'; c.lineWidth = 4;
        for (var i = 12; i < 46; i += 12) { c.beginPath(); c.ellipse(0, -46, i * 1.3, i, 0, 0, TAU); c.stroke(); }
        c.restore();
    }
    function gabelstapler(c, x, y, sk, kiste, richtung) {
        c.save(); c.translate(x, y); c.scale(sk * (richtung || 1), sk);
        M.box(c, -60, -70, 90, 56, 10, '#ffc300', 5);
        M.box(c, -40, -130, 54, 64, 8, 'rgba(189,224,254,.7)', 5);
        M.kopf(c, -14, -100, 16, 'bau');
        M.box(c, 34, -140, 10, 130, 3, '#495057', 3);
        M.box(c, 40, -24, 50, 8, 2, '#495057', 0);
        if (kiste) { M.box(c, 40, -72, 54, 48, 4, '#c68642', 4); M.linie(c, 40, -48, 94, -48, '#8d5524', 3); }
        M.kreis(c, -40, -10, 14, M.LINIE, 0); M.kreis(c, 14, -10, 12, M.LINIE, 0);
        c.restore();
    }
    var ZEICHNE = {
        leer: function () { },
        pfosten: function (c) { c.fillStyle = '#ffffff'; c.fillRect(-4, -42, 8, 42); c.fillStyle = '#2b2d42'; c.fillRect(-4, -34, 8, 8); c.fillStyle = '#ff9f1c'; c.fillRect(-3, -32, 6, 4); },
        baum: function (c, o) { M.baum(c, 0, 0, o.klein ? 0.55 : 0.72, o.art || 0); },
        tanne: function (c) { M.baum(c, 0, 0, 0.75, 1); },
        busch: function (c) { M.busch(c, 0, 0, 0.9); },
        blumen: function (c) { M.blume(c, -20, 0, 1.2, '#f15bb5'); M.blume(c, 0, 0, 1.4, '#ffd23f'); M.blume(c, 20, 0, 1.1, '#4cc9f0'); M.blume(c, 38, 0, 1.3, '#e63946'); },
        haus: function (c, o, s) {
            var licht = nachtWert(s) || (s.tunnelDrin ? 1 : 0), st = o.stock || 0;
            M.haus(c, -120, 0, 240, st ? 110 * st : 180, { farbe: o.farbe, dach: o.dach, licht: licht, stock: st || undefined });
            if (o.laden) { M.box(c, -110, -92, 220, 22, 4, '#ffffff', 4); c.fillStyle = o.dach; for (var i = 0; i < 6; i++) { c.fillRect(-110 + i * 37, -92, 18, 22); } }
        },
        laterne: function (c, o) {
            var r = o.x > 0 ? -1 : 1;
            M.box(c, -5, -270, 10, 270, 4, '#6c757d', 4);
            c.beginPath(); c.moveTo(0, -262); c.quadraticCurveTo(0, -290, r * 40, -286); c.lineWidth = 8; c.strokeStyle = '#6c757d'; c.stroke();
            M.box(c, r * 40 - 18, -292, 36, 14, 6, '#495057', 3);
            M.ellipse(c, r * 40, -276, 14, 5, '#fff3b0', 0);
        },
        schild: function (c, o) {
            M.box(c, -4, -90, 8, 90, 3, '#adb5bd', 3);
            c.translate(0, 46);
            if (o.art === 'pfeil') {
                M.kreis(c, 0, -150, 30, '#1d4ed8', 4);
                c.beginPath(); c.moveTo(-14, -142); c.lineTo(0, -166); c.lineTo(14, -142); c.moveTo(0, -164); c.lineTo(0, -134); c.lineWidth = 7; c.strokeStyle = '#fff'; c.stroke();
            } else {
                M.poly(c, [0, -196, 36, -132, -36, -132], '#ffffff', 5);
                c.beginPath(); c.moveTo(0, -186); c.lineTo(28, -137); c.lineTo(-28, -137); c.closePath(); c.lineWidth = 7; c.strokeStyle = '#e63946'; c.stroke();
                if (o.art === 'ente') { M.ente(c, -2, -142, 0.42, { farbe: '#2b2d42' }); }
                else if (o.art === 'reh') { reh(c, 0, -142, 0.3, 0, '#2b2d42'); }
                else { M.box(c, -18, -166, 36, 18, 3, '#2b2d42', 0); M.kreis(c, -10, -146, 4, '#2b2d42', 0); M.kreis(c, 10, -146, 4, '#2b2d42', 0); }
            }
        },
        enten: function (c, o, s) {
            var b = o.richtung < 0 ? -1 : 1, lauf = o.phase === 'laufen';
            M.ente(c, 0, 0, 1.15, { blick: b, geht: lauf, t: s.t });
            for (var i = 1; i <= 3; i++) { M.ente(c, -b * (20 + i * 56), 0, 0.72, { blick: b, geht: lauf, t: s.t + i * 0.3, farbe: '#ffe066' }); }
        },
        reh: function (c, o, s) { reh(c, 0, 0, 1, o.phase === 'laufen' ? s.t : 0, null, o.richtung); },
        kuehe: function (c, o, s) { var lauf = o.phase === 'laufen' ? s.t : 0; kuh(c, 0, 0, 0.9, '#ffffff', -1, lauf); kuh(c, 150, 10, 0.8, '#a0673a', -1, lauf + 0.5); },
        huehner: function (c, o, s) { for (var i = 0; i < 4; i++) { huhn(c, -i * 40 + Math.sin(s.t * 5 + i) * 6, i * 6, 1.1, o.phase === 'laufen' ? s.t + i : 0, 1); } },
        zebra: function (c, o, s) {
            var U = F / o.d, d2 = o.d + 1.3, i;
            c.save(); c.scale(100 / U, 100 / U);
            var bx = xV(s, o.d, 0);
            for (i = -5; i < 5; i++) {
                var xa = i * 0.2 + 0.03, xb = xa + 0.12;
                c.beginPath();
                c.moveTo(xV(s, o.d, xa) - bx, 0); c.lineTo(xV(s, d2, xa) - bx, yV(d2) - yV(o.d)); c.lineTo(xV(s, d2, xb) - bx, yV(d2) - yV(o.d)); c.lineTo(xV(s, o.d, xb) - bx, 0);
                c.closePath(); c.fillStyle = '#ffffff'; c.fill();
            }
            c.restore();
            o.leute.forEach(function (p, j) {
                var lauf = o.phase === 'laufen' && p.quer > -1.75 && p.quer < 1.75;
                M.person(c, p.quer * 100, -10, 0.85, p.art, { geht: lauf, t: s.t + j, blick: -1, winken: o.phase === 'fertig' ? 1 : 0 });
            });
        },
        ampel: function (c, o, s) {
            quer(c, s, o, -0.02, weltVon(s).spuren[weltVon(s).spuren.length - 1] + 0.45, -0.7, 14, '#fff');
            M.box(c, -7, -140, 14, 140, 4, '#6c757d', 4);
            M.box(c, -34, -256, 68, 128, 16, '#2b2d42', 5);
            [['rot', '#ff3b30', -230], ['gelb', '#ffcc00', -192], ['gruen', '#34c759', -154]].forEach(function (l) {
                var an = o.zustand === l[0] || (o.zustand === 'rotgelb' && (l[0] === 'rot' || l[0] === 'gelb'));
                if (an) { M.kreis(c, 0, l[2], 30, M.rgba(l[1], 0.35), 0); }
                M.kreis(c, 0, l[2], 16, an ? l[1] : '#4a4e69', 0);
            });
        },
        signal: function (c, o) {
            M.box(c, -6, -220, 12, 220, 3, '#6c757d', 4);
            M.box(c, -30, -300, 60, 92, 14, '#2b2d42', 5);
            var rot = o.zustand === 'rot';
            if (rot) { M.kreis(c, 0, -276, 28, 'rgba(255,59,48,.35)', 0); } else { M.kreis(c, 0, -234, 28, 'rgba(52,199,89,.35)', 0); }
            M.kreis(c, 0, -276, 15, rot ? '#ff3b30' : '#4a4e69', 0);
            M.kreis(c, 0, -234, 15, rot ? '#4a4e69' : '#34c759', 0);
            M.box(c, -26, -200, 52, 30, 4, '#ffffff', 3); M.poly(c, [-18, -186, 18, -186, 0, -176], '#ffd23f', 0);
        },
        bahn: function (c, o, s) { maleBahn(c, o, s); },
        portal: function (c) {
            c.beginPath(); c.moveTo(-900, 0); c.quadraticCurveTo(-700, -260, -380, -330); c.quadraticCurveTo(0, -420, 380, -320); c.quadraticCurveTo(720, -250, 900, 0); c.closePath();
            M.fuell(c, '#6a994e', 8);
            M.kreis(c, -320, -230, 40, '#7fb069', 0); M.kreis(c, 260, -250, 50, '#7fb069', 0);
            c.beginPath(); c.moveTo(-200, 0); c.lineTo(-200, -80); c.quadraticCurveTo(-200, -170, 0, -170); c.quadraticCurveTo(200, -170, 200, -80); c.lineTo(200, 0); c.closePath();
            M.fuell(c, '#8d99ae', 8);
            c.beginPath(); c.moveTo(-168, 0); c.lineTo(-168, -74); c.quadraticCurveTo(-168, -142, 0, -142); c.quadraticCurveTo(168, -142, 168, -74); c.lineTo(168, 0); c.closePath();
            c.fillStyle = '#1b1b2f'; c.fill();
        },
        tunnellampe: function (c) { M.ellipse(c, 0, -125, 16, 6, '#ffd166', 0); },
        brueckenkopf: function (c) { M.box(c, -150, -10, 20, 50, 4, '#adb5bd', 4); M.box(c, 130, -10, 20, 50, 4, '#adb5bd', 4); },
        gelaender: function (c, o, s) {
            M.box(c, -4, -60, 8, 60, 3, '#e9ecef', 3);
            var d2 = o.d + 2;
            if (d2 < DFERN) {
                var U = F / o.d, dx = (xV(s, d2, o.x) - xV(s, o.d, o.x)) * 100 / U, dy = (yV(d2) - yV(o.d)) * 100 / U, k = o.d / d2;
                c.beginPath(); c.moveTo(0, -56); c.lineTo(dx, dy - 56 * k); c.moveTo(0, -30); c.lineTo(dx, dy - 30 * k);
                c.lineWidth = 6; c.strokeStyle = '#e63946'; c.stroke();
            }
        },
        mast: function (c, o, s) {
            M.box(c, -5, -300, 10, 300, 3, '#8d5524', 3);
            M.box(c, -50, -290, 100, 8, 2, '#8d5524', 2);
            var d2 = o.d + 6;
            if (d2 < DFERN) {
                var U = F / o.d, dx = (xV(s, d2, o.x) - xV(s, o.d, o.x)) * 100 / U, dy = (yV(d2) - yV(o.d)) * 100 / U, k = o.d / d2;
                c.beginPath(); c.moveTo(-44, -288); c.quadraticCurveTo(dx / 2 - 44, dy / 2 - 230, dx - 44 * k, dy - 288 * k);
                c.moveTo(44, -288); c.quadraticCurveTo(dx / 2 + 44, dy / 2 - 230, dx + 44 * k, dy - 288 * k);
                c.lineWidth = 2; c.strokeStyle = '#343a40'; c.stroke();
            }
        },
        boot: function (c, o, s) {
            c.translate(0, Math.sin(s.t * 2 + o.P) * 4);
            M.poly(c, [-70, -20, 70, -20, 50, 4, -50, 4], '#e63946', 5);
            M.box(c, -3, -140, 6, 120, 2, '#8d5524', 3);
            M.poly(c, [6, -134, 60, -32, 6, -32], '#ffffff', 4);
            M.poly(c, [-6, -110, -46, -32, -6, -32], '#ffd23f', 4);
        },
        tankstelle: function (c) {
            M.box(c, 60, -170, 260, 170, 8, '#f1f3f5');
            M.box(c, 90, -130, 80, 60, 6, '#bde0fe', 4); M.box(c, 200, -110, 60, 110, 6, '#bde0fe', 4);
            M.box(c, -260, -250, 340, 36, 8, '#2a9d8f');
            M.box(c, -230, -214, 16, 214, 4, '#dee2e6', 4); M.box(c, 50, -214, 16, 214, 4, '#dee2e6', 4);
            M.box(c, -130, -110, 60, 110, 10, '#e63946');
            M.box(c, -118, -96, 36, 26, 4, '#bde0fe', 3);
            M.kreis(c, -10, -290, 34, '#ffd23f', 5);
        },
        laermschutz: function (c) {
            M.box(c, -100, -105, 200, 105, 6, '#6a994e');
            c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 5;
            for (var x = -80; x < 100; x += 40) { c.beginPath(); c.moveTo(x, -99); c.lineTo(x, -6); c.stroke(); }
        },
        windrad: function (c, o, s) {
            M.poly(c, [-10, 0, -4, -420, 4, -420, 10, 0], '#f1f3f5', 4);
            M.box(c, -16, -432, 40, 20, 8, '#e9ecef', 3);
            c.save(); c.translate(0, -422); c.rotate(s.t * 1.2 + o.P);
            for (var i = 0; i < 3; i++) { c.rotate(TAU / 3); M.poly(c, [-6, 0, 0, -220, 10, -200, 6, 0], '#ffffff', 3); }
            c.restore();
            M.kreis(c, 0, -422, 9, '#adb5bd', 3);
        },
        abSchild: function (c, o) {
            M.box(c, -100, -170, 10, 170, 3, '#adb5bd', 3); M.box(c, 90, -170, 10, 170, 3, '#adb5bd', 3);
            M.box(c, -130, -300, 260, 140, 12, '#1d4ed8', 6);
            M.rr(c, -120, -290, 240, 120, 8); c.lineWidth = 4; c.strokeStyle = '#ffffff'; c.stroke();
            c.save(); c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = 10; c.lineCap = 'round';
            if (o.art === 'rast') {
                M.box(c, -60, -262, 56, 54, 10, '#ffffff', 0); c.beginPath(); c.arc(-2, -236, 14, -1.4, 1.4); c.stroke();
                c.beginPath(); c.moveTo(40, -270); c.lineTo(40, -196); c.moveTo(28, -270); c.lineTo(28, -246); c.moveTo(52, -270); c.lineTo(52, -246); c.stroke();
            } else if (o.art === 'ausfahrt') {
                c.beginPath(); c.moveTo(-40, -190); c.lineTo(-40, -250); c.quadraticCurveTo(-40, -268, 0, -268); c.lineTo(40, -268); c.stroke();
                M.poly(c, [40, -286, 70, -268, 40, -250], '#ffffff', 0);
            } else {
                [-50, 50].forEach(function (x) { c.beginPath(); c.moveTo(x, -190); c.lineTo(x, -262); c.stroke(); M.poly(c, [x - 22, -252, x, -284, x + 22, -252], '#ffffff', 0); });
            }
            c.restore();
        },
        rastplatz: function (c, o, s) {
            M.box(c, -260, -30, 560, 30, 4, '#adb5bd', 0);
            lkwAussen(c, -120, -10, 0.45, { richtung: 1, rad: 0, farbe: '#2a9d8f' });
            lkwAussen(c, 210, -10, 0.45, { richtung: 1, rad: 0, farbe: '#e63946' });
            M.box(c, 320, -150, 150, 150, 8, '#f4a261'); M.poly(c, [306, -146, 395, -210, 484, -146], '#c0392b', 5);
            M.box(c, 360, -80, 40, 80, 4, '#8d5524', 4);
        },
        weidezaun: function (c, o, s) {
            M.box(c, -5, -70, 10, 70, 3, '#8d5524', 3);
            var d2 = o.d + 3;
            if (d2 < DFERN) {
                var U = F / o.d, dx = (xV(s, d2, o.x) - xV(s, o.d, o.x)) * 100 / U, dy = (yV(d2) - yV(o.d)) * 100 / U, k = o.d / d2;
                c.beginPath(); c.moveTo(0, -60); c.lineTo(dx, dy - 60 * k); c.moveTo(0, -34); c.lineTo(dx, dy - 34 * k);
                c.lineWidth = 3; c.strokeStyle = '#a0673a'; c.stroke();
            }
        },
        heuDeko: function (c) { heuballen(c, 0, 0, 1); },
        kuhDeko: function (c, o, s) { kuh(c, 0, 0, 0.9, o.farbe, o.blick, 0); if (Math.sin(s.t * 0.5 + o.P) > 0.97) { M.kreis(c, 0, -160, 4, '#fff', 0); } },
        huhnDeko: function (c, o, s) { huhn(c, -20, 0, 1, s.t + o.P, 1); huhn(c, 30, 6, 0.9, s.t + o.P + 1, -1); },
        scheune: function (c, o) {
            var g = o.gross ? 1.4 : 1;
            c.scale(g, g);
            M.box(c, -150, -190, 300, 190, 6, '#c1121f');
            M.poly(c, [-170, -186, 0, -300, 170, -186], '#6d4c41', 6);
            M.box(c, -60, -130, 120, 130, 4, '#f1f3f5', 5);
            M.linie(c, -60, -130, 60, 0, '#c1121f', 6); M.linie(c, 60, -130, -60, 0, '#c1121f', 6);
            M.box(c, -26, -250, 52, 40, 4, '#ffe066', 4);
        },
        uebergang: function (c, o, s) {
            var U = F / o.d;
            quer(c, s, o, -6, 6, 0, 40, '#8d939c');
            quer(c, s, o, -6, 6, 0.9, 40, '#8d939c');
            [-1, 1].forEach(function (sd) {
                c.save(); c.translate(sd * 150, 0);
                M.box(c, -6, -90, 12, 90, 3, '#adb5bd', 3);
                M.box(c, sd > 0 ? 0 : -240, -86, 240, 12, 5, '#ffffff', 3);
                c.fillStyle = '#e63946'; for (var i = 0; i < 4; i++) { c.fillRect((sd > 0 ? 20 : -220) + i * 60, -84, 28, 8); }
                c.restore();
            });
            c.save(); c.scale(0.55, 0.55);
            AF.fz.male(c, 'auto', -700, 40, 1, { richtung: 1, farbe: '#e63946' });
            AF.fz.male(c, 'bus', 760, 40, 1, { richtung: -1 });
            c.restore();
        },
        feuer: function (c, o, s) {
            if (o.art === 'tonne') { M.box(c, -36, -80, 72, 80, 8, '#577590'); M.box(c, -40, -86, 80, 12, 4, '#3d5a80'); }
            else { heuballen(c, 0, 0, 1); }
            if (o.staerke > 0) { M.feuer(c, 0, o.art === 'tonne' ? -78 : -70, 1.1, s.t + o.P, o.staerke); }
        },
        hydrant: function (c, o, s) {
            M.hydrant(c, 0, 0, 0.95);
            if (o.phase === 'tanken') {
                c.beginPath(); c.moveTo(o.x > 0 ? -28 : 28, -69); c.quadraticCurveTo((o.x > 0 ? -1 : 1) * 140, -10 + Math.sin(s.t * 8) * 6, (o.x > 0 ? -1 : 1) * 220, 60);
                c.lineWidth = 14; c.strokeStyle = '#2b2d42'; c.stroke(); c.lineWidth = 8; c.strokeStyle = '#f1f3f5'; c.stroke();
            }
        },
        krankenhaus: function (c, o, s) {
            M.box(c, -60, -300, 420, 300, 10, '#f8f9fa');
            var i, j;
            for (i = 0; i < 3; i++) { for (j = 0; j < 4; j++) { M.box(c, -36 + j * 98, -280 + i * 72, 60, 44, 5, nachtWert(s) ? '#ffe066' : '#bde0fe', 4); } }
            M.box(c, -20, -66, 160, 66, 6, '#bde0fe', 5);
            M.box(c, -40, -86, 200, 22, 6, '#e63946', 4);
            M.box(c, -150, -200, 10, 200, 3, '#adb5bd', 3);
            hSchild(c, -145, -250, 60);
            if (o.phase === 'da' || o.phase === 'fertig') { M.person(c, 70, 0, 1.1, 'sani', { winken: 1, t: s.t }); M.person(c, 120, 0, 1.0, 'koch', { winken: 1, t: s.t + 0.5 }); }
        },
        rampe: function (c, o, s) {
            M.box(c, -120, -300, 560, 300, 8, '#adb5bd');
            c.fillStyle = '#8d939c'; for (var x = -100; x < 440; x += 40) { c.fillRect(x, -294, 6, 290); }
            M.box(c, -100, -230, 180, 190, 6, '#343a40', 5);
            M.box(c, -140, -50, 260, 50, 4, '#6c757d', 4);
            M.box(c, 140, -260, 200, 60, 6, '#2a9d8f', 4);
            gabelstapler(c, 180, 0, 0.8, false, -1);
            // boxes stacked inside, the forklift drives with one between ramp and truck
            for (var k = 0; k < o.kisten; k++) { M.box(c, -80 + (k % 2) * 60, -90 - Math.floor(k / 2) * 46, 54, 44, 4, '#c68642', 4); }
            if (o.phase === 'laden') {
                var q = (o.zeit % 1.1) / 1.1, fx = -60 - Math.sin(q * Math.PI) * 220;
                gabelstapler(c, fx, -50, 0.8, q < 0.5, q < 0.5 ? 1 : -1);
            }
        },
        ballen: function (c, o) { if (o.da) { heuballen(c, 0, 0, 1.25); } },
        anhaenger: function (c, o) {
            M.box(c, -200, -110, 400, 70, 8, '#a0673a');
            c.strokeStyle = '#6d4c41'; c.lineWidth = 4; for (var x = -170; x < 200; x += 50) { c.beginPath(); c.moveTo(x, -104); c.lineTo(x, -46); c.stroke(); }
            M.kreis(c, -120, -30, 30, M.LINIE, 4); M.kreis(c, 120, -30, 30, M.LINIE, 4);
            M.kreis(c, -120, -30, 12, '#ffd166', 0); M.kreis(c, 120, -30, 12, '#ffd166', 0);
            for (var i = 0; i < o.ladung; i++) { heuballen(c, -110 + i * 110, -100, 0.85); }
        },
        landeplatz: function (c, o, s) {
            M.box(c, 180, -260, 380, 260, 10, '#f8f9fa');
            for (var j = 0; j < 4; j++) { M.box(c, 200 + j * 90, -230, 60, 44, 5, nachtWert(s) ? '#ffe066' : '#bde0fe', 4); M.box(c, 200 + j * 90, -150, 60, 44, 5, nachtWert(s) ? '#ffe066' : '#bde0fe', 4); }
            hSchild(c, 370, -310, 46);
            // the helipad on the ground
            M.ellipse(c, 0, -10, 160, 44, '#6c757d', 6);
            c.beginPath(); c.ellipse(0, -10, 130, 34, 0, 0, TAU); c.lineWidth = 8; c.strokeStyle = '#ffffff'; c.stroke();
            c.save(); c.translate(0, -10); c.scale(1, 0.3); c.fillStyle = '#ffffff';
            c.fillRect(-60, -70, 26, 140); c.fillRect(34, -70, 26, 140); c.fillRect(-60, -14, 120, 28); c.restore();
            if (o.phase === 'gelandet' || o.phase === 'fertig') { M.person(c, 220, 0, 1.1, 'sani', { winken: 1, t: s.t }); }
            if (nachtWert(s)) { [-130, 130].forEach(function (x) { M.kreis(c, x, -10, 10, '#ffd23f', 0); }); }
        },
        wanderer: function (c, o, s) {
            M.person(c, 0, 0, 1.3, 'mann', { winken: 1, t: s.t });
            if (nachtWert(s)) { M.kreis(c, 34, -100, 10, '#fff3b0', 3); }
        },
        tonne: function (c, o) {
            if (o.weg) { return; }
            M.box(c, -34, -96, 68, 96, 8, o.farbe);
            M.box(c, -40, -108, 80, 16, 5, M.ton(o.farbe, -0.25));
            M.kreis(c, -22, -6, 10, M.LINIE, 0); M.kreis(c, 22, -6, 10, M.LINIE, 0);
        },
        haltestelle: function (c, o, s) {
            M.box(c, -60, -200, 8, 200, 3, '#adb5bd', 3);
            M.kreis(c, -56, -220, 34, '#d9f03a', 5); M.kreis(c, -56, -220, 24, '#2a9d8f', 0);
            c.fillStyle = '#d9f03a'; c.fillRect(-66, -234, 6, 28); c.fillRect(-52, -234, 6, 28); c.fillRect(-66, -223, 20, 6);
            M.box(c, 40, -190, 260, 14, 4, '#495057', 4);
            M.box(c, 50, -176, 240, 150, 4, 'rgba(189,224,254,.45)', 4);
            M.box(c, 80, -60, 180, 14, 4, '#8d5524', 3);
            o.leute.forEach(function (p, j) {
                if (p.weg >= 1) { return; }
                var x = (p.x - o.x) * 100 - p.weg * ((p.x - 1.05) * 100);
                M.person(c, x + 40, 0, 0.95, p.art, { geht: p.weg > 0, t: s.t + j, blick: -1, winken: o.phase === 'aktion' ? 1 : 0 });
            });
            for (var r = 0; r < (o.raus || 0); r++) { M.person(c, 200 + r * 60, 0, 0.95, 'frau', { winken: 1, t: s.t + r }); }
        },
        panne: function (c, o, s) {
            if (o.weg) { return; }
            maleHeck(c, { typ: 'auto', farbe: o.farbe, huepf: -9 }, s);
            var an = Math.sin(s.t * 7) > 0;
            M.kreis(c, -22, -19, 7, an ? '#ffb703' : '#a1600b', 0); M.kreis(c, 22, -19, 7, an ? '#ffb703' : '#a1600b', 0);
            M.poly(c, [-90, 0, -70, -40, -50, 0], '#ffffff', 4); c.beginPath(); c.moveTo(-84, -4); c.lineTo(-70, -32); c.lineTo(-56, -4); c.closePath(); c.lineWidth = 5; c.strokeStyle = '#e63946'; c.stroke();
        },
        werkstatt: function (c, o, s) {
            M.box(c, -100, -240, 420, 240, 8, '#e9ecef');
            M.box(c, -80, -190, 200, 190, 6, '#343a40', 5);
            c.fillStyle = '#adb5bd'; for (var y = -186; y < -150; y += 10) { c.fillRect(-76, y, 192, 5); }
            M.box(c, 150, -220, 150, 60, 8, '#ffc300', 4);
            c.save(); c.translate(225, -190); c.rotate(-0.6); M.box(c, -40, -7, 80, 14, 5, '#495057', 0); M.kreis(c, 40, 0, 14, '#495057', 0); M.kreis(c, 40, 0, 6, '#ffc300', 0); c.restore();
            if (o.phase === 'ab' && o.auto) {
                var k = AF.klemm((o.zeit - 0.8) / 1.4, 0, 1);
                c.save(); c.scale(0.7, 0.7); AF.fz.male(c, 'auto', -160 + (1 - k) * -300, 0, 1, { farbe: o.auto, richtung: 1 }); c.restore();
            }
            if (o.phase === 'fertig' && o.auto) { M.person(c, 160, 0, 1, 'bau', { winken: 1, t: s.t }); }
        },
        schalung: function (c, o, s) {
            M.box(c, -150, -70, 300, 70, 4, '#c68642', 5);
            c.strokeStyle = '#8d5524'; c.lineWidth = 4; for (var x = -120; x < 150; x += 60) { c.beginPath(); c.moveTo(x, -66); c.lineTo(x, -4); c.stroke(); }
            var h = 62 * o.fuell;
            if (h > 1) { M.box(c, -144, -4 - h, 288, h, 3, '#adb5bd', 0); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-144, -4 - h, 288, 6); }
            M.person(c, 210, 0, 1.1, 'bau', { arme: o.phase === 'glatt' ? 'vorne' : null, winken: o.phase === 'fertig' ? 1 : 0, t: s.t });
            if (o.phase === 'glatt') { M.box(c, 90 + Math.sin(s.t * 6) * 60, -4 - h - 10, 60, 10, 3, '#6c757d', 3); }
            M.box(c, 160, -260, 10, 260, 3, '#adb5bd', 3); M.box(c, 100, -290, 130, 50, 6, '#ffd23f', 4);
        },
        bahnhof: function (c, o, s) {
            M.box(c, -60, -40, 520, 40, 4, '#ced4da', 5);
            c.fillStyle = '#ffffff'; c.fillRect(-56, -40, 510, 6);
            M.box(c, 40, -260, 300, 16, 4, '#2a9d8f', 4);
            [60, 320].forEach(function (x) { M.box(c, x - 6, -246, 12, 206, 3, '#adb5bd', 3); });
            M.box(c, 380, -220, 70, 50, 8, '#1d4ed8', 4); M.kreis(c, 415, -195, 14, '#ffffff', 0);
            o.leute.forEach(function (p, j) {
                if (p.weg >= 1) { return; }
                var x = (p.x - o.x) * 100 + j * 70 - p.weg * ((p.x - 0.75) * 100 + j * 70);
                M.person(c, x + 60, -40, 0.95, p.art, { geht: p.weg > 0, t: s.t + j, blick: -1, winken: o.phase === 'aktion' ? 1 : 0 });
            });
        },
        haufen: function (c, o) { haufenSeite(c, 0, 0, 0.45 + 0.16 * o.menge); },
        haufenDeko: function (c, o) {
            c.beginPath(); c.moveTo(-110, 0); c.quadraticCurveTo(-40, -110, 0, -112); c.quadraticCurveTo(40, -110, 110, 0); c.closePath();
            M.fuell(c, o.farbe, 5);
        },
        kipperW: function (c, o) {
            AF.fz.male(c, 'kipper', 0, 0, 0.62, { ladung: Math.min(1, o.ladung / 3), farbe: o.farbe || '#f77f00', rad: o.rad, fahrer: true });
            for (var i = 0; i < o.ladung; i++) { M.kreis(c, -60 + i * 26, -110 - (i % 2) * 6, 10, '#6f4518', 0); }
        },
        kegel: function (c) {
            M.box(c, -26, -8, 52, 10, 3, '#ff6b1a', 3);
            M.poly(c, [-18, -6, -5, -66, 5, -66, 18, -6], '#ff6b1a', 4);
            c.fillStyle = '#fff'; c.fillRect(-12, -38, 24, 9); c.fillRect(-8, -56, 16, 7);
        },
        steine: function (c) { M.kreis(c, -24, -14, 18, '#adb5bd', 4); M.kreis(c, 10, -20, 24, '#8d99ae', 4); M.kreis(c, 36, -10, 14, '#ced4da', 4); },
        container: function (c, o) {
            M.box(c, -120, -110, 240, 110, 6, o.farbe);
            c.strokeStyle = M.ton(o.farbe, -0.25); c.lineWidth = 5;
            for (var x = -100; x < 120; x += 30) { c.beginPath(); c.moveTo(x, -100); c.lineTo(x, -10); c.stroke(); }
        },
        bauschild: function (c) {
            M.box(c, -60, -80, 8, 80, 2, '#adb5bd', 2); M.box(c, 52, -80, 8, 80, 2, '#adb5bd', 2);
            M.box(c, -80, -170, 160, 92, 8, '#ffd23f', 5);
            c.save(); c.translate(0, -100); c.scale(0.12, 0.12); AF.fz.male(c, 'bagger', -60, 0, 1, { fahrer: false }); c.restore();
        },
        zaun: function (c) {
            M.box(c, -4, -110, 8, 110, 2, '#adb5bd', 2);
            c.strokeStyle = 'rgba(80,80,90,.6)'; c.lineWidth = 2;
            for (var y = -100; y < 0; y += 16) { c.beginPath(); c.moveTo(-130, y); c.lineTo(130, y); c.stroke(); }
            c.fillStyle = '#e63946'; c.fillRect(-130, -110, 260, 8);
        },
        weiche: function (c, o, s) {
            // switch stand beside the track: lever and a lamp box with an arrow for the chosen branch
            c.save(); c.translate(110, 0);
            M.box(c, -6, -150, 12, 150, 3, '#495057', 3);
            M.box(c, -44, -230, 88, 80, 12, '#2b2d42', 5);
            if (o.wahl) {
                c.save(); c.translate(0, -190); c.scale(o.wahl === 'L' ? -1 : 1, 1);
                M.poly(c, [-26, -10, 6, -10, 6, -24, 30, 0, 6, 24, 6, 10, -26, 10], '#ffd23f', 0);
                c.restore();
            } else { M.kreis(c, 0, -190, 14, Math.sin(s.t * 6) > 0 ? '#ffd23f' : '#6c757d', 0); }
            M.box(c, -60, -14, 70, 14, 3, '#adb5bd', 3);
            M.linie(c, -20, -10, -20 + (o.wahl === 'L' ? -30 : 30), -70, '#e63946', 8);
            c.restore();
        },
        schiff: function (c, o) {
            M.poly(c, [-260, -110, 260, -110, 220, 0, -230, 0], o.farbe || '#1d4ed8', 6);
            c.fillStyle = '#e63946'; c.fillRect(-240, -22, 470, 14);
            var farben = ['#f77f00', '#2a9d8f', '#ffd23f', '#e63946', '#9b5de5'];
            for (var i = 0; i < 5; i++) { M.box(c, -200 + i * 66, -170, 60, 58, 3, farben[i], 4); }
            M.box(c, 150, -230, 80, 120, 6, '#ffffff', 5);
            M.box(c, 162, -214, 56, 22, 4, '#bde0fe', 3);
            M.box(c, 186, -290, 30, 62, 4, '#e63946', 4); c.fillStyle = '#ffffff'; c.fillRect(186, -270, 30, 12);
        },
        containerStapel: function (c) {
            var farben = ['#f77f00', '#2a9d8f', '#4361ee', '#e63946', '#ffd23f', '#9b5de5'];
            for (var i = 0; i < 6; i++) { var x = -150 + (i % 3) * 100, y = -60 - Math.floor(i / 3) * 62; M.box(c, x, y, 96, 58, 3, farben[i], 4); for (var j = 1; j < 5; j++) { M.linie(c, x + j * 19, y + 6, x + j * 19, y + 52, 'rgba(0,0,0,.2)', 3); } }
        },
        hafenkran: function (c) {
            M.box(c, -120, -360, 22, 360, 4, '#1d4ed8', 4); M.box(c, 98, -360, 22, 360, 4, '#1d4ed8', 4);
            M.box(c, -150, -400, 420, 44, 6, '#1d4ed8', 5);
            M.box(c, 140, -444, 60, 44, 6, '#ffd23f', 4);
            M.linie(c, 230, -356, 230, -230, '#212529', 4); M.box(c, 200, -230, 60, 40, 3, '#f77f00', 4);
        },
        berg: function (c, o) {
            M.poly(c, [-520, 0, -60, -720, 0, -760, 520, 0], '#8d99ae', 7);
            M.poly(c, [-240, 0, -60, -280, 80, -200, 300, 0], '#7a8699', 0);
            if (o.schnee) { M.poly(c, [-150, -485, -60, -720, 0, -760, 140, -520, 60, -560, -10, -500, -80, -540], '#ffffff', 5); }
        },
        auto: function (c, o, s) { maleHeck(c, o.a, s); }
    };
    function hSchild(c, x, y, g) {
        M.box(c, x - g, y - g, g * 2, g * 2, g * 0.25, '#1d4ed8', 6);
        c.fillStyle = '#fff';
        c.fillRect(x - g * 0.55, y - g * 0.65, g * 0.28, g * 1.3); c.fillRect(x + g * 0.27, y - g * 0.65, g * 0.28, g * 1.3); c.fillRect(x - g * 0.55, y - g * 0.14, g * 1.1, g * 0.28);
    }
    function haufenSeite(c, x, y, sk) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        c.beginPath(); c.moveTo(-150, 0); c.quadraticCurveTo(-90, -150, 0, -160); c.quadraticCurveTo(90, -150, 150, 0); c.closePath();
        M.fuell(c, '#8d5524', 6);
        c.fillStyle = '#6f4518';
        [[-60, -30], [30, -90], [70, -26], [-20, -70], [0, -120]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 10, 0, TAU); c.fill(); });
        c.restore();
    }
    function reh(c, x, y, sk, t, farbe, richtung) {
        var f = farbe || '#b5713a', lw = farbe ? 0 : 4, b = Math.sin(t * 10) * 12;
        c.save(); c.translate(x, y); c.scale(sk * (richtung === -1 ? -1 : 1), sk);
        M.box(c, -42 + b * 0.3, -60, 11, 60, 5, f, lw); M.box(c, -24 - b * 0.3, -60, 11, 60, 5, f, lw);
        M.box(c, 22 - b * 0.3, -60, 11, 60, 5, f, lw); M.box(c, 38 + b * 0.3, -60, 11, 60, 5, f, lw);
        M.ellipse(c, 0, -80, 62, 30, f, lw);
        M.box(c, 40, -150, 22, 70, 10, f, lw);
        M.ellipse(c, 62, -150, 30, 18, f, lw, 0.2);
        M.ellipse(c, 44, -172, 9, 20, f, lw, -0.4);
        if (!farbe) {
            M.kreis(c, 66, -156, 4, M.LINIE, 0); M.kreis(c, 90, -146, 5, M.LINIE, 0);
            M.kreis(c, -60, -90, 10, '#ffffff', 3);
            [[-20, -94], [8, -100], [-4, -76], [24, -84]].forEach(function (q) { M.kreis(c, q[0], q[1], 5, '#f1dcc4', 0); });
        }
        c.restore();
    }
    function kennzeichen(c, y, b) {         // EU number plate: white with the blue field on the left
        M.box(c, -b / 2, y, b, 7.5, 1.5, '#ffffff', 1.5); c.fillStyle = '#003399'; c.fillRect(-b / 2 + 1, y + 1, 3.4, 5.5);
        c.fillStyle = '#2b2d42'; c.fillRect(-b / 2 + 6.5, y + 2.4, b * 0.2, 2.6); c.fillRect(-b / 2 + 8 + b * 0.24, y + 2.4, b * 0.3, 2.6);
    }
    function maleHeck(c, a, s) {
        var hb = a.huepf > 0 ? Math.max(0, Math.sin(AF.klemm((s.t - a.huepf) / 0.4, 0, 1) * Math.PI)) * 14 : 0;
        var nacht = nachtWert(s) || s.tunnelDrin, f = a.farbe, bw, bh;
        c.translate(0, -hb);
        M.ellipse(c, 0, 2 + hb, a.typ === 'auto' ? 32 : 42, 5, 'rgba(0,0,0,.25)', 0);
        if (a.typ === 'auto') {
            bw = 56;
            M.box(c, -bw / 2 + 4, -10, 12, 12, 3, '#2b2d42', 0); M.box(c, bw / 2 - 16, -10, 12, 12, 3, '#2b2d42', 0);
            M.box(c, -bw / 2, -26, bw, 22, 6, f, 3.5);
            c.beginPath(); c.moveTo(-bw / 2 + 4, -26); c.lineTo(-bw / 2 + 10, -42); c.lineTo(bw / 2 - 10, -42); c.lineTo(bw / 2 - 4, -26); c.closePath(); M.fuell(c, f, 3.5);
            M.poly(c, [-bw / 2 + 11, -28, -bw / 2 + 15, -39, bw / 2 - 15, -39, bw / 2 - 11, -28], '#bde0fe', 2.5);
            if (f === AF.fz.TAXI) { M.box(c, -11, -49, 22, 8, 2, '#ffd23f', 2); M.text(c, 'TAXI', 0, -44.6, 6.5, '#2b2d42'); }
            kennzeichen(c, -18, 24);
            ruecklicht(c, -bw / 2 + 6, -19, nacht); ruecklicht(c, bw / 2 - 6, -19, nacht);
        } else if (a.typ === 'bus') {
            bw = 74; bh = 92;
            M.box(c, -bw / 2 + 6, -10, 14, 12, 3, '#2b2d42', 0); M.box(c, bw / 2 - 20, -10, 14, 12, 3, '#2b2d42', 0);
            M.box(c, -bw / 2, -bh, bw, bh - 4, 8, '#f4f6f8', 3.5);
            M.box(c, -bw / 2 + 2, -46, bw - 4, 40, 5, '#00897b', 0);
            M.box(c, -bw / 2 + 8, -bh + 10, bw - 16, 34, 5, '#bde0fe', 2.5);
            M.kopf(c, -12, -bh + 32, 8, 'kind'); M.kopf(c, 14, -bh + 32, 8, 'oma');
            M.box(c, -9, -44, 18, 12, 2, '#15171f', 1.5); M.text(c, '5', 0, -37.5, 11, '#ffb703');
            kennzeichen(c, -22, 24);
            ruecklicht(c, -bw / 2 + 7, -20, nacht); ruecklicht(c, bw / 2 - 7, -20, nacht);
        } else {
            bw = 72; bh = 88;
            M.box(c, -bw / 2 + 6, -10, 14, 12, 3, '#2b2d42', 0); M.box(c, bw / 2 - 20, -10, 14, 12, 3, '#2b2d42', 0);
            M.box(c, -bw / 2, -bh, bw, bh - 12, 4, '#f1f3f5', 3.5);
            M.linie(c, 0, -bh + 4, 0, -16, '#adb5bd', 2.5);
            c.fillStyle = f; c.fillRect(-bw / 2 + 2, -bh + 2, bw - 4, 10);
            M.box(c, -bw / 2, -18, bw, 10, 2, '#495057', 2.5); kennzeichen(c, -17, 24);
            ruecklicht(c, -bw / 2 + 7, -13, nacht); ruecklicht(c, bw / 2 - 7, -13, nacht);
        }
    }
    function ruecklicht(c, x, y, an) {
        if (an) { M.kreis(c, x, y, 11, 'rgba(255,40,40,.35)', 0); }
        M.box(c, x - 4, y - 3, 8, 6, 2, an ? '#ff4d4d' : '#c1121f', 0);
    }
    function maleBahn(c, o, s) {
        var blink = (o.phase === 'zu' || o.phase === 'zug' || o.phase === 'auf') ? (Math.sin(s.t * 8) > 0 ? 1 : 2) : 0;
        quer(c, s, o, -3, 3, 0, 10, '#6c757d'); quer(c, s, o, -3, 3, 0.35, 10, '#6c757d');
        [-1.4, 1.4].forEach(function (sx) {
            c.save(); c.translate(sx * 100, 0);
            M.box(c, -5, -200, 10, 200, 3, '#e9ecef', 3);
            c.save(); c.translate(0, -200);
            [0.7, -0.7].forEach(function (w) { c.save(); c.rotate(w); M.box(c, -44, -8, 88, 16, 3, '#ffffff', 3); c.fillStyle = '#e63946'; c.fillRect(-30, -6, 14, 12); c.fillRect(16, -6, 14, 12); c.restore(); });
            c.restore();
            M.box(c, -24, -150, 48, 22, 6, '#2b2d42', 0);
            M.kreis(c, -12, -139, 8, blink === 1 ? '#ff3b30' : '#5a1a1a', 0); M.kreis(c, 12, -139, 8, blink === 2 ? '#ff3b30' : '#5a1a1a', 0);
            c.restore();
        });
        c.save(); c.translate(130, -40); c.rotate(-Math.PI / 2 + o.schranke * Math.PI / 2 + Math.PI);
        M.box(c, 0, -7, 250, 14, 6, '#ffffff', 3);
        c.fillStyle = '#e63946'; for (var i = 20; i < 240; i += 50) { c.fillRect(i, -5, 25, 10); }
        c.restore();
        if (o.phase === 'zug') { c.save(); c.translate(o.zugX * 100, -4); zugSeite(c, ['#2a9d8f', '#4361ee', '#f77f00']); c.restore(); }
    }
    function zugSeite(c, farben) {
        M.box(c, -10, -150, 190, 120, 14, '#e63946');
        M.box(c, 6, -136, 54, 46, 6, '#bde0fe', 4);
        M.kopf(c, 33, -108, 15, 'mann');
        M.box(c, -18, -40, 205, 14, 4, '#2b2d42', 0);
        c.fillStyle = '#ffd23f'; c.fillRect(-8, -72, 186, 10);
        [20, 80, 150].forEach(function (x) { M.kreis(c, x, -22, 18, '#2b2d42', 4); M.kreis(c, x, -22, 7, '#adb5bd', 0); });
        for (var w = 0; w < farben.length; w++) {
            var x0 = 200 + w * 210;
            M.box(c, x0, -140, 196, 110, 12, farben[w]);
            for (var f = 0; f < 3; f++) { M.box(c, x0 + 16 + f * 60, -124, 44, 36, 6, '#bde0fe', 3); }
            M.kopf(c, x0 + 38, -102, 11, w === 1 ? 'kind' : 'frau');
            [x0 + 30, x0 + 166].forEach(function (x) { M.kreis(c, x, -22, 16, '#2b2d42', 4); M.kreis(c, x, -22, 6, '#adb5bd', 0); });
        }
    }
    // long-haul truck (tractor + trailer) and locomotive: AF.fz has no drawing for these two
    function lkwAussen(c, x, y, sk, z) {
        z = z || {};
        var r = z.rad || 0, farbe = z.farbe || '#4361ee';
        c.save(); c.translate(x, y); c.scale(sk * (z.richtung === -1 ? -1 : 1), sk);
        function rad(px) { M.kreis(c, px, -38, 38, '#2b2d42', 6); M.kreis(c, px, -38, 20, '#d7dde4', 4); for (var i = 0; i < 5; i++) { var a = r + i * TAU / 5; M.kreis(c, px + Math.cos(a) * 12, -38 + Math.sin(a) * 12, 3, '#8d99ae', 0); } }
        M.box(c, -340, -270, 440, 210, 10, '#f1f3f5');
        c.fillStyle = farbe; c.fillRect(-336, -110, 432, 16);
        M.box(c, -300, -246, 150, 60, 8, M.rgba(farbe, 0.25), 0);
        M.box(c, -350, -64, 470, 14, 4, '#495057', 4);
        M.box(c, 110, -276, 190, 230, 18, farbe);
        M.box(c, 116, -300, 150, 28, 12, M.ton(farbe, -0.2));            // roof spoiler
        M.box(c, 196, -250, 90, 80, 10, '#bde0fe', 5);
        if (z.fahrer !== false) { M.kopf(c, 236, -214, 22, 'mann'); }
        M.box(c, 186, -262, 110, 14, 5, M.ton(farbe, -0.35), 4);           // sun visor outside
        M.box(c, 124, -168, 54, 100, 8, M.ton(farbe, -0.1), 4);
        M.box(c, 286, -90, 22, 46, 6, '#adb5bd', 4);
        M.ellipse(c, 300, -110, 7, 11, '#fff3c4', 3);
        M.box(c, 140, -330, 10, 40, 3, '#adb5bd', 3); M.box(c, 160, -320, 30, 10, 4, '#ced4da', 3);   // air horns
        [-280, -200, 170, 250].forEach(rad);
        c.restore();
    }
    function lokAussen(c, x, y, sk, z) {
        z = z || {};
        var r = z.rad || 0;
        c.save(); c.translate(x, y); c.scale(sk, sk);
        M.box(c, -300, -60, 600, 26, 6, '#343a40', 5);
        [-220, -140, 140, 220].forEach(function (px) { M.kreis(c, px, -30, 30, '#2b2d42', 6); M.kreis(c, px, -30, 12, '#adb5bd', 0); M.linie(c, px, -30, px + Math.cos(r) * 22, -30 + Math.sin(r) * 22, '#adb5bd', 5); });
        M.box(c, -280, -230, 400, 172, 16, '#2d6a4f');
        c.fillStyle = '#ffffff'; c.fillRect(-276, -120, 392, 14);
        c.strokeStyle = M.ton('#2d6a4f', -0.3); c.lineWidth = 4;
        for (var gx = -250; gx < 100; gx += 40) { c.beginPath(); c.moveTo(gx, -210); c.lineTo(gx, -140); c.stroke(); }
        // pantograph on the roof: the sign of a locomotive
        c.strokeStyle = M.LINIE; c.lineWidth = 7;
        c.beginPath(); c.moveTo(-160, -232); c.lineTo(-90, -290); c.lineTo(-170, -340); c.moveTo(-220, -340); c.lineTo(-110, -340); c.stroke();
        M.box(c, -200, -244, 80, 16, 4, '#495057', 4);
        M.box(c, 110, -270, 190, 212, 20, '#2d6a4f');
        c.save(); M.rr(c, 110, -270, 190, 212, 20); c.clip();
        c.fillStyle = '#ffd23f'; for (var ws = -200; ws < 0; ws += 40) { c.beginPath(); c.moveTo(270, ws - 70); c.lineTo(300, ws - 100); c.lineTo(300, ws - 80); c.lineTo(270, ws - 50); c.fill(); }
        c.restore();
        M.box(c, 196, -246, 84, 70, 10, '#bde0fe', 5);
        if (z.fahrer !== false) { M.kopf(c, 232, -208, 20, 'mann'); }
        M.box(c, 130, -240, 50, 60, 8, '#bde0fe', 4);
        c.fillStyle = '#ffffff'; c.fillRect(114, -120, 182, 14);
        M.ellipse(c, 292, -90, 9, 13, '#fff3c4', 4);
        M.box(c, 290, -60, 26, 22, 4, '#ffd23f', 4);
        c.restore();
    }

    function maleLeuchten(s, c, liste, dunkel) {
        var W = s.w;
        c.save();
        c.globalCompositeOperation = 'lighter';
        if (dunkel > 0) {
            liste.forEach(function (o) {
                if (o.d < DNAH || o.d > DFERN) { return; }
                var U = F / o.d, x = xV(s, o.d, o.x), y = yV(o.d), g;
                if (o.typ === 'laterne') {
                    var lx = x + (o.x > 0 ? -1 : 1) * 0.4 * U, ly = y - 2.76 * U;
                    g = c.createRadialGradient(lx, ly, 0, lx, ly, 0.9 * U);
                    g.addColorStop(0, 'rgba(255,230,150,.75)'); g.addColorStop(1, 'rgba(255,230,150,0)');
                    c.fillStyle = g; c.fillRect(lx - U, ly - U, 2 * U, 2 * U);
                } else if (o.typ === 'tunnellampe') {
                    var ty = y - 1.25 * U;
                    g = c.createRadialGradient(x, ty, 0, x, ty, 0.5 * U);
                    g.addColorStop(0, 'rgba(255,200,90,.85)'); g.addColorStop(1, 'rgba(255,200,90,0)');
                    c.fillStyle = g; c.fillRect(x - 0.5 * U, ty - 0.5 * U, U, U);
                } else if (o.typ === 'haus' || o.typ === 'krankenhaus' || o.typ === 'landeplatz' || o.typ === 'bahnhof') {
                    g = c.createRadialGradient(x, y - 0.9 * U, 0, x, y - 0.9 * U, 1.3 * U);
                    g.addColorStop(0, 'rgba(255,220,120,.28)'); g.addColorStop(1, 'rgba(255,220,120,0)');
                    c.fillStyle = g; c.fillRect(x - 1.3 * U, y - 2.2 * U, 2.6 * U, 2.6 * U);
                } else if (o.typ === 'auto') {
                    var bw = o.a.typ === 'auto' ? 0.56 : 0.74, hy = y - (o.a.typ === 'auto' ? 0.19 : 0.17) * U;
                    [-1, 1].forEach(function (sd) {
                        var rx = x + sd * (bw / 2 - 0.06) * U;
                        g = c.createRadialGradient(rx, hy, 0, rx, hy, 0.22 * U);
                        g.addColorStop(0, 'rgba(255,60,60,.8)'); g.addColorStop(1, 'rgba(255,60,60,0)');
                        c.fillStyle = g; c.fillRect(rx - 0.22 * U, hy - 0.22 * U, 0.44 * U, 0.44 * U);
                    });
                } else if ((o.typ === 'feuer' && o.staerke > 0) || o.typ === 'wanderer') {
                    g = c.createRadialGradient(x, y - 0.8 * U, 0, x, y - 0.8 * U, 1.2 * U);
                    g.addColorStop(0, o.typ === 'feuer' ? 'rgba(255,140,40,.5)' : 'rgba(255,250,200,.4)'); g.addColorStop(1, 'rgba(255,140,40,0)');
                    c.fillStyle = g; c.fillRect(x - 1.2 * U, y - 2 * U, 2.4 * U, 2.4 * U);
                }
            });
        }
        if (s.an.such) {     // helicopter searchlight: a bright spot on the ground ahead
            var sx = W / 2 + s.lenk * 140, sy = yV(4.5), gs = c.createRadialGradient(sx, sy, 0, sx, sy, 230);
            gs.addColorStop(0, 'rgba(255,250,210,.75)'); gs.addColorStop(1, 'rgba(255,250,210,0)');
            c.fillStyle = gs; c.beginPath(); c.ellipse(sx, sy, 260, 150, 0, 0, TAU); c.fill();
        }
        if (s.an.licht && FZG[s.fz].welt !== 'luft') {
            var stark = dunkel > 0 ? 0.55 : 0.18, dn = 1.0, df = 11;
            var g2 = c.createLinearGradient(0, yV(dn), 0, yV(df));
            g2.addColorStop(0, 'rgba(255,245,190,' + stark + ')'); g2.addColorStop(1, 'rgba(255,245,190,0)');
            c.fillStyle = g2;
            c.beginPath();
            c.moveTo(xV(s, dn, s.camX - 0.75), yV(dn)); c.lineTo(xV(s, df, s.camX - 1.3), yV(df)); c.lineTo(xV(s, df, s.camX + 1.3), yV(df)); c.lineTo(xV(s, dn, s.camX + 0.75), yV(dn));
            c.closePath(); c.fill();
            if (dunkel > 0) { c.fillStyle = 'rgba(255,245,190,0.08)'; c.fillRect(0, HOR - 40, W, FUSS - HOR + 60); }
        }
        c.restore();
    }

    // drops and snow on the glass, wipers
    function maleScheibe(s, c) {
        s.tropfen.forEach(function (d) {
            if (d.schnee) { M.kreis(c, d.x, d.y, d.r, 'rgba(255,255,255,.92)', 0); M.kreis(c, d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.4, '#ffffff', 0); }
            else {
                M.ellipse(c, d.x, d.y, d.r * 0.8, d.r, 'rgba(190,225,255,.45)', 0);
                c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke();
                M.kreis(c, d.x - d.r * 0.25, d.y - d.r * 0.35, d.r * 0.22, 'rgba(255,255,255,.9)', 0);
            }
        });
        var a = wischWinkel(s.wischWinkel);
        wischArme(s).forEach(function (p) {
            var ex = p.x + Math.cos(a) * p.l, ey = p.y - Math.sin(a) * p.l;
            M.linie(c, p.x, p.y, p.x + Math.cos(a) * p.l * 0.55, p.y - Math.sin(a) * p.l * 0.55, '#2b2d42', 9);
            M.linie(c, p.x + Math.cos(a) * 60, p.y - Math.sin(a) * 60, ex, ey, '#2b2d42', 13);
            M.linie(c, p.x + Math.cos(a) * 64, p.y - Math.sin(a) * 64, ex, ey, '#495057', 5);
            M.kreis(c, p.x, p.y, 12, '#495057', 4);
        });
    }

    // ---------- cab helpers shared by the vehicles ----------
    function blinkt(s) { return s.an.sirene && Math.sin(s.t * 12.5) > 0; }
    function gedrueckt(s, id) { return s.t - (s.druck[id] || -9) < 0.2; }
    // side mirror on an arm; inhalt(c, x, y, w, h) draws what is behind (default: road and our own flank)
    function seitenSpiegel(s, c, x, y, w, h, links, inhalt, flanke) {
        var ax = links ? 0 : s.w;
        M.linie(c, ax, y + 30, x + (links ? 0 : w), y + 40, '#343a40', 14);
        M.linie(c, ax, y + h - 20, x + (links ? 0 : w), y + h - 40, '#343a40', 10);
        M.box(c, x - 8, y - 8, w + 16, h + 16, 14, '#343a40', 6);
        c.save(); M.rr(c, x, y, w, h, 8); c.clip();
        var nacht = s.wetter === 'nacht';
        c.fillStyle = nacht ? '#16245a' : '#9ad8ff'; c.fillRect(x, y, w, h * 0.42);
        c.fillStyle = s.wetter === 'schnee' ? '#eef3f8' : (nacht ? '#1d3b2a' : '#6cc551'); c.fillRect(x, y + h * 0.42, w, h);
        var sx = links ? x + w * 0.72 : x + w * 0.28;
        c.fillStyle = '#5c6370'; c.beginPath(); c.moveTo(sx, y + h * 0.42); c.lineTo(links ? x - 10 : x + w + 10, y + h); c.lineTo(sx + (links ? 20 : -20), y + h); c.fill();
        if (inhalt) { inhalt(c, x, y, w, h, links); }
        else {
            c.fillStyle = flanke || '#d62828'; c.beginPath(); c.moveTo(sx, y + h * 0.42); c.lineTo(links ? x + w + 4 : x - 4, y + h * 0.25); c.lineTo(links ? x + w + 4 : x - 4, y + h + 4); c.lineTo(sx, y + h * 0.6); c.fill();
        }
        if (blinkt(s)) { c.fillStyle = M.rgba(FZG[s.fz].licht, 0.45); c.fillRect(x, y, w, h); }
        c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(x + 10, y); c.lineTo(x + 30, y); c.lineTo(x + 10, y + h); c.lineTo(x - 10, y + h); c.fill();
        c.restore();
    }
    // centre mirror hanging from the roof
    function innenSpiegel(s, c, x, y, w, h, inhalt) {
        M.box(c, x - 7, 0, 14, y + 4, 4, '#495057', 4);
        M.box(c, x - w / 2 - 8, y - 8, w + 16, h + 16, 18, '#343a40', 5);
        c.save(); M.rr(c, x - w / 2, y, w, h, 12); c.clip();
        inhalt(c, x - w / 2, y, w, h);
        if (blinkt(s)) { c.fillStyle = M.rgba(FZG[s.fz].licht, 0.4); c.fillRect(x - w / 2, y, w / 2, h); }
        c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(x - w / 2 + 40, y); c.lineTo(x - w / 2 + 80, y); c.lineTo(x - w / 2 + 40, y + h); c.lineTo(x - w / 2, y + h); c.fill();
        c.restore();
    }
    // a screen on the dashboard; inhalt draws inside (clipped)
    function bildschirm(c, x, y, w, h, inhalt, rahmen) {
        M.box(c, x - w / 2 - 10, y - h / 2 - 10, w + 20, h + 20, 14, rahmen || '#16161d', 5);
        c.save(); M.rr(c, x - w / 2, y - h / 2, w, h, 8); c.clip();
        inhalt(c, x - w / 2, y - h / 2, w, h);
        c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.moveTo(x - w / 2, y - h / 2); c.lineTo(x - w / 2 + w * 0.3, y - h / 2); c.lineTo(x - w / 2, y + h / 2); c.fill();
        c.restore();
    }
    // simple rear camera picture: road going away, inhalt adds what is behind the vehicle
    function rueckBild(s, c, x, y, w, h) {
        c.fillStyle = s.wetter === 'nacht' ? '#16245a' : '#9ad8ff'; c.fillRect(x, y, w, h * 0.4);
        c.fillStyle = s.wetter === 'schnee' ? '#eef3f8' : '#6cc551'; c.fillRect(x, y + h * 0.4, w, h);
        c.fillStyle = '#5c6370'; c.beginPath(); c.moveTo(x + w * 0.46, y + h * 0.4); c.lineTo(x + w * 0.54, y + h * 0.4); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.fill();
        c.fillStyle = '#fff';
        for (var i = 0; i < 3; i++) { var q = (s.strecke * 0.4 + i / 3) % 1; c.fillRect(x + w / 2 - 2 - q * 4, y + h * 0.4 + q * q * h * 0.6, 4 + q * 8, 3 + q * 8); }
    }
    function tachoFlaeche(c, L) {
        var tx = L.tacho.x, ty = L.tacho.y, r = L.tacho.r, i;
        M.kreis(c, tx, ty, r, '#f8f9fa', 5);
        var farben = ['#52b788', '#95d5b2', '#ffd23f', '#f77f00', '#e63946'];
        for (i = 0; i < 5; i++) {
            c.beginPath(); c.arc(tx, ty, r - 11, Math.PI * (0.8 + i * 0.28), Math.PI * (0.8 + (i + 1) * 0.28));
            c.lineWidth = 11; c.strokeStyle = farben[i]; c.lineCap = 'butt'; c.stroke();
        }
        c.lineCap = 'round';
    }
    function uhr(c, x, y, r, wert, farbe) {
        M.kreis(c, x, y, r, '#f8f9fa', 4);
        c.beginPath(); c.arc(x, y, r - 6, Math.PI * 0.8, Math.PI * 2.2); c.lineWidth = 5; c.strokeStyle = farbe || '#52b788'; c.stroke();
        var a = Math.PI * (0.8 + 1.4 * AF.klemm(wert, 0, 1));
        M.linie(c, x, y, x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8), '#e63946', 4);
        M.kreis(c, x, y, 5, '#2b2d42', 0);
    }
    function mulde(c, x, y, r) { M.kreis(c, x, y + 8, r + 9, 'rgba(0,0,0,.28)', 0); }
    function panelRund(c, W, oben, farbeOben, farbeUnten, kante) {
        c.beginPath(); c.moveTo(-10, 1010); c.lineTo(-10, oben + 20); c.quadraticCurveTo(W / 2, oben - 20, W + 10, oben + 20); c.lineTo(W + 10, 1010); c.closePath();
        var g = c.createLinearGradient(0, oben, 0, 1000); g.addColorStop(0, farbeOben); g.addColorStop(1, farbeUnten);
        c.fillStyle = g; c.fill(); c.lineWidth = 7; c.strokeStyle = kante || M.LINIE; c.stroke();
    }
    function panelFlach(c, W, oben, farbeOben, farbeUnten, matte) {
        var g = c.createLinearGradient(0, oben, 0, 1000); g.addColorStop(0, farbeOben); g.addColorStop(1, farbeUnten);
        c.fillStyle = g; c.fillRect(-10, oben, W + 20, 1100 - oben);
        M.linie(c, -10, oben, W + 10, oben, M.LINIE, 7);
        if (matte) { M.box(c, -10, oben - 6, W + 20, 40, 0, matte, 5); }
    }
    function haube(c, L, breit, farbe, oben) {
        c.beginPath(); c.moveTo(L.tacho.x - breit, L.tacho.y + 36); c.quadraticCurveTo(L.tacho.x - breit, oben, L.tacho.x, oben - 2); c.quadraticCurveTo(L.tacho.x + breit, oben, L.tacho.x + breit, L.tacho.y + 36); c.closePath();
        M.fuell(c, farbe, 5);
        tachoFlaeche(c, L);
    }
    function pedalMulden(c, L, farbe) { [L.gas, L.bremse].forEach(function (p) { if (p) { M.box(c, p.x - p.w / 2 - 12, p.y - p.h / 2 - 12, p.w + 24, p.h + 40, 22, farbe, 0); } }); }

    // ---------- dashboard: cached background + moving parts ----------
    function baueArmaturen(s) {
        var cv = AF.leinwand(), k = Math.max(0.5, Math.min(2, cv ? cv.width / s.w : 1));
        var W = s.w, oben = Math.min(FUSS - 40, FZG[s.fz].armOben || 9999), H = 1000 - oben;
        var b = document.createElement('canvas');
        b.width = Math.ceil(W * k); b.height = Math.ceil(H * k);
        var c = b.getContext('2d');
        c.scale(k, k); c.translate(0, -oben);
        c.lineJoin = 'round'; c.lineCap = 'round';
        FZG[s.fz].statisch(s, c, W);
        s.knoepfe.forEach(function (kn) { if (kn.stil === 'rund' || kn.stil === 'gross') { mulde(c, kn.x, kn.y, kn.r); } });
        mulde(c, s.L.garage.x, s.L.garage.y, s.L.garage.r);
        s.armaturen = { bild: b, w: W, h: H, k: k, oben: oben, fz: s.fz };
    }
    function maleArmaturen(s, c) {
        var cv = AF.leinwand(), k = cv ? cv.width / s.w : 1;
        if (!s.armaturen || s.armaturen.w !== s.w || s.armaturen.fz !== s.fz || Math.abs(s.armaturen.k - Math.max(0.5, Math.min(2, k))) > 0.01) { baueArmaturen(s); }
        var A = s.armaturen, L = s.L, t = s.t, fz = FZG[s.fz];
        c.drawImage(A.bild, 0, A.oben, A.w, A.h);
        if (L.tacho) {
            var tx = L.tacho.x, ty = L.tacho.y, a = Math.PI * (0.8 + 1.4 * s.v / fz.vmax);
            M.linie(c, tx, ty, tx + Math.cos(a) * (L.tacho.r - 14), ty + Math.sin(a) * (L.tacho.r - 14), '#e63946', 6);
            M.kreis(c, tx, ty, 9, '#2b2d42', 0);
            var blink = Math.sin(t * TAU / 0.76) > 0;
            lampe(c, tx - L.tacho.r - 30, ty - 20, s.an.blinkL && blink, '#52b788', 'pfeilL');
            lampe(c, tx + L.tacho.r + 30, ty - 20, s.an.blinkR && blink, '#52b788', 'pfeilR');
        }
        if (L.rad) { maleLenkrad(s, c); }
        if (L.bremse) { pedal(c, L.bremse, s.bremse, '#e63946', 'stop'); }
        if (L.gas) { pedal(c, L.gas, s.gas || s.autoGas || s.weiter, '#52b788', 'gas'); }
        if (fz.dynamisch) { fz.dynamisch(s, c); }
        s.hebel.forEach(function (h) { maleHebel(s, c, h); });
        if (L.fahr) { maleFahrhebel(s, c, L.fahr, fz.fahrStil); }
        s.knoepfe.forEach(function (kn) { maleKnopf(s, c, kn); });
        garageKnopf(s, c);
    }
    function garageKnopf(s, c) {
        var g = s.L.garage, y = M.knopf(c, g.x, g.y, g.r, '#f1f3f5', gedrueckt(s, 'garage'));
        // garage with an open door and the current vehicle inside
        c.save(); M.rr(c, g.x - 46, y - 40, 92, 74, 10); c.clip();
        c.fillStyle = '#343a40'; c.fillRect(g.x - 46, y - 40, 92, 74);
        var m = aussenMass(s.fz), sk = 70 / (m.r - m.l);
        maleAussen(c, s.fz, g.x - (m.l + m.r) / 2 * sk, y + 30, sk, { licht: s.t, rotor: s.t * 20, fahrer: false });
        c.restore();
        M.poly(c, [g.x - 54, y - 36, g.x, y - 62, g.x + 54, y - 36], '#e63946', 5);
        c.fillStyle = 'rgba(173,181,189,.9)'; c.fillRect(g.x - 44, y - 36, 88, 12);
        M.linie(c, g.x - 44, y - 30, g.x + 44, y - 30, '#6c757d', 3);
    }
    function maleKnopf(s, c, kn) {
        var an = !!s.an[kn.id] || (kn.id === 'tuer' && s.tuerZiel > 0.5), t = s.t, fz = FZG[s.fz];
        var gehalten = (kn.id === 'wasser' && s.spritzt) || (kn.art === 'halten' && Object.keys(s.griffe).some(function (g) { return s.griffe[g].id === kn.id; }));
        var gedr = an || gehalten || t - (s.druck[kn.id] || -9) < 0.18 || (kn.id === 'radio' && s.radioStueck >= 0);
        var y;
        if (kn.stil === 'wippe') { y = wippe(c, kn.x, kn.y, kn.r * 2, kn.farbe, gedr); }
        else if (kn.stil === 'kelle') {
            var hoch = gedrueckt(s, 'kelle') ? -10 : 0;
            M.box(c, kn.x - 12, kn.y + 20 + hoch, 24, 90, 8, '#212529', 5);
            kelle(c, kn.x, kn.y - 10 + hoch, 1.0);
            return;
        } else { y = M.knopf(c, kn.x, kn.y, kn.r, kn.farbe, gedr); }
        icon(c, kn.icon, kn.x, y, kn.r * 0.62, s);
        if (an || (kn.id === 'radio' && s.radioStueck >= 0)) {
            var leucht = kn.id === 'sirene' ? (Math.sin(t * 12.5) > 0 ? fz.licht : '#ffffff') : '#fff3b0';
            if (kn.stil === 'wippe') { M.kreis(c, kn.x + kn.r - 14, kn.y - kn.r + 14, 9, leucht, 3); }
            else { c.beginPath(); c.arc(kn.x, kn.y + 4, kn.r + 8, 0, TAU); c.lineWidth = 6; c.strokeStyle = leucht; c.stroke(); }
        }
    }
    function wippe(c, x, y, g, farbe, an) {
        var h = g / 2;
        M.box(c, x - h, y - h, g, g, 16, '#212529', 5);
        var gr = c.createLinearGradient(0, y - h, 0, y + h);
        if (an) { gr.addColorStop(0, M.ton(farbe, -0.35)); gr.addColorStop(1, M.ton(farbe, 0.15)); }
        else { gr.addColorStop(0, M.ton(farbe, 0.2)); gr.addColorStop(1, M.ton(farbe, -0.35)); }
        M.rr(c, x - h + 8, y - h + 8, g - 16, g - 16, 12); c.fillStyle = gr; c.fill(); c.lineWidth = 4; c.strokeStyle = M.LINIE; c.stroke();
        M.linie(c, x - h + 14, y + (an ? -4 : 4), x + h - 14, y + (an ? -4 : 4), 'rgba(0,0,0,.25)', 3);
        return y + (an ? 6 : -4);
    }
    function kelle(c, x, y, sk) {
        c.save(); c.translate(x, y); c.scale(sk, sk);
        M.kreis(c, 0, 0, 78, '#ffffff', 7);
        M.kreis(c, 0, 0, 62, '#e63946', 0);
        M.kreis(c, 0, 0, 40, '#ffffff', 0);
        c.beginPath(); c.arc(0, 0, 78, 0, TAU); c.lineWidth = 7; c.strokeStyle = M.LINIE; c.stroke();
        c.restore();
    }
    function lampe(c, x, y, an, farbe, icn) {
        M.kreis(c, x, y, 17, an ? farbe : '#3d405b', 4);
        if (an) { M.kreis(c, x, y, 26, M.rgba(farbe, 0.3), 0); }
        M.icon(c, icn, x, y, 10, an ? '#fff' : '#6c757d');
    }
    function pedal(c, p, druck, farbe, art) {
        var sq = druck ? 0.86 : 1, h = p.h * sq, y = p.y + (p.h - h) / 2 + (druck ? 6 : 0);
        M.box(c, p.x - p.w / 2, y - h / 2 + 10, p.w, h, 20, M.ton(farbe, -0.4), 6);
        M.box(c, p.x - p.w / 2, y - h / 2, p.w, h, 20, druck ? M.ton(farbe, -0.15) : farbe, 6);
        c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 6;
        for (var r = y - h / 2 + 26; r < y + h / 2 - 16; r += 22) { c.beginPath(); c.moveTo(p.x - p.w / 2 + 18, r); c.lineTo(p.x + p.w / 2 - 18, r); c.stroke(); }
        if (art === 'gas') {
            c.save(); c.translate(p.x, y - 8); c.fillStyle = '#ffffff';
            [-22, 8].forEach(function (dy) { c.beginPath(); c.moveTo(-24, dy + 14); c.lineTo(0, dy - 12); c.lineTo(24, dy + 14); c.lineTo(12, dy + 14); c.lineTo(0, dy + 1); c.lineTo(-12, dy + 14); c.closePath(); c.fill(); });
            c.restore();
        } else { M.box(c, p.x - 26, y - 14, 52, 28, 8, '#ffffff', 0); }
    }
    // steering wheels: bus (very flat), lkw / feuer (flat), auto (small round), van, traktor (thin, upright, spinner knob)
    function maleLenkrad(s, c) {
        var r = s.L.rad, hupeAn = s.t - (s.hupt || -9) < 0.25, ry = r.ry || 1, st = r.stil;
        if (st === 'traktor') {
            M.linie(c, r.x, r.y + r.r + 80, r.x, r.y, '#343a40', 26);
        }
        c.save(); c.translate(r.x, r.y); c.scale(1, ry); c.rotate(s.lenk);
        c.lineCap = 'round';
        var speichen = st === 'bus' || st === 'feuer' ? [0, Math.PI / 2, Math.PI, Math.PI * 1.5] : (st === 'van' || st === 'lkw' ? [Math.PI * 0.15, Math.PI * 0.85, Math.PI * 1.5] : [Math.PI * 0.5, Math.PI * 0.5 + TAU / 3, Math.PI * 0.5 - TAU / 3]);
        var breit = st === 'bus' || st === 'feuer' ? 44 : (st === 'traktor' ? 16 : (st === 'auto' ? 26 : 32));
        speichen.forEach(function (a) {
            M.linie(c, 0, 0, Math.cos(a) * r.r, Math.sin(a) * r.r, M.LINIE, breit + 10);
            M.linie(c, 0, 0, Math.cos(a) * r.r, Math.sin(a) * r.r, '#495057', breit);
        });
        var ring = st === 'bus' || st === 'feuer' ? 46 : (st === 'traktor' ? 22 : (st === 'auto' ? 30 : 38));
        c.beginPath(); c.arc(0, 0, r.r, 0, TAU); c.lineWidth = ring + 12; c.strokeStyle = M.LINIE; c.stroke();
        c.lineWidth = ring; c.strokeStyle = st === 'traktor' ? '#2a9d8f' : '#343a40'; c.stroke();
        if (st !== 'traktor') { for (var i = 0; i < 18; i++) { var a = i * TAU / 18; M.kreis(c, Math.cos(a) * r.r, Math.sin(a) * r.r, 4, '#16161d', 0); } }
        c.beginPath(); c.arc(0, 0, r.r, -Math.PI / 2 - 0.14, -Math.PI / 2 + 0.14); c.lineWidth = ring; c.strokeStyle = r.marke || '#e63946'; c.lineCap = 'butt'; c.stroke();
        if (st === 'traktor') { M.kreis(c, r.r * Math.cos(0.6), r.r * Math.sin(0.6), 22, '#e63946', 5); }
        c.restore();
        var hr = r.r * (st === 'bus' || st === 'feuer' || st === 'lkw' ? 0.3 : 0.4);
        if (ry < 0.8) {
            M.ellipse(c, r.x, r.y + 6, hr * 1.2, hr * ry * 1.2 + 8, M.ton(r.nabe || '#d62828', -0.4), 5);
            M.ellipse(c, r.x, r.y - (hupeAn ? 0 : 6), hr * 1.2, hr * ry * 1.2 + 8, r.nabe || '#d62828', 5);
            M.icon(c, 'hupe', r.x, r.y - (hupeAn ? 0 : 6), Math.min(30, hr * 0.8));
        } else {
            var y = M.knopf(c, r.x, r.y - 6, hr, r.nabe || '#1d4ed8', hupeAn);
            if (r.zeichen === 'stern') { M.stern(c, r.x, y, hr * 0.6, '#ffd23f', 4); }
            else if (r.zeichen === 'herz') { M.herz(c, r.x, y, hr * 0.45, '#ffffff', 0); }
            else { M.icon(c, 'hupe', r.x, y, hr * 0.6); }
        }
    }
    // levers: 'joy' = joystick knob, 'schieber' = lever with a T-handle in a slot
    function maleHebel(s, c, h) {
        var w = s.hebelWert[h.id], ky = h.y0 + (h.y1 - h.y0) * w;
        if (h.stil === 'schieber') {
            M.box(c, h.x - 40, h.y0 - 50, 80, h.y1 - h.y0 + 100, 30, '#212529', 5);
            M.box(c, h.x - 10, h.y0, 20, h.y1 - h.y0, 10, '#495057', 0);
            for (var i = 0; i <= 4; i++) { var my = h.y0 + (h.y1 - h.y0) * i / 4; M.linie(c, h.x - 34, my, h.x - 22, my, '#adb5bd', 3); }
            M.box(c, h.x - 62, ky - 22, 124, 44, 20, h.farbe, 6);
            M.box(c, h.x - 50, ky - 16, 70, 12, 6, 'rgba(255,255,255,.35)', 0);
            hebelBild(c, h.bild, h.x, ky, 0.7);
            return;
        }
        var fuss = h.y1 + 40;
        M.ellipse(c, h.x, fuss, 48, 18, '#16161d', 4);
        M.linie(c, h.x, fuss, h.x, ky + 20, '#495057', 22);
        M.kreis(c, h.x, ky, 50, h.farbe, 6);
        M.kreis(c, h.x - 15, ky - 17, 14, 'rgba(255,255,255,.45)', 0);
        hebelBild(c, h.bild, h.x, ky + 2, 1);
    }
    function maleFahrhebel(s, c, f, stil) {
        var kx = f.x + s.fahr.ox, ky = f.y + s.fahr.oy;
        if (stil === 'knueppel') {      // helicopter stick: long, with a grip
            M.ellipse(c, f.x, f.y + 110, 60, 20, '#16161d', 4);
            M.linie(c, f.x, f.y + 110, kx, ky + 30, '#212529', 24);
            M.box(c, kx - 28, ky - 50, 56, 90, 22, '#343a40', 6);
            M.kreis(c, kx, ky - 40, 12, '#e63946', 3);
            M.box(c, kx - 22, ky - 6, 44, 10, 4, '#495057', 0);
            return;
        }
        M.linie(c, f.x, f.y + 20, kx, ky, '#495057', 20);
        M.kreis(c, kx, ky, 46, '#52b788', 6);
        M.kreis(c, kx - 14, ky - 16, 12, 'rgba(255,255,255,.45)', 0);
        c.save(); c.translate(kx, ky); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-16, 8); c.lineTo(0, -20); c.lineTo(16, 8); c.closePath(); c.fill(); c.restore();
    }
    function hebelBild(c, bild, x, y, sk) {
        c.save(); c.translate(x, y); c.scale(sk || 1, sk || 1); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round';
        if (bild === 'arm' || bild === 'hoch') {
            c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 24); c.stroke();
            c.beginPath(); c.moveTo(-11, -12); c.lineTo(0, -25); c.lineTo(11, -12); c.moveTo(-11, 12); c.lineTo(0, 25); c.lineTo(11, 12); c.stroke();
        } else if (bild === 'schaufel') {
            c.beginPath(); c.moveTo(-20, -12); c.lineTo(18, -12); c.quadraticCurveTo(20, 16, -2, 18); c.quadraticCurveTo(-20, 16, -20, -12); c.closePath(); c.fill();
            [-12, -2, 8].forEach(function (tx) { c.beginPath(); c.moveTo(tx - 4, 18); c.lineTo(tx, 26); c.lineTo(tx + 4, 18); c.fill(); });
        } else if (bild === 'gabel') {
            c.fillRect(-18, -20, 8, 40); c.fillRect(-18, 12, 40, 8); c.fillRect(-18, -2, 40, 8);
        } else if (bild === 'haken') {
            c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 4); c.arc(-8, 4, 8, 0, Math.PI * 0.9); c.stroke();
        } else if (bild === 'rutsche') {
            c.beginPath(); c.moveTo(-20, -16); c.lineTo(20, 16); c.stroke(); c.beginPath(); c.moveTo(-20, -4); c.lineTo(14, 22); c.stroke();
        } else if (bild === 'gas') {
            [-10, 8].forEach(function (dy) { c.beginPath(); c.moveTo(-16, dy + 8); c.lineTo(0, dy - 8); c.lineTo(16, dy + 8); c.stroke(); });
        }
        c.restore();
    }
    function maleMonitor(s, c, x, y, w, h) {
        M.box(c, x - w / 2, y - h / 2, w, h, 12, '#0b2b26', 4);
        c.save(); M.rr(c, x - w / 2, y - h / 2, w, h, 12); c.clip();
        c.strokeStyle = '#2dd36f'; c.lineWidth = 4; c.beginPath();
        var puls = s.t - s.monitorPuls < 0.6;
        for (var i = 0; i <= 60; i++) {
            var px = x - w / 2 + i * w / 60, q = ((i / 60) * 2 + s.t * 1.2) % 1;
            var aus = q > 0.42 && q < 0.5 ? Math.sin((q - 0.42) / 0.08 * TAU) * (puls ? 30 : 20) : 0;
            if (i === 0) { c.moveTo(px, y + 6 - aus); } else { c.lineTo(px, y + 6 - aus); }
        }
        c.stroke(); c.restore();
        var schlag = 1 + 0.15 * Math.max(0, Math.sin(s.t * TAU * 1.2)) + (puls ? 0.3 * (1 - (s.t - s.monitorPuls) / 0.6) : 0);
        M.herz(c, x + w / 2 - 24, y - h / 2 + 22, 12 * schlag, '#ff4d6d', 0);
    }
    function icon(c, name, x, y, g, s) {
        var eigen = { rundum: 1, glocke: 1, patient: 1, pfeife: 1, rueckwarn: 1, tuer: 1, stop: 1, heben: 1, trommel: 1, pflug: 1, such: 1, zugpfeife: 1, warn: 1, kamera: 1 };
        if (!eigen[name]) { M.icon(c, name, x, y, g); return; }
        if (name === 'patient') { M.kopf(c, x, y + 4, g * 0.6, 'opa'); M.herz(c, x + g * 0.62, y - g * 0.45, g * 0.25, '#fff', 0); return; }
        c.save(); c.translate(x, y); c.scale(g / 50, g / 50);
        c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
        switch (name) {
        case 'rundum':
            c.beginPath(); c.moveTo(-16, 16); c.lineTo(-12, -8); c.quadraticCurveTo(0, -24, 12, -8); c.lineTo(16, 16); c.closePath(); c.fill();
            c.fillRect(-22, 16, 44, 8);
            [-1, 1].forEach(function (sd) { c.beginPath(); c.moveTo(sd * 24, -2); c.lineTo(sd * 34, -6); c.moveTo(sd * 22, -16); c.lineTo(sd * 30, -24); c.stroke(); });
            break;
        case 'glocke': case 'stop':
            c.beginPath(); c.moveTo(-22, 14); c.quadraticCurveTo(-18, 10, -18, -4); c.quadraticCurveTo(-16, -24, 0, -24); c.quadraticCurveTo(16, -24, 18, -4); c.quadraticCurveTo(18, 10, 22, 14); c.closePath(); c.fill();
            c.beginPath(); c.arc(0, 20, 7, 0, TAU); c.fill(); c.fillRect(-3, -32, 6, 10);
            break;
        case 'pfeife': case 'zugpfeife':
            c.beginPath(); c.arc(-6, 6, 16, 0, TAU); c.fill(); c.fillRect(-6, -10, 34, 16);
            if (name === 'zugpfeife') { [0, 1, 2].forEach(function (i) { c.beginPath(); c.arc(30 + i * 6, -22 - i * 6, 6 + i * 2, 0, TAU); c.fill(); }); }
            break;
        case 'rueckwarn': case 'warn':
            c.beginPath(); c.moveTo(0, -24); c.lineTo(24, 20); c.lineTo(-24, 20); c.closePath(); c.stroke();
            if (name === 'rueckwarn') { c.fillRect(-3, -8, 6, 14); c.fillRect(-3, 10, 6, 5); }
            break;
        case 'tuer':
            c.strokeRect(-22, -28, 44, 56); c.beginPath(); c.moveTo(0, -28); c.lineTo(0, 28); c.stroke();
            c.beginPath(); c.moveTo(-34, 0); c.lineTo(-26, -8); c.moveTo(-34, 0); c.lineTo(-26, 8); c.moveTo(34, 0); c.lineTo(26, -8); c.moveTo(34, 0); c.lineTo(26, 8); c.stroke();
            break;
        case 'heben':
            c.fillRect(-18, -4, 36, 30); c.fillRect(-22, -10, 44, 8);
            c.beginPath(); c.moveTo(-12, -16); c.lineTo(0, -30); c.lineTo(12, -16); c.stroke();
            break;
        case 'trommel':
            c.beginPath(); c.ellipse(0, 0, 28, 20, -0.2, 0, TAU); c.stroke();
            c.beginPath(); c.moveTo(-18, -14); c.lineTo(-2, 18); c.moveTo(2, -18); c.lineTo(18, 14); c.stroke();
            break;
        case 'pflug':
            c.beginPath(); c.moveTo(-26, -18); c.lineTo(10, -18); c.lineTo(10, 6); c.stroke();
            c.beginPath(); c.moveTo(-6, 4); c.quadraticCurveTo(10, 4, 24, 22); c.lineTo(-4, 22); c.closePath(); c.fill();
            break;
        case 'such':
            c.beginPath(); c.moveTo(-26, -10); c.lineTo(-6, -18); c.lineTo(-6, 18); c.lineTo(-26, 10); c.closePath(); c.fill();
            [-14, 0, 14].forEach(function (d) { c.beginPath(); c.moveTo(4, d); c.lineTo(26, d * 1.6); c.stroke(); });
            break;
        case 'kamera':
            c.fillRect(-26, -16, 40, 32); c.beginPath(); c.moveTo(14, -6); c.lineTo(28, -16); c.lineTo(28, 16); c.lineTo(14, 6); c.closePath(); c.fill();
            break;
        }
        c.restore();
    }
    function teddy(c, x, y, sk, winkel) {
        c.save(); c.translate(x, y); c.rotate(-winkel * 0.6); c.scale(sk, sk);
        var f = '#c68642';
        M.kreis(c, -16, -20, 9, f, 3); M.kreis(c, 16, -20, 9, f, 3);
        M.ellipse(c, 0, 18, 18, 20, f, 3);
        M.kreis(c, -16, 10, 7, f, 3); M.kreis(c, 16, 10, 7, f, 3);
        M.kreis(c, 0, -6, 18, f, 3);
        M.ellipse(c, 0, 0, 8, 6, '#e9c6a0', 0);
        M.kreis(c, 0, -2, 2.5, M.LINIE, 0);
        M.kreis(c, -6, -10, 2.5, M.LINIE, 0); M.kreis(c, 6, -10, 2.5, M.LINIE, 0);
        M.herz(c, 0, 18, 7, '#e63946', 0);
        c.restore();
    }
    // small mascot per vehicle, hanging from the roof (fz.maskott = { x(W), y, l, art })
    function maskottPos(s) {
        var m = FZG[s.fz].maskott; if (!m || s.garage) { return null; }
        var a = s.teddy.a, ax = m.x(s.w);
        return { x: ax + Math.sin(a) * m.l, y: m.y + Math.cos(a) * m.l, ax: ax, ay: m.y, art: m.art };
    }
    function maleMaskott(s, c) {
        var p = maskottPos(s); if (!p) { return; }
        M.linie(c, p.ax, p.ay, p.x, p.y - 18, '#f8f9fa', 3);
        c.save(); c.translate(p.x, p.y); c.rotate(-s.teddy.a * 0.6);
        if (p.art === 'helm') {
            c.beginPath(); c.arc(0, 8, 24, Math.PI, TAU); c.closePath(); M.fuell(c, '#f1f3f5', 4);
            M.ellipse(c, 0, 8, 32, 6, '#f1f3f5', 4); c.fillStyle = '#f9e900'; c.fillRect(-22, -4, 44, 6);
        } else if (p.art === 'stern') { M.stern(c, 0, 0, 22, '#ffd23f', 4); }
        else if (p.art === 'wimpel') {
            M.poly(c, [-40, -16, 40, -16, 0, 50], '#e63946', 4); M.stern(c, 0, 0, 12, '#ffd23f', 0);
        } else if (p.art === 'wuerfel') {
            M.box(c, -20, -20, 40, 40, 8, '#ffffff', 4); [[-9, -9], [9, 9], [0, 0]].forEach(function (q) { M.kreis(c, q[0], q[1], 4, M.LINIE, 0); });
        } else if (p.art === 'hufeisen') {
            c.beginPath(); c.arc(0, 0, 20, 0.2, Math.PI - 0.2, true); c.lineWidth = 10; c.strokeStyle = '#adb5bd'; c.stroke();
        } else if (p.art === 'flugzeug') {
            M.ellipse(c, 0, 0, 34, 10, '#4cc9f0', 4); M.poly(c, [-6, -2, 12, -2, 2, -30], '#4cc9f0', 3); M.poly(c, [-28, 0, -20, 0, -30, -16], '#4cc9f0', 3);
        } else { teddy(c, 0, 0, 0.9, 0); }
        c.restore();
    }
    function maleWetterKnoepfe(s, c) {
        s.L.wetter.forEach(function (w) {
            var gedr = s.wetter === w.id || s.t - (s.druck['w_' + w.id] || -9) < 0.18;
            var y = M.knopf(c, w.x, w.y, w.r, w.farbe, gedr);
            M.icon(c, w.icon, w.x, y, w.r * 0.62);
            if (s.wetter === w.id) { c.beginPath(); c.arc(w.x, w.y + 4, w.r + 9, 0, TAU); c.lineWidth = 6; c.strokeStyle = '#ffffff'; c.stroke(); }
        });
    }
    // a truck cab frame: nearly vertical pillars, thick roof edge; opts.mitte = centre pillar
    function lkwRahmen(s, c, farbe, mitte) {
        var W = s.w;
        c.fillStyle = farbe;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, FUSS + 10); c.lineTo(52, FUSS + 10); c.lineTo(70, 40); c.lineTo(70, 0); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(W, 0); c.lineTo(W, FUSS + 10); c.lineTo(W - 52, FUSS + 10); c.lineTo(W - 70, 40); c.lineTo(W - 70, 0); c.closePath(); c.fill();
        c.fillRect(0, 0, W, 40);
        if (mitte) { M.box(c, W / 2 - 15, 30, 30, FUSS - 20, 8, farbe, 6); }
        c.strokeStyle = M.LINIE; c.lineWidth = 6;
        c.beginPath(); c.moveTo(52, FUSS + 10); c.lineTo(70, 40); c.lineTo(W - 70, 40); c.lineTo(W - 52, FUSS + 10); c.stroke();
    }
    function autoRahmen(s, c, farbe, kurve, schraeg) {
        var W = s.w;
        c.fillStyle = farbe;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, kurve + 50); c.quadraticCurveTo(W / 2, kurve - 30, 0, kurve + 50); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, FUSS + 10); c.lineTo(schraeg[0], FUSS + 10); c.lineTo(schraeg[1], kurve + 20); c.lineTo(schraeg[1] - 70, kurve); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(W, 0); c.lineTo(W, FUSS + 10); c.lineTo(W - schraeg[0], FUSS + 10); c.lineTo(W - schraeg[1], kurve + 20); c.lineTo(W - schraeg[1] + 70, kurve); c.closePath(); c.fill();
        c.strokeStyle = M.LINIE; c.lineWidth = 6;
        c.beginPath(); c.moveTo(schraeg[0], FUSS + 10); c.lineTo(schraeg[1], kurve + 20); c.quadraticCurveTo(W / 2, kurve - 30, W - schraeg[1], kurve + 20); c.lineTo(W - schraeg[0], FUSS + 10); c.stroke();
    }
    function blaulichtKante(s, c, y, x0, x1) {
        if (!s.an.sirene) { return; }
        var an = Math.sin(s.t * 12.5) > 0, m = (x0 + x1) / 2;
        c.fillStyle = an ? 'rgba(70,140,255,.85)' : 'rgba(70,140,255,.25)'; c.fillRect(x0, y, m - x0 - 10, 12);
        c.fillStyle = !an ? 'rgba(70,140,255,.85)' : 'rgba(70,140,255,.25)'; c.fillRect(m + 10, y, x1 - m - 10, 12);
    }
    // tow truck: black-yellow warning band over the glass and two big orange beacons on the roof edge
    function warnBand(s, c) {
        var W = s.w, i;
        c.save(); c.beginPath(); c.rect(70, 40, W - 140, 30); c.clip();
        c.fillStyle = '#ffc300'; c.fillRect(70, 40, W - 140, 30); c.fillStyle = '#212529';
        for (i = 60; i < W; i += 50) { c.beginPath(); c.moveTo(i, 70); c.lineTo(i + 25, 70); c.lineTo(i + 55, 40); c.lineTo(i + 30, 40); c.fill(); }
        c.restore();
        M.linie(c, 70, 70, W - 70, 70, M.LINIE, 5);
        [190, W - 190].forEach(function (x, j) {
            var an = s.an.sirene && Math.sin(s.t * 12.5 + j * Math.PI) > 0;
            if (an) { M.kreis(c, x, 70, 70, 'rgba(255,159,28,.4)', 0); }
            c.beginPath(); c.moveTo(x - 34, 72); c.quadraticCurveTo(x - 34, 22, x, 22); c.quadraticCurveTo(x + 34, 22, x + 34, 72); c.closePath();
            M.fuell(c, an ? '#ffd08a' : '#f77f00', 5);
            M.box(c, x - 40, 66, 80, 14, 4, '#495057', 4);
        });
    }
    function rundumKante(s, c, y) {
        if (!s.an.sirene) { return; }
        var g = c.createRadialGradient(s.w / 2 + Math.sin(s.t * 6) * 300, y, 0, s.w / 2 + Math.sin(s.t * 6) * 300, y, 320);
        g.addColorStop(0, 'rgba(255,159,28,.55)'); g.addColorStop(1, 'rgba(255,159,28,0)');
        c.fillStyle = g; c.fillRect(0, 0, s.w, y + 300);
    }

    // =================================================================================================
    // the twelve vehicles
    // =================================================================================================

    // ---------- 1 Feuerwehr ----------
    FZG.feuerwehr = {
        name: 'Feuerwehr', satz: 'Du fährst jetzt die Feuerwehr!', welt: 'land', kamera: { hor: 228, h0: 440, fuss: 606 },
        vmax: 18, motor: 'lkw', sirene: 'feuerwehr', hupe: 'lkw', licht: '#1e6bff', antrieb: 'pedal', boden: '#8fca6a',
        pool: ['feuer', 'feuer', 'feuer', 'enten', 'reh', 'bahn', 'tunnel', 'bruecke', 'ampel'],
        wisch: [[0.27, 330], [0.62, 330]],
        aussen: { typ: 'feuerwehr', fenster: { x: 175, y: -150 } },
        maskott: { x: function (W) { return W / 2 + 60; }, y: 40, l: 70, art: 'helm' },
        bau: function (s, L, W) {
            var cols = [W - 311, W - 193, W - 75];
            L.gas = { x: cols[0] - 140, y: 905, w: 100, h: 170 };
            L.bremse = { x: L.gas.x - 116, y: 920, w: 100, h: 140 };
            L.gang = { x: L.bremse.x - 100, y: 905 };
            L.rad = { x: Math.max(390, Math.min(W * 0.3, L.gang.x - 270)), y: 935, r: 220, ry: 0.42, stil: 'feuer', nabe: '#d62828', marke: '#d62828' };
            L.tacho = { x: L.rad.x, y: 690, r: 58 };
            L.panel = { x: cols[0] - 62, y: 645, w: cols[2] - cols[0] + 124, h: 232 };
            kn(s, 'sirene', cols[0], 705, 52, 'sirene', '#e63946', 'toggle', 'wippe');
            kn(s, 'licht', cols[1], 705, 52, 'licht', '#f4a261', 'toggle', 'wippe');
            kn(s, 'wischer', cols[2], 705, 52, 'wischer', '#4361ee', 'toggle', 'wippe');
            kn(s, 'blinkL', cols[0], 818, 52, 'pfeilL', '#2a9d8f', 'toggle', 'wippe');
            kn(s, 'radio', cols[1], 818, 52, 'note', '#9b5de5', 'tap', 'wippe');
            kn(s, 'blinkR', cols[2], 818, 52, 'pfeilR', '#2a9d8f', 'toggle', 'wippe');
            L.tank = { x: cols[0], y: 935, w: 58, h: 112 };
            kn(s, 'wasser', cols[1], 932, 56, 'wasser', '#00b4d8', 'halten');
            kn(s, 'glocke', cols[2], 932, 50, 'glocke', '#ffb703');
            prop(s, 'helm', L.gang.x + 20, 640, 50);
            prop(s, 'hoerer', L.bremse.x + 22, 648, 46);
            prop(s, 'notruf', L.gas.x + 26, 650, 50);
            prop(s, 'kollege', W - 175, 470, 120);
            prop(s, 'gang', L.gang.x, L.gang.y - 70, 46);
        },
        vorne: function (s, c) {
            if (!s.spritzt || !s.strahl) { return; }
            var x0 = s.w / 2, y0 = 26, z = s.strahl, mx = (x0 + z.x) / 2, my = Math.min(y0, z.y) - 30;
            c.save(); c.lineCap = 'round';
            c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, z.x, z.y);
            c.lineWidth = 36; c.strokeStyle = 'rgba(144,224,239,.55)'; c.stroke();
            c.lineWidth = 18; c.strokeStyle = 'rgba(202,240,248,.9)'; c.stroke();
            c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.setLineDash([24, 30]); c.lineDashOffset = -s.t * 900; c.stroke(); c.setLineDash([]);
            c.restore();
        },
        rahmen: function (s, c) {
            var W = s.w, t = s.t;
            lkwRahmen(s, c, '#7a1414', true);
            blaulichtKante(s, c, 34, 70, W - 70);
            if (s.spritzt) { M.box(c, W / 2 - 26, 14, 52, 30, 8, '#adb5bd', 5); M.box(c, W / 2 - 12, 34, 24, 18, 4, '#868e96', 4); }
            seitenSpiegel(s, c, 18, 150, 112, 190, true, null, '#d62828');
            seitenSpiegel(s, c, W - 130, 150, 112, 190, false, null, '#d62828');
            var g = s.gast && s.gast.art === 'kollege';
            c.save(); c.beginPath(); c.rect(W / 2 + 15, 40, W, FUSS); c.clip();
            M.person(c, W - 190, FUSS + 245, 2.35, 'feuerwehr', { winken: g ? 1 : 0, t: t, mundAuf: g && Math.sin(t * 10) > 0, blick: -1 });
            c.restore();
        },
        statisch: function (s, c, W) {
            var L = s.L;
            panelFlach(c, W, FUSS - 8, '#a52a2a', '#5c1414', '#2b2d42');
            c.strokeStyle = '#3d405b'; c.lineWidth = 3;
            for (var x = 10; x < W; x += 24) { c.beginPath(); c.moveTo(x, FUSS); c.lineTo(x + 8, FUSS + 26); c.stroke(); }
            haube(c, L, 110, '#3d1010', FUSS + 28);
            var P = L.panel;
            M.box(c, P.x, P.y, P.w, P.h, 18, '#495057', 6);
            [[P.x + 14, P.y + 14], [P.x + P.w - 14, P.y + 14], [P.x + 14, P.y + P.h - 14], [P.x + P.w - 14, P.y + P.h - 14]].forEach(function (q) { M.kreis(c, q[0], q[1], 6, '#adb5bd', 2); });
            M.box(c, L.tank.x - L.tank.w / 2 - 10, L.tank.y - L.tank.h / 2 - 22, L.tank.w + 20, L.tank.h + 40, 16, '#343a40', 5);
            pedalMulden(c, L, '#3d1010');
            M.ellipse(c, L.gang.x, L.gang.y + 70, 44, 16, '#2b2d42', 4);
        },
        dynamisch: function (s, c) {
            var L = s.L, t = s.t, g = L.gang, sch = gedrueckt(s, 'p_gang') ? 14 : 0;
            M.linie(c, g.x, g.y + 70, g.x + 10 - sch, g.y - 50, '#495057', 14);
            M.kreis(c, g.x + 10 - sch, g.y - 62, 30, '#212529', 5);
            var hp = pp(s, 'helm'), hb = gedrueckt(s, 'p_helm') ? -14 : 0;
            c.save(); c.translate(hp.x, hp.y + 6 + hb);
            c.beginPath(); c.arc(0, 0, 44, Math.PI, TAU); c.closePath(); M.fuell(c, '#f1f3f5', 5);
            M.ellipse(c, 6, 0, 62, 11, '#f1f3f5', 5);
            c.fillStyle = '#f9e900'; c.fillRect(-40, -20, 80, 10);
            M.box(c, -26, -2, 52, 16, 6, 'rgba(255,200,60,.75)', 3);
            c.restore();
            var ho = pp(s, 'hoerer'), hh = gedrueckt(s, 'p_hoerer') ? -30 : 0, i;
            c.beginPath();
            for (i = 0; i <= 30; i++) { var q = i / 30; c[i ? 'lineTo' : 'moveTo'](ho.x + 20 + Math.sin(q * 26) * 8, ho.y + 18 + hh * (1 - q) + q * 60); }
            c.lineWidth = 4; c.strokeStyle = '#212529'; c.stroke();
            c.save(); c.translate(ho.x, ho.y + hh); c.rotate(-0.3); M.box(c, -14, -36, 28, 72, 12, '#212529', 4); M.box(c, -10, -28, 20, 14, 4, '#495057', 0); c.restore();
            var nr = pp(s, 'notruf'), an = gedrueckt(s, 'p_notruf') && Math.sin(t * 30) > 0;
            M.box(c, nr.x - 56, nr.y - 28, 112, 56, 10, '#16161d', 5);
            M.text(c, '112', nr.x, nr.y + 2, 38, an ? '#ffffff' : '#ff3b30');
            var T = L.tank, h = (T.h - 8) * s.tank;
            M.box(c, T.x - T.w / 2, T.y - T.h / 2, T.w, T.h, 12, '#e9ecef', 4);
            c.save(); M.rr(c, T.x - T.w / 2, T.y - T.h / 2, T.w, T.h, 12); c.clip();
            c.fillStyle = s.tank < 0.2 && Math.sin(t * 8) > 0 ? '#ff8fa3' : '#4cc9f0';
            c.fillRect(T.x - T.w / 2, T.y + T.h / 2 - 4 - h, T.w, h + 4);
            c.restore();
            M.rr(c, T.x - T.w / 2, T.y - T.h / 2, T.w, T.h, 12); c.lineWidth = 5; c.strokeStyle = M.LINIE; c.stroke();
            M.icon(c, 'wasser', T.x, T.y - T.h / 2 - 2, 13, '#4cc9f0');
        },
        knopf: function (s, id) {
            if (id === 'glocke') { AF.ton.spiel('glocke', { n: 10 }); return true; }
            if (id === 'wasser') {
                if (s.tank <= 0.02) { AF.ton.spiel('falsch'); AF.stimme.sag('Der Tank ist leer!'); return true; }
                s.spritzt = true; s.strahl = null;
                if (!s.wasserTon) { s.wasserTon = AF.ton.schleife('wasser'); }
                return true;
            }
            return false;
        },
        prop: function (s, q) {
            if (q.id === 'helm') { AF.ton.spiel('klong'); s.fx.spritz('stern', q.x, q.y - 30, 4, { streu: 120, r: 0.6 }); return true; }
            if (q.id === 'notruf') { AF.ton.spiel('glocke', { n: 5 }); return true; }
            if (q.id === 'kollege') { gast(s, 'kollege'); return true; }
            if (q.id === 'gang') { AF.ton.spiel('klick'); AF.ton.spiel('motorstart'); return true; }
            return false;
        },
        schritt: function (s, dt) { if (s.spritzt) { spritzen(s, dt); } }
    };
    function spritzen(s, dt) {
        if (s.tank <= 0) {
            s.spritzt = false; stopp(s, 'wasserTon');
            AF.ton.spiel('falsch');
            var feuerDa = s.obj.some(function (o) { return o.typ === 'feuer' && o.staerke > 0 && o.d < 20; });
            AF.stimme.sag(feuerDa ? 'Der Tank ist leer! Da ist ein Hydrant!' : 'Der Tank ist leer! Wir suchen einen Hydranten.', { vorrang: true });
            if (feuerDa && !s.obj.some(function (o) { return o.typ === 'hydrant' && o.phase !== 'fertig'; })) { obj(s, 'hydrant', s.strecke + 3.6, -1.32, { phase: 'warten', halt: 3.6 }); }
            else { s.erzwingen = 'hydrant'; }
            return;
        }
        s.tank = Math.max(0, s.tank - dt * 0.16);
        var feuer = null;
        s.obj.forEach(function (o) { if (o.typ === 'feuer' && o.staerke > 0 && o.d < 28 && o.d > 1.2) { feuer = o; } });
        var zx, zy;
        if (feuer) { zx = xV(s, feuer.d, feuer.x); zy = yV(feuer.d) - F / feuer.d * 0.35; }
        else { zx = s.w / 2 + s.lenk * 60; zy = HOR + 50; }
        s.strahl = { x: AF.hin(s.strahl ? s.strahl.x : zx, zx, dt, 6), y: AF.hin(s.strahl ? s.strahl.y : zy, zy, dt, 6) };
        if (Math.random() < 0.6) { if (feuer) { weltFx(s, 'wasser', feuer.d, feuer.x, 0.45, 2, { seit: 0.6 }); } else { s.fx.spritz('wasser', s.strahl.x, s.strahl.y, 2, { vy: -150, streu: 140 }); } }
        if (feuer && Math.abs(s.strahl.x - zx) < 60) {
            feuer.staerke -= dt * 0.42;
            if (Math.random() < 0.3) { weltFx(s, 'dampf', feuer.d, feuer.x, 0.4, 1); }
            if (feuer.staerke <= 0) {
                feuer.staerke = 0; AF.ton.spiel('zisch');
                weltFx(s, 'dampf', feuer.d, feuer.x, 0.4, 12, { seit: 0.4, streu: 0.3 });
                AF.feier({ gross: true, x: s.w / 2, y: HOR + 20, lob: false });
                AF.stimme.sag('Feuer aus! Super gemacht!', { vorrang: true });
                s.hinweis = null;
            }
        }
    }

    // ---------- 2 Polizei ----------
    FZG.polizei = {
        name: 'Polizei', satz: 'Du fährst jetzt die Polizei!', welt: 'stadt', kamera: { hor: 300, h0: 190, fuss: 560 },
        vmax: 24, motor: 'auto', sirene: 'polizei', hupe: 'auto', licht: '#1e6bff', antrieb: 'pedal', boden: '#c9ced6',
        pool: ['zebra', 'zebra', 'ampel', 'ampel', 'enten', 'tunnel', 'bruecke', 'tankstelle'],
        wisch: [[0.36, 290], [0.6, 290]],
        aussen: { typ: 'polizei', fenster: { x: 40, y: -128 } },
        maskott: { x: function (W) { return W / 2; }, y: 116, l: 50, art: 'stern' },
        bau: function (s, L, W) {
            L.kelle = { x: W - 145, y: 838, r: 92 };
            var cols = reihe(W, 4, 300, 118);
            L.nav = { x: (cols[0] + cols[3]) / 2, y: 642, w: 3 * 118 + 96, h: 104 };
            L.gas = { x: cols[0] - 120, y: 905, w: 88, h: 150 };
            L.bremse = { x: L.gas.x - 102, y: 915, w: 88, h: 124 };
            L.rad = { x: Math.max(290, (150 + L.bremse.x - 50) / 2), y: 868, r: 122, stil: 'auto', nabe: '#005fa3', zeichen: 'stern', marke: '#005fa3' };
            L.tacho = { x: L.rad.x, y: 640, r: 46 };
            kn(s, 'sirene', cols[0], 775, 52, 'sirene', '#005fa3', 'toggle');
            kn(s, 'licht', cols[1], 775, 52, 'licht', '#f4a261', 'toggle');
            kn(s, 'wischer', cols[2], 775, 52, 'wischer', '#4361ee', 'toggle');
            kn(s, 'radio', cols[3], 775, 52, 'note', '#9b5de5');
            kn(s, 'blinkL', cols[0], 892, 52, 'pfeilL', '#2a9d8f', 'toggle');
            kn(s, 'blinkR', cols[1], 892, 52, 'pfeilR', '#2a9d8f', 'toggle');
            kn(s, 'funk', cols[2], 892, 52, 'funk', '#577590');
            kn(s, 'pfeife', cols[3], 892, 52, 'pfeife', '#ffb703');
            kn(s, 'kelle', L.kelle.x, L.kelle.y, L.kelle.r, 'kelle', '#e63946', 'tap', 'kelle');
            prop(s, 'muetze', L.rad.x + 190, 598, 50);
            prop(s, 'nav', L.nav.x, L.nav.y, 60);
            prop(s, 'spiegel', W / 2, 70, 120);
        },
        vorne: function (s, c) {
            var W = s.w, y0 = 448;
            c.beginPath(); c.moveTo(-20, FUSS + 10); c.lineTo(-20, y0 + 70); c.quadraticCurveTo(W / 2, y0 - 40, W + 20, y0 + 70); c.lineTo(W + 20, FUSS + 10); c.closePath();
            var g = c.createLinearGradient(0, y0, 0, FUSS); g.addColorStop(0, '#dfe6ee'); g.addColorStop(1, '#b8c4d2');
            c.fillStyle = g; c.fill(); c.lineWidth = 6; c.strokeStyle = M.LINIE; c.stroke();
            c.save(); c.clip();
            c.fillStyle = '#005fa3'; c.beginPath(); c.moveTo(W * 0.28, FUSS + 10); c.lineTo(W * 0.42, y0 + 10); c.lineTo(W * 0.5, y0 + 4); c.lineTo(W * 0.4, FUSS + 10); c.fill();
            c.fillStyle = '#e6f032'; c.beginPath(); c.moveTo(W * 0.42, FUSS + 10); c.lineTo(W * 0.51, y0 + 4); c.lineTo(W * 0.54, y0 + 4); c.lineTo(W * 0.46, FUSS + 10); c.fill();
            if (blinkt(s)) { var rg = c.createRadialGradient(W * 0.5, y0 + 50, 5, W * 0.5, y0 + 50, 300); rg.addColorStop(0, 'rgba(60,120,255,.75)'); rg.addColorStop(1, 'rgba(60,120,255,0)'); c.fillStyle = rg; c.fillRect(0, y0 - 40, W, FUSS - y0 + 60); }
            c.restore();
            if (s.kelleHoch > 0.02) {
                var kx = W - 250, ky = FUSS + 40 - s.kelleHoch * 300;
                M.linie(c, W + 40, FUSS + 60, kx + 30, ky + 120, '#1f3560', 46);
                M.kreis(c, kx + 30, ky + 120, 26, M.F.haut, 5);
                kelle(c, kx, ky, 1.1);
            }
        },
        rahmen: function (s, c) {
            var W = s.w;
            autoRahmen(s, c, '#2b2d42', 60, [80, 330]);
            M.poly(c, [0, 210, 40, 200, 150, 440, 0, 470], 'rgba(189,224,254,.55)', 4);
            M.poly(c, [W, 210, W - 40, 200, W - 150, 440, W, 470], 'rgba(189,224,254,.55)', 4);
            innenSpiegel(s, c, W / 2, 32, 260, 76, function (c2, x, y, w, h) {
                c2.fillStyle = '#6c757d'; c2.fillRect(x, y, w, h);
                c2.fillStyle = '#bde0fe'; c2.fillRect(x + 20, y + 6, w - 40, 34);
                var bellt = s.gast && s.gast.art === 'hund', hopp = bellt ? Math.abs(Math.sin(s.t * 12)) * 6 : 0;
                M.hund(c2, x + w / 2 - 70, y + h + 36 - hopp, 0.85, { t: s.t, mundAuf: bellt && Math.sin(s.t * 14) > 0, blick: 1 });
            });
        },
        statisch: function (s, c, W) {
            var L = s.L;
            panelRund(c, W, FUSS, '#3d405b', '#212529');
            c.fillStyle = '#005fa3'; c.fillRect(0, FUSS + 46, W, 8);
            haube(c, L, 80, '#16161d', FUSS + 6);
            M.box(c, L.nav.x - L.nav.w / 2 - 18, L.nav.y - L.nav.h / 2 - 14, L.nav.w + 36, 400, 22, '#2b2d42', 6);
            M.box(c, L.kelle.x - 110, L.kelle.y - 110, 220, 240, 30, '#16161d', 5);
            pedalMulden(c, L, '#16161d');
        },
        dynamisch: function (s, c) {
            var L = s.L, N = L.nav;
            bildschirm(c, N.x, N.y, N.w, N.h, function (c2, x, y, w, h) {
                c2.fillStyle = '#1b3a5c'; c2.fillRect(x, y, w, h);
                var off = (s.strecke * 6) % 60, i;
                c2.strokeStyle = '#3e6a96'; c2.lineWidth = 10;
                for (i = -1; i < 10; i++) { var px = x + i * 60 - off; c2.beginPath(); c2.moveTo(px, y); c2.lineTo(px, y + h); c2.stroke(); }
                c2.beginPath(); c2.moveTo(x, y + h / 2 - 18); c2.lineTo(x + w, y + h / 2 - 18); c2.stroke();
                c2.strokeStyle = '#4cc9f0'; c2.lineWidth = 8; c2.beginPath(); c2.moveTo(x, y + h / 2 + 20); c2.lineTo(x + w / 2, y + h / 2 + 20); c2.lineTo(x + w / 2 + 20, y + h / 2 - 18); c2.lineTo(x + w, y + h / 2 - 18); c2.stroke();
                M.poly(c2, [x + w / 2 - 14, y + h / 2 + 34, x + w / 2, y + h / 2 + 4, x + w / 2 + 14, y + h / 2 + 34], '#ff3b30', 3);
            });
            var mp = pp(s, 'muetze'), hb = gedrueckt(s, 'p_muetze') ? -14 : 0;
            c.save(); c.translate(mp.x, mp.y + hb);
            M.box(c, -46, -36, 92, 34, 12, '#2c4f8c', 5); M.box(c, -48, -8, 96, 12, 5, '#ffffff', 4);
            M.ellipse(c, 14, 6, 56, 10, '#1b1b2f', 0); M.stern(c, 0, -20, 11, '#ffd23f', 0);
            c.restore();
        },
        knopf: function (s, id) {
            if (id === 'pfeife') { AF.ton.spiel('pfiff', { lang: true }); s.autos.forEach(function (a) { if (a.d < 25) { a.huepf = s.t; } }); return true; }
            if (id === 'kelle') { AF.ton.spiel('pfiff'); AF.stimme.sag('Halt, Polizei!', { vorrang: true, hoehe: 0.95 }); s.kelleBis = s.t + 6; return true; }
            return false;
        },
        prop: function (s, q) {
            if (q.id === 'spiegel') { gast(s, 'hund'); return true; }
            if (q.id === 'nav') { AF.ton.spiel('dingdong'); AF.stimme.sag('Wir fahren durch die Stadt!', { vorrang: true }); return true; }
            return false;
        },
        schritt: function (s, dt) { s.kelleHoch = AF.hin(s.kelleHoch, s.t < s.kelleBis ? 1 : 0, dt, 6); }
    };

    // ---------- 3 Bagger ----------
    FZG.bagger = {
        name: 'Bagger', satz: 'Du fährst jetzt den Bagger!', welt: 'baustelle', kamera: { hor: 262, h0: 330, fuss: 640 },
        vmax: 3.2, motor: 'bagger', sirene: null, rundum: true, hupe: 'bagger', licht: '#ff9f1c', antrieb: 'fahrhebel', rumpeln: true, boden: '#c49a6c',
        wisch: [[0.42, 420]],
        aussen: { typ: 'bagger', fenster: { x: 72, y: -200 }, z: { arm1: 0.8, arm2: 1.8 } },
        maskott: null,
        bau: function (s, L, W) {
            hebel(s, 'h1', 300, 742, 935, '#e63946', 'arm', 'joy', 0.25);
            hebel(s, 'h2', W - 362, 742, 935, '#4361ee', 'schaufel', 'joy', 0.5);
            L.fahr = { x: W / 2 - 20, y: 880, hub: 92 };
            var c2 = [W - 172, W - 64];
            kn(s, 'sirene', c2[0], 714, 48, 'rundum', '#f77f00', 'toggle');
            kn(s, 'hupe', c2[1], 714, 48, 'hupe', '#e63946');
            kn(s, 'rueckwarn', c2[0], 824, 48, 'rueckwarn', '#ffb703', 'toggle');
            kn(s, 'licht', c2[1], 824, 48, 'licht', '#f4a261', 'toggle');
            kn(s, 'wischer', c2[0], 934, 48, 'wischer', '#4361ee', 'toggle');
            kn(s, 'radio', c2[1], 934, 48, 'note', '#9b5de5');
            prop(s, 'helmHaken', 112, 330, 56);
            prop(s, 'thermos', W / 2 - 230, 668, 42);
            prop(s, 'kamera', W / 2 + 200, 670, 60);
            prop(s, 'funk', W / 2 + 345, 668, 40);
        },
        betreten: function (s) { s.hydraulik = AF.ton.schleife('hydraulik'); },
        wecken: function (s) { if (!s.hydraulik || !s.hydraulik.laeuft) { s.hydraulik = AF.ton.schleife('hydraulik'); } },
        vorne: function (s, c) {
            var W = s.w;
            [-1, 1].forEach(function (sd) {
                c.save(); c.translate(sd < 0 ? 0 : W, FUSS); c.scale(sd < 0 ? 1 : -1, 1);
                c.beginPath(); c.moveTo(-10, -96); c.lineTo(250, -60); c.lineTo(280, 20); c.lineTo(-10, 20); c.closePath();
                M.fuell(c, '#3d405b', 6);
                c.save(); c.clip();
                var off = (s.strecke * 160) % 46;
                c.fillStyle = '#2b2d42';
                for (var i = -2; i < 8; i++) { var px = i * 46 - off; c.beginPath(); c.moveTo(px, -96 + px * 0.14); c.lineTo(px + 24, -96 + (px + 24) * 0.14); c.lineTo(px + 34, 20); c.lineTo(px + 10, 20); c.fill(); }
                c.restore(); c.restore();
            });
            maleArm3D(s, c);
            rundumKante(s, c, 0);
        },
        rahmen: function (s, c) {
            var W = s.w;
            c.fillStyle = '#343a40';
            c.fillRect(0, 0, 76, FUSS + 10); c.fillRect(W - 76, 0, 76, FUSS + 10); c.fillRect(0, 0, W, 34);
            c.strokeStyle = M.LINIE; c.lineWidth = 6; c.strokeRect(76, 34, W - 152, FUSS - 30);
            c.fillStyle = '#ffc300'; c.fillRect(0, 0, 18, FUSS + 10); c.fillRect(W - 18, 0, 18, FUSS + 10);
            [78, 140].forEach(function (y) { M.box(c, 60, y, W - 120, 22, 10, '#495057', 5); });
            for (var x = 240; x < W - 200; x += 260) { M.box(c, x, 30, 18, 134, 6, '#495057', 4); }
            var hk = pp(s, 'helmHaken');
            var w = s.helmWackel ? Math.sin((s.t - s.helmWackel) * 12) * Math.max(0, 1 - (s.t - s.helmWackel)) * 0.4 : 0;
            M.box(c, 60, hk.y - 74, 22, 12, 4, '#adb5bd', 3);
            c.save(); c.translate(hk.x - 30, hk.y - 64); c.rotate(w);
            c.beginPath(); c.arc(30, 40, 46, Math.PI, TAU); c.closePath(); M.fuell(c, '#ffc300', 5);
            M.ellipse(c, 30, 40, 60, 10, '#ffc300', 5); M.box(c, 24, -4, 12, 40, 4, '#ffd84d', 0);
            c.restore();
        },
        statisch: function (s, c, W) {
            var L = s.L;
            c.fillStyle = '#2b2d42'; c.fillRect(-10, FUSS, W + 20, 1000);
            M.box(c, -10, FUSS - 6, W + 20, 70, 0, '#6c757d', 6);
            c.fillStyle = '#ffc300'; c.fillRect(0, FUSS + 58, W, 8);
            M.box(c, W / 2 - 170, FUSS + 150, 300, 400, 60, '#212529', 6);
            s.hebel.forEach(function (h) {
                M.box(c, h.x - 90, h.y1 - 30, 180, 140, 30, '#16161d', 6);
                M.box(c, h.x - 70, h.y0 - 70, 140, h.y1 - h.y0 + 120, 40, '#343a40', 5);
            });
            var f = L.fahr;
            M.box(c, f.x - f.hub - 50, f.y - f.hub - 50, (f.hub + 50) * 2, f.hub + 110, 36, '#343a40', 5);
            M.box(c, f.x - 14, f.y - f.hub, 28, f.hub + 10, 12, '#16161d', 0);
            M.box(c, f.x - f.hub, f.y - 14, f.hub * 2, 28, 12, '#16161d', 0);
            M.box(c, W - 236, FUSS + 72, 236, 1000, 26, '#495057', 6);
        },
        dynamisch: function (s, c) {
            var t = s.t, i;
            var th = pp(s, 'thermos');
            M.box(c, th.x - 18, th.y - 46, 36, 70, 10, '#adb5bd', 4); M.box(c, th.x - 22, th.y - 56, 44, 16, 6, '#e63946', 4);
            var km = pp(s, 'kamera');
            bildschirm(c, km.x, km.y - 4, 124, 68, function (c2, x, y, w, h) {
                c2.fillStyle = '#9ad8ff'; c2.fillRect(x, y, w, 30); c2.fillStyle = '#c49a6c'; c2.fillRect(x, y + 30, w, 40);
                c2.strokeStyle = '#52b788'; c2.lineWidth = 3; c2.beginPath(); c2.moveTo(x + 22, y + h); c2.lineTo(x + 42, y + 32); c2.moveTo(x + w - 22, y + h); c2.lineTo(x + w - 42, y + 32); c2.stroke();
                if (s.an.rueckwarn && Math.sin(t * 9) > 0) { c2.fillStyle = 'rgba(255,60,60,.5)'; c2.fillRect(x, y, w, h); }
            });
            var wk = pp(s, 'funk');
            M.box(c, wk.x - 18, wk.y - 34, 36, 62, 8, '#f77f00', 4); M.box(c, wk.x + 4, wk.y - 64, 8, 32, 3, '#212529', 0);
            for (i = 0; i < 3; i++) { M.linie(c, wk.x - 10, wk.y - 20 + i * 9, wk.x + 10, wk.y - 20 + i * 9, '#2b2d42', 3); }
        },
        prop: function (s, q) {
            if (q.id === 'helmHaken') { AF.ton.spiel('klong'); s.helmWackel = s.t; return true; }
            if (q.id === 'thermos') { AF.ton.spiel('plopp'); s.fx.spritz('dampf', q.x, q.y - 40, 5, { vy: -60, streu: 30, r: 0.6 }); return true; }
            if (q.id === 'kamera') { AF.ton.spiel('rueckwarn'); return true; }
            return false;
        },
        // a tap on the picture digs by itself: lower, scoop, lift, swing, tip into the truck. The levers still do it by hand.
        welttipp: function (s, p) {
            var a = s.arbeit;
            if (!a || !a.haufen || a.haufen.anfahrt || a.haufen.d > 9 || a.haufen.d < 1.2) { s.fahrBis = s.t + 3; AF.ton.spiel('hupe', { art: 'bagger' }); s.fx.spritz('staub', p.x, p.y, 4, { streu: 60 }); return true; }
            if (!s.arm.auto) { s.arm.auto = true; AF.ton.spiel('plopp'); } else { AF.ton.spiel('klong', { laut: 0.6 }); }
            s.fx.spritz('erde', p.x, p.y, 5, { vy: -160, streu: 120 }); s.hinweis = null;
            return true;
        },
        schritt: function (s, dt) { baggerSelbst(s, dt); baggern(s, dt); }
    };
    function armZiele(s) {
        var a = s.arbeit, W = s.w, p = { x: W * 0.42, y: yV(3.2) }, k = { x: W * 0.72, y: HOR - 30 }, kipperDa = false;
        if (a && a.haufen && a.haufen.d > 1.2 && a.haufen.d < 9) {
            var Uh = F / a.haufen.d;
            p = { x: xV(s, a.haufen.d, a.haufen.x), y: yV(a.haufen.d) - Uh * (0.12 + 0.07 * a.haufen.menge) };
        }
        if (a && a.kipper && a.kipper.d > 1.5 && a.kipper.d < 12 && a.kipper.phase === 'wartet') {
            var Uk = F / a.kipper.d;
            k = { x: xV(s, a.kipper.d, a.kipper.x) - Uk * 0.32, y: yV(a.kipper.d) - Uk * 1.12 };
            kipperDa = true;
        }
        return { haufen: p, kipper: k, kipperDa: kipperDa };
    }
    function baggerSelbst(s, dt) {
        var A = s.arm, hw = s.hebelWert, a = s.arbeit, id, hand = false;
        for (id in s.griffe) { if (s.griffe[id].art === 'hebel') { hand = true; } }
        if (hand) { A.auto = false; A.leer = 0; return; }
        if (!A.auto) {
            A.leer = (A.leer || 0) + dt;      // nobody digs: point at the earth
            if (A.leer > 6 && a && a.haufen && !a.haufen.anfahrt && a.haufen.d < 9 && !s.hinweis) { A.leer = 0; zeige(s, 'erde', 3.5); }
            return;
        }
        A.leer = 0;
        if (!A.voll) {
            if (a && a.haufen && a.haufen.menge <= 0) { return; }        // a new heap is on its way
            hw.h1 = AF.hin(hw.h1, 1, dt, 6); hw.h2 = AF.hin(hw.h2, 0.7, dt, 6); A.trug = false;
        } else {
            A.trug = true;
            if (A.schwenk < 0.85) { hw.h1 = AF.hin(hw.h1, 0.12, dt, 6); hw.h2 = AF.hin(hw.h2, 0.9, dt, 6); }
            else { hw.h1 = AF.hin(hw.h1, 0.35, dt, 6); if (A.amKipper > 0.35) { hw.h2 = 0.1; A.auto = false; } }
        }
    }
    function baggerSpitze(s) {
        var z = armZiele(s), A = s.arm;
        var tief = AF.misch(z.haufen.y, z.kipper.y, A.schwenk), hoch = Math.min(tief, HOR) - 170;
        return { x: AF.misch(z.haufen.x, z.kipper.x, A.schwenk), y: AF.misch(hoch, tief, A.h1), ziele: z };
    }
    function baggern(s, dt) {
        var A = s.arm, hw = s.hebelWert, bewegt = Math.abs(hw.h1 - A.h1) * 3 + Math.abs(hw.h2 - A.curl) * 2;
        A.h1 = AF.hin(A.h1, hw.h1, dt, 4);
        var a = s.arbeit, z = armZiele(s);
        if (A.h1 < 0.45) { A.schwenkZiel = A.voll && z.kipperDa ? 1 : (A.voll ? A.schwenk : 0); }
        var vorS = A.schwenk;
        A.schwenk = AF.hin(A.schwenk, A.schwenkZiel || 0, dt, 2.2);
        bewegt += Math.abs(A.schwenk - vorS) / dt * 0.8;
        var curlZiel = A.voll && A.schwenk <= 0.85 ? Math.max(0.85, hw.h2) : hw.h2;
        A.curl = AF.hin(A.curl, curlZiel, dt, 5);
        if (s.hydraulik) { s.hydraulik.setze('wert', AF.klemm(bewegt, 0, 1)); }
        var sp = baggerSpitze(s);
        if (!A.voll && A.schwenk < 0.2 && A.h1 > 0.72) {
            A.voll = true;
            AF.ton.spiel('erde');
            s.fx.spritz('erde', sp.x, sp.y + 30, 14, { vy: -300, streu: 200 });
            s.fx.spritz('staub', sp.x, sp.y + 40, 5, { vy: -40, streu: 60 });
            if (a && a.haufen && a.haufen.d < 9 && a.haufen.menge > 0) { a.haufen.menge -= 1; if (a.haufen.menge <= 0) { a.haufen.neuIn = 2.2; } }
            if (!A.auto) { zeige(s, 'hebelOben', 3); }
        }
        if (A.voll && A.schwenk > 0.85) {
            A.amKipper += dt;
            if (A.amKipper > 0.5 && !s.hinweis) { zeige(s, 'hebel2', 2.5); }
            if (hw.h2 < 0.3 || A.amKipper > 2.2) {
                A.voll = false; A.amKipper = 0;
                AF.ton.spiel('steine');
                s.fx.spritz('erde', sp.x, sp.y + 20, 16, { vy: 120, streu: 120 });
                if (a && a.kipper && a.kipper.phase === 'wartet') {
                    a.kipper.ladung += 1;
                    AF.ton.spiel('erfolg');
                    if (a.kipper.ladung >= 3) {
                        a.kipper.phase = 'faehrt'; a.kipper.zeit = 0;
                        AF.ton.spiel('hupe', { art: 'lkw', doppelt: true });
                        feierGross(s, 'Der Kipper ist voll! Tschüss, Kipper!');
                    }
                }
            }
        } else { A.amKipper = 0; }
        if (a && a.kipper) {
            var k = a.kipper;
            if (k.phase === 'kommt') { k.x = AF.hin(k.x, k.zx, dt, 1.6); k.rad -= dt * 8; if (Math.abs(k.x - k.zx) < 0.05) { k.phase = 'wartet'; AF.ton.spiel('hupe', { art: 'lkw' }); } }
            if (k.phase === 'faehrt') {
                k.zeit += dt; k.x += dt * (0.6 + k.zeit * 1.6); k.rad += dt * 10;
                if (k.x > k.zx + 8) { k.phase = 'kommt'; k.ladung = 0; k.x = k.zx + 7; k.farbe = AF.wahl(['#f77f00', '#e63946', '#2a9d8f', '#4361ee']); }
            }
        }
        if (a && a.haufen && a.haufen.neuIn != null) {
            a.haufen.neuIn -= dt;
            if (a.haufen.neuIn <= 0) { a.haufen.neuIn = null; a.haufen.menge = 4; AF.ton.spiel('plopp'); var hp = armZiele(s).haufen; s.fx.spritz('staub', hp.x, hp.y, 10, { vy: -60, streu: 120 }); }
        }
        if (a && a.haufen && a.haufen.anfahrt && s.v < 0.1 && a.haufen.d - a.haufen.halt < 0.3) { a.haufen.anfahrt = false; AF.stimme.sag('Da ist Erde! Tipp drauf und lade den Kipper voll!'); zeige(s, 'erde', 5); }
    }
    function maleArm3D(s, c) {
        var W = s.w, A = s.arm, sp = baggerSpitze(s);
        var P0 = { x: W * 0.8, y: FUSS + 90 };
        var E = { x: AF.misch(P0.x, sp.x, 0.42) + 70, y: Math.max(40, Math.min(sp.y, P0.y) - 200 + A.h1 * 70) };
        var mitte = { x: (P0.x + E.x) / 2, y: (P0.y + E.y) / 2 };
        M.linie(c, P0.x - 120, P0.y - 20, mitte.x - 30, mitte.y + 20, '#495057', 30);
        M.linie(c, P0.x - 120, P0.y - 20, AF.misch(P0.x - 120, mitte.x - 30, 0.55), AF.misch(P0.y - 20, mitte.y + 20, 0.55), '#dee2e6', 13);
        balken(c, P0, E, 120, 72, '#ffc300');
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 10; c.beginPath(); c.moveTo(P0.x - 20, P0.y - 60); c.lineTo(E.x - 10, E.y + 20); c.stroke();
        balken(c, E, sp, 64, 44, '#f4b400');
        M.linie(c, E.x + 10, E.y - 26, AF.misch(E.x, sp.x, 0.6) + 16, AF.misch(E.y, sp.y, 0.6) - 10, '#dee2e6', 10);
        M.kreis(c, E.x, E.y, 22, '#8d99ae', 6);
        c.save(); c.translate(sp.x, sp.y); c.rotate(-0.6 + A.curl * 1.9); c.scale(1.5, 1.5);
        c.beginPath(); c.moveTo(-8, -14); c.lineTo(70, -30); c.quadraticCurveTo(84, 30, 20, 34); c.quadraticCurveTo(-12, 30, -8, -14); c.closePath();
        M.fuell(c, '#ffc300', 5);
        c.beginPath(); c.moveTo(0, -10); c.lineTo(62, -24); c.quadraticCurveTo(70, 18, 20, 24); c.quadraticCurveTo(0, 20, 0, -10); c.closePath();
        c.fillStyle = '#3d405b'; c.fill();
        if (A.voll) { c.beginPath(); c.moveTo(2, -14); c.quadraticCurveTo(36, -56, 68, -30); c.lineTo(62, -20); c.quadraticCurveTo(34, -16, 2, -8); c.closePath(); M.fuell(c, '#8d5524', 4); }
        c.fillStyle = '#adb5bd';
        for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(66 - i * 2, -30 + i * 13); c.lineTo(84 - i * 2, -26 + i * 13); c.lineTo(68 - i * 2, -20 + i * 13); c.fill(); }
        c.restore();
        M.kreis(c, sp.x, sp.y, 16, '#8d99ae', 5);
    }
    function balken(c, a, b, d0, d1, farbe) {
        var dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l;
        c.beginPath();
        c.moveTo(a.x + nx * d0 / 2, a.y + ny * d0 / 2); c.lineTo(b.x + nx * d1 / 2, b.y + ny * d1 / 2);
        c.arc(b.x, b.y, d1 / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true);
        c.lineTo(a.x - nx * d0 / 2, a.y - ny * d0 / 2);
        c.arc(a.x, a.y, d0 / 2, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI, true);
        c.closePath(); M.fuell(c, farbe, 7);
    }

    // ---------- 4 Krankenwagen ----------
    FZG.kranken = {
        name: 'Krankenwagen', satz: 'Du fährst jetzt den Krankenwagen!', welt: 'stadt', kamera: { hor: 282, h0: 318, fuss: 585 },
        vmax: 22, motor: 'bus', sirene: 'kranken', hupe: 'bus', licht: '#1e6bff', antrieb: 'pedal', boden: '#c9ced6',
        pool: ['krankenhaus', 'krankenhaus', 'zebra', 'ampel', 'tunnel', 'bruecke'],
        wisch: [[0.3, 340], [0.62, 340]],
        aussen: { typ: 'kranken', fenster: { x: 140, y: -128 } },
        maskott: { x: function (W) { return W / 2 - 250; }, y: 40, l: 80, art: 'teddy' },
        bau: function (s, L, W) {
            var cols = reihe(W, 4, 76, 118);
            L.monitor = { x: (cols[0] + cols[1]) / 2, y: 652, w: 222, h: 100 };
            L.nav = { x: (cols[2] + cols[3]) / 2, y: 652, w: 222, h: 100 };
            L.gas = { x: cols[0] - 140, y: 905, w: 96, h: 160 };
            L.bremse = { x: L.gas.x - 110, y: 918, w: 96, h: 134 };
            L.rad = { x: Math.max(320, (150 + L.bremse.x - 50) / 2), y: 880, r: 150, stil: 'van', nabe: '#e63946', zeichen: 'herz', marke: '#e63946' };
            L.tacho = { x: L.rad.x, y: 650, r: 52 };
            kn(s, 'sirene', cols[0], 772, 52, 'sirene', '#e63946', 'toggle');
            kn(s, 'licht', cols[1], 772, 52, 'licht', '#f4a261', 'toggle');
            kn(s, 'wischer', cols[2], 772, 52, 'wischer', '#4361ee', 'toggle');
            kn(s, 'radio', cols[3], 772, 52, 'note', '#9b5de5');
            kn(s, 'blinkL', cols[0], 890, 52, 'pfeilL', '#2a9d8f', 'toggle');
            kn(s, 'blinkR', cols[1], 890, 52, 'pfeilR', '#2a9d8f', 'toggle');
            kn(s, 'funk', cols[2], 890, 52, 'funk', '#577590');
            kn(s, 'patient', cols[3], 890, 52, 'patient', '#f15bb5');
            prop(s, 'monitor', L.monitor.x, L.monitor.y, 70);
            prop(s, 'nav', L.nav.x, L.nav.y, 70);
            prop(s, 'tasche', L.gas.x + 6, 640, 48);
            prop(s, 'fenster', W / 2, 86, 150);
        },
        vorne: function (s, c) {
            var W = s.w;
            c.beginPath(); c.moveTo(-20, FUSS + 10); c.lineTo(-20, FUSS - 34); c.quadraticCurveTo(W / 2, FUSS - 66, W + 20, FUSS - 34); c.lineTo(W + 20, FUSS + 10); c.closePath();
            M.fuell(c, '#f8f9fa', 6);
            c.save(); c.clip(); c.fillStyle = '#e63946'; c.fillRect(0, FUSS - 26, W, 12); c.fillStyle = '#d9f03a'; c.fillRect(0, FUSS - 14, W, 8); c.restore();
            if (blinkt(s)) { var rg = c.createRadialGradient(W / 2, FUSS - 40, 5, W / 2, FUSS - 40, 260); rg.addColorStop(0, 'rgba(60,120,255,.6)'); rg.addColorStop(1, 'rgba(60,120,255,0)'); c.fillStyle = rg; c.fillRect(0, FUSS - 200, W, 220); }
        },
        rahmen: function (s, c) {
            var W = s.w, t = s.t;
            autoRahmen(s, c, '#ced4da', 20, [60, 170]);
            c.fillStyle = '#e63946'; c.fillRect(0, 0, W, 8);
            var fx = W / 2 - 200, fy = 16, fw = 400, fh = 140;
            M.box(c, fx - 10, fy - 8, fw + 20, fh + 18, 18, '#6c757d', 6);
            c.save(); M.rr(c, fx, fy, fw, fh, 12); c.clip();
            c.fillStyle = '#f1f3f5'; c.fillRect(fx, fy, fw, fh);
            c.fillStyle = '#d9f03a'; c.fillRect(fx, fy + fh - 34, fw, 8); c.fillStyle = '#e63946'; c.fillRect(fx, fy + fh - 26, fw, 6);
            M.box(c, fx + 26, fy + 18, 70, 46, 6, '#2b2d42', 3);
            c.strokeStyle = '#2dd36f'; c.lineWidth = 3; c.beginPath(); c.moveTo(fx + 30, fy + 44); c.lineTo(fx + 50, fy + 44); c.lineTo(fx + 56, fy + 30); c.lineTo(fx + 62, fy + 54); c.lineTo(fx + 68, fy + 44); c.lineTo(fx + 92, fy + 44); c.stroke();
            var winkt = s.gast && s.gast.art === 'patient', auf = winkt ? 14 : 0;
            M.box(c, fx + 120, fy + 96, 250, 20, 8, '#adb5bd', 4);
            M.ellipse(c, fx + 150, fy + 82 - auf, 30, 14, '#ffffff', 3);
            M.kopf(c, fx + 152, fy + 66 - auf, 22, 'opa', { mundAuf: winkt && Math.sin(t * 10) > 0 });
            M.box(c, fx + 168, fy + 76, 190, 26, 12, '#e63946', 4);
            if (winkt) { c.save(); c.translate(fx + 200, fy + 72); c.rotate(-1.6 + Math.sin(t * 9) * 0.5); M.box(c, -6, -44, 12, 44, 6, '#a2d2ff', 3); M.kreis(c, 0, -48, 8, M.F.haut, 3); c.restore(); }
            teddy(c, fx + 330, fy + 64, 0.9, 0);
            M.person(c, fx + 96, fy + fh + 40, 1.1, 'sani', { winken: winkt ? 1 : 0, t: t + 0.4 });
            c.restore();
        },
        statisch: function (s, c, W) {
            var L = s.L;
            panelRund(c, W, FUSS - 6, '#f1f3f5', '#ced4da');
            c.fillStyle = '#e63946'; c.fillRect(0, FUSS + 34, W, 14);
            c.fillStyle = '#d9f03a'; c.fillRect(0, FUSS + 48, W, 10);
            haube(c, L, 90, '#adb5bd', FUSS + 10);
            [L.monitor, L.nav].forEach(function (q) { M.box(c, q.x - q.w / 2 - 12, q.y - q.h / 2 - 12, q.w + 24, q.h + 24, 18, '#6c757d', 5); });
            pedalMulden(c, L, '#adb5bd');
        },
        dynamisch: function (s, c) {
            var L = s.L, t = s.t;
            maleMonitor(s, c, L.monitor.x, L.monitor.y, L.monitor.w, L.monitor.h);
            var N = L.nav;
            bildschirm(c, N.x, N.y, N.w, N.h, function (c2, x, y, w, h) {
                c2.fillStyle = '#1b3a5c'; c2.fillRect(x, y, w, h);
                c2.strokeStyle = '#4cc9f0'; c2.lineWidth = 8; c2.setLineDash([16, 10]); c2.lineDashOffset = -s.strecke * 8;
                c2.beginPath(); c2.moveTo(x + 20, y + h - 20); c2.quadraticCurveTo(x + w / 2, y + h - 20, x + w - 60, y + 40); c2.stroke(); c2.setLineDash([]);
                var nah = s.obj.some(function (o) { return o.typ === 'krankenhaus' && o.d < 30 && o.phase !== 'fertig'; });
                hSchild(c2, x + w - 40, y + 34, nah && Math.sin(t * 8) > 0 ? 28 : 22);
                M.kreis(c2, x + 20 + ((s.strecke * 3) % 60), y + h - 20, 10, '#ff3b30', 3);
            }, '#6c757d');
            var tp = pp(s, 'tasche'), hb = gedrueckt(s, 'p_tasche') ? -12 : 0;
            M.box(c, tp.x - 50, tp.y - 30 + hb, 100, 60, 14, '#e63946', 5);
            M.box(c, tp.x - 18, tp.y - 44 + hb, 36, 18, 8, '#c1121f', 4);
            M.herz(c, tp.x, tp.y + 2 + hb, 15, '#ffffff', 0);
        },
        knopf: function (s, id) {
            if (id === 'patient') { gast(s, 'patient'); s.fx.spritz('herz', s.w / 2, 120, 6, { streu: 120 }); return true; }
            return false;
        },
        prop: function (s, q) {
            if (q.id === 'monitor') { s.monitorPuls = s.t; AF.ton.spiel('ding', { f: 1046 }); s.fx.spritz('herz', q.x, q.y - 40, 4, { streu: 100 }); return true; }
            if (q.id === 'nav') { AF.ton.spiel('dingdong'); AF.stimme.sag('Wir fahren zum Krankenhaus!', { vorrang: true }); return true; }
            if (q.id === 'tasche') { AF.ton.spiel('plopp'); s.fx.spritz('herz', q.x, q.y - 30, 6, { streu: 120 }); AF.stimme.sag('Pflaster und Verband. Alles da!', { vorrang: true }); return true; }
            if (q.id === 'fenster') { drueck(s, 'patient'); return true; }
            return false;
        }
    };

    // ---------- 5 LKW (long-haul truck on the motorway) ----------
    function anhaengerImSpiegel(s, c, x, y, w, h, links) {
        // our long trailer: swings out in curves; reversing to the ramp brings the dock into the mirror
        var aus = AF.klemm((s.kurve * 900 + s.lenk * 18) * (links ? -1 : 1), -40, 60);
        var kante = links ? x + w * 0.78 - aus : x + w * 0.22 + aus;
        c.fillStyle = '#f1f3f5';
        c.beginPath(); c.moveTo(links ? x + w + 4 : x - 4, y - 4); c.lineTo(kante, y + h * 0.3); c.lineTo(kante, y + h * 0.72); c.lineTo(links ? x + w + 4 : x - 4, y + h + 4); c.closePath(); c.fill();
        c.fillStyle = '#4361ee'; c.beginPath(); c.moveTo(links ? x + w + 4 : x - 4, y + h * 0.68); c.lineTo(kante, y + h * 0.6); c.lineTo(kante, y + h * 0.64); c.lineTo(links ? x + w + 4 : x - 4, y + h * 0.76); c.fill();
        M.linie(c, kante, y + h * 0.3, kante, y + h * 0.72, '#adb5bd', 3);
        if (s.anhRueck > 0 && !links) { var k = s.anhRueck; M.box(c, kante - 30 - k * 20, y + h * 0.3 - k * 30, 30 + k * 50, h * 0.5 + k * 40, 4, '#6c757d', 3); }
    }
    // rear camera at the loading dock: the trailer backs up between guide lines, then the forklift unloads
    function maleRampenMonitor(s, c, o) {
        var W = s.w, mw = Math.min(560, W * 0.4), mh = 300, mx = W / 2, my = 330, t = s.t;
        var k = o.phase === 'laden' ? 1 : AF.klemm(s.anhRueck || 0, 0, 1);
        bildschirm(c, mx, my, mw, mh, function (c2, x, y, w, h) {
            // asphalt with the dock wall ahead (it comes closer while reversing)
            c2.fillStyle = '#6c757d'; c2.fillRect(x, y, w, h);
            var wandY = y + 20 + k * 70, wandH = 70 + k * 70, tw = w * (0.38 + k * 0.3);
            M.box(c2, x - 10, y - 10, w + 20, wandY - y + 10, 0, '#adb5bd', 0);
            M.box(c2, mx - tw / 2, wandY - wandH * 0.2, tw, wandH * 0.75, 4, '#343a40', 4);
            M.box(c2, mx - tw / 2 - 22, wandY + wandH * 0.3, 18, 34, 4, '#212529', 0); M.box(c2, mx + tw / 2 + 4, wandY + wandH * 0.3, 18, 34, 4, '#212529', 0);
            // guide lines green - yellow - red towards the dock
            [-1, 1].forEach(function (sd) {
                var x0 = mx + sd * w * 0.36, x1 = mx + sd * tw * 0.42;
                [['#52b788', 0, 0.34], ['#ffd23f', 0.34, 0.67], ['#e63946', 0.67, 1]].forEach(function (f) {
                    var ya = y + h - (h - (wandY + wandH * 0.55 - y)) * f[1], yb = y + h - (h - (wandY + wandH * 0.55 - y)) * f[2];
                    M.linie(c2, AF.misch(x0, x1, f[1]), ya, AF.misch(x0, x1, f[2]), yb, f[0], 8);
                });
            });
            // our trailer's rear corners at the bottom
            M.box(c2, x + 14, y + h - 40, 60, 60, 6, '#f1f3f5', 4); M.box(c2, x + w - 74, y + h - 40, 60, 60, 6, '#f1f3f5', 4);
            M.kreis(c2, x + 44, y + h - 18, 9, Math.sin(t * 6) > 0 ? '#ff3b30' : '#7a1d1d', 0); M.kreis(c2, x + w - 44, y + h - 18, 9, Math.sin(t * 6) > 0 ? '#ff3b30' : '#7a1d1d', 0);
            if (o.phase === 'laden') {
                var q = (o.zeit % 1.1) / 1.1, hin = q < 0.5, fy = AF.misch(y + h - 40, wandY + wandH * 0.4, hin ? q * 2 : 2 - q * 2);
                gabelstapler(c2, mx - 20, fy, 0.55, hin, 1);
                for (var i = 0; i < o.kisten; i++) { M.box(c2, mx - tw / 2 + 12 + i * 34, wandY + wandH * 0.2, 30, 26, 3, '#c68642', 3); }
            } else if (Math.sin(t * 8) > 0) { M.kreis(c2, x + 30, y + 26, 10, '#ff3b30', 0); }
        });
        icon(c, 'kamera', mx - mw / 2 + 30, my - mh / 2 + 26, 16, s);
    }
    FZG.lkw = {
        name: 'Lastwagen', satz: 'Du fährst jetzt den großen Lastwagen!', welt: 'autobahn', kamera: { hor: 222, h0: 460, fuss: 600 },
        vmax: 20, motor: 'lkw', sirene: null, hupe: 'lkw', licht: '#ffb703', antrieb: 'pedal', boden: '#8d939c',
        pool: ['rampe', 'rampe', 'tunnel', 'bruecke', 'rastplatz'],
        wisch: [[0.25, 360], [0.6, 360]],
        aussen: { fn: lkwAussen, fenster: { x: 240, y: -210 } },
        mass: { l: -350, r: 310, o: -330 },
        maskott: { x: function (W) { return W / 2 + 120; }, y: 72, l: 40, art: 'wimpel' },
        bau: function (s, L, W) {
            var cols = reihe(W, 3, 80, 118);
            L.gas = { x: cols[0] - 150, y: 905, w: 100, h: 170 };
            L.bremse = { x: L.gas.x - 116, y: 920, w: 100, h: 140 };
            L.rad = { x: Math.max(380, Math.min(W * 0.3, L.bremse.x - 270)), y: 920, r: 205, ry: 0.55, stil: 'lkw', nabe: '#4361ee', marke: '#ffb703' };
            L.tacho = { x: L.rad.x, y: 680, r: 54 };
            L.uhren = [L.rad.x - 140, L.rad.x + 140, W / 2 - 80, W / 2, W / 2 + 80, L.gas.x + 30].map(function (x, i) { return { x: x, y: i < 2 ? 690 : 686, r: 30 }; });
            kn(s, 'licht', cols[0], 765, 50, 'licht', '#f4a261', 'toggle');
            kn(s, 'wischer', cols[1], 765, 50, 'wischer', '#4361ee', 'toggle');
            kn(s, 'warn', cols[2], 765, 50, 'warn', '#e63946', 'toggle');
            kn(s, 'blinkL', cols[0], 885, 50, 'pfeilL', '#2a9d8f', 'toggle');
            kn(s, 'radio', cols[1], 885, 50, 'note', '#9b5de5');
            kn(s, 'blinkR', cols[2], 885, 50, 'pfeilR', '#2a9d8f', 'toggle');
            prop(s, 'funk', cols[1], 650, 52);
            prop(s, 'horn', W * 0.36, 190, 60, { zug: true });
            prop(s, 'schild', W / 2, FUSS - 26, 60);
        },
        betreten: function (s) { s.horn = { zug: 0, a: 0, v: 0, troet: false }; },
        vorne: function (s, c) {
            var W = s.w;
            // long blue bonnet edge of the cab with two chrome air horns on the roof (seen as a shadow line)
            c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, 40, W, 34);
        },
        rahmen: function (s, c) {
            var W = s.w, t = s.t, i;
            lkwRahmen(s, c, '#243b6b', false);
            // sun visor outside over the top of the glass
            M.box(c, 60, 36, W - 120, 34, 6, '#1b2a4a', 5);
            // curtains of the sleeping cabin at the sides, tied back
            [-1, 1].forEach(function (sd) {
                c.save(); if (sd > 0) { c.translate(W, 0); c.scale(-1, 1); }
                c.beginPath(); c.moveTo(0, 0); c.lineTo(110, 0);
                for (i = 0; i < 6; i++) { c.quadraticCurveTo(80 + (i % 2) * 30, 60 + i * 70, 100 - i * 6, 100 + i * 70); }
                c.lineTo(0, FUSS); c.closePath(); M.fuell(c, '#7b2cbf', 5);
                c.strokeStyle = '#5a189a'; c.lineWidth = 4;
                for (i = 1; i < 4; i++) { c.beginPath(); c.moveTo(i * 26, 10); c.quadraticCurveTo(i * 22, 240, i * 26 - 10, FUSS); c.stroke(); }
                M.box(c, 20, 300, 90, 22, 10, '#ffd23f', 4);
                c.restore();
            });
            var anh = function (c2, x, y, w, h, l) { anhaengerImSpiegel(s, c2, x, y, w, h, l); };
            seitenSpiegel(s, c, 112, 150, 108, 230, true, anh);
            seitenSpiegel(s, c, W - 220, 150, 108, 230, false, anh);
            // pull-cord air horn from the ceiling
            var h = s.horn || { zug: 0, a: 0 }, hp = pp(s, 'horn'), ax = hp.x, ay = 40, lang = 110 + h.zug * 110;
            var ex = ax + Math.sin(h.a) * lang, ey = ay + Math.cos(h.a) * lang;
            M.box(c, ax - 22, ay - 8, 44, 18, 6, '#adb5bd', 4);
            M.linie(c, ax, ay, ex, ey, '#f8f9fa', 4);
            M.box(c, ex - 16, ey, 32, 46, 12, '#e63946', 4); M.box(c, ex - 10, ey + 34, 20, 8, 3, '#ffd23f', 0);
            hp.y = ey + 22; hp.x = ex;
            var rampe = s.obj.filter(function (o) { return o.typ === 'rampe' && (o.phase === 'rueck' || o.phase === 'laden'); })[0];
            if (rampe) { maleRampenMonitor(s, c, rampe); }
        },
        statisch: function (s, c, W) {
            var L = s.L;
            panelFlach(c, W, FUSS - 6, '#4a5568', '#2d3748', '#1a202c');
            c.fillStyle = '#8d5524'; c.fillRect(-10, FUSS + 40, W + 20, 16);
            M.box(c, L.rad.x - 220, 625, 440, 120, 30, '#1a202c', 5);
            haube(c, L, 0, '#1a202c', 640);
            L.uhren.forEach(function (u) { M.kreis(c, u.x, u.y, u.r + 6, '#1a202c', 4); });
            M.box(c, W / 2 - 120, 650, 240, 70, 12, '#1a202c', 4);
            pedalMulden(c, L, '#1a202c');
        },
        dynamisch: function (s, c) {
            var L = s.L, t = s.t, v = s.v / 20;
            var werte = [0.3 + v * 0.6 + Math.sin(t * 3) * 0.03, 0.45 + Math.sin(t * 0.7) * 0.05, 0.8, 0.55, 0.62 + Math.sin(t) * 0.04, 0.4 + v * 0.3];
            var farben = ['#52b788', '#4cc9f0', '#ffd23f', '#f77f00', '#9b5de5', '#52b788'];
            L.uhren.forEach(function (u, i) { uhr(c, u.x, u.y, u.r, werte[i], farben[i]); });
            // CB radio with handset and its coiled cord
            var cb = pp(s, 'funk'), hh = gedrueckt(s, 'p_funk') ? -26 : 0, i;
            M.box(c, cb.x - 66, cb.y - 22, 132, 44, 8, '#16161d', 4);
            M.box(c, cb.x - 56, cb.y - 14, 50, 26, 4, '#2dd36f', 0);
            M.text(c, '19', cb.x - 31, cb.y, 22, '#0b2b26');
            [cb.x + 18, cb.x + 44].forEach(function (x) { M.kreis(c, x, cb.y, 10, '#adb5bd', 3); });
            c.beginPath();
            for (i = 0; i <= 26; i++) { var q = i / 26; c[i ? 'lineTo' : 'moveTo'](cb.x + 60 + Math.sin(q * 24) * 7, cb.y + 10 + q * 50 + hh * (1 - q)); }
            c.lineWidth = 4; c.strokeStyle = '#212529'; c.stroke();
            M.box(c, cb.x + 76, cb.y - 30 + hh, 30, 60, 12, '#212529', 4);
            // name plate in the windscreen: stars and a little truck, no words
            var sp = pp(s, 'schild'), w = gedrueckt(s, 'p_schild') ? Math.sin(t * 30) * 6 : 0;
            M.box(c, sp.x - 110, sp.y - 30 + w, 220, 52, 14, '#ffd23f', 5);
            for (i = 0; i < 3; i++) { M.stern(c, sp.x - 70 + i * 70, sp.y - 4 + w, 13, '#e63946', 0); }
        },
        knopf: function () { return false; },
        prop: function (s, q) {
            if (q.id === 'horn') { return true; }
            if (q.id === 'schild') { AF.ton.spiel('boing'); s.fx.spritz('stern', q.x, q.y - 30, 6, { streu: 160, r: 0.7 }); return true; }
            return false;
        },
        ziehen: function (s, id, dy) {
            if (id !== 'horn') { return; }
            s.horn.zug = AF.klemm(dy / 120, 0, 1);
            if (s.horn.zug > 0.5 && !s.horn.troet) { s.horn.troet = true; AF.ton.spiel('hupe', { art: 'lkw', lang: true, doppelt: true, abstand: 600 }); hupWirkung(s); s.hinweis = null; }
        },
        loslassen: function (s, id) { if (id === 'horn') { s.horn.troet = false; s.horn.v += s.horn.zug * 3; } },
        schritt: function (s, dt) {
            var h = s.horn, ziehtNoch = Object.keys(s.griffe).some(function (g) { return s.griffe[g].art === 'zug'; });
            if (!ziehtNoch) { h.zug = AF.hin(h.zug, 0, dt, 9); }
            h.v += (-h.a * 22 - h.v * 1.4 + s.lenk * 0.4) * dt; h.a = AF.klemm(h.a + h.v * dt, -0.8, 0.8);
        }
    };

    // ---------- 6 Traktor ----------
    FZG.traktor = {
        name: 'Traktor', satz: 'Du fährst jetzt den Traktor!', welt: 'feld', kamera: { hor: 250, h0: 400, fuss: 640 },
        vmax: 9, motor: 'traktor', sirene: null, rundum: true, hupe: 'auto', licht: '#ff9f1c', antrieb: 'pedal', boden: '#e9c46a',
        pool: ['heuballen', 'heuballen', 'kuehe', 'huehner', 'hof'],
        wisch: [[0.5, 300]],
        aussen: { typ: 'traktor', fenster: { x: -48, y: -160 } },
        maskott: { x: function (W) { return W * 0.66; }, y: 26, l: 46, art: 'hufeisen' },
        hebelHinweis: 1,
        bau: function (s, L, W) {
            var c2 = [W - 172, W - 64];
            hebel(s, 'gabel', W - 340, 700, 925, '#2a9d8f', 'gabel', 'schieber', 0.2);
            kn(s, 'sirene', c2[0], 714, 48, 'rundum', '#f77f00', 'toggle');
            kn(s, 'hupe', c2[1], 714, 48, 'hupe', '#e63946');
            kn(s, 'licht', c2[0], 824, 48, 'licht', '#f4a261', 'toggle');
            kn(s, 'pflug', c2[1], 824, 48, 'pflug', '#8d5524', 'toggle');
            kn(s, 'wischer', c2[0], 934, 48, 'wischer', '#4361ee', 'toggle');
            kn(s, 'radio', c2[1], 934, 48, 'note', '#9b5de5');
            L.gas = { x: W - 520, y: 905, w: 92, h: 150 };
            L.bremse = { x: L.gas.x - 106, y: 915, w: 92, h: 124 };
            L.rad = { x: Math.max(330, Math.min(W * 0.36, L.bremse.x - 220)), y: 790, r: 128, stil: 'traktor', nabe: '#2a9d8f', marke: '#e63946' };
        },
        betreten: function (s) { s.gabel = { voll: false, wurf: -9, rauch: 0 }; },
        vorne: function (s, c) {
            var W = s.w, t = s.t, w = s.hebelWert.gabel;
            // long narrow bonnet with grille and an upright exhaust pipe
            M.poly(c, [W / 2 - 160, FUSS + 20, W / 2 - 46, FUSS - 250, W / 2 + 46, FUSS - 250, W / 2 + 160, FUSS + 20], '#2a9d8f', 6);
            M.poly(c, [W / 2 - 44, FUSS - 250, W / 2 + 44, FUSS - 250, W / 2 + 36, FUSS - 268, W / 2 - 36, FUSS - 268], '#21867a', 5);
            c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 5;
            for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(W / 2 + i * 40, FUSS + 20); c.lineTo(W / 2 + i * 12, FUSS - 250); c.stroke(); }
            M.box(c, W / 2 + 96, FUSS - 330, 20, 300, 8, '#495057', 5);
            M.box(c, W / 2 + 90, FUSS - 342, 32, 18, 6, '#212529', 4);
            // front loader: two arms and a fork in front of the bonnet; up = high in the view
            var fy = AF.misch(FUSS - 420, FUSS - 175, w), fb = AF.misch(150, 210, w);
            M.linie(c, W / 2 - 200, FUSS + 20, W / 2 - fb * 0.6, fy + 30, '#ffc300', 26);
            M.linie(c, W / 2 + 200, FUSS + 20, W / 2 + fb * 0.6, fy + 30, '#ffc300', 26);
            M.box(c, W / 2 - fb, fy, fb * 2, 22, 6, '#495057', 5);
            [-0.6, -0.2, 0.2, 0.6].forEach(function (q) { M.box(c, W / 2 + q * fb - 6, fy - 10 - (1 - w) * 30, 12, 40 + (1 - w) * 30, 3, '#adb5bd', 3); });
            if (s.gabel && s.gabel.voll) { heuballen(c, W / 2, fy + 4, 1.6 - w * 0.2); }
            if (s.gabel && s.t - s.gabel.wurf < 0.8) {
                var k = (s.t - s.gabel.wurf) / 0.8, an = s.ereignis && s.ereignis.anh ? s.ereignis.anh : null;
                var zx = an ? xV(s, an.d, an.x) : W * 0.8, zy = an ? yV(an.d) - 80 : FUSS - 200;
                heuballen(c, AF.misch(W / 2, zx, k), AF.misch(fy, zy, k) - Math.sin(k * Math.PI) * 160, AF.misch(1.4, 0.5, k));
            }
        },
        rahmen: function (s, c) {
            var W = s.w, t = s.t;
            // huge rear wheels turning right beside the seat, with mudguards
            [-1, 1].forEach(function (sd) {
                var cx = sd < 0 ? -30 : W + 30, cy = FUSS + 170, r = 300;
                c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
                M.kreis(c, cx, cy, r, '#2b2d42', 0);
                c.fillStyle = '#16161d';
                for (var i = 0; i < 18; i++) {
                    var a = i * TAU / 18 + s.strecke * 0.9 * sd;
                    c.save(); c.translate(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22)); c.rotate(a + 0.5); c.fillRect(-30, -12, 60, 24); c.restore();
                }
                M.kreis(c, cx, cy, r * 0.55, '#ffd166', 6);
                M.kreis(c, cx, cy, r * 0.2, '#c9a227', 5);
                c.restore();
                c.beginPath(); c.arc(cx, cy, r + 30, sd < 0 ? Math.PI * 1.25 : Math.PI * 1.5, sd < 0 ? Math.PI * 1.75 : Math.PI * 1.75 + 0.5);
                c.lineWidth = 40; c.strokeStyle = '#2a9d8f'; c.stroke();
            });
            // thin glass cab frame
            c.fillStyle = '#212529';
            c.fillRect(30, 0, 22, FUSS); c.fillRect(W - 52, 0, 22, FUSS); c.fillRect(0, 0, W, 26);
            M.linie(c, 52, 26, W - 52, 26, M.LINIE, 6);
            M.box(c, W * 0.62 - 10, 0, 20, 24, 4, '#2a9d8f', 3);
            // small round mirror on a rod: the field behind, with furrows when ploughing
            M.linie(c, W - 52, 120, W - 140, 170, '#212529', 8);
            c.save(); c.beginPath(); c.arc(W - 170, 200, 62, 0, TAU); c.clip();
            c.fillStyle = '#9ad8ff'; c.fillRect(W - 240, 130, 140, 50);
            c.fillStyle = s.an.pflug ? '#8d5524' : '#e9c46a'; c.fillRect(W - 240, 180, 140, 100);
            if (s.an.pflug) { c.strokeStyle = '#5c3a1a'; c.lineWidth = 4; for (var f = -3; f <= 3; f++) { c.beginPath(); c.moveTo(W - 170 + f * 4, 182); c.lineTo(W - 170 + f * 30, 270); c.stroke(); } }
            c.restore();
            c.beginPath(); c.arc(W - 170, 200, 62, 0, TAU); c.lineWidth = 8; c.strokeStyle = '#212529'; c.stroke();
            rundumKante(s, c, 0);
        },
        statisch: function (s, c, W) {
            var L = s.L;
            c.fillStyle = '#343a40'; c.fillRect(-10, FUSS, W + 20, 1000);
            M.linie(c, -10, FUSS, W + 10, FUSS, M.LINIE, 7);
            c.fillStyle = '#495057'; c.fillRect(-10, FUSS + 220, W + 20, 400);
            M.box(c, W - 420, FUSS + 30, 420, 600, 30, '#2a9d8f', 6);
            M.box(c, W - 236, FUSS + 46, 220, 600, 24, '#21867a', 5);
            M.box(c, L.rad.x - 70, L.rad.y + 60, 140, 200, 20, '#212529', 5);
            pedalMulden(c, L, '#212529');
        },
        dynamisch: function (s, c) {
            var L = s.L;
            uhr(c, L.rad.x - 46, L.rad.y + 120, 26, s.v / 9, '#52b788');
            uhr(c, L.rad.x + 46, L.rad.y + 120, 26, 0.7, '#ffd23f');
        },
        knopf: function (s, id) {
            if (id === 'pflug') { s.an.pflug = !s.an.pflug; AF.ton.spiel(s.an.pflug ? 'erde' : 'klick'); if (s.an.pflug) { AF.stimme.sag('Der Pflug ist unten. Schau in den Spiegel!', { vorrang: true }); } return true; }
            return false;
        },
        schritt: function (s, dt) {
            var g = s.gabel, w = s.hebelWert.gabel, o = s.ereignis;
            // exhaust smoke: more when accelerating
            g.rauch -= dt;
            if (g.rauch < 0) { g.rauch = s.gas ? 0.12 : 0.35; s.fx.spritz('rauch', s.w / 2 + 106, FUSS - 344, 1, { vy: -90 - s.v * 10, vx: -s.v * 8, streu: 15, r: 0.7 }); }
            if (s.an.pflug && s.v > 1 && Math.random() < dt * 6) { s.fx.spritz('erde', Math.random() < 0.5 ? 60 : s.w - 60, FUSS - 40, 3, { vy: -200, streu: 120 }); }
            var ballen = o && o.typ === 'ballen' ? o : null;
            if (ballen && ballen.phase === 'aktion' && !g.voll && w > 0.75 && ballen.da) {
                g.voll = true; ballen.da = false; AF.ton.spiel('klong'); AF.stimme.sag('Hoch damit! Hebel nach oben!', { vorrang: true }); zeige(s, 'hebelOben', 4);
            }
            if (g.voll && w < 0.3) {
                g.voll = false; g.wurf = s.t; AF.ton.spiel('whoosh');
                setTimeout(function () {
                    if (s.aus || !ballen) { return; }
                    AF.ton.spiel('plopp');
                    ballen.anh.ladung++; ballen.ladung++;
                    if (ballen.anh.ladung >= 3) { ballen.phase = 'fertig'; feierGross(s, 'Der Anhänger ist voll! Super, Bauer!'); zeige(s, 'gas', 3); }
                    else { setTimeout(function () { if (!s.aus) { ballen.da = true; AF.ton.spiel('plopp'); zeige(s, 'hebel', 3); } }, 500); AF.ton.spiel('erfolg'); }
                }, 800);
            }
        }
    };

    // ---------- 7 Hubschrauber ----------
    FZG.hubschrauber = {
        name: 'Hubschrauber', satz: 'Du fliegst jetzt den Rettungshubschrauber!', welt: 'luft', kamera: { hor: 170, h0: 600, fuss: 1000 },
        vmax: 14, motor: null, sirene: null, hupe: 'klein', licht: '#ff3b30', antrieb: 'flug', boden: '#7fb069', armOben: 600,
        pool: ['landeplatz', 'landeplatz', 'suche'],
        wisch: [[0.5, 380, 600]],
        aussen: { typ: 'hubschrauber', fenster: { x: 95, y: -115 }, z: { art: 'rettung' } },
        maskott: { x: function (W) { return W / 2 - 160; }, y: 40, l: 60, art: 'flugzeug' },
        fahrStil: 'knueppel',
        bau: function (s, L, W) {
            hebel(s, 'hoehe', 270, 700, 930, '#e63946', 'hoch', 'schieber', 0.35);
            L.fahr = { x: W / 2 + 150, y: 820, hub: 100 };
            L.konsole = { x: W / 2 - 120, y: 690, w: 300, h: 150 };
            var c2 = [W - 172, W - 64];
            kn(s, 'such', c2[0], 714, 48, 'such', '#ffd23f', 'toggle');
            kn(s, 'licht', c2[1], 714, 48, 'licht', '#f4a261', 'toggle');
            kn(s, 'funk', c2[0], 824, 48, 'funk', '#577590');
            kn(s, 'radio', c2[1], 824, 48, 'note', '#9b5de5');
            kn(s, 'wischer', c2[0], 934, 48, 'wischer', '#4361ee', 'toggle');
            kn(s, 'hupe', c2[1], 934, 48, 'sirene', '#e63946');
            prop(s, 'pedale', W / 2 - 120, 930, 80);
        },
        betreten: function (s) { s.hoehe = 0.65; s.luftWolken = []; s.voegel = null; s.rotorTon = AF.ton.schleife('hubschrauber'); },
        wecken: function (s) { if (!s.rotorTon || !s.rotorTon.laeuft) { s.rotorTon = AF.ton.schleife('hubschrauber'); } },
        vorne: function (s, c) {
            var W = s.w;
            // skids under the glass floor
            [W / 2 - 300, W / 2 + 260].forEach(function (x) { M.box(c, x - 160, 950, 360, 20, 10, '#495057', 5); M.box(c, x - 6, 900, 14, 60, 4, '#495057', 4); });
        },
        rahmen: function (s, c) {
            var W = s.w;
            // bubble canopy: thick curved frame over the top, a centre strip, door frames down to the floor
            c.save();
            c.strokeStyle = '#212529'; c.lineCap = 'round';
            c.beginPath(); c.moveTo(-20, 1000); c.quadraticCurveTo(-10, 40, W / 2, 30); c.quadraticCurveTo(W + 10, 40, W + 20, 1000); c.lineWidth = 60; c.stroke();
            c.fillStyle = '#212529';
            c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, 60); c.quadraticCurveTo(W / 2, 0, 0, 60); c.closePath(); c.fill();
            c.beginPath(); c.moveTo(W / 2, 30); c.lineTo(W / 2, 600); c.lineWidth = 26; c.stroke();
            c.beginPath(); c.moveTo(90, 1000); c.quadraticCurveTo(160, 760, 120, 560); c.moveTo(W - 90, 1000); c.quadraticCurveTo(W - 160, 760, W - 120, 560); c.lineWidth = 22; c.stroke();
            c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 16;
            c.beginPath(); c.moveTo(80, 900); c.quadraticCurveTo(70, 140, W / 2 - 80, 80); c.stroke();
            c.restore();
        },
        statisch: function (s, c, W) {
            var L = s.L, K = L.konsole;
            // small instrument console on a post, side panel, collective lever box
            M.box(c, K.x - 30, K.y + K.h / 2 - 10, 60, 400, 10, '#343a40', 5);
            M.box(c, K.x - K.w / 2, K.y - K.h / 2, K.w, K.h, 20, '#2b2d42', 6);
            M.box(c, W - 236, 650, 236, 400, 26, '#343a40', 6);
            M.box(c, 170, 620, 200, 400, 30, '#343a40', 6);
        },
        dynamisch: function (s, c) {
            var K = s.L.konsole, t = s.t;
            // artificial horizon tilts with the stick, altimeter shows the height
            var hx = K.x - 70, hy = K.y;
            c.save(); c.beginPath(); c.arc(hx, hy, 52, 0, TAU); c.clip();
            c.translate(hx, hy); c.rotate(-s.rollen * 2);
            c.fillStyle = '#4cc9f0'; c.fillRect(-60, -60, 120, 60); c.fillStyle = '#a0673a'; c.fillRect(-60, 0, 120, 60);
            M.linie(c, -60, 0, 60, 0, '#fff', 3);
            c.restore();
            c.beginPath(); c.arc(hx, hy, 52, 0, TAU); c.lineWidth = 6; c.strokeStyle = '#16161d'; c.stroke();
            M.linie(c, hx - 30, hy, hx + 30, hy, '#ffd23f', 5);
            uhr(c, K.x + 80, K.y, 50, s.hoehe, '#52b788');
            M.icon(c, 'pfeilR', K.x + 80, K.y + 30, 10, '#adb5bd');
            var pd = pp(s, 'pedale'), wk = gedrueckt(s, 'p_pedale') ? 8 : 0;
            M.box(c, pd.x - 90, pd.y - 20 + wk, 70, 40, 10, '#495057', 4); M.box(c, pd.x + 20, pd.y - 20 - wk, 70, 40, 10, '#495057', 4);
        },
        knopf: function (s, id) {
            if (id === 'such') { s.an.such = !s.an.such; AF.ton.spiel('klick'); return true; }
            if (id === 'hupe') { AF.ton.spiel('ding', { f: 1180 }); AF.ton.spiel('ding', { f: 880 }); return true; }
            return false;
        },
        prop: function (s, q) { if (q.id === 'pedale') { AF.ton.spiel('klick'); s.gier += 20; return true; } return false; },
        schritt: function (s, dt) {
            var W = s.w, ziel = 1 - s.hebelWert.hoehe;
            var lande = s.obj.some(function (o) { return o.typ === 'landeplatz' && (o.phase === 'ueber' || o.phase === 'gelandet'); });
            if (!lande && ziel < 0.12) { ziel = 0.12; }
            s.hoehe = AF.hin(s.hoehe, ziel, dt, 0.9);
            if (s.rotorTon) { s.rotorTon.setze('tempo', 0.55 + s.v / 14 * 0.3 + (1 - s.hebelWert.hoehe) * 0.15); s.rotorTon.setze('laut', s.obj.some(function (o) { return o.phase === 'gelandet'; }) ? 0 : 0.35 + AF.klemm(s.v / 14, 0, 1) * 0.55); }
            if (!s.luftWolken) { s.luftWolken = []; }
            if (s.luftWolken.length < 3 && Math.random() < dt * 0.5) { s.luftWolken.push({ x: AF.zz(W * 0.2, W * 0.8), y: AF.zz(HOR + 20, HOR + 120), s: 0.3 }); }
            s.luftWolken = s.luftWolken.filter(function (w) {
                var k = 1 + s.v * 0.08 * dt;
                w.x = W / 2 + (w.x - W / 2) * k - s.lenk * 160 * dt; w.y = HOR + (w.y - HOR) * k + 4 * dt; w.s *= k;
                return w.s < 3.5 && w.x > -400 && w.x < W + 400;
            });
            if (!s.voegel && Math.random() < dt * 0.08) { var r = Math.random() < 0.5 ? 1 : -1; s.voegel = [0, 1, 2].map(function (i) { return { x: (r > 0 ? -100 : W + 100) - r * i * 50, y: AF.zz(140, 320), r: r }; }); AF.ton.spiel('piep'); }
            // cars on the road and a boat on the river below
            if (!s.luftAutos) { s.luftAutos = []; }
            while (s.luftAutos.length < 6) { var boot = !s.luftAutos.some(function (q) { return q.boot; }); s.luftAutos.push({ P: s.strecke + AF.zz(4, DFERN), dir: Math.random() < 0.5 ? 1 : -1, v: boot ? 1.5 : AF.zz(3, 6), spur: boot ? 0 : AF.wahl([-0.14, 0.14]), farbe: AF.wahl(AF.fz.AUTOFARBEN), boot: boot }); }
            s.luftAutos = s.luftAutos.filter(function (q) { q.P += q.dir * q.v * dt; return q.P - s.strecke > 1 && q.P - s.strecke < DFERN + 4; });
            if (s.voegel) { s.voegel.forEach(function (v) { v.x += v.r * 180 * dt; }); if (s.voegel.every(function (v) { return v.x < -300 || v.x > W + 300; })) { s.voegel = null; } }
        }
    };

    // ---------- 8 Müllauto ----------
    FZG.muell = {
        name: 'Müllauto', satz: 'Du fährst jetzt das Müllauto!', welt: 'stadt', kamera: { hor: 236, h0: 430, fuss: 600 },
        vmax: 16, motor: 'lkw', sirene: null, rundum: true, hupe: 'lkw', licht: '#ff9f1c', antrieb: 'pedal', boden: '#c9ced6',
        pool: ['tonne', 'tonne', 'tonne', 'tonne', 'zebra', 'ampel'],
        wisch: [[0.28, 330], [0.62, 330]],
        aussen: { typ: 'muell', fenster: { x: 180, y: -150 } },
        maskott: { x: function (W) { return W / 2 + 80; }, y: 40, l: 60, art: 'wuerfel' },
        bau: function (s, L, W) {
            var cols = reihe(W, 3, 80, 118);
            kn(s, 'sirene', cols[0], 765, 50, 'rundum', '#f77f00', 'toggle');
            kn(s, 'licht', cols[1], 765, 50, 'licht', '#f4a261', 'toggle');
            kn(s, 'wischer', cols[2], 765, 50, 'wischer', '#4361ee', 'toggle');
            kn(s, 'blinkL', cols[0], 885, 50, 'pfeilL', '#2a9d8f', 'toggle');
            kn(s, 'blinkR', cols[1], 885, 50, 'pfeilR', '#2a9d8f', 'toggle');
            kn(s, 'radio', cols[2], 885, 50, 'note', '#9b5de5');
            kn(s, 'heben', cols[0] - 180, 850, 74, 'heben', '#2dc653', 'tap');
            L.gas = { x: cols[0] - 340, y: 905, w: 96, h: 160 };
            L.bremse = { x: L.gas.x - 110, y: 918, w: 96, h: 134 };
            L.rad = { x: Math.max(340, Math.min(W * 0.3, L.bremse.x - 250)), y: 920, r: 190, ry: 0.55, stil: 'lkw', nabe: '#f77f00', marke: '#f77f00' };
            L.tacho = { x: L.rad.x, y: 680, r: 50 };
            L.mon = { x: (L.rad.x + 180 + cols[0] - 60) / 2, y: 672, w: 290, h: 118 };
            L.zaehler = { x: cols[0] - 30, y: 668 };
            prop(s, 'monitor', L.mon.x, L.mon.y, 90);
        },
        betreten: function (s) { s.muell = { anim: -1 }; },
        rahmen: function (s, c) {
            var W = s.w;
            lkwRahmen(s, c, '#b55400', false);
            rundumKante(s, c, 40);
            seitenSpiegel(s, c, 18, 150, 112, 190, true, null, '#f77f00');
            seitenSpiegel(s, c, W - 130, 150, 112, 190, false, function (c2, x, y, w, h) {
                c2.fillStyle = '#f77f00'; c2.beginPath(); c2.moveTo(x - 4, y + h * 0.2); c2.lineTo(x + w * 0.3, y + h * 0.4); c2.lineTo(x + w * 0.3, y + h * 0.75); c2.lineTo(x - 4, y + h + 4); c2.fill();
                var a = s.muell.anim;
                if (a >= 0) { var hb = Math.sin(Math.min(1, a / 0.9) * Math.PI / 2) * (a < 1.6 ? 1 : Math.max(0, (2.2 - a) / 0.6)); M.box(c2, x + w * 0.3, y + h * 0.75 - hb * h * 0.45, 26, 36, 4, '#2a9d8f', 3); }
            });
        },
        statisch: function (s, c, W) {
            var L = s.L;
            panelFlach(c, W, FUSS - 6, '#5c677d', '#33415c', '#1b2a41');
            c.fillStyle = '#f77f00'; c.fillRect(-10, FUSS + 40, W + 20, 12);
            haube(c, L, 100, '#1b2a41', FUSS + 26);
            M.box(c, L.zaehler.x - 40, L.zaehler.y - 34, 5 * 52 + 20, 68, 14, '#1b2a41', 4);
            pedalMulden(c, L, '#1b2a41');
        },
        dynamisch: function (s, c) {
            var L = s.L, t = s.t, m = s.muell, i;
            bildschirm(c, L.mon.x, L.mon.y, L.mon.w, L.mon.h, function (c2, x, y, w, h) {
                c2.fillStyle = s.wetter === 'nacht' ? '#16245a' : '#9ad8ff'; c2.fillRect(x, y, w, h * 0.35);
                c2.fillStyle = '#5c6370'; c2.fillRect(x, y + h * 0.35, w, h);
                // rear of the truck: hopper, lifter, the worker on the step
                M.box(c2, x + 30, y + h * 0.18, w - 60, h * 0.6, 8, '#f77f00', 4);
                M.box(c2, x + 60, y + h * 0.3, w - 120, h * 0.32, 6, '#212529', 3);
                var a = m.anim, hb = a >= 0 ? Math.sin(Math.min(1, a / 0.9) * Math.PI / 2) * (a < 1.6 ? 1 : Math.max(0, (2.2 - a) / 0.6)) : 0;
                c2.save(); c2.translate(x + w / 2, y + h * 0.9 - hb * h * 0.52); c2.rotate(-hb * 2.6);
                M.box(c2, -16, -40, 32, 40, 4, '#2a9d8f', 3); c2.restore();
                M.box(c2, x + 30, y + h * 0.78, w - 60, 10, 3, '#adb5bd', 2);
                var winkt = s.gast && s.gast.art === 'arbeiter';
                M.person(c2, x + w - 70, y + h * 0.86, 0.42, 'bau', { winken: winkt ? 1 : (Math.sin(t * 0.8) > 0.6 ? 1 : 0), t: t });
                if (a > 0.7 && a < 1.5) { for (i = 0; i < 3; i++) { M.kreis(c2, x + w / 2 + Math.sin(t * 20 + i) * 20, y + h * 0.3 + i * 6, 5, '#6c757d', 0); } }
            });
            for (i = 0; i < 5; i++) {
                var voll = i < s.muellZahl, bx = L.zaehler.x - 10 + i * 52;
                M.box(c, bx - 16, L.zaehler.y - 22, 32, 40, 5, voll ? '#2dc653' : '#495057', 3);
                M.box(c, bx - 19, L.zaehler.y - 27, 38, 8, 3, voll ? '#208b3a' : '#343a40', 0);
            }
        },
        knopf: function (s, id) {
            if (id !== 'heben') { return false; }
            if (s.muell.anim >= 0) { return true; }
            s.muell.anim = 0; AF.ton.spiel('klick');
            var o = s.ereignis && s.ereignis.typ === 'tonne' && s.ereignis.phase === 'aktion' ? s.ereignis : null;
            s.muell.tonne = o;
            if (o) { o.phase = 'leeren'; s.hinweis = null; }
            return true;
        },
        prop: function (s, q) { if (q.id === 'monitor') { gast(s, 'arbeiter'); return true; } return false; },
        schritt: function (s, dt) {
            var m = s.muell;
            if (m.anim < 0) { return; }
            var vor = m.anim;
            m.anim += dt;
            var o = m.tonne;
            if (o && vor < 0.25 && m.anim >= 0.25) { o.weg = true; }
            if (vor < 0.9 && m.anim >= 0.9) { AF.ton.spiel('steine'); AF.ton.spiel('klong'); }
            if (o && vor < 1.9 && m.anim >= 1.9) { o.weg = false; }
            if (m.anim >= 2.3) {
                m.anim = -1;
                if (o) {
                    o.phase = 'fertig'; m.tonne = null;
                    s.muellZahl++;
                    gast(s, 'arbeiter', false); AF.ton.spiel('erfolg');
                    if (s.muellZahl >= 5) { s.muellZahl = 0; feierGross(s, 'Fünf Mülltonnen geleert! Super!'); }
                    else { AF.stimme.sag('Daumen hoch!'); zeige(s, 'gas', 3); }
                }
            }
        }
    };

    // ---------- 9 Bus ----------
    FZG.bus = {
        name: 'Bus', satz: 'Du fährst jetzt den Bus!', welt: 'stadt', kamera: { hor: 250, h0: 360, fuss: 700 },
        vmax: 16, motor: 'bus', sirene: null, hupe: 'bus', licht: '#ffb703', antrieb: 'pedal', boden: '#c9ced6', armOben: 690,
        pool: ['haltestelle', 'haltestelle', 'haltestelle', 'ampel', 'zebra'],
        wisch: [[0.3, 420, 700], [0.62, 420, 700]],
        aussen: { typ: 'bus', fenster: { x: 215, y: -165 } },
        maskott: null,
        bau: function (s, L, W) {
            var cols = reihe(W, 3, 80, 118);
            kn(s, 'licht', cols[0], 790, 50, 'licht', '#f4a261', 'toggle');
            kn(s, 'wischer', cols[1], 790, 50, 'wischer', '#4361ee', 'toggle');
            kn(s, 'radio', cols[2], 790, 50, 'note', '#9b5de5');
            kn(s, 'blinkL', cols[0], 905, 50, 'pfeilL', '#2a9d8f', 'toggle');
            kn(s, 'stop', cols[1], 905, 50, 'stop', '#e63946');
            kn(s, 'blinkR', cols[2], 905, 50, 'pfeilR', '#2a9d8f', 'toggle');
            kn(s, 'tuer', cols[0] - 175, 850, 70, 'tuer', '#2dc653', 'tap');
            L.gas = { x: cols[0] - 335, y: 905, w: 96, h: 150 };
            L.bremse = { x: L.gas.x - 110, y: 915, w: 96, h: 126 };
            L.rad = { x: Math.max(380, Math.min(W * 0.28, L.bremse.x - 280)), y: 905, r: 230, ry: 0.28, stil: 'bus', nabe: '#ffb703', marke: '#2a9d8f' };
            prop(s, 'fahrkarte', L.bremse.x - 30, 745, 60);
            prop(s, 'spiegel', W / 2, 60, 200);
        },
        betreten: function (s) { s.fahrgaeste = Math.max(3, s.fahrgaeste); s.karte = -9; },
        rahmen: function (s, c) {
            var W = s.w, t = s.t, i;
            // very large glass, thin frame, the folding door on the right
            c.fillStyle = '#2a9d8f'; c.fillRect(0, 0, W, 22); c.fillRect(0, 0, 30, FUSS); c.fillRect(W - 30, 0, 30, FUSS);
            M.linie(c, 30, 22, W - 30, 22, M.LINIE, 6);
            var dx = W - 250, dy = 260, dw = 220, dh = FUSS - dy, k = s.tuer;
            M.box(c, dx - 8, dy - 8, dw + 16, dh + 8, 10, '#343a40', 5);
            [0, 1].forEach(function (j) {
                var bw = dw / 2 * (1 - k * 0.8), bx = j ? dx + dw - bw : dx;
                M.box(c, bx, dy, bw, dh, 6, 'rgba(189,224,254,.55)', 5);
                M.linie(c, bx + bw / 2, dy + 10, bx + bw / 2, dy + dh - 10, '#adb5bd', 4);
            });
            // long interior mirror: seats and heads of the passengers
            var mw = Math.min(640, W * 0.46);
            innenSpiegel(s, c, W / 2, 30, mw, 80, function (c2, x, y, w, h) {
                c2.fillStyle = '#e9ecef'; c2.fillRect(x, y, w, h);
                c2.fillStyle = '#ffd23f'; c2.fillRect(x, y + h - 14, w, 14);
                for (i = 0; i < 12; i++) {
                    var sx = x + 30 + (i % 6) * (w - 60) / 5, sy = y + (i < 6 ? 54 : 32), sk = i < 6 ? 1 : 0.7;
                    M.box(c2, sx - 20 * sk, sy - 10 * sk, 40 * sk, 30 * sk, 6, '#4361ee', 2);
                    if (i < s.fahrgaeste) { M.kopf(c2, sx, sy - 16 * sk, 12 * sk, ['kind', 'oma', 'mann', 'frau', 'kind2', 'opa'][i % 6]); }
                }
            });
        },
        statisch: function (s, c, W) {
            var L = s.L;
            panelFlach(c, W, 700, '#2a9d8f', '#1d6f65');
            c.fillStyle = '#ffd23f'; c.fillRect(-10, 706, W + 20, 10);
            M.box(c, L.rad.x - 60, L.rad.y - 40, 120, 200, 20, '#16161d', 5);
            pedalMulden(c, L, '#16413c');
        },
        dynamisch: function (s, c) {
            var fk = pp(s, 'fahrkarte'), k = AF.klemm((s.t - s.karte) / 0.6, 0, 1);
            if (s.t - s.karte < 2) { M.box(c, fk.x - 22, fk.y + 30, 44, 20 + k * 50, 3, '#ffffff', 3); }
            M.box(c, fk.x - 70, fk.y - 44, 140, 88, 12, '#495057', 5);
            M.box(c, fk.x - 56, fk.y - 32, 70, 40, 5, '#2dd36f', 3);
            [[30, -20, '#e63946'], [52, -20, '#ffd23f'], [30, 4, '#4cc9f0'], [52, 4, '#2dc653']].forEach(function (b) { M.kreis(c, fk.x + b[0], fk.y + b[1], 9, b[2], 3); });
            M.box(c, fk.x - 30, fk.y + 26, 60, 8, 3, '#16161d', 0);
            if (s.t - (s.druck.stop || -9) < 3) { M.kreis(c, knopf(s, 'stop').x, 730, 14, Math.sin(s.t * 6) > 0 ? '#ff3b30' : '#7a1d1d', 3); }
        },
        knopf: function (s, id) {
            if (id === 'stop') { AF.ton.spiel('ding', { f: 1100 }); AF.stimme.sag('Nächster Halt!', { vorrang: true }); return true; }
            return false;
        },
        prop: function (s, q) {
            if (q.id === 'fahrkarte') { s.karte = s.t; AF.ton.spiel('ratsche'); setTimeout(function () { AF.ton.spiel('ding', { f: 1500 }); }, 500); return true; }
            if (q.id === 'spiegel') { AF.ton.spiel('lachen'); return true; }
            return false;
        }
    };

    // ---------- 10 Abschleppwagen ----------
    FZG.abschlepp = {
        name: 'Abschleppwagen', satz: 'Du fährst jetzt den Abschleppwagen!', welt: 'land', kamera: { hor: 232, h0: 430, fuss: 600 },
        vmax: 16, motor: 'lkw', sirene: null, rundum: true, hupe: 'lkw', licht: '#ff9f1c', antrieb: 'pedal', boden: '#8fca6a',
        pool: ['panne', 'panne', 'ampel', 'tunnel', 'bruecke'],
        wisch: [[0.28, 330], [0.62, 330]],
        aussen: { typ: 'abschlepp', fenster: { x: 165, y: -150 } },
        maskott: { x: function (W) { return W / 2 - 60; }, y: 40, l: 56, art: 'wuerfel' },
        bau: function (s, L, W) {
            var c2 = [W - 172, W - 64];
            hebel(s, 'haken', W - 340, 700, 925, '#ffb703', 'haken', 'schieber', 0.1);
            kn(s, 'sirene', c2[0], 714, 48, 'rundum', '#f77f00', 'toggle');
            kn(s, 'licht', c2[1], 714, 48, 'licht', '#f4a261', 'toggle');
            kn(s, 'blinkL', c2[0], 824, 48, 'pfeilL', '#2a9d8f', 'toggle');
            kn(s, 'blinkR', c2[1], 824, 48, 'pfeilR', '#2a9d8f', 'toggle');
            kn(s, 'wischer', c2[0], 934, 48, 'wischer', '#4361ee', 'toggle');
            kn(s, 'radio', c2[1], 934, 48, 'note', '#9b5de5');
            L.gas = { x: W - 520, y: 905, w: 96, h: 160 };
            L.bremse = { x: L.gas.x - 110, y: 918, w: 96, h: 134 };
            L.rad = { x: Math.max(340, Math.min(W * 0.28, L.bremse.x - 250)), y: 920, r: 190, ry: 0.55, stil: 'lkw', nabe: '#ffb703', marke: '#ffb703' };
            L.mon = { x: (L.rad.x + 200 + L.bremse.x - 60) / 2, y: 668, w: 270, h: 120 };
            prop(s, 'monitor', L.mon.x, L.mon.y, 90);
        },
        rahmen: function (s, c) {
            var W = s.w;
            lkwRahmen(s, c, '#8a6a00', false);
            warnBand(s, c);
            rundumKante(s, c, 40);
            var auto = s.abgeschleppt;
            var inhalt = auto ? function (c2, x, y, w, h, links) {
                c2.save(); c2.translate(links ? x + w * 0.6 : x + w * 0.4, y + h * 0.7 + Math.sin(s.t * 9) * 3); c2.scale(0.5, 0.5); c2.rotate(links ? 0.15 : -0.15);
                maleHeck(c2, { typ: 'auto', farbe: auto, huepf: -9 }, s); c2.restore();
            } : null;
            seitenSpiegel(s, c, 18, 150, 112, 190, true, inhalt, '#ffb703');
            seitenSpiegel(s, c, W - 130, 150, 112, 190, false, inhalt, '#ffb703');
        },
        statisch: function (s, c, W) {
            var L = s.L;
            panelFlach(c, W, FUSS - 6, '#6c757d', '#343a40', '#212529');
            c.fillStyle = '#ffb703'; c.fillRect(-10, FUSS + 40, W + 20, 8); c.fillStyle = '#2b2d42'; for (var x = 0; x < W; x += 40) { c.fillRect(x, FUSS + 40, 20, 8); }
            M.box(c, W - 420, FUSS + 50, 420, 600, 30, '#495057', 6);
            pedalMulden(c, L, '#212529');
        },
        dynamisch: function (s, c) {
            var L = s.L, t = s.t, w = s.hebelWert.haken, o = s.ereignis && s.ereignis.typ === 'panne' ? s.ereignis : null;
            bildschirm(c, L.mon.x, L.mon.y, L.mon.w, L.mon.h, function (c2, x, y, wd, h) {
                rueckBild(s, c2, x, y, wd, h);
                // crane boom from the top, rope, hook; the car behind (broken or hanging)
                M.box(c2, x + wd / 2 - 12, y - 10, 24, 34, 5, '#ffb703', 3);
                var hy = y + 24 + w * (h - 50);
                M.linie(c2, x + wd / 2, y + 22, x + wd / 2, hy, '#212529', 3);
                c2.beginPath(); c2.arc(x + wd / 2, hy + 8, 8, -0.4 * Math.PI, 1.1 * Math.PI); c2.lineWidth = 4; c2.strokeStyle = '#495057'; c2.stroke();
                var auto = s.abgeschleppt || (o && o.phase !== 'anfahrt' ? o.farbe : null);
                if (auto) {
                    var hoch = s.abgeschleppt ? 1 : (o.phase === 'haken' ? 1 - w : 0);
                    c2.save(); c2.translate(x + wd / 2, y + h - 6 - hoch * 26 + (s.abgeschleppt ? Math.sin(t * 9) * 3 : 0)); c2.scale(0.9, 0.9);
                    maleHeck(c2, { typ: 'auto', farbe: auto, huepf: -9 }, s); c2.restore();
                }
            });
        },
        prop: function (s, q) { if (q.id === 'monitor') { AF.ton.spiel('ratsche'); return true; } return false; },
        schritt: function (s) {
            var w = s.hebelWert.haken, o = s.ereignis && s.ereignis.typ === 'panne' ? s.ereignis : null;
            if (!o) { return; }
            if (o.phase === 'aktion' && w > 0.8) { o.phase = 'haken'; AF.ton.spiel('schnapp'); AF.stimme.sag('Eingehakt! Jetzt hochziehen! Hebel nach oben!', { vorrang: true }); zeige(s, 'hebelOben', 5); }
            if (o.phase === 'haken' && w < 0.3) {
                o.phase = 'fertig'; o.weg = true; s.abgeschleppt = o.farbe;
                AF.ton.spiel('ratsche');
                feierKlein(s);
                AF.stimme.sag('Das Auto hängt am Haken! Wir bringen es in die Werkstatt!', { vorrang: true });
                s.erzwingen = 'werkstatt'; s.naechstesEreignis = s.strecke + 12;
                zeige(s, 'gas', 3);
            }
        }
    };

    // ---------- 11 Betonmischer ----------
    function trommelImSpiegel(s) {
        return function (c, x, y, w, h, links) {
            var cx = links ? x + w * 0.85 : x + w * 0.15, cy = y + h * 0.48;
            c.save();
            c.beginPath(); c.ellipse(cx, cy, w * 0.5, h * 0.4, 0, 0, TAU); c.fillStyle = '#e9ecef'; c.fill();
            c.clip();
            var off = (s.trommel * 26) % 40;
            c.fillStyle = '#f77f00';
            for (var i = -6; i < 10; i++) { var yy = y + i * 40 + off * (links ? 1 : -1); c.beginPath(); c.moveTo(x - 20, yy); c.lineTo(x + w + 20, yy + 50); c.lineTo(x + w + 20, yy + 70); c.lineTo(x - 20, yy + 20); c.fill(); }
            c.restore();
            c.beginPath(); c.ellipse(cx, cy, w * 0.5, h * 0.4, 0, 0, TAU); c.lineWidth = 4; c.strokeStyle = M.LINIE; c.stroke();
        };
    }
    FZG.betonmischer = {
        name: 'Betonmischer', satz: 'Du fährst jetzt den Betonmischer!', welt: 'stadt', kamera: { hor: 236, h0: 430, fuss: 600 },
        vmax: 15, motor: 'lkw', sirene: null, hupe: 'lkw', licht: '#ffb703', antrieb: 'pedal', boden: '#c9ced6',
        pool: ['schalung', 'schalung', 'ampel', 'zebra'],
        wisch: [[0.28, 330], [0.62, 330]],
        aussen: { typ: 'betonmischer', fenster: { x: 185, y: -150 } },
        maskott: { x: function (W) { return W / 2 + 40; }, y: 40, l: 60, art: 'stern' },
        bau: function (s, L, W) {
            var c2 = [W - 172, W - 64];
            hebel(s, 'rutsche', W - 340, 700, 925, '#adb5bd', 'rutsche', 'schieber', 0.05);
            kn(s, 'trommel', c2[0], 714, 50, 'trommel', '#f77f00', 'toggle');
            kn(s, 'licht', c2[1], 714, 48, 'licht', '#f4a261', 'toggle');
            kn(s, 'blinkL', c2[0], 824, 48, 'pfeilL', '#2a9d8f', 'toggle');
            kn(s, 'blinkR', c2[1], 824, 48, 'pfeilR', '#2a9d8f', 'toggle');
            kn(s, 'wischer', c2[0], 934, 48, 'wischer', '#4361ee', 'toggle');
            kn(s, 'radio', c2[1], 934, 48, 'note', '#9b5de5');
            L.gas = { x: W - 520, y: 905, w: 96, h: 160 };
            L.bremse = { x: L.gas.x - 110, y: 918, w: 96, h: 134 };
            L.rad = { x: Math.max(340, Math.min(W * 0.28, L.bremse.x - 250)), y: 920, r: 190, ry: 0.55, stil: 'lkw', nabe: '#e63946', marke: '#f77f00' };
            L.tacho = { x: L.rad.x, y: 680, r: 50 };
            L.drehAnz = { x: L.bremse.x + 40, y: 668 };
        },
        vorne: function (s, c) {
            var W = s.w, w = s.hebelWert.rutsche;
            if (w < 0.15) { M.poly(c, [W - 70, FUSS + 20, W - 40, FUSS - 220, W - 10, FUSS - 220, W - 30, FUSS + 20], '#868e96', 5); return; }
            // the chute swings out at the right front and concrete flows from it
            var ex = W - 120 - w * 260, ey = FUSS - 40 - w * 120;
            M.poly(c, [W + 20, FUSS + 20, W + 20, FUSS - 50, ex, ey - 26, ex + 10, ey + 20], '#868e96', 6);
            M.poly(c, [W + 20, FUSS - 20, ex + 4, ey - 4, ex + 8, ey + 10, W + 20, FUSS + 6], '#adb5bd', 0);
        },
        rahmen: function (s, c) {
            var W = s.w;
            lkwRahmen(s, c, '#8b1e1e', false);
            seitenSpiegel(s, c, 18, 120, 150, 250, true, trommelImSpiegel(s));
            seitenSpiegel(s, c, W - 168, 120, 150, 250, false, trommelImSpiegel(s));
        },
        statisch: function (s, c, W) {
            var L = s.L;
            panelFlach(c, W, FUSS - 6, '#adb5bd', '#6c757d', '#343a40');
            c.fillStyle = '#f77f00'; c.fillRect(-10, FUSS + 40, W + 20, 10);
            haube(c, L, 100, '#343a40', FUSS + 26);
            M.box(c, W - 420, FUSS + 50, 420, 600, 30, '#6c757d', 6);
            pedalMulden(c, L, '#343a40');
        },
        dynamisch: function (s, c) {
            // drum speed indicator: a little striped drum turning
            var d = s.L.drehAnz;
            c.save(); c.translate(d.x, d.y);
            M.ellipse(c, 0, 0, 60, 34, '#e9ecef', 4);
            c.save(); c.beginPath(); c.ellipse(0, 0, 58, 32, 0, 0, TAU); c.clip();
            var off = (s.trommel * 20) % 30; c.fillStyle = '#f77f00';
            for (var i = -4; i < 5; i++) { c.beginPath(); c.moveTo(i * 30 + off, -40); c.lineTo(i * 30 + off + 14, -40); c.lineTo(i * 30 + off + 34, 40); c.lineTo(i * 30 + off + 20, 40); c.fill(); }
            c.restore(); c.restore();
        },
        knopf: function (s, id) {
            if (id === 'trommel') {
                s.an.trommel = !s.an.trommel;
                stopp(s, 'mischerTon');
                if (s.an.trommel) { s.mischerTon = AF.ton.schleife('mischer'); AF.ton.spiel('motorstart'); } else { AF.ton.spiel('klick'); }
                return true;
            }
            return false;
        },
        schritt: function (s, dt) {
            s.trommel += dt * (s.an.trommel ? 3.2 : 0.6);
            var w = s.hebelWert.rutsche, o = s.ereignis && s.ereignis.typ === 'schalung' ? s.ereignis : null;
            if (w > 0.6) {
                var ex = s.w - 120 - w * 260, ey = FUSS - 40 - w * 120;
                if (Math.random() < 0.7) { s.fx.spritz('erde', ex, ey + 10, 2, { vx: -60, vy: 60, streu: 40, farbe: '#adb5bd', r: 1.3 }); }
                if (o && o.phase === 'aktion') {
                    o.fuell = Math.min(1, o.fuell + dt * (s.an.trommel ? 0.32 : 0.2));
                    if (!s.gieszt) { s.gieszt = true; AF.ton.spiel('platsch'); }
                    if (o.fuell >= 1) { o.phase = 'glatt'; o.zeit = 0; AF.stimme.sag('Voll! Jetzt wird glatt gestrichen.', { vorrang: true }); }
                }
            } else { s.gieszt = false; }
        }
    };

    // ---------- 12 Lok ----------
    FZG.lok = {
        name: 'Lok', satz: 'Du fährst jetzt die Lokomotive!', welt: 'schiene', kamera: { hor: 250, h0: 400, fuss: 600 },
        vmax: 20, motor: 'lkw', sirene: null, hupe: 'lkw', licht: '#ffb703', antrieb: 'regler', boden: '#6cc551',
        pool: ['signal', 'signal', 'bahnhof', 'bahnhof', 'weiche', 'weiche', 'weiche', 'tunnel', 'bruecke', 'uebergang'],
        wisch: [[0.27, 280], [0.66, 280]],
        aussen: { fn: lokAussen, fenster: { x: 238, y: -210 } },
        mass: { l: -310, r: 320, o: -280 },
        maskott: null,
        hebelHinweis: 0,
        bau: function (s, L, W) {
            var cols = reihe(W, 3, 80, 118);
            hebel(s, 'regler', 330, 690, 935, '#2dc653', 'gas', 'schieber', 1);
            kn(s, 'bremse', 520, 840, 66, 'pause', '#e63946', 'halten');
            kn(s, 'pfeife', cols[0], 765, 50, 'zugpfeife', '#ffb703');
            kn(s, 'glocke', cols[1], 765, 50, 'glocke', '#f4a261');
            kn(s, 'tuer', cols[2], 765, 50, 'tuer', '#2dc653');
            kn(s, 'licht', cols[0], 885, 50, 'licht', '#f4a261', 'toggle');
            kn(s, 'funk', cols[1], 885, 50, 'funk', '#577590');
            kn(s, 'radio', cols[2], 885, 50, 'note', '#9b5de5');
            L.tacho = { x: (520 + cols[0]) / 2, y: 700, r: 58 };
            prop(s, 'fahrplan', 520, 676, 46);
            kn(s, 'weicheL', L.tacho.x - 78, 885, 52, 'pfeilL', '#ffb703', 'toggle');
            kn(s, 'weicheR', L.tacho.x + 78, 885, 52, 'pfeilR', '#ffb703', 'toggle');
        },
        betreten: function (s) { s.fahrgaeste = Math.max(6, s.fahrgaeste); },
        rahmen: function (s, c) {
            var W = s.w, gruen = '#2d6a4f';
            // locomotive cab: two front windows with rounded corners, thick centre pillar, rivets
            c.save();
            c.fillStyle = gruen;
            c.beginPath(); c.rect(0, 0, W, FUSS + 10);
            [[70, 70, W / 2 - 50 - 70, FUSS - 80], [W / 2 + 50, 70, W / 2 - 50 - 70, FUSS - 80]].forEach(function (f) { c.moveTo(f[0] + 40, f[1]); c.arcTo(f[0] + f[2], f[1], f[0] + f[2], f[1] + f[3], 40); c.arcTo(f[0] + f[2], f[1] + f[3], f[0], f[1] + f[3], 40); c.arcTo(f[0], f[1] + f[3], f[0], f[1], 40); c.arcTo(f[0], f[1], f[0] + f[2], f[1], 40); c.closePath(); });
            c.fill('evenodd');
            c.lineWidth = 6; c.strokeStyle = M.LINIE; c.stroke();
            c.fillStyle = '#95d5b2';
            for (var x = 30; x < W; x += 46) { M.kreis(c, x, 34, 5, '#95d5b2', 0); }
            [W / 2 - 25, W / 2 + 25].forEach(function (x) { for (var y = 100; y < FUSS - 40; y += 60) { M.kreis(c, x, y, 5, '#95d5b2', 0); } });
            c.restore();
            // side mirror on the right: the coaches behind us
            seitenSpiegel(s, c, W - 132, 210, 112, 200, false, function (c2, x, y, w, h) {
                var farben = ['#4361ee', '#2a9d8f', '#f77f00'];
                for (var i = 2; i >= 0; i--) {
                    var k = 1 - i * 0.25, cx = x + w * (0.18 + i * 0.22);
                    M.box(c2, cx - 26 * k, y + h * 0.42 - 40 * k, 52 * k, 70 * k, 6, farben[i], 2);
                    M.box(c2, cx - 18 * k, y + h * 0.42 - 32 * k, 36 * k, 18 * k, 3, '#bde0fe', 0);
                }
            });
        },
        statisch: function (s, c, W) {
            var L = s.L;
            panelFlach(c, W, FUSS - 6, '#40916c', '#1b4332', '#081c15');
            M.box(c, 230, 650, 380, 400, 30, '#1b4332', 6);
            M.kreis(c, L.tacho.x, L.tacho.y, L.tacho.r + 12, '#081c15', 0);
            tachoFlaeche(c, L);
            M.box(c, W - 400, 680, 400, 400, 30, '#1b4332', 6);
        },
        dynamisch: function (s, c) {
            var fp = pp(s, 'fahrplan'), w = gedrueckt(s, 'p_fahrplan') ? -10 : 0;
            M.box(c, fp.x - 70, fp.y - 56 + w, 140, 112, 10, '#f8f9fa', 4);
            M.kreis(c, fp.x, fp.y - 14 + w, 30, '#ffffff', 4);
            var a = s.t * 0.5; M.linie(c, fp.x, fp.y - 14 + w, fp.x + Math.cos(a) * 22, fp.y - 14 + w + Math.sin(a) * 22, '#2b2d42', 4); M.linie(c, fp.x, fp.y - 14 + w, fp.x, fp.y - 32 + w, '#2b2d42', 5);
            for (var i = 0; i < 3; i++) { M.box(c, fp.x - 54, fp.y + 22 + i * 10 + w, 108 - i * 20, 5, 2, '#adb5bd', 0); }
        },
        knopf: function (s, id) {
            if (id === 'pfeife') { AF.ton.spiel('makrofon'); hupWirkung(s); return true; }
            if (id === 'glocke') { AF.ton.spiel('bahnglocke'); return true; }
            if (id === 'weicheL' || id === 'weicheR') {
                var wahl = id === 'weicheL' ? 'L' : 'R', w = null;
                s.obj.forEach(function (o) { if (o.typ === 'weiche' && o.phase === 'kommt' && (!w || o.d < w.d)) { w = o; } });
                s.an.weicheL = wahl === 'L'; s.an.weicheR = wahl === 'R';
                AF.ton.spiel('klick'); AF.ton.spiel('klong');
                if (w) { w.wahl = wahl; s.hinweis = null; AF.stimme.sag(wahl === 'L' ? 'Nach links, zum Hafen!' : 'Nach rechts, in die Berge!', { vorrang: true }); }
                return true;
            }
            return false;
        },
        prop: function (s, q) { if (q.id === 'fahrplan') { AF.ton.spiel('dingdong'); AF.stimme.sag('Pünktlich wie die Eisenbahn!', { vorrang: true }); return true; } return false; },
        schritt: function (s) {
            if (s.v > 0.5 && (!s.fahrTon || !s.fahrTon.laeuft)) { s.fahrTon = AF.ton.schleife('zug'); }
            if (s.v <= 0.3 && s.fahrTon) { stopp(s, 'fahrTon'); }
            if (s.fahrTon) { s.fahrTon.setze('laut', 0.3 + s.v / 20); }
        }
    };

    // ---------- tile preview ----------
    function kachel(c, w, h, t) {
        var hor = h * 0.36, fuss = h * 0.62;
        M.himmel(c, w, fuss, 0);
        M.wolke(c, (t * 15) % (w + 160) - 80, 40, 0.4, 0.9);
        M.sonne(c, w * 0.82, 44, 22, t);
        c.fillStyle = '#6cc551'; c.fillRect(0, hor, w, fuss - hor);
        var kurve = Math.sin(t * 0.7) * 30;
        c.fillStyle = '#5c6370';
        c.beginPath(); c.moveTo(w / 2 + kurve - 8, hor); c.lineTo(w / 2 + kurve + 8, hor); c.lineTo(w * 0.95, fuss); c.lineTo(w * 0.05, fuss); c.closePath(); c.fill();
        c.fillStyle = '#fff';
        for (var i = 0; i < 6; i++) {
            var q = ((t * 0.9 + i / 6) % 1), y0 = hor + (fuss - hor) * q * q, y1 = hor + (fuss - hor) * Math.min(1, (q + 0.07) * (q + 0.07));
            var x0 = w / 2 + kurve * (1 - q * q);
            c.beginPath(); c.moveTo(x0 - 1 - q * 4, y0); c.lineTo(x0 + 1 + q * 4, y0); c.lineTo(x0 + 1 + q * 5, y1); c.lineTo(x0 - 1 - q * 5, y1); c.fill();
        }
        [0, 0.5].forEach(function (ph) {
            var q = ((t * 0.5 + ph) % 1), sk = 0.05 + q * q * 0.35;
            M.baum(c, w / 2 + kurve * (1 - q * q) - (30 + q * q * 200), hor + (fuss - hor) * q * q, sk, 0);
            M.baum(c, w / 2 + kurve * (1 - q * q) + (30 + q * q * 200), hor + (fuss - hor) * q * q, sk, 1);
        });
        c.fillStyle = '#8b1e1e';
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, fuss); c.lineTo(14, fuss); c.lineTo(46, 8); c.lineTo(46, 0); c.fill();
        c.beginPath(); c.moveTo(w, 0); c.lineTo(w, fuss); c.lineTo(w - 14, fuss); c.lineTo(w - 46, 8); c.lineTo(w - 46, 0); c.fill();
        c.fillRect(0, 0, w, 8);
        M.box(c, w / 2 - 50, 6, 100, 26, 8, '#343a40', 3);
        c.beginPath(); c.moveTo(-10, h + 10); c.lineTo(-10, fuss + 10); c.quadraticCurveTo(w / 2, fuss - 14, w + 10, fuss + 10); c.lineTo(w + 10, h + 10); c.closePath();
        c.fillStyle = '#b51f1f'; c.fill(); c.lineWidth = 5; c.strokeStyle = M.LINIE; c.stroke();
        var rx = w * 0.34, ry = h * 0.98, rr = h * 0.27, lenk = Math.sin(t * 1.3) * 0.7;
        c.save(); c.translate(rx, ry); c.rotate(lenk);
        [Math.PI * 0.5, Math.PI * 0.5 + TAU / 3, Math.PI * 0.5 - TAU / 3].forEach(function (a) { M.linie(c, 0, 0, Math.cos(a) * rr, Math.sin(a) * rr, '#343a40', 14); });
        c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.lineWidth = 22; c.strokeStyle = M.LINIE; c.stroke(); c.lineWidth = 14; c.strokeStyle = '#343a40'; c.stroke();
        c.beginPath(); c.arc(0, 0, rr, -Math.PI / 2 - 0.15, -Math.PI / 2 + 0.15); c.lineWidth = 14; c.strokeStyle = '#d62828'; c.stroke();
        c.restore();
        M.kreis(c, rx, ry, 24, '#d62828', 4);
        var an = Math.sin(t * 12.5) > 0;
        var by = M.knopf(c, w * 0.72, h * 0.8, 34, '#e63946', an);
        M.icon(c, 'sirene', w * 0.72, by, 21);
        c.beginPath(); c.arc(w * 0.72, h * 0.8 + 3, 42, 0, TAU); c.lineWidth = 5; c.strokeStyle = an ? '#1e6bff' : '#ffffff'; c.stroke();
        var gy = M.knopf(c, w * 0.9, h * 0.8, 26, '#9b5de5', false); M.icon(c, 'note', w * 0.9, gy, 16);
    }

    // ---------- demos for screenshots ----------
    var DEMO_FZ = {
        feuer: 'feuerwehr', hydrant: 'feuerwehr', enten: 'feuerwehr', reh: 'feuerwehr', bahn: 'feuerwehr',
        zebra: 'polizei', kelle: 'polizei', ampel: 'polizei', tankstelle: 'polizei',
        krankenhaus: 'kranken', patient: 'kranken', tunnel: 'kranken', bruecke: 'kranken',
        kipper: 'bagger', rampe: 'lkw', hupe: 'lkw', heuballen: 'traktor', kuehe: 'traktor',
        landen: 'hubschrauber', suche: 'hubschrauber', tonne: 'muell', haltestelle: 'bus',
        panne: 'abschlepp', werkstatt: 'abschlepp', schalung: 'betonmischer', signal: 'lok', bahnhof: 'lok', weiche: 'lok', hafen: 'lok', berge: 'lok', rueckwaerts: 'lkw'
    };
    function demo(s, name) {
        var id = FZG[name] ? name : DEMO_FZ[name];
        if (id && id !== s.fz) { setzeFahrzeug(s, id); }
        var fz = FZG[s.fz];
        s.autoGas = ['stand', 'patient', 'kipper', 'bagger', 'wechsel', 'garage'].indexOf(name) < 0;
        s.v = fz.vmax * 0.7;
        if (['stand', 'bagger', 'kipper', 'garage'].indexOf(name) >= 0) { s.v = 0; }
        function stehen() { s.autoGas = false; s.v = 0; }
        function ev(typ, d) { var o = neuesEreignis(s, typ, d); if (o) { o.gesagt = true; } return o; }
        switch (name) {
        case 'feuerwehr': s.an.sirene = true; s.lenk = 0.4; s.tank = 0.7; gast(s, 'kollege', false); s.gast.bis = 999; break;
        case 'polizei': s.an.sirene = true; s.autos = []; neuesAuto(s, 12, 0.5); neuesAuto(s, 22, -0.5); break;
        case 'kranken': s.an.sirene = true; s.lenk = 0.3; break;
        case 'bagger': s.hebelWert.h1 = 0.85; s.arm.h1 = 0.6; break;
        case 'lkw': s.autos = []; neuesAuto(s, 10, 0); neuesAuto(s, 20, -1); s.kurve = 0.006; break;
        case 'traktor': s.an.pflug = true; break;
        case 'hubschrauber': s.hoehe = 0.7; s.hebelWert.hoehe = 0.3; s.lenk = 0.3; break;
        case 'muell': s.an.sirene = true; s.muellZahl = 2; break;
        case 'bus': s.fahrgaeste = 7; break;
        case 'abschlepp': s.an.sirene = true; s.abgeschleppt = '#4cc9f0'; break;
        case 'betonmischer': s.an.trommel = true; s.hebelWert.rutsche = 0.7; break;
        case 'lok': s.hebelWert.regler = 0.2; break;
        case 'garage': oeffneGarage(s); s.garage.t = 1; break;
        case 'wechsel': s.wechselStopp = 1.0; starteWechsel(s, s.fz === 'polizei' ? 'lkw' : 'polizei'); break;
        case 'nacht': setzeWetter(s, 'nacht', true); s.an.licht = true; if (weltVon(s).verkehr) { s.autos = []; neuesAuto(s, 14, weltVon(s).spuren[weltVon(s).spuren.length - 1]); neuesAuto(s, 30, weltVon(s).spuren[0]); } break;
        case 'regen': setzeWetter(s, 'regen', true); for (var i = 0; i < 45; i++) { s.tropfen.push({ x: AF.zz(80, s.w - 80), y: AF.zz(40, FUSS - 30), r: AF.zz(6, 13), rutsch: 0 }); } s.an.wischer = true; s.wischPhase = 0.0001; break;
        case 'schnee': setzeWetter(s, 'schnee', true); for (var j = 0; j < 40; j++) { s.tropfen.push({ x: AF.zz(80, s.w - 80), y: AF.zz(40, FUSS - 30), r: AF.zz(7, 13), schnee: true }); } break;
        case 'tunnel': var o = ev('tunnel', 2); s.strecke += 6; s.an.licht = true; s.tunnel.b = s.strecke + 30; break;
        case 'bruecke': ev('bruecke', 1); s.obj = s.obj.filter(function (x) { return !(x.typ === 'pfosten' && x.P > s.bruecke.a); }); s.naechstPfosten = s.bruecke.a; fuellen(s); break;
        case 'enten': stehen(); var e = ev('enten', 5.5); e.phase = 'laufen'; e.laut = 0; e.quer = 0.9; break;
        case 'reh': stehen(); var r = ev('reh', 9); r.phase = 'laufen'; r.laut = 9; r.quer = -1.6; break;
        case 'ampel': stehen(); ev('ampel', 7.5); break;
        case 'bahn': stehen(); var b = ev('bahn', 9); b.phase = 'zug'; b.schranke = 1; b.zugX = 6; break;
        case 'tankstelle': s.autoGas = false; s.v = 2; ev('tankstelle', 7); break;
        case 'feuer': stehen(); s.tank = 0.8; var f = ev('feuer', 7); f.staerke = 0.9; s.spritzt = true; s.strahl = null; break;
        case 'hydrant': stehen(); s.tank = 0.25; var h = ev('hydrant', 3.7); h.phase = 'tanken'; break;
        case 'zebra': stehen(); var z = ev('zebra', 5); z.phase = 'laufen'; z.leute.forEach(function (p, k) { p.quer = 0.9 - k * 0.55; }); break;
        case 'kelle': s.autos = []; neuesAuto(s, 9, 0.5); neuesAuto(s, 16, -0.5); s.kelleBis = 999; s.v = 4; s.autoGas = false; break;
        case 'krankenhaus': stehen(); var kh = ev('krankenhaus', 2.7); kh.phase = 'da'; kh.zeit = 1; kh.gefeiert = true; break;
        case 'patient': s.an.sirene = true; gast(s, 'patient', false); s.gast.bis = 999; s.monitorPuls = 0; break;
        case 'kipper': s.arm.voll = true; s.arm.h1 = 0.2; s.hebelWert.h1 = 0.2; s.hebelWert.h2 = 0.9; s.arm.schwenk = 0.9; s.arm.schwenkZiel = 1; if (s.arbeit) { s.arbeit.kipper.phase = 'wartet'; s.arbeit.kipper.x = s.arbeit.kipper.zx; s.arbeit.kipper.ladung = 2; } break;
        case 'rampe': stehen(); var ra = ev('rampe', 3.5); ra.phase = 'laden'; ra.zeit = 1.5; ra.kisten = 1; s.anhRueck = 1; break;
        case 'hupe': s.horn.zug = 1; s.horn.a = 0.2; s.griffe[99] = { art: 'zug', id: 'horn', y0: 0 }; break;
        case 'heuballen': stehen(); var hb = ev('heuballen', 3.2); hb.phase = 'aktion'; hb.anh.ladung = 1; s.hebelWert.gabel = 0.9; break;
        case 'kuehe': stehen(); var ku = ev('kuehe', 5.5); ku.phase = 'laufen'; ku.quer = 0.4; break;
        case 'landen': s.autoGas = false; s.v = 0; var lp = ev('landeplatz', 4.6); lp.x = s.camX; lp.phase = 'ueber'; s.hoehe = 0.2; s.hebelWert.hoehe = 0.85; break;
        case 'suche': setzeWetter(s, 'nacht', true); s.an.such = true; var su = ev('suche', 7); su.x = s.camX + 0.6; break;
        case 'tonne': stehen(); var tn = ev('tonne', 2.9); tn.phase = 'leeren'; s.muell.tonne = tn; s.muell.anim = 0.8; s.muellZahl = 3; break;
        case 'haltestelle': stehen(); var hs = ev('haltestelle', 2.7); hs.phase = 'einsteigen'; hs.aus = 0; hs.leute[0].weg = 0.5; s.tuer = 1; s.tuerZiel = 1; break;
        case 'panne': stehen(); var pn = ev('panne', 3.1); pn.phase = 'haken'; s.hebelWert.haken = 0.5; break;
        case 'werkstatt': stehen(); s.abgeschleppt = '#e63946'; var ws = ev('werkstatt', 3.1); ws.phase = 'ab'; ws.zeit = 1.4; ws.auto = '#e63946'; break;
        case 'schalung': stehen(); var sc = ev('schalung', 2.9); sc.phase = 'aktion'; sc.fuell = 0.5; s.hebelWert.rutsche = 0.9; s.an.trommel = true; break;
        case 'signal': stehen(); s.hebelWert.regler = 0.3; ev('signal', 5.6); break;
        case 'bahnhof': stehen(); var bh = ev('bahnhof', 2.4); bh.phase = 'einsteigen'; s.tuer = 1; s.tuerZiel = 1; break;
        case 'weiche': s.obj = s.obj.filter(function (x) { return x.typ !== 'weiche'; }); s.autoGas = false; s.v = 0; s.hebelWert.regler = 1; var wc = ev('weiche', 4.5); wc.wahl = 'L'; s.an.weicheL = true; break;
        case 'hafen': case 'berge': var wz = ev('weiche', 1.5); wz.wahl = name === 'hafen' ? 'L' : 'R'; s.v = 8; s.autoGas = false; s.hebelWert.regler = 0.6; break;
        case 'rueckwaerts': stehen(); var rw = ev('rampe', 3.5); rw.phase = 'rueck'; rw.zeit = 1.2; s.anhRueck = 0.45; s.rueckTon = AF.ton.schleife('rueckwarn'); break;
        }
    }
    // test hook: the scripted test reads the registry
    AF.cockpitFahrzeuge = function () { return REIHE.slice(); };
})();
