/* AutoFUN - cockpit.js: tile 2 "Ich fahre selbst". View from the driver's seat: windscreen with a pseudo-3D road,
   dashboard full of big buttons, steering wheel, pedals. Four vehicles (Feuerwehr, Polizei, Bagger, Krankenwagen) with
   their own extras; weather buttons in the sky; things happen on the road (ducks, deer, traffic lights, level crossing,
   tunnel, bridge, petrol station, fires for the fire engine, dirt piles for the digger). Nothing can go wrong: the car
   brakes by itself, other cars make room.
   Demo names (?spiel=cockpit&demo=<name>): feuerwehr polizei bagger kranken nacht regen schnee tunnel enten reh ampel
   bahn bruecke tankstelle feuer erde patient stand
   Road maths: depth d (1 = one half road width ahead of the camera), lateral x in half road widths (0 = centre line,
   +0.5 = middle of the right lane). Screen y = HOR + H0 / d, screen x = middle + (curve + x - camX) * F / d. */
(function () {
    'use strict';
    var AF = window.AF, M = AF.mal;
    var TAU = Math.PI * 2;
    var HOR = 290, FUSS = 560, F = 840, H0 = 324, DNAH = 0.58, DFERN = 72, DASH = 548;

    var FZ = {
        feuerwehr: { farbe: '#d62828', motor: 'lkw', sirene: 'feuerwehr', vmax: 20, hupe: 'lkw', name: 'Feuerwehr!', licht: '#1e6bff', kopf: 'feuerwehr' },
        polizei: { farbe: '#1d4ed8', motor: 'auto', sirene: 'polizei', vmax: 24, hupe: 'auto', name: 'Polizei!', licht: '#1e6bff', kopf: 'polizei' },
        bagger: { farbe: '#ffc300', motor: 'bagger', sirene: null, vmax: 8, hupe: 'bagger', name: 'Bagger!', licht: '#ff9f1c', kopf: 'bau' },
        kranken: { farbe: '#e9ecef', akzent: '#e63946', motor: 'auto', sirene: 'kranken', vmax: 22, hupe: 'bus', name: 'Krankenwagen!', licht: '#1e6bff', kopf: 'sani' }
    };
    var REIHE = ['feuerwehr', 'polizei', 'bagger', 'kranken'];
    var WETTER = [['sonne', 'sonne', '#ffb703'], ['regen', 'regen', '#4361ee'], ['schnee', 'schnee', '#48cae4'], ['nacht', 'mond', '#3a0ca3']];
    var FUNK = {
        feuerwehr: ['Hier ist die Leitstelle. Alles in Ordnung!', 'Leitstelle an Löschzug: Gute Fahrt!', 'Hier Leitstelle: Danke, ihr seid super!'],
        polizei: ['Hier ist die Zentrale. Alles ruhig!', 'Zentrale an Streife: Gute Fahrt!', 'Hier Zentrale: Pass gut auf alle auf!'],
        bagger: ['Hier ist die Baustelle. Wir warten auf dich!', 'Baustelle an Bagger: Gute Fahrt!', 'Hier Baustelle: Bring viel Erde mit!'],
        kranken: ['Hier ist das Krankenhaus. Alles in Ordnung!', 'Krankenhaus an Rettungswagen: Gute Fahrt!', 'Hier Krankenhaus: Ihr seid toll!']
    };
    var KOLLEGE = {
        feuerwehr: ['Alles klar, Chef!', 'Wir sind bereit!'], polizei: ['Alles klar, Kollege!', 'Ich passe auf!'],
        bagger: ['Hallo! Ich bin der Baggerfahrer!', 'Auf geht\'s zur Baustelle!'], kranken: ['Alles klar!', 'Wir helfen gerne!']
    };

    // ---------- geometry ----------
    function yV(d) { return HOR + H0 / d; }
    function xV(s, d, x) { return s.w / 2 + (0.5 * s.kurve * d * d + x - s.camX) * F / d; }

    function layout(s) {
        var W = s.w, L = {};
        L.cols = [0, 1, 2, 3].map(function (i) { return W - 74 - (3 - i) * 122; });
        L.rows = [630, 760, 892];
        L.gas = { x: L.cols[0] - 150, y: 885, w: 106, h: 190 };
        L.bremse = { x: L.gas.x - 124, y: 900, w: 106, h: 156 };
        L.tacho = { x: (L.gas.x + L.bremse.x) / 2, y: 660, r: 76 };
        L.rad = { x: (148 + L.bremse.x - 62) / 2, y: 885, r: 168 };
        L.wahl = REIHE.map(function (typ, i) { return { typ: typ, x: 84, y: 612 + i * 106, r: 46 }; });
        L.wetter = WETTER.map(function (w, i) { return { id: w[0], icon: w[1], farbe: w[2], x: W - 62 - (3 - i) * 104, y: 66, r: 44 }; });
        L.spiegel = { x: W / 2, y: 22, w: 300, h: 74 };
        L.teddy = { x: W / 2, y: 96 };
        s.L = L;
        knoepfe(s);
    }
    function knoepfe(s) {
        var L = s.L, typ = s.fz, k = [];
        function kn(id, sp, ze, icon, farbe, art, mehr) {
            var o = { id: id, x: L.cols[sp], y: L.rows[ze], r: 54, icon: icon, farbe: farbe, art: art }, e;
            for (e in mehr || {}) { o[e] = mehr[e]; }
            k.push(o); return o;
        }
        var breitX = (L.cols[0] + L.cols[1]) / 2;
        kn('sirene', 0, 0, typ === 'bagger' ? 'rundum' : 'sirene', typ === 'bagger' ? '#f77f00' : '#e63946', 'toggle');
        kn('wischer', 1, 0, 'wischer', '#4361ee', 'toggle');
        kn('licht', 2, 0, 'licht', '#f4a261', 'toggle');
        kn('radio', 3, 0, 'note', '#9b5de5', 'tap');
        // the digger needs the two left columns of rows 1-2 for its levers: blinkers move to row 2
        var bag = typ === 'bagger';
        kn('blinkL', bag ? 2 : 0, bag ? 2 : 1, 'pfeilL', '#2a9d8f', 'toggle');
        kn('blinkR', bag ? 3 : 1, bag ? 2 : 1, 'pfeilR', '#2a9d8f', 'toggle');
        kn('funk', 2, 1, 'funk', '#577590', 'tap');
        if (typ === 'feuerwehr') {
            kn('glocke', 3, 1, 'glocke', '#ffb703', 'tap');
            kn('wasser', 0, 2, 'wasser', '#00b4d8', 'halten', { x: breitX, breit: 232 });
            kn('leiter', 2, 2, 'leiter', '#8d99ae', 'toggle');
            kn('kollege', 3, 2, 'kopf', '#f77f00', 'tap');
        } else if (typ === 'polizei') {
            kn('pfeife', 3, 1, 'pfeife', '#ffb703', 'tap');
            kn('megafon', 0, 2, 'megafon', '#e63946', 'tap', { x: breitX, breit: 232 });
            kn('hund', 2, 2, 'hund', '#c68642', 'tap');
            kn('kollege', 3, 2, 'kopf', '#2a9d8f', 'tap');
        } else if (typ === 'bagger') {
            kn('rueckwarn', 3, 1, 'rueckwarn', '#f77f00', 'toggle');
        } else {
            kn('patient', 3, 1, 'patient', '#f15bb5', 'tap');
            kn('monitor', 0, 2, 'monitor', '#2b2d42', 'tap', { x: breitX, breit: 232 });
            kn('herz', 2, 2, 'herz', '#e63946', 'tap');
            kn('kollege', 3, 2, 'kopf', '#2a9d8f', 'tap');
        }
        s.knoepfe = k;
        s.hebel = typ === 'bagger' ? [
            { id: 'h1', x: L.cols[0], y0: L.rows[1] - 18, y1: L.rows[2] + 62, farbe: '#e63946', bild: 'arm' },
            { id: 'h2', x: L.cols[1], y0: L.rows[1] - 18, y1: L.rows[2] + 62, farbe: '#4361ee', bild: 'schaufel' }
        ] : [];
        s.armaturen = null;     // rebuild the dashboard picture
    }
    function knopf(s, id) { for (var i = 0; i < s.knoepfe.length; i++) { if (s.knoepfe[i].id === id) { return s.knoepfe[i]; } } return null; }

    // ---------- world: scenery, traffic, events ----------
    function neueWelt(s) {
        s.obj = []; s.autos = [];
        s.strecke = 0; s.naechstPfosten = 2; s.naechstDeko = 1.5; s.naechstLampe = 3;
        s.zone = 'land'; s.zoneBis = 90;
        s.naechsteKurve = 30; s.kurveZiel = 0;
        s.naechstesEreignis = 55; s.ereignis = null; s.letztesEreignis = '';
        s.naechstesAuto = 3;
        s.tunnel = null; s.bruecke = null;
        fuellen(s);
    }
    function obj(s, typ, P, x, mehr) {
        var o = { typ: typ, P: P, x: x, d: P - s.strecke }, e;
        for (e in mehr || {}) { o[e] = mehr[e]; }
        s.obj.push(o); return o;
    }
    function imIntervall(iv, P) { return iv && P >= iv.a && P <= iv.b; }
    // fill scenery up to the horizon
    function fuellen(s) {
        var bis = s.strecke + DFERN, seite;
        while (s.naechstPfosten < bis) {
            var P = s.naechstPfosten;
            if (!imIntervall(s.tunnel, P) && !imIntervall(s.bruecke, P)) { obj(s, 'pfosten', P, -1.14); obj(s, 'pfosten', P, 1.14); }
            if (imIntervall(s.bruecke, P)) { obj(s, 'gelaender', P, -1.16); obj(s, 'gelaender', P, 1.16); }
            s.naechstPfosten += imIntervall(s.bruecke, P) ? 2 : 4.5;
        }
        while (s.naechstDeko < bis) {
            var Q = s.naechstDeko;
            if (Q > s.zoneBis) { s.zone = AF.wahl(['land', 'dorf', 'wald'].filter(function (z) { return z !== s.zone; })); s.zoneBis = Q + AF.zz(70, 110); }
            var frei = !imIntervall(s.tunnel, Q) && !imIntervall(s.bruecke, Q);
            seite = Math.random() < 0.5 ? -1 : 1;
            if (frei) {
                if (s.zone === 'wald') {
                    obj(s, Math.random() < 0.8 ? 'tanne' : 'baum', Q, seite * AF.zz(1.6, 3.6), { art: 0 });
                } else if (s.zone === 'dorf') {
                    var r = Math.random();
                    if (r < 0.55) { obj(s, 'haus', Q, seite * AF.zz(2.2, 3.0), { farbe: AF.wahl(['#f4a261', '#e9c46a', '#90be6d', '#f28482', '#a2d2ff', '#cdb4db']), dach: AF.wahl(['#c0392b', '#577590', '#6d4c41']) }); }
                    else if (r < 0.8) { obj(s, 'baum', Q, seite * AF.zz(1.7, 2.8), { art: Math.random() < 0.5 ? 0 : 2 }); }
                    else { obj(s, 'busch', Q, seite * AF.zz(1.5, 2.4)); }
                } else {
                    var q = Math.random();
                    if (q < 0.5) { obj(s, 'baum', Q, seite * AF.zz(1.7, 3.4), { art: Math.random() < 0.7 ? 0 : 2 }); }
                    else if (q < 0.72) { obj(s, 'busch', Q, seite * AF.zz(1.5, 3.0)); }
                    else if (q < 0.9) { obj(s, 'blumen', Q, seite * AF.zz(1.4, 2.6)); }
                    else { obj(s, 'schild', Q, 1.32, { art: 'pfeil' }); }
                }
            } else if (imIntervall(s.bruecke, Q) && Math.random() < 0.12) {
                obj(s, 'boot', Q, seite * AF.zz(2.6, 4));
            }
            s.naechstDeko += s.zone === 'wald' ? 2.2 : (s.zone === 'dorf' ? 3.4 : 4.4);
        }
        while (s.naechstLampe < bis) {
            if (s.zone === 'dorf' && !imIntervall(s.tunnel, s.naechstLampe) && !imIntervall(s.bruecke, s.naechstLampe)) {
                obj(s, 'laterne', s.naechstLampe, (Math.floor(s.naechstLampe / 9) % 2 ? -1 : 1) * 1.34);
            }
            s.naechstLampe += 9;
        }
    }

    var EREIGNISSE = ['enten', 'reh', 'ampel', 'bahn', 'tunnel', 'bruecke', 'tankstelle'];
    function neuesEreignis(s, typ, d) {
        var P = s.strecke + (d != null ? d : DFERN - 4), o = null;
        if (!typ) {
            var pool = EREIGNISSE.slice();
            if (s.fz === 'feuerwehr') { pool.push('feuer', 'feuer', 'feuer'); }
            if (s.fz === 'bagger') { pool.push('erde', 'erde', 'erde'); }
            pool = pool.filter(function (t) { return t !== s.letztesEreignis; });
            typ = AF.wahl(pool);
        }
        s.letztesEreignis = typ;
        if (typ === 'enten') {
            obj(s, 'schild', P - 14, 1.3, { art: 'ente' });
            o = obj(s, 'enten', P, 1.6, { quer: 1.6, phase: 'warten', richtung: -1, halt: 5 });
        } else if (typ === 'reh') {
            obj(s, 'schild', P - 14, 1.3, { art: 'reh' });
            o = obj(s, 'reh', P, -1.7, { quer: -1.7, phase: 'warten', richtung: 1, halt: 6 });
        } else if (typ === 'ampel') {
            o = obj(s, 'ampel', P, 2.45, { zustand: 'rot', warte: 0, halt: 7 });
        } else if (typ === 'bahn') {
            obj(s, 'schild', P - 14, 1.3, { art: 'zug' });
            o = obj(s, 'bahn', P, 0, { phase: 'offen', schranke: 0, zugX: 4, halt: 4.5 });
        } else if (typ === 'tunnel') {
            s.tunnel = { a: P, b: P + 46 };
            o = obj(s, 'portal', P, 0);
            for (var q = P + 2; q < P + 46; q += 3.2) { obj(s, 'tunnellampe', q, -0.62); obj(s, 'tunnellampe', q, 0.62); }
            s.obj = s.obj.filter(function (x) { return !(x.P > P - 1 && x.P < P + 46 && (x.typ === 'pfosten' || x.typ === 'baum' || x.typ === 'tanne' || x.typ === 'haus' || x.typ === 'busch' || x.typ === 'laterne' || x.typ === 'blumen')); });
        } else if (typ === 'bruecke') {
            s.bruecke = { a: P, b: P + 40 };
            o = obj(s, 'brueckenkopf', P, 0);
            s.obj = s.obj.filter(function (x) { return !(x.P > P && x.P < P + 40 && x.typ !== 'brueckenkopf'); });
            s.naechstPfosten = Math.min(s.naechstPfosten, P);
        } else if (typ === 'tankstelle') {
            o = obj(s, 'tankstelle', P, 2.7);
        } else if (typ === 'feuer') {
            o = obj(s, 'feuer', P, 1.7, { art: Math.random() < 0.5 ? 'tonne' : 'heu', staerke: 1, halt: 5.5, rauch: 0 });
        } else if (typ === 'erde') {
            o = obj(s, 'erde', P, s.camX > 0 ? 0.5 : -0.5, { menge: 3, halt: 3.1 });
        }
        if (o) {
            o.ereignis = typ; s.ereignis = o;
            // keep the view on the event free: no scenery right in front of it on its side
            if (o.x !== 0 && typ !== 'tunnel' && typ !== 'bruecke') {
                var deko = { schild: 1, baum: 1, tanne: 1, busch: 1, haus: 1, blumen: 1, laterne: 1 };
                s.obj = s.obj.filter(function (x) { return x === o || !(deko[x.typ] && x.P > o.P - 9 && x.P < o.P + 2 && (x.x > 0) === (o.x > 0)); });
            }
        }
        return o;
    }

    function neuesAuto(s, d, spur) {
        var r = Math.random(), typ = r < 0.62 ? 'auto' : (r < 0.82 ? 'bus' : 'lkw');
        var a = {
            d: d != null ? d : DFERN - 6, spur: spur != null ? spur : (Math.random() < 0.7 ? 0.5 : -0.5), typ: typ,
            v: AF.zz(5, 9) * (s.fz === 'bagger' ? 0.4 : 1), farbe: AF.wahl(AF.fz.AUTOFARBEN), seite: 0, huepf: -9
        };
        a.ziel = a.spur;
        s.autos.push(a);
        return a;
    }

    // ---------- start / reset ----------
    function setzeFahrzeug(s, typ, leise) {
        s.fz = typ;
        AF.merk('cockpitFz', typ);
        knoepfe(s);
        if (s.motor) { s.motor.stop(0.1); }
        s.motor = AF.ton.schleife('motor', { art: FZ[typ].motor, gas: 0 });
        if (s.an.sirene) { sireneAn(s, true); }
        if (s.an.rueckwarn && typ !== 'bagger') { s.an.rueckwarn = false; stopp(s, 'rueckwarnTon'); }
        if (s.an.leiter && typ !== 'feuerwehr') { s.an.leiter = false; }
        stopp(s, 'wasserTon'); s.spritzt = false;
        if (s.v > FZ[typ].vmax) { s.v = FZ[typ].vmax; }
        if (!leise) {
            AF.ton.spiel('tuer');
            setTimeout(function () { if (!s.aus) { AF.ton.spiel('motorstart'); } }, 250);
            AF.stimme.sag(FZ[typ].name, { vorrang: true });
        }
    }
    function stopp(s, name) { if (s[name]) { s[name].stop(); s[name] = null; } }
    function sireneAn(s, an) {
        stopp(s, 'sireneTon');
        s.an.sirene = an;
        if (an && FZ[s.fz].sirene) { s.sireneTon = AF.ton.schleife('sirene', { art: FZ[s.fz].sirene }); }
    }
    function setzeWetter(s, w, leise) {
        s.wetter = w;
        stopp(s, 'wetterTon');
        s.tropfen = []; s.flocken = [];
        if (w === 'regen') { s.wetterTon = AF.ton.schleife('regen'); }
        if (w === 'schnee') { s.wetterTon = AF.ton.schleife('wind', { laut: 0.7 }); }
        if (leise) { return; }
        AF.ton.spiel('whoosh');
        if (w === 'regen') { AF.stimme.sag(s.an.wischer ? 'Es regnet!' : 'Es regnet! Mach den Scheibenwischer an!', { vorrang: true }); if (!s.an.wischer) { zeige(s, 'wischer'); } }
        else if (w === 'schnee') { AF.stimme.sag('Es schneit!', { vorrang: true }); }
        else if (w === 'nacht') { AF.stimme.sag(s.an.licht ? 'Gute Nacht!' : 'Es ist dunkel. Mach das Licht an!', { vorrang: true }); if (!s.an.licht) { zeige(s, 'licht'); } }
        else { AF.stimme.sag('Die Sonne scheint!', { vorrang: true }); }
    }
    // hint hand: the target is a name, resolved every frame (the layout changes with the window size)
    function zeige(s, ziel, dauer) { s.hinweis = { ziel: ziel, bis: s.t + (dauer || 4) }; }
    function hinweisPunkt(s) {
        var z = s.hinweis.ziel;
        if (z === 'gas') { return s.L.gas; }
        if (z === 'hebel') { return s.hebel[0] ? { x: s.hebel[0].x, y: s.hebel[0].y1 - 20 } : null; }
        return knopf(s, z);
    }

    // ---------- the scene ----------
    AF.spiel('cockpit', {
        name: 'Ich fahre!',
        kachel: { platz: 2, farbe: '#f77f00', male: kachel },
        start: function (s) {
            s.an = {}; s.druck = {}; s.griffe = {};
            s.v = 0; s.camX = 0.5; s.kurve = 0; s.gier = 0; s.lenk = 0; s.rollen = 0;
            s.gas = false; s.bremse = false; s.autoGas = false;
            s.wetter = 'sonne'; s.tropfen = []; s.flocken = []; s.streifen = [];
            s.wischPhase = 0; s.wischWinkel = 0; s.radioStueck = -1;
            s.leiterAus = 0; s.arm = [0.2, 0.3]; s.hebelWert = [0.2, 0.3]; s.ladung = 0;
            s.teddy = { a: 0, v: 0 };
            s.spiegelGast = null; s.megafonBis = -1; s.monitorPuls = -9; s.herzTakt = 0;
            s.ruhe = 0; s.hinweis = null; s.naechsterHinweis = 6;
            s.fx = AF.fx.neu();
            s.fz = AF.lies('cockpitFz', 'feuerwehr');
            if (!FZ[s.fz]) { s.fz = 'feuerwehr'; }
            layout(s);
            neueWelt(s);
            for (var i = 0; i < 2; i++) { neuesAuto(s, 25 + i * 22, i ? -0.5 : 0.5); }
            setzeFahrzeug(s, s.fz, true);
            s.hydraulik = AF.ton.schleife('hydraulik');
            setTimeout(function () { if (!s.aus) { AF.stimme.sag('Steig ein! Drück aufs Gaspedal!'); zeige(s, 'gas', 5); } }, 700);
        },
        groesse: function (s) { layout(s); },
        ende: function (s) { s.aus = true; AF.stimme.stop(); },
        schritt: schritt,
        male: male,
        runter: runter,
        zieh: zieh,
        hoch: hoch,
        demo: demo
    });

    // ---------- step ----------
    function schritt(s, dt) {
        var cfg = FZ[s.fz], t = s.t;
        // speed limit from events and traffic
        var grenze = 99, i, o;
        for (i = 0; i < s.obj.length; i++) {
            o = s.obj[i];
            if (o.halt != null && blockiert(o)) {
                var rest = o.d - o.halt;
                grenze = Math.min(grenze, rest <= 0 ? 0 : Math.sqrt(2 * 10 * rest));
            }
        }
        s.autos.forEach(function (a) {
            if (Math.abs(a.spur - s.camX) < 0.55 && a.d > 0 && a.d < 14) {
                var rest = a.d - 3.2;
                grenze = Math.min(grenze, a.v + (rest <= 0 ? 0 : Math.sqrt(2 * 8 * rest)));
            }
        });
        var gas = s.gas || s.autoGas;
        if (s.bremse) { s.v -= 24 * dt; }
        else if (gas) { s.v += (cfg.vmax * 0.35 + (cfg.vmax - s.v) * 0.55) * dt * (s.v < cfg.vmax ? 1 : 0); }
        else { s.v -= 1.6 * dt; }
        if (s.v > grenze) { s.v = Math.max(grenze, s.v - 26 * dt); }
        s.v = AF.klemm(s.v, 0, cfg.vmax);
        var vk = s.v / cfg.vmax;
        if (s.motor) { s.motor.setze('gas', 0.12 + vk * 0.6 + (gas ? 0.25 : 0)); }

        // steering and lane
        var lenkt = false, id;
        for (id in s.griffe) { if (s.griffe[id].art === 'rad') { lenkt = true; } }
        if (!lenkt) { s.lenk = AF.hin(s.lenk, 0, dt, 3.5); }
        var seitlich = s.lenk * 0.3 * Math.min(1, 0.12 + s.v / 7);
        s.camX = AF.klemm(s.camX + seitlich * dt, -0.9, 0.9);
        if (!lenkt && s.v > 0.5) { s.camX = AF.hin(s.camX, s.camX >= 0 ? 0.5 : -0.5, dt, 0.9); }
        s.rollen = AF.hin(s.rollen, -s.lenk * 0.018 * Math.min(1, s.v / 8), dt, 4);

        // road ahead
        s.strecke += s.v * dt;
        if (s.strecke > s.naechsteKurve) {
            s.naechsteKurve = s.strecke + AF.zz(25, 55);
            s.kurveZiel = Math.random() < 0.3 ? 0 : AF.zz(-0.009, 0.009);
        }
        var gerade = s.ereignis && s.ereignis.d < 70 || s.tunnel || s.bruecke;
        s.kurve = AF.hin(s.kurve, gerade ? 0 : s.kurveZiel, dt, 0.5);
        s.gier += s.kurve * s.v * dt * 30;
        for (i = s.obj.length - 1; i >= 0; i--) {
            o = s.obj[i];
            o.d = o.P - s.strecke;
            if (o.d < 0.55) {
                if (o === s.ereignis) { s.ereignis = null; s.naechstesEreignis = s.strecke + AF.zz(35, 60); }
                s.obj.splice(i, 1);
            }
        }
        if (s.tunnel && s.strecke > s.tunnel.b + 2) { s.tunnel = null; }
        if (s.bruecke && s.strecke > s.bruecke.b + 2) { s.bruecke = null; }
        if (!s.ereignis && s.strecke + DFERN > s.naechstesEreignis) { neuesEreignis(s); }
        fuellen(s);
        ereignisse(s, dt);
        verkehr(s, dt);
        s.obj.sort(function (a, b) { return b.d - a.d; });

        // weather on the glass and in the air
        wetter(s, dt);
        // wipers: one sweep = 1.3 s; finish the sweep when switched off
        var alt = s.wischWinkel;
        if (s.an.wischer || s.wischPhase % 1 > 0.001) {
            var vor = s.wischPhase;
            s.wischPhase += dt / 1.3;
            if (!s.an.wischer && Math.floor(s.wischPhase) > Math.floor(vor)) { s.wischPhase = 0; }
            if (Math.floor(s.wischPhase * 2) > Math.floor(vor * 2)) { AF.ton.spiel('whoosh', { abstand: 300 }); }
        }
        s.wischWinkel = 0.5 - 0.5 * Math.cos((s.wischPhase % 1) * TAU);
        wischen(s, alt, s.wischWinkel);

        // ladder of the fire engine
        s.leiterAus = AF.hin(s.leiterAus, s.an.leiter ? 1 : 0, dt, 2.6);
        // digger arm follows the levers (hydraulics hum while it moves)
        var bewegt = 0;
        for (i = 0; i < 2; i++) { var vorher = s.arm[i]; s.arm[i] = AF.hin(s.arm[i], s.hebelWert[i], dt, 4); bewegt += Math.abs(s.arm[i] - vorher) / dt; }
        var leiterBewegt = Math.abs((s.an.leiter ? 1 : 0) - s.leiterAus) > 0.02 ? 0.6 : 0;
        if (s.hydraulik) { s.hydraulik.setze('wert', AF.klemm(bewegt * 0.8 + leiterBewegt, 0, 1)); }
        if (s.fz === 'bagger') { baggern(s); }

        // water cannon
        if (s.spritzt) { spritzen(s, dt); }

        // teddy pendant swings with steering and bumps
        var tb = s.teddy;
        tb.v += (-tb.a * 30 - tb.v * 1.6 + seitlich * 6 + Math.sin(t * 9) * s.v * 0.02) * dt;
        tb.a += tb.v * dt;
        tb.a = AF.klemm(tb.a, -1.2, 1.2);

        // blinkers switch off by themselves
        ['blinkL', 'blinkR'].forEach(function (b) { if (s.an[b] && t - s.druck[b] > 7) { s.an[b] = false; pruefeBlinker(s); } });

        // idle hint: car stands for a while
        if (s.v < 0.3 && !gas && grenze > 1) { s.ruhe += dt; } else { s.ruhe = 0; }
        if (s.ruhe > 5 && t > s.naechsterHinweis) {
            s.naechsterHinweis = t + 18;
            AF.stimme.sag('Drück auf das Gaspedal!');
            zeige(s, 'gas');
        }
        if (s.spiegelGast && t > s.spiegelGast.bis) { s.spiegelGast = null; }
        s.fx.schritt(dt);
    }

    function blockiert(o) {
        if (o.typ === 'enten' || o.typ === 'reh') { return o.phase !== 'fertig'; }
        if (o.typ === 'ampel') { return o.zustand !== 'gruen'; }
        if (o.typ === 'bahn') { return o.phase !== 'fertig'; }
        if (o.typ === 'feuer') { return o.staerke > 0; }
        if (o.typ === 'erde') { return o.menge > 0 || o.ladungDa; }
        return false;
    }

    function ereignisse(s, dt) {
        s.obj.forEach(function (o) {
            if (o.typ === 'enten' || o.typ === 'reh') {
                var ente = o.typ === 'enten';
                if (o.phase === 'warten' && o.d < 19) {
                    o.phase = 'laufen'; o.laut = 0;
                    AF.stimme.sag(ente ? 'Oh, Enten! Wir warten.' : 'Ein Reh! Wir warten.', { vorrang: true });
                }
                if (o.phase === 'laufen') {
                    var tempo = (ente ? 0.42 : 0.9) * (s.t < (o.eilig || 0) ? 2.2 : 1);
                    o.quer += o.richtung * tempo * dt;
                    o.laut -= dt;
                    if (o.laut < 0) { o.laut = ente ? AF.zz(0.9, 1.6) : 9; if (ente) { AF.ton.spiel('quak'); } }
                    if ((o.richtung < 0 && o.quer < -1.55) || (o.richtung > 0 && o.quer > 1.75)) {
                        o.phase = 'fertig';
                        AF.feier({ gross: false, x: s.w / 2, y: 330 });
                        AF.stimme.sag(ente ? 'Danke fürs Warten! Tschüss, Enten!' : 'Tschüss, Reh!');
                    }
                }
            } else if (o.typ === 'ampel') {
                if (o.zustand === 'rot' && o.d < 30 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Die Ampel ist rot. Wir warten.'); }
                if (o.zustand !== 'gruen' && o.d < 15 && s.v < 0.4) {
                    o.warte += dt;
                    if (o.zustand === 'rot' && o.warte > 2.4) { o.zustand = 'rotgelb'; AF.ton.spiel('klick'); }
                    if (o.zustand === 'rotgelb' && o.warte > 3.3) { o.zustand = 'gruen'; AF.ton.spiel('ding'); AF.stimme.sag('Grün! Los geht\'s!'); zeige(s, 'gas', 2.5); }
                }
            } else if (o.typ === 'bahn') {
                if (o.phase === 'offen' && o.d < 24) { o.phase = 'zu'; o.zeit = 0; AF.ton.spiel('bahnglocke'); AF.stimme.sag('Ein Zug kommt! Wir warten.', { vorrang: true }); }
                if (o.phase === 'zu') {
                    o.zeit += dt; o.schranke = AF.klemm(o.zeit / 1.5, 0, 1);
                    if (o.zeit > 1.4 && Math.floor((o.zeit - dt) / 2.5) < Math.floor(o.zeit / 2.5)) { AF.ton.spiel('bahnglocke'); }
                    if (o.zeit > 2.2) { o.phase = 'zug'; o.zugX = 4.5; s.zugTon = AF.ton.schleife('zug'); AF.ton.spiel('zugpfeife'); }
                }
                if (o.phase === 'zug') {
                    o.zugX -= 2.4 * dt;
                    if (o.zugX < -12) { o.phase = 'auf'; o.zeit = 0; stopp(s, 'zugTon'); }
                }
                if (o.phase === 'auf') {
                    o.zeit += dt; o.schranke = 1 - AF.klemm(o.zeit / 1.2, 0, 1);
                    if (o.zeit > 1.3) { o.phase = 'fertig'; AF.stimme.sag('Tschüss, Zug!'); AF.feier({ gross: false, x: s.w / 2, y: 330 }); }
                }
            } else if (o.typ === 'portal') {
                if (o.d < 14 && !o.gesagt) {
                    o.gesagt = true;
                    AF.stimme.sag(s.an.licht ? 'Ein Tunnel!' : 'Ein Tunnel! Mach das Licht an!', { vorrang: true });
                    if (!s.an.licht) { zeige(s, 'licht'); }
                }
            } else if (o.typ === 'feuer') {
                if (o.staerke > 0) {
                    o.rauch -= dt;
                    if (o.rauch < 0 && o.d < 40) {
                        o.rauch = 0.25;
                        var sx = xV(s, o.d, o.x), sy = yV(o.d), U = F / o.d;
                        s.fx.spritz('rauch', sx, sy - U * 0.9 * o.staerke, 1, { vy: -60, streu: 20, r: Math.min(2.5, U / 90) });
                    }
                    if (o.d < 12 && !o.gesagt) {
                        o.gesagt = true;
                        if (s.fz === 'feuerwehr') { AF.stimme.sag('Da brennt was! Spritz mit Wasser!', { vorrang: true }); zeige(s, 'wasser', 6); }
                    }
                    if (s.fz !== 'feuerwehr' && o.d < 30) { o.staerke = 0; }     // only the fire engine meets fires
                }
            } else if (o.typ === 'erde') {
                if (o.d < 8 && !o.gesagt) { o.gesagt = true; AF.stimme.sag('Ein Erdhaufen! Grab ihn weg!', { vorrang: true }); zeige(s, 'hebel', 6); }
                if (s.fz !== 'bagger' && o.d < 30) { o.menge = 0; }
            }
        });
    }

    function verkehr(s, dt) {
        var platz = s.an.sirene && FZ[s.fz].sirene || s.t < s.megafonBis;
        if (s.t > s.naechstesAuto) {
            s.naechstesAuto = s.t + AF.zz(6, 12) * (s.fz === 'polizei' ? 0.6 : 1);
            if (s.autos.length < 3 && s.v > 2 && !s.tunnel) { neuesAuto(s); }
        }
        for (var i = s.autos.length - 1; i >= 0; i--) {
            var a = s.autos[i];
            if (platz && a.d > 0 && a.d < 40 && !a.platzGemacht) {
                a.platzGemacht = true; a.ziel = a.spur >= 0 ? 1.22 : -1.22; a.vAlt = a.v; a.v *= 0.35;
                if (Math.random() < 0.5) { a.huepf = s.t; }
            }
            if (!platz && a.platzGemacht && a.d > 6) { a.platzGemacht = false; a.ziel = a.ziel > 0 ? 0.5 : -0.5; a.v = a.vAlt || a.v; }
            a.spur = AF.hin(a.spur, a.ziel, dt, 1.8);
            // stop for the same things we stop for
            var vz = a.v;
            s.obj.forEach(function (o) { if (o.halt != null && blockiert(o) && o.d > a.d && o.d - a.d < 9) { vz = 0; } });
            a.vJetzt = AF.hin(a.vJetzt != null ? a.vJetzt : a.v, vz, dt, 2);
            a.d += (a.vJetzt - s.v) * dt;
            // never inside us
            if (Math.abs(a.spur - s.camX) < 0.55 && a.d < 3 && a.d > 0.4) { a.d = 3; }
            if (a.d > DFERN + 10 || a.d < 0.6) { s.autos.splice(i, 1); }
        }
    }

    function wetter(s, dt) {
        var w = s.wetter, W = s.w, i;
        if (w === 'regen' || w === 'schnee') {
            var rate = w === 'regen' ? 7 : 4;
            if (Math.random() < rate * dt && s.tropfen.length < 70 && !s.tunnelDrin) {
                s.tropfen.push({ x: AF.zz(60, W - 60), y: AF.zz(40, FUSS - 20), r: w === 'regen' ? AF.zz(6, 13) : AF.zz(7, 14), schnee: w === 'schnee', rutsch: 0 });
            }
            var ziel = w === 'regen' ? 90 : 70;
            while (s.flocken.length < ziel) {
                s.flocken.push({ x: AF.zz(-100, W + 100), y: AF.zz(-50, FUSS), z: AF.zz(0.3, 1) });
            }
            var mx = W / 2, my = HOR;
            for (i = 0; i < s.flocken.length; i++) {
                var f = s.flocken[i];
                var dx = f.x - mx, dy = f.y - my;
                var zoom = s.v * 0.06 * f.z;
                f.x += dx * zoom * dt + (w === 'schnee' ? Math.sin(s.t * 2 + i) * 20 * dt : 0);
                f.y += (w === 'regen' ? 900 : 90) * f.z * dt + dy * zoom * dt;
                if (f.y > FUSS + 20 || f.x < -150 || f.x > W + 150) { f.x = AF.zz(-100, W + 100); f.y = AF.zz(-60, 0); }
            }
            s.tropfen.forEach(function (d) { if (!d.schnee) { d.rutsch += dt; d.y += Math.max(0, Math.sin(d.rutsch * 0.7 + d.x)) * 4 * dt; } });
        } else { s.flocken.length = 0; }
        s.tunnelDrin = s.tunnel && s.strecke >= s.tunnel.a && s.strecke <= s.tunnel.b;
    }
    // wiper geometry: two blades, pivots at the bottom of the windscreen
    function wischArme(s) { return [{ x: s.w * 0.3, y: FUSS - 6 }, { x: s.w * 0.64, y: FUSS - 6 }]; }
    var WISCH_LAENGE = 360, WISCH_RUHE = Math.PI - 0.1, WISCH_OBEN = 0.42;
    function wischWinkel(k) { return WISCH_RUHE - (WISCH_RUHE - WISCH_OBEN) * k; }
    function wischen(s, k0, k1) {
        if (Math.abs(k1 - k0) < 1e-4 || !s.tropfen.length) { return; }
        var a0 = wischWinkel(k0), a1 = wischWinkel(k1), lo = Math.min(a0, a1), hi = Math.max(a0, a1);
        var arme = wischArme(s);
        s.tropfen = s.tropfen.filter(function (d) {
            for (var i = 0; i < arme.length; i++) {
                var dx = d.x - arme[i].x, dy = arme[i].y - d.y, r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
                if (r < WISCH_LAENGE + 10 && r > 30 && a >= lo - 0.05 && a <= hi + 0.05) { return false; }
            }
            return true;
        });
    }

    function spritzen(s, dt) {
        var feuer = null;
        s.obj.forEach(function (o) { if (o.typ === 'feuer' && o.staerke > 0 && o.d < 28 && o.d > 1.2) { feuer = o; } });
        var zx, zy;
        if (feuer) { zx = xV(s, feuer.d, feuer.x); zy = yV(feuer.d) - F / feuer.d * 0.35; }
        else { zx = s.w / 2 + s.lenk * 60; zy = HOR + 40; }
        s.strahl = { x: AF.hin(s.strahl ? s.strahl.x : zx, zx, dt, 6), y: AF.hin(s.strahl ? s.strahl.y : zy, zy, dt, 6) };
        if (Math.random() < 0.6) { s.fx.spritz('wasser', s.strahl.x, s.strahl.y, 2, { vy: -150, streu: 140 }); }
        if (feuer && Math.abs(s.strahl.x - zx) < 60) {
            feuer.staerke -= dt * 0.42;
            if (Math.random() < 0.3) { s.fx.spritz('dampf', zx, zy, 1, { vy: -80, streu: 40 }); }
            if (feuer.staerke <= 0) {
                feuer.staerke = 0;
                AF.ton.spiel('zisch');
                s.fx.spritz('dampf', zx, zy, 12, { vy: -120, streu: 90 });
                AF.feier({ gross: true, x: s.w / 2, y: 280, lob: false });
                AF.stimme.sag('Feuer aus! Super gemacht!', { vorrang: true });
                s.hinweis = null;
            }
        }
    }

    // digger: arm[0] = boom (0 up .. 1 down), arm[1] = bucket curl (0 open .. 1 curled)
    function baggerPunkt(s) { return { x: s.w * 0.6, y: 175 + s.arm[0] * 235 }; }
    function baggern(s) {
        var pile = null;
        s.obj.forEach(function (o) { if (o.typ === 'erde' && o.d < 5 && blockiert(o)) { pile = o; } });
        var b = baggerPunkt(s);
        if (pile && s.ladung === 0 && pile.menge > 0 && s.arm[0] > 0.72) {
            s.ladung = 1; pile.menge -= 1; pile.ladungDa = true;
            AF.ton.spiel('erde');
            s.fx.spritz('erde', b.x, b.y + 60, 14, { vy: -300, streu: 200 });
            s.fx.spritz('staub', b.x, b.y + 70, 5, { vy: -40, streu: 60 });
        }
        if (s.ladung > 0 && s.arm[0] < 0.35) {
            s.ladung = 0;
            AF.ton.spiel('steine');
            s.fx.spritz('erde', b.x + 120, b.y + 40, 16, { vx: 520, vy: -120, streu: 140 });
            if (pile) {
                pile.ladungDa = false;
                if (pile.menge <= 0) { AF.feier({ gross: true, x: s.w / 2, y: 260 }); AF.stimme.sag('Der Weg ist frei!'); s.hinweis = null; }
                else { AF.ton.spiel('erfolg'); zeige(s, 'hebel', 3); }
            } else { s.obj.forEach(function (o) { if (o.typ === 'erde') { o.ladungDa = false; } }); }
        }
    }

    // ---------- input ----------
    function trifft(p, x, y, r) { return AF.abst(p.x, p.y, x, y) < r; }
    function runter(s, p) {
        var L = s.L, i;
        if (s.motor && !s.motor.laeuft) { s.motor = AF.ton.schleife('motor', { art: FZ[s.fz].motor, gas: 0 }); }
        if (s.hydraulik && !s.hydraulik.laeuft) { s.hydraulik = AF.ton.schleife('hydraulik'); }
        if (s.an.sirene && FZ[s.fz].sirene && (!s.sireneTon || !s.sireneTon.laeuft)) { sireneAn(s, true); }
        // weather
        for (i = 0; i < L.wetter.length; i++) {
            var w = L.wetter[i];
            if (trifft(p, w.x, w.y, w.r + 12)) { s.druck['w_' + w.id] = s.t; if (s.wetter !== w.id) { setzeWetter(s, w.id); } else { AF.ton.spiel('tipp'); } return; }
        }
        // teddy and mirror
        var tp = teddyPos(s);
        if (trifft(p, tp.x, tp.y, 52)) { s.teddy.v += (p.x < tp.x ? 1 : -1) * 6; AF.ton.spiel('boing'); s.fx.spritz('herz', tp.x, tp.y, 3, { streu: 80 }); return; }
        var sp = L.spiegel;
        if (p.x > sp.x - sp.w / 2 && p.x < sp.x + sp.w / 2 && p.y > sp.y && p.y < sp.y + sp.h) { gast(s, 'kollege'); return; }
        // vehicle choice
        for (i = 0; i < L.wahl.length; i++) {
            var wa = L.wahl[i];
            if (trifft(p, wa.x, wa.y, wa.r + 10)) { s.druck['fz_' + wa.typ] = s.t; if (wa.typ !== s.fz) { setzeFahrzeug(s, wa.typ); } else { AF.ton.spiel('hupe', { art: FZ[s.fz].hupe }); } return; }
        }
        // steering wheel (horn in the middle)
        var r = L.rad, dw = AF.abst(p.x, p.y, r.x, r.y);
        if (dw < 66) { s.griffe[p.id] = { art: 'hupe' }; s.hupt = s.t; AF.ton.spiel('hupe', { art: FZ[s.fz].hupe, abstand: 150 }); hupWirkung(s); return; }
        if (dw < r.r + 34) { s.griffe[p.id] = { art: 'rad', w: Math.atan2(p.y - r.y, p.x - r.x) }; return; }
        // pedals
        if (inPedal(p, L.gas)) { s.griffe[p.id] = { art: 'gas' }; s.gas = true; AF.ton.spiel('klick'); s.hinweis = null; return; }
        if (inPedal(p, L.bremse)) { s.griffe[p.id] = { art: 'bremse' }; s.bremse = true; if (s.v > 7) { AF.ton.spiel('quietsch'); } else { AF.ton.spiel('klick'); } return; }
        // levers (digger)
        for (i = 0; i < s.hebel.length; i++) {
            var h = s.hebel[i];
            if (Math.abs(p.x - h.x) < 58 && p.y > h.y0 - 50 && p.y < h.y1 + 50) { s.griffe[p.id] = { art: 'hebel', i: i }; setzeHebel(s, i, p.y); AF.ton.spiel('klick'); s.hinweis = null; return; }
        }
        // buttons
        for (i = 0; i < s.knoepfe.length; i++) {
            var k = s.knoepfe[i];
            var drin = k.breit ? (Math.abs(p.x - k.x) < k.breit / 2 + 12 && Math.abs(p.y - k.y) < k.r + 12) : trifft(p, k.x, k.y, k.r + 12);
            if (drin) { s.druck[k.id] = s.t; if (k.art === 'halten') { s.griffe[p.id] = { art: 'knopf', id: k.id }; } drueck(s, k); return; }
        }
        // the road view: tap a car and it honks back, tap the sky for stars
        if (p.y < FUSS) {
            var getroffen = false;
            s.autos.forEach(function (a) {
                var U = F / a.d, ax = xV(s, a.d, a.spur), ay = yV(a.d);
                if (Math.abs(p.x - ax) < U * 0.45 && p.y < ay && p.y > ay - U * 1.0) { getroffen = true; a.huepf = s.t; AF.ton.spiel('hupe', { art: a.typ === 'auto' ? 'klein' : 'bus' }); }
            });
            if (!getroffen) { AF.ton.spiel('plopp'); s.fx.spritz('stern', p.x, p.y, 5, { streu: 200, r: 0.7 }); }
        }
    }
    function inPedal(p, q) { return Math.abs(p.x - q.x) < q.w / 2 + 16 && p.y > q.y - q.h / 2 - 16 && p.y < q.y + q.h / 2 + 20; }
    function setzeHebel(s, i, y) { var h = s.hebel[i]; s.hebelWert[i] = AF.klemm((y - h.y0) / (h.y1 - h.y0), 0, 1); }
    function zieh(s, p) {
        var g = s.griffe[p.id]; if (!g) { return; }
        if (g.art === 'rad') {
            var r = s.L.rad, a = Math.atan2(p.y - r.y, p.x - r.x), d = a - g.w;
            while (d > Math.PI) { d -= TAU; } while (d < -Math.PI) { d += TAU; }
            g.w = a;
            var vor = s.lenk;
            s.lenk = AF.klemm(s.lenk + d, -2.6, 2.6);
            if (Math.floor(vor * 3) !== Math.floor(s.lenk * 3)) { AF.ton.spiel('tack', { abstand: 60 }); }
        } else if (g.art === 'hebel') { setzeHebel(s, g.i, p.y); }
    }
    function hoch(s, p) {
        var g = s.griffe[p.id]; if (!g) { return; }
        delete s.griffe[p.id];
        if (g.art === 'gas') { s.gas = Object.keys(s.griffe).some(function (k) { return s.griffe[k].art === 'gas'; }); }
        if (g.art === 'bremse') { s.bremse = Object.keys(s.griffe).some(function (k) { return s.griffe[k].art === 'bremse'; }); }
        if (g.art === 'knopf' && g.id === 'wasser') { s.spritzt = false; stopp(s, 'wasserTon'); }
    }
    function hupWirkung(s) {
        s.obj.forEach(function (o) { if ((o.typ === 'enten' || o.typ === 'reh') && o.phase === 'laufen') { o.eilig = s.t + 1.2; if (o.typ === 'enten') { AF.ton.spiel('quak'); } } });
        s.autos.forEach(function (a) { if (a.d < 20) { a.huepf = s.t; } });
    }
    function pruefeBlinker(s) {
        if (s.an.blinkL || s.an.blinkR) { if (!s.blinkerTon || !s.blinkerTon.laeuft) { s.blinkerTon = AF.ton.schleife('blinker'); } }
        else { stopp(s, 'blinkerTon'); }
    }
    function gast(s, art) {
        var fz = s.fz;
        s.spiegelGast = { art: art, bis: s.t + 2.8, ab: s.t };
        if (art === 'hund') { AF.ton.spiel('wuff'); }
        else if (art === 'patient') { AF.ton.spiel('lachen'); AF.stimme.sag('Hallo! Mir geht es schon viel besser!', { vorrang: true }); }
        else { AF.ton.spiel('tipp'); AF.stimme.sag(AF.wahl(KOLLEGE[fz]), { vorrang: true }); }
    }
    function drueck(s, k) {
        var id = k.id;
        switch (id) {
        case 'sirene':
            sireneAn(s, !s.an.sirene);
            AF.ton.spiel(s.an.sirene ? 'klick' : 'tipp');
            if (s.an.sirene && s.fz === 'bagger') { AF.ton.spiel('ding', { f: 880 }); }
            break;
        case 'wischer': s.an.wischer = !s.an.wischer; AF.ton.spiel('klick'); if (s.an.wischer && s.wischPhase % 1 < 0.001) { s.wischPhase = 0.0001; } break;
        case 'licht': s.an.licht = !s.an.licht; AF.ton.spiel('klick'); if (s.an.licht) { s.fx.spritz('glitzer', k.x, k.y - 30, 4, { streu: 90 }); } break;
        case 'radio':
            s.radioStueck++;
            stopp(s, 'musik');
            if (s.radioStueck > 3) { s.radioStueck = -1; AF.ton.spiel('klick'); }
            else { s.musik = AF.ton.schleife('musik', { stueck: s.radioStueck }); s.fx.spritz('note', k.x, k.y - 40, 4, { streu: 90 }); }
            break;
        case 'blinkL': case 'blinkR':
            var anders = id === 'blinkL' ? 'blinkR' : 'blinkL';
            s.an[id] = !s.an[id]; if (s.an[id]) { s.an[anders] = false; }
            pruefeBlinker(s); AF.ton.spiel('klick');
            break;
        case 'funk': AF.ton.spiel('funk'); setTimeout(function () { if (!s.aus) { AF.stimme.sag(AF.wahl(FUNK[s.fz]), { vorrang: true }); } }, 450); break;
        case 'glocke': AF.ton.spiel('glocke', { n: 10 }); break;
        case 'wasser':
            s.spritzt = true; s.strahl = null;
            if (!s.wasserTon) { s.wasserTon = AF.ton.schleife('wasser'); }
            s.hinweis = null;
            break;
        case 'leiter': s.an.leiter = !s.an.leiter; AF.ton.spiel('klick'); break;
        case 'kollege': gast(s, 'kollege'); break;
        case 'pfeife': AF.ton.spiel('pfiff', { lang: true }); s.autos.forEach(function (a) { if (a.d < 25) { a.huepf = s.t; } }); break;
        case 'megafon':
            AF.ton.spiel('funk');
            AF.stimme.sag('Achtung, Achtung! Bitte Platz machen!', { vorrang: true, hoehe: 0.9 });
            s.megafonBis = s.t + 9;
            break;
        case 'hund': gast(s, 'hund'); break;
        case 'rueckwarn':
            s.an.rueckwarn = !s.an.rueckwarn;
            stopp(s, 'rueckwarnTon');
            if (s.an.rueckwarn) { s.rueckwarnTon = AF.ton.schleife('rueckwarn'); }
            break;
        case 'patient': gast(s, 'patient'); break;
        case 'monitor': case 'herz':
            s.monitorPuls = s.t;
            AF.ton.spiel('ding', { f: 1046 });
            s.fx.spritz('herz', k.x, k.y - 40, 4, { streu: 100 });
            break;
        }
    }

    // ---------- drawing ----------
    function male(s, c) {
        var W = s.w, t = s.t;
        c.save();
        c.beginPath(); c.rect(0, 0, W, FUSS + 4); c.clip();
        var wackel = Math.sin(t * 13) * Math.min(1, s.v / 10) * 1.6;
        c.translate(W / 2, FUSS); c.rotate(s.rollen); c.translate(-W / 2, -FUSS + wackel);
        maleSicht(s, c);
        c.restore();
        maleScheibe(s, c);
        maleRahmen(s, c);
        maleArmaturen(s, c);
        if (s.hinweis && t < s.hinweis.bis) { var hp = hinweisPunkt(s); if (hp) { M.hand(c, hp.x + 12, hp.y + 44, 1, t); } }
        s.fx.male(c);
    }

    function nachtWert(s) { return s.wetter === 'nacht' ? 1 : 0; }
    function maleSicht(s, c) {
        var W = s.w, t = s.t, nacht = nachtWert(s), i;
        var drin = s.tunnelDrin;
        if (drin) {
            c.fillStyle = '#23233a'; c.fillRect(-60, -60, W + 120, FUSS + 120);
        } else {
            // sky
            var g = c.createLinearGradient(0, 0, 0, HOR);
            var oben = s.wetter === 'regen' ? '#8d99ae' : s.wetter === 'schnee' ? '#b8c4d6' : M.mischFarbe('#4cb8ff', '#0b1b48', nacht);
            var unten = s.wetter === 'regen' ? '#c9d1dc' : s.wetter === 'schnee' ? '#e8eef5' : M.mischFarbe('#cfefff', '#2c3e7a', nacht);
            g.addColorStop(0, oben); g.addColorStop(1, unten);
            c.fillStyle = g; c.fillRect(-60, -60, W + 120, HOR + 70);
            var gx = -s.gier;
            if (nacht) { M.sterne(c, W, HOR, t, 1); M.mond(c, W * 0.72 + ((gx * 0.3) % 200), 120, 36); }
            else if (s.wetter === 'sonne') { M.sonne(c, W * 0.2 + ((gx * 0.3) % 400 + 400) % 400 - 100, 140, 42, t); }
            var wolkenAlpha = s.wetter === 'regen' ? 1 : (s.wetter === 'schnee' ? 0.95 : (nacht ? 0.25 : 0.9));
            var wolkenFarbe = s.wetter === 'regen' ? '#aab3c0' : '#ffffff';
            for (i = 0; i < 5; i++) {
                var wx = ((i * 380 + gx * 0.6 + t * 6) % (W + 400) + W + 400) % (W + 400) - 200;
                M.wolke(c, wx, 70 + (i % 3) * 55, 0.55 + (i % 2) * 0.25, wolkenAlpha, wolkenFarbe);
            }
            // mountains and hills (parallax)
            M.huegel(c, -200, W + 400, HOR + 4, 90, M.mischFarbe('#9bb7d4', '#1c2a55', nacht), gx * 0.004, 2);
            M.huegel(c, -200, W + 400, HOR + 6, 40, M.mischFarbe(s.wetter === 'schnee' ? '#e3ebf2' : '#7fc66b', '#1d3b2a', nacht), gx * 0.008 + 1, 4);
        }
        // ground
        var gras = s.wetter === 'schnee' ? '#eef3f8' : '#6cc551', grasB = s.wetter === 'schnee' ? '#dfe7ef' : '#5fb646';
        if (!drin) { c.fillStyle = gras; c.fillRect(-60, HOR + 4, W + 120, FUSS + 60 - HOR); }
        var k, d0, d1, P;
        if (!drin) {
            for (k = Math.floor(s.strecke / 5); k * 5 < s.strecke + DFERN; k++) {
                if (k % 2) { continue; }
                d0 = Math.max(DNAH, k * 5 - s.strecke); d1 = Math.min(DFERN, k * 5 + 5 - s.strecke);
                if (d1 <= d0) { continue; }
                c.fillStyle = grasB; c.fillRect(-60, yV(d1), W + 120, yV(d0) - yV(d1) + 1);
            }
            // water under the bridge
            if (s.bruecke) {
                d0 = Math.max(DNAH, s.bruecke.a - s.strecke); d1 = Math.min(DFERN, s.bruecke.b - s.strecke);
                if (d1 > d0) {
                    c.fillStyle = M.mischFarbe('#3fa7d6', '#173a5e', nacht); c.fillRect(-60, yV(d1), W + 120, yV(d0) - yV(d1) + 1);
                    c.fillStyle = 'rgba(255,255,255,.35)';
                    for (k = 0; k < 14; k++) {
                        var wd = d0 + ((k * 3.1 + s.strecke * 0.3) % (d1 - d0));
                        var wy = yV(wd), wl = 300 / wd;
                        c.fillRect((k * 397 + t * 30) % (W + 200) - 100, wy, wl, Math.max(1.5, 14 / wd));
                    }
                }
            }
        }
        maleStrasse(s, c, drin);
        if (drin && s.tunnel) { maleTunnelAusgang(s, c); }
        // objects and cars, far to near
        var liste = s.obj.slice(), j;
        s.autos.forEach(function (a) { liste.push({ typ: 'auto', d: a.d, x: a.spur, a: a }); });
        liste.sort(function (a, b) { return b.d - a.d; });
        for (j = 0; j < liste.length; j++) {
            var o = liste[j];
            if (o.d < DNAH || o.d > DFERN) { continue; }
            if (drin && o.P != null && o.P > s.tunnel.b) { continue; }
            if (drin && o.typ !== 'tunnellampe' && o.typ !== 'auto' && o.P != null && o.P < s.tunnel.a) { continue; }
            maleObjekt(s, c, o);
        }
        // weather in the air
        if (s.wetter === 'regen' && !drin) {
            c.strokeStyle = 'rgba(220,235,255,.65)'; c.lineWidth = 2; c.beginPath();
            s.flocken.forEach(function (f) { c.moveTo(f.x, f.y); c.lineTo(f.x - 4 - (f.x - W / 2) * 0.02, f.y - 26 * f.z); });
            c.stroke();
        } else if (s.wetter === 'schnee' && !drin) {
            c.fillStyle = '#fff';
            s.flocken.forEach(function (f) { c.beginPath(); c.arc(f.x, f.y, 3 + f.z * 4, 0, TAU); c.fill(); });
        }
        // night / tunnel darkness, then everything that glows
        var dunkel = drin ? 0.35 : nacht * 0.5;
        if (dunkel > 0) {
            c.fillStyle = 'rgba(8,12,35,' + dunkel + ')'; c.fillRect(-60, -60, W + 120, FUSS + 120);
        }
        if (dunkel > 0 || s.an.licht) { maleLeuchten(s, c, liste, dunkel); }
        // blue light reflections on the bonnet area
        if (s.an.sirene && Math.sin(t * 12.5) > 0) {
            var lf = FZ[s.fz].licht;
            var rg = c.createRadialGradient(W / 2, FUSS + 40, 10, W / 2, FUSS + 40, 420);
            rg.addColorStop(0, M.rgba(lf, 0.32)); rg.addColorStop(1, M.rgba(lf, 0));
            c.fillStyle = rg; c.fillRect(0, FUSS - 400, W, 460);
        }
        // the fire engine's water jet, ladder; the digger's arm
        if (s.spritzt && s.strahl) { maleStrahl(s, c); }
        if (s.fz === 'feuerwehr' && s.leiterAus > 0.01) { maleLeiter(s, c); }
        if (s.fz === 'bagger') { maleBaggerArm(s, c); }
    }

    function maleStrasse(s, c, drin) {
        var n = 40, d, i, pts = [], schnee = s.wetter === 'schnee';
        var dEnde = drin ? Math.min(DFERN, s.tunnel.b - s.strecke) : DFERN;
        for (i = 0; i <= n; i++) {
            d = DNAH * Math.pow(dEnde / DNAH, i / n);
            pts.push({ d: d, y: yV(d) });
        }
        function band(x0, x1, farbe) {
            c.beginPath();
            pts.forEach(function (q, i2) { var x = xV(s, q.d, x0); if (i2 === 0) { c.moveTo(x, q.y); } else { c.lineTo(x, q.y); } });
            for (var j = pts.length - 1; j >= 0; j--) { c.lineTo(xV(s, pts[j].d, x1), pts[j].y); }
            c.closePath(); c.fillStyle = farbe; c.fill();
        }
        if (drin) {
            band(-1.5, 1.5, '#3a3d55');
            band(-1.45, -1.38, '#f4d35e'); band(1.38, 1.45, '#f4d35e');
        } else if (s.bruecke) {
            // bridge deck: a little wider than the road over the water
            var alt = pts;
            pts = alt.filter(function (q) { var P = s.strecke + q.d; return P >= s.bruecke.a && P <= s.bruecke.b; });
            if (pts.length > 1) { band(-1.3, 1.3, '#9aa1ab'); }
            pts = alt;
        }
        band(-1, 1, schnee ? '#9aa3b2' : (drin ? '#4a4e63' : '#5c6370'));
        band(-0.98, -0.93, '#ffffff'); band(0.93, 0.98, '#ffffff');
        // centre dashes
        var k;
        for (k = Math.floor((s.strecke + DNAH) / 3); k * 3 < s.strecke + dEnde; k++) {
            var a = Math.max(DNAH, k * 3 - s.strecke), b = Math.min(dEnde, k * 3 + 1.4 - s.strecke);
            if (b <= a) { continue; }
            c.beginPath();
            c.moveTo(xV(s, a, -0.035), yV(a)); c.lineTo(xV(s, b, -0.035), yV(b)); c.lineTo(xV(s, b, 0.035), yV(b)); c.lineTo(xV(s, a, 0.035), yV(a));
            c.closePath(); c.fillStyle = '#ffffff'; c.fill();
        }
    }
    function maleTunnelAusgang(s, c) {
        var de = s.tunnel.b - s.strecke;
        if (de > DFERN || de < DNAH) { return; }
        var U = F / de, x = xV(s, de, 0), y = yV(de);
        var w = 1.6 * U, h = 1.25 * U;
        var g = c.createRadialGradient(x, y - h * 0.4, 5, x, y - h * 0.4, w);
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#fff3c4');
        c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h * 0.55); c.quadraticCurveTo(x - w / 2, y - h, x, y - h); c.quadraticCurveTo(x + w / 2, y - h, x + w / 2, y - h * 0.55); c.lineTo(x + w / 2, y); c.closePath();
        c.fillStyle = g; c.fill();
        // glow
        var gl = c.createRadialGradient(x, y - h / 2, 0, x, y - h / 2, w * 1.4);
        gl.addColorStop(0, 'rgba(255,250,220,.35)'); gl.addColorStop(1, 'rgba(255,250,220,0)');
        c.fillStyle = gl; c.fillRect(x - w * 1.5, y - h * 2, w * 3, h * 3);
        // road continues into the light
        c.beginPath(); c.moveTo(xV(s, de, -1), y); c.lineTo(xV(s, de * 1.4, -1), yV(de * 1.4)); c.lineTo(xV(s, de * 1.4, 1), yV(de * 1.4)); c.lineTo(xV(s, de, 1), y); c.closePath();
        c.fillStyle = '#8d93a3'; c.fill();
    }

    // draw one object in "unit space": origin on the ground at its place, 100 = one half road width
    function maleObjekt(s, c, o) {
        var U = F / o.d, x = xV(s, o.d, o.quer != null ? o.quer : o.x), y = yV(o.d);
        if (x < -U * 4 || x > s.w + U * 4) { return; }
        c.save(); c.translate(x, y); c.scale(U / 100, U / 100);
        try { (ZEICHNE[o.typ] || ZEICHNE.leer)(c, o, s, U); } catch (e) { AF.fehl(e, 'cockpit.' + o.typ); }
        c.restore();
    }
    var ZEICHNE = {
        leer: function () { },
        pfosten: function (c) {
            c.fillStyle = '#ffffff'; c.fillRect(-4, -42, 8, 42); c.fillStyle = '#2b2d42'; c.fillRect(-4, -34, 8, 8);
            c.fillStyle = '#ff9f1c'; c.fillRect(-3, -32, 6, 4);
        },
        baum: function (c, o) { M.baum(c, 0, 0, 0.72, o.art || 0); },
        tanne: function (c) { M.baum(c, 0, 0, 0.75, 1); },
        busch: function (c) { M.busch(c, 0, 0, 0.9); },
        blumen: function (c) { M.blume(c, -20, 0, 1.2, '#f15bb5'); M.blume(c, 0, 0, 1.4, '#ffd23f'); M.blume(c, 20, 0, 1.1, '#4cc9f0'); M.blume(c, 38, 0, 1.3, '#e63946'); },
        haus: function (c, o, s) { M.haus(c, -120, 0, 240, 180, { farbe: o.farbe, dach: o.dach, licht: nachtWert(s) || (s.tunnelDrin ? 1 : 0) }); },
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
            // cartoon size: much bigger than real ducks, so a small child sees them well
            M.ente(c, 0, 0, 1.15, { blick: b, geht: lauf, t: s.t });
            for (var i = 1; i <= 3; i++) { M.ente(c, -b * (20 + i * 56), 0, 0.72, { blick: b, geht: lauf, t: s.t + i * 0.3, farbe: '#ffe066' }); }
        },
        reh: function (c, o, s) { reh(c, 0, 0, 1, o.phase === 'laufen' ? s.t : 0, null, o.richtung); },
        ampel: function (c, o, s) {
            // stop line across the road in front of the light
            var U = F / o.d;
            c.save(); c.scale(100 / U, 100 / U);
            var d2 = o.d - 0.7;
            if (d2 > DNAH) {
                var x0 = xV(s, d2, -0.02) - xV(s, o.d, o.x), x1 = xV(s, d2, 0.95) - xV(s, o.d, o.x), y2 = yV(d2) - yV(o.d);
                c.fillStyle = '#fff'; c.fillRect(x0, y2 - Math.max(2, 14 / d2), x1 - x0, Math.max(3, 26 / d2));
            }
            c.restore();
            // a big traffic light: pole, box, three lamps
            M.box(c, -7, -140, 14, 140, 4, '#6c757d', 4);
            M.box(c, -34, -256, 68, 128, 16, '#2b2d42', 5);
            [['rot', '#ff3b30', -230], ['gelb', '#ffcc00', -192], ['gruen', '#34c759', -154]].forEach(function (l) {
                var an = o.zustand === l[0] || (o.zustand === 'rotgelb' && (l[0] === 'rot' || l[0] === 'gelb'));
                if (an) { M.kreis(c, 0, l[2], 30, M.rgba(l[1], 0.35), 0); }
                M.kreis(c, 0, l[2], 16, an ? l[1] : '#4a4e69', 0);
                if (an) { M.kreis(c, -6, l[2] - 6, 5, 'rgba(255,255,255,.7)', 0); }
            });
        },
        bahn: function (c, o, s) { maleBahn(c, o, s); },
        portal: function (c) {
            // mountain with the tunnel mouth (covers everything behind it)
            c.beginPath(); c.moveTo(-900, 0); c.quadraticCurveTo(-700, -260, -380, -330); c.quadraticCurveTo(0, -420, 380, -320); c.quadraticCurveTo(720, -250, 900, 0); c.closePath();
            M.fuell(c, '#6a994e', 8);
            c.beginPath(); c.moveTo(-500, -120); c.quadraticCurveTo(-200, -300, 0, -330); c.quadraticCurveTo(250, -310, 520, -110); c.lineWidth = 0;
            M.kreis(c, -320, -230, 40, '#7fb069', 0); M.kreis(c, 260, -250, 50, '#7fb069', 0);
            c.beginPath(); c.moveTo(-160, 0); c.lineTo(-160, -70); c.quadraticCurveTo(-160, -150, 0, -150); c.quadraticCurveTo(160, -150, 160, -70); c.lineTo(160, 0); c.closePath();
            M.fuell(c, '#8d99ae', 8);
            c.beginPath(); c.moveTo(-128, 0); c.lineTo(-128, -64); c.quadraticCurveTo(-128, -124, 0, -124); c.quadraticCurveTo(128, -124, 128, -64); c.lineTo(128, 0); c.closePath();
            c.fillStyle = '#1b1b2f'; c.fill();
            c.fillStyle = '#ffd23f'; c.fillRect(-150, -6, 22, 6); c.fillRect(128, -6, 22, 6);
        },
        tunnellampe: function (c) { M.ellipse(c, 0, -125, 16, 6, '#ffd166', 0); },
        brueckenkopf: function (c) { M.box(c, -150, -10, 20, 50, 4, '#adb5bd', 4); M.box(c, 130, -10, 20, 50, 4, '#adb5bd', 4); },
        gelaender: function (c, o, s) {
            M.box(c, -4, -60, 8, 60, 3, '#e9ecef', 3);
            // rail to the next post (2 units further)
            var d2 = o.d + 2;
            if (d2 < DFERN) {
                var U = F / o.d, dx = (xV(s, d2, o.x) - xV(s, o.d, o.x)) * 100 / U, dy = (yV(d2) - yV(o.d)) * 100 / U, k = o.d / d2;
                c.beginPath(); c.moveTo(0, -56); c.lineTo(dx, dy - 56 * k); c.moveTo(0, -30); c.lineTo(dx, dy - 30 * k);
                c.lineWidth = 6; c.strokeStyle = '#e63946'; c.stroke();
            }
        },
        boot: function (c, o, s) {
            var w = Math.sin(s.t * 2 + o.P) * 4;
            c.translate(0, w);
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
            c.beginPath(); c.moveTo(-70, -80); c.quadraticCurveTo(-40, -70, -46, -30); c.lineWidth = 6; c.strokeStyle = '#2b2d42'; c.stroke();
            M.kreis(c, -10, -290, 34, '#ffd23f', 5);
            c.beginPath(); c.moveTo(-10, -308); c.bezierCurveTo(8, -290, 8, -270, -10, -270); c.bezierCurveTo(-28, -270, -28, -290, -10, -308); c.fillStyle = '#2a9d8f'; c.fill();
            M.box(c, -14, -256, 8, 6, 2, '#2b2d42', 0);
        },
        feuer: function (c, o, s) {
            if (o.art === 'tonne') { M.box(c, -36, -80, 72, 80, 8, '#577590'); M.box(c, -40, -86, 80, 12, 4, '#3d5a80'); }
            else {
                M.ellipse(c, 0, -44, 64, 44, '#e9c46a');
                c.strokeStyle = '#c9a227'; c.lineWidth = 4;
                for (var i = -40; i <= 40; i += 20) { c.beginPath(); c.ellipse(0, -44, Math.abs(i) + 8, 40, 0, 0, TAU); c.stroke(); }
            }
            if (o.staerke > 0) { M.feuer(c, 0, o.art === 'tonne' ? -78 : -70, 1.1, s.t + o.P, o.staerke); }
        },
        erde: function (c, o) {
            var h = 18 + 42 * o.menge;
            if (o.menge <= 0) { return; }
            c.beginPath(); c.moveTo(-85, 0); c.quadraticCurveTo(-70, -h, 0, -h - 6); c.quadraticCurveTo(70, -h, 85, 0); c.closePath();
            M.fuell(c, '#8d5524', 5);
            c.fillStyle = '#6f4518';
            [[-40, -12], [20, -h * 0.6], [45, -14], [-10, -h * 0.4]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 7, 0, TAU); c.fill(); });
            M.kreis(c, -30, -h * 0.75, 8, '#a0673a', 0);
        },
        auto: function (c, o, s) { maleHeck(c, o.a, s); }
    };

    // deer: side view, feet at x,y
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

    // car / bus / lorry seen from behind; origin on the ground
    function maleHeck(c, a, s) {
        var hb = a.huepf > 0 ? Math.max(0, Math.sin(AF.klemm((s.t - a.huepf) / 0.4, 0, 1) * Math.PI)) * 14 : 0;
        var nacht = nachtWert(s) || s.tunnelDrin, f = a.farbe;
        c.translate(0, -hb);
        M.ellipse(c, 0, 2 + hb, a.typ === 'auto' ? 32 : 42, 5, 'rgba(0,0,0,.25)', 0);
        var bw, bh;
        if (a.typ === 'auto') {
            bw = 56; bh = 44;
            M.box(c, -bw / 2 + 4, -10, 12, 12, 3, '#2b2d42', 0); M.box(c, bw / 2 - 16, -10, 12, 12, 3, '#2b2d42', 0);
            M.box(c, -bw / 2, -26, bw, 22, 6, f, 3.5);
            c.beginPath(); c.moveTo(-bw / 2 + 4, -26); c.lineTo(-bw / 2 + 10, -42); c.lineTo(bw / 2 - 10, -42); c.lineTo(bw / 2 - 4, -26); c.closePath(); M.fuell(c, f, 3.5);
            M.poly(c, [-bw / 2 + 11, -28, -bw / 2 + 15, -39, bw / 2 - 15, -39, bw / 2 - 11, -28], '#bde0fe', 2.5);
            M.box(c, -9, -18, 18, 7, 2, '#ffffff', 1.5);
            ruecklicht(c, -bw / 2 + 6, -19, nacht); ruecklicht(c, bw / 2 - 6, -19, nacht);
        } else if (a.typ === 'bus') {
            bw = 74; bh = 92;
            M.box(c, -bw / 2 + 6, -10, 14, 12, 3, '#2b2d42', 0); M.box(c, bw / 2 - 20, -10, 14, 12, 3, '#2b2d42', 0);
            M.box(c, -bw / 2, -bh, bw, bh - 4, 8, '#ffd23f', 3.5);
            M.box(c, -bw / 2 + 8, -bh + 10, bw - 16, 34, 5, '#bde0fe', 2.5);
            M.kopf(c, -12, -bh + 32, 8, 'kind'); M.kopf(c, 14, -bh + 32, 8, 'oma');
            c.fillStyle = '#2a9d8f'; c.fillRect(-bw / 2 + 2, -38, bw - 4, 6);
            M.box(c, -10, -24, 20, 8, 2, '#ffffff', 1.5);
            ruecklicht(c, -bw / 2 + 7, -20, nacht); ruecklicht(c, bw / 2 - 7, -20, nacht);
        } else {
            bw = 72; bh = 88;
            M.box(c, -bw / 2 + 6, -10, 14, 12, 3, '#2b2d42', 0); M.box(c, bw / 2 - 20, -10, 14, 12, 3, '#2b2d42', 0);
            M.box(c, -bw / 2, -bh, bw, bh - 12, 4, '#f1f3f5', 3.5);
            M.linie(c, 0, -bh + 4, 0, -16, '#adb5bd', 2.5);
            c.fillStyle = f; c.fillRect(-bw / 2 + 2, -bh + 2, bw - 4, 10);
            M.box(c, -bw / 2, -18, bw, 10, 2, '#495057', 2.5);
            ruecklicht(c, -bw / 2 + 7, -13, nacht); ruecklicht(c, bw / 2 - 7, -13, nacht);
        }
    }
    function ruecklicht(c, x, y, an) {
        if (an) { M.kreis(c, x, y, 11, 'rgba(255,40,40,.35)', 0); }
        M.box(c, x - 4, y - 3, 8, 6, 2, an ? '#ff4d4d' : '#c1121f', 0);
    }

    function maleBahn(c, o, s) {
        var U = F / o.d, blink = (o.phase === 'zu' || o.phase === 'zug' || o.phase === 'auf') ? (Math.sin(s.t * 8) > 0 ? 1 : 2) : 0;
        // rails across the road (screen space relative to the origin)
        c.save(); c.scale(100 / U, 100 / U);
        var x0 = xV(s, o.d, -3) - xV(s, o.d, 0), x1 = xV(s, o.d, 3) - xV(s, o.d, 0);
        [0, 0.35].forEach(function (dd) {
            var y = yV(o.d + dd) - yV(o.d);
            c.fillStyle = '#6c757d'; c.fillRect(x0, y - Math.max(2, 10 / o.d), x1 - x0, Math.max(2, 14 / o.d));
        });
        c.restore();
        // crossing posts with the white-red cross and red lights
        [-1.4, 1.4].forEach(function (sx) {
            c.save(); c.translate(sx * 100, 0);
            M.box(c, -5, -200, 10, 200, 3, '#e9ecef', 3);
            c.save(); c.translate(0, -200);
            [0.7, -0.7].forEach(function (w) { c.save(); c.rotate(w); M.box(c, -44, -8, 88, 16, 3, '#ffffff', 3); c.fillStyle = '#e63946'; c.fillRect(-30, -6, 14, 12); c.fillRect(16, -6, 14, 12); c.restore(); });
            c.restore();
            M.box(c, -24, -150, 48, 22, 6, '#2b2d42', 0);
            M.kreis(c, -12, -139, 8, blink === 1 ? '#ff3b30' : '#5a1a1a', 0); M.kreis(c, 12, -139, 8, blink === 2 ? '#ff3b30' : '#5a1a1a', 0);
            if (blink) { M.kreis(c, blink === 1 ? -12 : 12, -139, 20, 'rgba(255,59,48,.35)', 0); }
            c.restore();
        });
        // barrier on the right, swings down over our lane
        c.save(); c.translate(130, -40); c.rotate(-Math.PI / 2 + o.schranke * Math.PI / 2 + Math.PI);
        M.box(c, 0, -7, 250, 14, 6, '#ffffff', 3);
        c.fillStyle = '#e63946'; for (var i = 20; i < 240; i += 50) { c.fillRect(i, -5, 25, 10); }
        c.restore();
        M.box(c, 118, -60, 24, 60, 4, '#adb5bd', 3);
        // the train
        if (o.phase === 'zug') {
            c.save(); c.translate(o.zugX * 100, -4);
            zug(c);
            c.restore();
        }
    }
    function zug(c) {
        // locomotive (front at left, it drives to the left) and three wagons
        M.box(c, -10, -150, 190, 120, 14, '#e63946');
        M.box(c, 6, -136, 54, 46, 6, '#bde0fe', 4);
        M.kopf(c, 33, -108, 15, 'mann');
        M.box(c, -18, -40, 205, 14, 4, '#2b2d42', 0);
        c.fillStyle = '#ffd23f'; c.fillRect(-8, -72, 186, 10);
        [20, 80, 150].forEach(function (x) { M.kreis(c, x, -22, 18, '#2b2d42', 4); M.kreis(c, x, -22, 7, '#adb5bd', 0); });
        var farben = ['#2a9d8f', '#4361ee', '#f77f00'];
        for (var w = 0; w < 3; w++) {
            var x0 = 200 + w * 210;
            M.box(c, x0, -140, 196, 110, 12, farben[w]);
            for (var f = 0; f < 3; f++) { M.box(c, x0 + 16 + f * 60, -124, 44, 36, 6, '#bde0fe', 3); }
            M.kopf(c, x0 + 38, -102, 11, w === 1 ? 'kind' : 'frau');
            M.kopf(c, x0 + 158, -102, 11, 'opa');
            [x0 + 30, x0 + 166].forEach(function (x) { M.kreis(c, x, -22, 16, '#2b2d42', 4); M.kreis(c, x, -22, 6, '#adb5bd', 0); });
            M.box(c, x0 - 14, -60, 16, 8, 2, '#2b2d42', 0);
        }
    }

    // lights after the darkness overlay: lamps, tail lights, windows, headlights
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
                    g = c.createRadialGradient(lx, y, 0, lx, y, 0.9 * U);
                    g.addColorStop(0, 'rgba(255,220,140,.35)'); g.addColorStop(1, 'rgba(255,220,140,0)');
                    c.fillStyle = g; c.beginPath(); c.ellipse(lx, y, 0.9 * U, 0.25 * U, 0, 0, TAU); c.fill();
                } else if (o.typ === 'tunnellampe') {
                    var ty = y - 1.25 * U;
                    g = c.createRadialGradient(x, ty, 0, x, ty, 0.5 * U);
                    g.addColorStop(0, 'rgba(255,200,90,.85)'); g.addColorStop(1, 'rgba(255,200,90,0)');
                    c.fillStyle = g; c.fillRect(x - 0.5 * U, ty - 0.5 * U, U, U);
                } else if (o.typ === 'haus') {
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
                } else if (o.typ === 'feuer' && o.staerke > 0) {
                    g = c.createRadialGradient(x, y - 0.8 * U, 0, x, y - 0.8 * U, 1.2 * U);
                    g.addColorStop(0, 'rgba(255,140,40,.5)'); g.addColorStop(1, 'rgba(255,140,40,0)');
                    c.fillStyle = g; c.fillRect(x - 1.2 * U, y - 2 * U, 2.4 * U, 2.4 * U);
                }
            });
        }
        if (s.an.licht) {
            // headlights on the road ahead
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

    function maleStrahl(s, c) {
        var x0 = s.w / 2 - 250, y0 = -10, z = s.strahl;
        var mx = (x0 + z.x) / 2, my = Math.min(y0, z.y) - 40;
        c.save();
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, z.x, z.y);
        c.lineWidth = 34; c.strokeStyle = 'rgba(144,224,239,.55)'; c.stroke();
        c.lineWidth = 16; c.strokeStyle = 'rgba(202,240,248,.9)'; c.stroke();
        c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.setLineDash([24, 30]); c.lineDashOffset = -s.t * 900; c.stroke(); c.setLineDash([]);
        c.restore();
    }
    function maleLeiter(s, c) {
        var k = s.leiterAus, W = s.w;
        var spitzeY = -40 + k * 330, b0 = 270, b1 = 270 - k * 150;
        c.save();
        c.beginPath(); c.moveTo(W / 2 - b0, -30); c.lineTo(W / 2 - b1 * 0.45, spitzeY); c.lineTo(W / 2 + b1 * 0.45, spitzeY); c.lineTo(W / 2 + b0, -30); c.closePath();
        c.fillStyle = 'rgba(0,0,0,.08)'; c.fill();
        [-1, 1].forEach(function (sd) { M.linie(c, W / 2 + sd * b0, -30, W / 2 + sd * b1 * 0.45, spitzeY, '#adb5bd', 22); M.linie(c, W / 2 + sd * b0, -30, W / 2 + sd * b1 * 0.45, spitzeY, '#dee2e6', 12); });
        for (var i = 1; i <= 7; i++) {
            var q = Math.pow(i / 7.5, 0.8), y = -30 + (spitzeY + 30) * q, b = b0 + (b1 * 0.45 - b0) * q;
            if (y > -10) { M.linie(c, W / 2 - b, y, W / 2 + b, y, '#ced4da', 10 - q * 5); }
        }
        c.restore();
    }
    function maleBaggerArm(s, c) {
        var W = s.w, b = baggerPunkt(s), curl = s.arm[1];
        // boom rising on the right side, stick coming down in front
        c.save();
        M.poly(c, [W * 0.8, FUSS + 40, W * 0.9, FUSS + 40, W * 0.74, -40, W * 0.67, -40], '#ffc300', 6);
        M.linie(c, W * 0.83, FUSS - 40, W * 0.73, 80, '#dee2e6', 10);
        M.poly(c, [W * 0.63, -40, W * 0.7, -40, b.x + 26, b.y - 40, b.x - 22, b.y - 40], '#f4b400', 6);
        M.linie(c, W * 0.67, 10, b.x + 4, b.y - 80, '#dee2e6', 8);
        M.kreis(c, b.x, b.y - 40, 18, '#8d99ae', 5);
        // bucket seen from the front: open shows the inside, curled shows the back
        var bw = 190, bh = 100 - curl * 28;
        c.translate(b.x, b.y);
        c.beginPath(); c.moveTo(-bw / 2, -36); c.lineTo(bw / 2, -36); c.lineTo(bw / 2 - 14, bh - 36); c.quadraticCurveTo(0, bh - 10, -bw / 2 + 14, bh - 36); c.closePath();
        M.fuell(c, '#ffc300', 6);
        if (curl < 0.6) {
            c.beginPath(); c.moveTo(-bw / 2 + 18, -24); c.lineTo(bw / 2 - 18, -24); c.lineTo(bw / 2 - 26, (bh - 40) * (1 - curl)); c.lineTo(-bw / 2 + 26, (bh - 40) * (1 - curl)); c.closePath();
            c.fillStyle = '#3d405b'; c.fill();
        }
        if (s.ladung > 0) { c.beginPath(); c.moveTo(-bw / 2 + 12, -30); c.quadraticCurveTo(0, -90, bw / 2 - 12, -30); c.closePath(); M.fuell(c, '#8d5524', 5); }
        c.fillStyle = '#adb5bd';
        for (var i = 0; i < 5; i++) { var tx = -bw / 2 + 28 + i * (bw - 56) / 4; c.beginPath(); c.moveTo(tx - 12, bh - 40); c.lineTo(tx, bh - 14); c.lineTo(tx + 12, bh - 40); c.fill(); }
        c.restore();
        // orange beacon on the roof (seen at the top edge)
        if (s.an.sirene && Math.sin(s.t * 12.5) > 0) {
            var g = c.createRadialGradient(W / 2, 0, 0, W / 2, 0, 300);
            g.addColorStop(0, 'rgba(255,159,28,.45)'); g.addColorStop(1, 'rgba(255,159,28,0)');
            c.fillStyle = g; c.fillRect(W / 2 - 300, 0, 600, 300);
        }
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
            var ex = p.x + Math.cos(a) * WISCH_LAENGE, ey = p.y - Math.sin(a) * WISCH_LAENGE;
            M.linie(c, p.x, p.y, p.x + Math.cos(a) * WISCH_LAENGE * 0.55, p.y - Math.sin(a) * WISCH_LAENGE * 0.55, '#2b2d42', 9);
            M.linie(c, p.x + Math.cos(a) * 60, p.y - Math.sin(a) * 60, ex, ey, '#2b2d42', 13);
            M.linie(c, p.x + Math.cos(a) * 64, p.y - Math.sin(a) * 64, ex, ey, '#495057', 5);
            M.kreis(c, p.x, p.y, 12, '#495057', 4);
        });
    }

    function teddyPos(s) { var a = s.teddy.a; return { x: s.L.teddy.x + Math.sin(a) * 66, y: s.L.teddy.y + Math.cos(a) * 66 }; }
    function maleRahmen(s, c) {
        var W = s.w, L = s.L, t = s.t, cfg = FZ[s.fz];
        // pillars and roof edge
        var rahmen = s.fz === 'kranken' ? '#ced4da' : M.ton(cfg.farbe, -0.45);
        c.fillStyle = rahmen;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, FUSS); c.lineTo(46, FUSS); c.lineTo(150, 18); c.lineTo(150, 0); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(W, 0); c.lineTo(W, FUSS); c.lineTo(W - 46, FUSS); c.lineTo(W - 150, 18); c.lineTo(W - 150, 0); c.closePath(); c.fill();
        c.fillRect(0, 0, W, 18);
        c.strokeStyle = M.LINIE; c.lineWidth = 6;
        c.beginPath(); c.moveTo(46, FUSS); c.lineTo(150, 18); c.lineTo(W - 150, 18); c.lineTo(W - 46, FUSS); c.stroke();
        // sun visor
        M.box(c, 170, 6, 260, 34, 12, M.ton(rahmen, 0.15), 5);
        M.box(c, W - 430, 6, 260, 34, 12, M.ton(rahmen, 0.15), 5);
        // mirror
        var sp = L.spiegel;
        M.box(c, sp.x - 8, 0, 16, sp.y + 6, 4, '#495057', 4);
        M.box(c, sp.x - sp.w / 2 - 8, sp.y - 8, sp.w + 16, sp.h + 16, 18, '#343a40', 5);
        c.save(); M.rr(c, sp.x - sp.w / 2, sp.y, sp.w, sp.h, 12); c.clip();
        maleSpiegel(s, c, sp);
        c.restore();
        M.rr(c, sp.x - sp.w / 2, sp.y, sp.w, sp.h, 12); c.lineWidth = 3; c.strokeStyle = '#212529'; c.stroke();
        // teddy pendant
        var tp = teddyPos(s);
        M.linie(c, L.teddy.x, L.teddy.y + 4, tp.x, tp.y - 26, '#f8f9fa', 3);
        teddy(c, tp.x, tp.y, 0.9, s.teddy.a);
        // weather buttons in the sky corner
        L.wetter.forEach(function (w) {
            var gedr = s.wetter === w.id || s.t - (s.druck['w_' + w.id] || -9) < 0.18;
            var y = M.knopf(c, w.x, w.y, w.r, w.farbe, gedr);
            M.icon(c, w.icon, w.x, y, w.r * 0.62);
            if (s.wetter === w.id) { c.beginPath(); c.arc(w.x, w.y + 4, w.r + 9, 0, TAU); c.lineWidth = 6; c.strokeStyle = '#ffffff'; c.stroke(); }
        });
    }
    function maleSpiegel(s, c, sp) {
        var x0 = sp.x - sp.w / 2, y0 = sp.y, w = sp.w, h = sp.h, t = s.t, nacht = nachtWert(s);
        if (s.tunnelDrin) { c.fillStyle = '#2b2b44'; c.fillRect(x0, y0, w, h); }
        else {
            c.fillStyle = s.wetter === 'regen' ? '#aab3c0' : M.mischFarbe('#9ad8ff', '#16245a', nacht); c.fillRect(x0, y0, w, h * 0.5);
            c.fillStyle = s.wetter === 'schnee' ? '#eef3f8' : M.mischFarbe('#6cc551', '#1d3b2a', nacht); c.fillRect(x0, y0 + h * 0.45, w, h * 0.6);
        }
        // road going away behind us
        var mx = sp.x - s.camX * 40;
        c.fillStyle = '#5c6370';
        c.beginPath(); c.moveTo(mx - 6, y0 + h * 0.45); c.lineTo(mx + 6, y0 + h * 0.45); c.lineTo(mx + 130, y0 + h); c.lineTo(mx - 130, y0 + h); c.closePath(); c.fill();
        c.fillStyle = '#fff';
        for (var i = 0; i < 3; i++) {
            var q = ((s.strecke * 0.5 + i / 3) % 1), y = y0 + h * 0.45 + q * q * h * 0.55;
            c.fillRect(mx - 1 - q * 3, y, 2 + q * 6, 2 + q * 6);
        }
        // the inside of our car with a guest on the back seat
        if (s.spiegelGast) {
            var g = s.spiegelGast, k = AF.klemm((t - g.ab) / 0.3, 0, 1) * AF.klemm((g.bis - t) / 0.3, 0, 1);
            c.save(); c.translate(0, (1 - k) * 60);
            M.box(c, x0 + 20, y0 + 30, w - 40, 60, 14, '#6c757d', 0);
            if (g.art === 'hund') { M.hund(c, sp.x - 40, y0 + h + 30, 0.75, { t: t, mundAuf: Math.sin(t * 12) > 0 }); }
            else {
                var art = g.art === 'patient' ? 'opa' : FZ[s.fz].kopf;
                M.kopf(c, sp.x, y0 + 52, 26, art, { mundAuf: Math.sin(t * 10) > 0.3 });
                var wink = Math.sin(t * 9) * 0.5;
                c.save(); c.translate(sp.x + 44, y0 + 70); c.rotate(-0.4 + wink);
                M.box(c, -6, -40, 12, 40, 6, g.art === 'patient' ? '#a2d2ff' : '#495057', 3); M.kreis(c, 0, -44, 8, M.F.haut, 3);
                c.restore();
            }
            c.restore();
        }
        // blue light reflections
        if (s.an.sirene) {
            var lf = FZ[s.fz].licht, an = Math.sin(t * 12.5) > 0;
            c.fillStyle = M.rgba(lf, 0.4); c.fillRect(an ? x0 : x0 + w / 2, y0, w / 2, h);
        }
        c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(x0 + 30, y0); c.lineTo(x0 + 70, y0); c.lineTo(x0 + 30, y0 + h); c.lineTo(x0 - 10, y0 + h); c.fill();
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

    // ---------- dashboard ----------
    function baueArmaturen(s) {
        var cv = AF.leinwand(), k = Math.max(0.5, Math.min(2, cv ? cv.width / s.w : 1));
        var W = s.w, H = 1000 - DASH + 20;
        var b = document.createElement('canvas');
        b.width = Math.ceil(W * k); b.height = Math.ceil(H * k);
        var c = b.getContext('2d');
        c.scale(k, k); c.translate(0, -(DASH - 20));
        c.lineJoin = 'round'; c.lineCap = 'round';
        var cfg = FZ[s.fz], L = s.L, basis = cfg.farbe;
        var panel = s.fz === 'kranken' ? '#dee2e6' : M.ton(basis, -0.15);
        // main panel with a curved top edge
        c.beginPath(); c.moveTo(-10, 1010); c.lineTo(-10, DASH + 30); c.quadraticCurveTo(W / 2, DASH - 26, W + 10, DASH + 30); c.lineTo(W + 10, 1010); c.closePath();
        var g = c.createLinearGradient(0, DASH, 0, 1000);
        g.addColorStop(0, M.ton(panel, 0.12)); g.addColorStop(0.25, panel); g.addColorStop(1, M.ton(panel, -0.18));
        c.fillStyle = g; c.fill(); c.lineWidth = 7; c.strokeStyle = M.LINIE; c.stroke();
        if (s.fz === 'kranken') { c.fillStyle = '#e63946'; c.fillRect(0, DASH + 40, W, 12); }
        // hood above the instruments
        var tx = L.tacho.x;
        c.beginPath(); c.moveTo(tx - 150, L.tacho.y + 10); c.quadraticCurveTo(tx - 150, DASH - 6, tx, DASH - 8); c.quadraticCurveTo(tx + 150, DASH - 6, tx + 150, L.tacho.y + 10); c.closePath();
        M.fuell(c, M.ton(panel, -0.35), 6);
        // speedometer face
        M.kreis(c, tx, L.tacho.y, L.tacho.r, '#f8f9fa', 6);
        var farben = ['#52b788', '#95d5b2', '#ffd23f', '#f77f00', '#e63946'];
        for (var i = 0; i < 5; i++) {
            c.beginPath(); c.arc(tx, L.tacho.y, L.tacho.r - 14, Math.PI * (0.8 + i * 0.28), Math.PI * (0.8 + (i + 1) * 0.28));
            c.lineWidth = 14; c.strokeStyle = farben[i]; c.lineCap = 'butt'; c.stroke();
        }
        c.lineCap = 'round';
        for (i = 0; i <= 10; i++) {
            var a = Math.PI * (0.8 + i * 0.14);
            M.linie(c, tx + Math.cos(a) * (L.tacho.r - 30), L.tacho.y + Math.sin(a) * (L.tacho.r - 30), tx + Math.cos(a) * (L.tacho.r - 40), L.tacho.y + Math.sin(a) * (L.tacho.r - 40), '#495057', 3);
        }
        // recesses behind the buttons
        s.knoepfe.forEach(function (kn) {
            if (kn.breit) { M.box(c, kn.x - kn.breit / 2 - 10, kn.y - kn.r - 6, kn.breit + 20, kn.r * 2 + 26, kn.r, M.ton(panel, -0.3), 0); }
            else { M.kreis(c, kn.x, kn.y + 8, kn.r + 9, M.ton(panel, -0.3), 0); }
        });
        L.wahl.forEach(function (w) { M.kreis(c, w.x, w.y + 6, w.r + 8, M.ton(panel, -0.3), 0); });
        s.hebel.forEach(function (h) {
            M.box(c, h.x - 34, h.y0 - 44, 68, h.y1 - h.y0 + 88, 34, M.ton(panel, -0.4), 5);
            M.box(c, h.x - 9, h.y0, 18, h.y1 - h.y0, 9, '#212529', 0);
            c.fillStyle = M.ton(panel, -0.6);
            c.beginPath(); c.moveTo(h.x - 12, h.y0 - 24); c.lineTo(h.x, h.y0 - 38); c.lineTo(h.x + 12, h.y0 - 24); c.fill();
            c.beginPath(); c.moveTo(h.x - 12, h.y1 + 24); c.lineTo(h.x, h.y1 + 38); c.lineTo(h.x + 12, h.y1 + 24); c.fill();
        });
        // pedal wells
        [L.gas, L.bremse].forEach(function (p) { M.box(c, p.x - p.w / 2 - 12, p.y - p.h / 2 - 12, p.w + 24, p.h + 40, 22, M.ton(panel, -0.45), 0); });
        // radio display (left of the wheel, if there is room)
        [L.rad.x - 230 < 150 ? -1 : L.rad.x - 230].forEach(function (vx) {
            if (vx < 0) { return; }
            M.box(c, vx - 44, DASH + 46, 88, 48, 10, '#1b263b', 5);
        });
        s.armaturen = { bild: b, w: W, h: H, k: k };
    }

    function maleArmaturen(s, c) {
        var cv = AF.leinwand(), k = cv ? cv.width / s.w : 1;
        if (!s.armaturen || s.armaturen.w !== s.w || Math.abs(s.armaturen.k - Math.min(2, k)) > 0.01) { baueArmaturen(s); }
        var A = s.armaturen, L = s.L, t = s.t, cfg = FZ[s.fz];
        c.drawImage(A.bild, 0, DASH - 20, A.w, A.h);
        // speedometer needle
        var tx = L.tacho.x, ty = L.tacho.y, vk = s.v / cfg.vmax;
        var a = Math.PI * (0.8 + 1.4 * vk) + Math.sin(t * 30) * 0.01 * vk;
        M.linie(c, tx, ty, tx + Math.cos(a) * (L.tacho.r - 18), ty + Math.sin(a) * (L.tacho.r - 18), '#e63946', 7);
        M.kreis(c, tx, ty, 12, '#2b2d42', 0);
        // indicator lamps around the speedometer
        var blink = Math.sin(t * TAU / 0.76) > 0;
        lampe(c, tx - 116, ty - 46, s.an.blinkL && blink, '#52b788', 'pfeilL');
        lampe(c, tx + 116, ty - 46, s.an.blinkR && blink, '#52b788', 'pfeilR');
        lampe(c, tx - 116, ty + 22, s.an.licht, '#4cc9f0', 'licht');
        lampe(c, tx + 116, ty + 22, s.an.sirene && Math.sin(t * 12.5) > 0, cfg.licht, s.fz === 'bagger' ? 'rundum' : 'sirene');
        // radio display: dancing bars while music plays
        var rx = L.rad.x - 230;
        if (rx >= 150 && s.radioStueck >= 0) {
            var farben = ['#f15bb5', '#ffd23f', '#4cc9f0', '#52b788', '#9b5de5'];
            for (var bi = 0; bi < 5; bi++) {
                var bh = 8 + 26 * Math.abs(Math.sin(t * (5 + bi * 1.7) + bi));
                c.fillStyle = farben[bi]; c.fillRect(rx - 34 + bi * 14, DASH + 88 - bh, 10, bh);
            }
        }
        // steering wheel
        maleLenkrad(s, c);
        // pedals
        pedal(c, L.bremse, s.bremse, '#e63946', 'stop');
        pedal(c, L.gas, s.gas || s.autoGas, '#52b788', 'gas');
        // vehicle choice
        L.wahl.forEach(function (w) {
            var aktiv = w.typ === s.fz, gedr = aktiv || t - (s.druck['fz_' + w.typ] || -9) < 0.18;
            var y = M.knopf(c, w.x, w.y, w.r, aktiv ? '#ffffff' : '#e9ecef', gedr);
            var m = AF.fz.mass[w.typ], sk = 72 / (m.r - m.l);
            AF.fz.male(c, w.typ, w.x - (m.l + m.r) / 2 * sk, y + (-m.o * sk) / 2, sk, { licht: aktiv && s.an.sirene ? t : null, fahrer: false });
            if (aktiv) { c.beginPath(); c.arc(w.x, w.y + 4, w.r + 9, 0, TAU); c.lineWidth = 6; c.strokeStyle = '#ffd23f'; c.stroke(); }
        });
        // buttons
        s.knoepfe.forEach(function (kn) {
            var an = !!s.an[kn.id], gehalten = kn.id === 'wasser' && s.spritzt;
            var gedr = an || gehalten || t - (s.druck[kn.id] || -9) < 0.18;
            if (kn.id === 'radio') { gedr = gedr || s.radioStueck >= 0; }
            var y;
            if (kn.breit) { y = breiterKnopf(c, kn.x, kn.y, kn.breit, kn.r * 2, kn.farbe, gedr); }
            else { y = M.knopf(c, kn.x, kn.y, kn.r, kn.farbe, gedr); }
            if (kn.id === 'monitor') { maleMonitor(s, c, kn.x, y, kn.breit - 34, kn.r * 2 - 34); }
            else { icon(c, kn.icon, kn.x, y, kn.r * 0.62, s); }
            if (an || (kn.id === 'radio' && s.radioStueck >= 0)) {
                var leucht = kn.id === 'sirene' ? (Math.sin(t * 12.5) > 0 ? cfg.licht : '#ffffff') : '#fff3b0';
                c.beginPath(); c.arc(kn.x, kn.y + 4, kn.r + 8, 0, TAU); c.lineWidth = 6; c.strokeStyle = leucht; c.stroke();
            }
            if ((kn.id === 'blinkL' || kn.id === 'blinkR') && an && blink) { M.kreis(c, kn.x, y, kn.r * 0.9, 'rgba(180,255,200,.35)', 0); }
        });
        // levers
        s.hebel.forEach(function (h, i) {
            var ky = h.y0 + (h.y1 - h.y0) * s.hebelWert[i];
            M.linie(c, h.x, (h.y0 + h.y1) / 2, h.x, ky, '#495057', 14);
            M.kreis(c, h.x, ky, 44, h.farbe, 6);
            M.kreis(c, h.x - 13, ky - 15, 12, 'rgba(255,255,255,.45)', 0);
            hebelBild(c, h.bild, h.x, ky + 2);
        });
    }
    // picture on a lever knob: the arm (up/down arrows) or the bucket
    function hebelBild(c, bild, x, y) {
        c.save(); c.translate(x, y); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round';
        if (bild === 'arm') {
            c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 24); c.stroke();
            c.beginPath(); c.moveTo(-11, -12); c.lineTo(0, -25); c.lineTo(11, -12); c.moveTo(-11, 12); c.lineTo(0, 25); c.lineTo(11, 12); c.stroke();
        } else {
            c.beginPath(); c.moveTo(-20, -12); c.lineTo(18, -12); c.quadraticCurveTo(20, 16, -2, 18); c.quadraticCurveTo(-20, 16, -20, -12); c.closePath(); c.fill();
            c.fillStyle = '#fff'; [-12, -2, 8].forEach(function (tx) { c.beginPath(); c.moveTo(tx - 4, 18); c.lineTo(tx, 26); c.lineTo(tx + 4, 18); c.fill(); });
        }
        c.restore();
    }
    function lampe(c, x, y, an, farbe, icn) {
        M.kreis(c, x, y, 20, an ? farbe : '#3d405b', 4);
        if (an) { M.kreis(c, x, y, 30, M.rgba(farbe, 0.3), 0); }
        M.icon(c, icn === 'rundum' ? 'sirene' : icn, x, y, 12, an ? '#fff' : '#6c757d');
    }
    function pedal(c, p, druck, farbe, art) {
        var sq = druck ? 0.86 : 1, h = p.h * sq, y = p.y + (p.h - h) / 2 + (druck ? 6 : 0);
        M.box(c, p.x - p.w / 2, y - h / 2 + 10, p.w, h, 20, M.ton(farbe, -0.4), 6);
        M.box(c, p.x - p.w / 2, y - h / 2, p.w, h, 20, druck ? M.ton(farbe, -0.15) : farbe, 6);
        c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 6;
        for (var r = y - h / 2 + 26; r < y + h / 2 - 16; r += 22) { c.beginPath(); c.moveTo(p.x - p.w / 2 + 18, r); c.lineTo(p.x + p.w / 2 - 18, r); c.stroke(); }
        if (art === 'gas') {
            c.save(); c.translate(p.x, y - 8); c.fillStyle = '#ffffff';
            [-22, 8].forEach(function (dy) { c.beginPath(); c.moveTo(-26, dy + 14); c.lineTo(0, dy - 12); c.lineTo(26, dy + 14); c.lineTo(14, dy + 14); c.lineTo(0, dy + 1); c.lineTo(-14, dy + 14); c.closePath(); c.fill(); });
            c.restore();
        } else {
            M.box(c, p.x - 28, y - 14, 56, 28, 8, '#ffffff', 0);
        }
    }
    function breiterKnopf(c, x, y, w, h, farbe, gedr) {
        var tief = gedr ? 4 : 12;
        M.box(c, x - w / 2, y - h / 2 + 12, w, h, h / 2, M.ton(farbe, -0.35), 6);
        M.box(c, x - w / 2, y - h / 2 + 12 - tief, w, h, h / 2, farbe, 6);
        c.beginPath(); c.ellipse(x - w * 0.22, y - h * 0.3 + 12 - tief, w * 0.2, h * 0.14, -0.1, 0, TAU); c.fillStyle = 'rgba(255,255,255,.32)'; c.fill();
        return y + 12 - tief;
    }
    function maleLenkrad(s, c) {
        var r = s.L.rad, cfg = FZ[s.fz], hupeAn = s.t - (s.hupt || -9) < 0.25;
        c.save(); c.translate(r.x, r.y); c.rotate(s.lenk);
        c.lineCap = 'round';
        // spokes
        [Math.PI * 0.5, Math.PI * 0.5 + TAU / 3, Math.PI * 0.5 - TAU / 3].forEach(function (a) {
            M.linie(c, 0, 0, Math.cos(a) * r.r, Math.sin(a) * r.r, M.LINIE, 34);
            M.linie(c, 0, 0, Math.cos(a) * r.r, Math.sin(a) * r.r, '#495057', 22);
        });
        // rim with grip bumps
        c.beginPath(); c.arc(0, 0, r.r, 0, TAU); c.lineWidth = 48; c.strokeStyle = M.LINIE; c.stroke();
        c.lineWidth = 36; c.strokeStyle = '#343a40'; c.stroke();
        c.lineWidth = 10; c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(0, 0, r.r + 8, Math.PI * 1.1, Math.PI * 1.6); c.stroke();
        for (var i = 0; i < 18; i++) { var a = i * TAU / 18; M.kreis(c, Math.cos(a) * r.r, Math.sin(a) * r.r, 4, '#212529', 0); }
        // colour mark at the top so the turning is easy to see
        c.beginPath(); c.arc(0, 0, r.r, -Math.PI / 2 - 0.12, -Math.PI / 2 + 0.12); c.lineWidth = 36; c.strokeStyle = s.fz === 'kranken' ? '#e63946' : cfg.farbe; c.lineCap = 'butt'; c.stroke();
        c.restore();
        // horn hub (does not turn the icon)
        var y = M.knopf(c, r.x, r.y - 6, 62, s.fz === 'kranken' ? '#e63946' : cfg.farbe, hupeAn);
        M.icon(c, 'hupe', r.x, y, 34, s.fz === 'bagger' ? '#2b2d42' : '#ffffff');
    }
    function maleMonitor(s, c, x, y, w, h) {
        M.box(c, x - w / 2, y - h / 2, w, h, 12, '#0b2b26', 4);
        c.save(); M.rr(c, x - w / 2, y - h / 2, w, h, 12); c.clip();
        c.strokeStyle = '#2dd36f'; c.lineWidth = 4; c.beginPath();
        var puls = s.t - s.monitorPuls < 0.6;
        for (var i = 0; i <= 60; i++) {
            var px = x - w / 2 + i * w / 60, q = ((i / 60) * 2 + s.t * 1.2) % 1;
            var ausschlag = q > 0.42 && q < 0.5 ? Math.sin((q - 0.42) / 0.08 * TAU) * (puls ? 34 : 22) : 0;
            if (i === 0) { c.moveTo(px, y + 6 - ausschlag); } else { c.lineTo(px, y + 6 - ausschlag); }
        }
        c.stroke();
        c.restore();
        var schlag = 1 + 0.15 * Math.max(0, Math.sin(s.t * TAU * 1.2)) + (puls ? 0.3 * (1 - (s.t - s.monitorPuls) / 0.6) : 0);
        M.herz(c, x + w / 2 - 26, y - h / 2 + 22, 13 * schlag, '#ff4d6d', 0);
    }
    // icons the core lacks
    function icon(c, name, x, y, g, s) {
        var eigen = { rundum: 1, glocke: 1, leiter: 1, kopf: 1, pfeife: 1, megafon: 1, hund: 1, patient: 1, herz: 1, rueckwarn: 1 };
        if (!eigen[name]) { M.icon(c, name, x, y, g); return; }
        c.save(); c.translate(x, y); c.scale(g / 50, g / 50);
        c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
        switch (name) {
        case 'rundum':
            c.beginPath(); c.moveTo(-16, 16); c.lineTo(-12, -8); c.quadraticCurveTo(0, -24, 12, -8); c.lineTo(16, 16); c.closePath(); c.fill();
            c.fillRect(-22, 16, 44, 8);
            [-1, 1].forEach(function (sd) { c.beginPath(); c.moveTo(sd * 24, -2); c.lineTo(sd * 34, -6); c.moveTo(sd * 22, -16); c.lineTo(sd * 30, -24); c.stroke(); });
            break;
        case 'glocke':
            c.beginPath(); c.moveTo(-22, 14); c.quadraticCurveTo(-18, 10, -18, -4); c.quadraticCurveTo(-16, -24, 0, -24); c.quadraticCurveTo(16, -24, 18, -4); c.quadraticCurveTo(18, 10, 22, 14); c.closePath(); c.fill();
            c.beginPath(); c.arc(0, 20, 7, 0, TAU); c.fill(); c.fillRect(-3, -32, 6, 10);
            break;
        case 'leiter':
            c.beginPath(); c.moveTo(-14, 28); c.lineTo(-6, -28); c.moveTo(14, 28); c.lineTo(6, -28); c.stroke();
            [-16, -2, 12].forEach(function (yy) { var b = 8 + (yy + 28) * 0.1; c.beginPath(); c.moveTo(-b, yy); c.lineTo(b, yy); c.stroke(); });
            break;
        case 'kopf': c.restore(); M.kopf(c, x, y + 4, g * 0.62, FZ[s.fz].kopf); return;
        case 'patient': c.restore(); M.kopf(c, x, y + 4, g * 0.6, 'opa'); M.herz(c, x + g * 0.62, y - g * 0.45, g * 0.25, '#fff', 0); return;
        case 'hund': c.restore(); M.hund(c, x - g * 0.4, y + g * 0.55, g / 110, { blick: 1 }); return;
        case 'pfeife':
            c.beginPath(); c.arc(-6, 6, 16, 0, TAU); c.fill();
            c.fillRect(-6, -10, 34, 16);
            c.fillStyle = '#ffb703'; c.beginPath(); c.arc(-6, 6, 6, 0, TAU); c.fill();
            c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(-22, -6); c.lineTo(-30, -16); c.stroke();
            break;
        case 'megafon':
            c.beginPath(); c.moveTo(-26, -8); c.lineTo(-8, -8); c.lineTo(22, -26); c.lineTo(22, 26); c.lineTo(-8, 8); c.lineTo(-26, 8); c.closePath(); c.fill();
            c.fillRect(-18, 8, 8, 18);
            break;
        case 'herz': M.herz(c, 0, 0, 24, '#fff', 0); break;
        case 'rueckwarn':
            c.beginPath(); c.moveTo(0, -24); c.lineTo(24, 20); c.lineTo(-24, 20); c.closePath(); c.stroke();
            c.fillRect(-3, -8, 6, 14); c.fillRect(-3, 10, 6, 5);
            break;
        }
        c.restore();
    }

    // ---------- tile preview ----------
    function kachel(c, w, h, t) {
        var hor = h * 0.36, fuss = h * 0.62;
        M.himmel(c, w, fuss, 0);
        M.wolke(c, (t * 15) % (w + 160) - 80, 40, 0.4, 0.9);
        M.sonne(c, w * 0.82, 44, 22, t);
        c.fillStyle = '#6cc551'; c.fillRect(0, hor, w, fuss - hor);
        // road with moving dashes
        var kurve = Math.sin(t * 0.7) * 30;
        c.fillStyle = '#5c6370';
        c.beginPath(); c.moveTo(w / 2 + kurve - 8, hor); c.lineTo(w / 2 + kurve + 8, hor); c.lineTo(w * 0.95, fuss); c.lineTo(w * 0.05, fuss); c.closePath(); c.fill();
        c.fillStyle = '#fff';
        for (var i = 0; i < 6; i++) {
            var q = ((t * 0.9 + i / 6) % 1), y0 = hor + (fuss - hor) * q * q, y1 = hor + (fuss - hor) * Math.min(1, (q + 0.07) * (q + 0.07));
            var x0 = w / 2 + kurve * (1 - q * q);
            c.beginPath(); c.moveTo(x0 - 1 - q * 4, y0); c.lineTo(x0 + 1 + q * 4, y0); c.lineTo(x0 + 1 + q * 5, y1); c.lineTo(x0 - 1 - q * 5, y1); c.fill();
        }
        // trees passing
        [0, 0.5].forEach(function (ph) {
            var q = ((t * 0.5 + ph) % 1), sk = 0.05 + q * q * 0.35;
            M.baum(c, w / 2 + kurve * (1 - q * q) - (30 + q * q * 200), hor + (fuss - hor) * q * q, sk, 0);
            M.baum(c, w / 2 + kurve * (1 - q * q) + (30 + q * q * 200), hor + (fuss - hor) * q * q, sk, 1);
        });
        // frame and dashboard
        c.fillStyle = '#8b1e1e';
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, fuss); c.lineTo(14, fuss); c.lineTo(46, 8); c.lineTo(46, 0); c.fill();
        c.beginPath(); c.moveTo(w, 0); c.lineTo(w, fuss); c.lineTo(w - 14, fuss); c.lineTo(w - 46, 8); c.lineTo(w - 46, 0); c.fill();
        c.fillRect(0, 0, w, 8);
        M.box(c, w / 2 - 50, 6, 100, 26, 8, '#343a40', 3);
        c.beginPath(); c.moveTo(-10, h + 10); c.lineTo(-10, fuss + 10); c.quadraticCurveTo(w / 2, fuss - 14, w + 10, fuss + 10); c.lineTo(w + 10, h + 10); c.closePath();
        c.fillStyle = '#b51f1f'; c.fill(); c.lineWidth = 5; c.strokeStyle = M.LINIE; c.stroke();
        // wheel turning back and forth
        var rx = w * 0.34, ry = h * 0.98, rr = h * 0.27, lenk = Math.sin(t * 1.3) * 0.7;
        c.save(); c.translate(rx, ry); c.rotate(lenk);
        [Math.PI * 0.5, Math.PI * 0.5 + TAU / 3, Math.PI * 0.5 - TAU / 3].forEach(function (a) { M.linie(c, 0, 0, Math.cos(a) * rr, Math.sin(a) * rr, '#343a40', 14); });
        c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.lineWidth = 22; c.strokeStyle = M.LINIE; c.stroke(); c.lineWidth = 14; c.strokeStyle = '#343a40'; c.stroke();
        c.beginPath(); c.arc(0, 0, rr, -Math.PI / 2 - 0.15, -Math.PI / 2 + 0.15); c.lineWidth = 14; c.strokeStyle = '#d62828'; c.stroke();
        c.restore();
        M.kreis(c, rx, ry, 24, '#d62828', 4);
        // siren button flashing, and a blue glow
        var an = Math.sin(t * 12.5) > 0;
        var by = M.knopf(c, w * 0.72, h * 0.8, 34, '#e63946', an);
        M.icon(c, 'sirene', w * 0.72, by, 21);
        c.beginPath(); c.arc(w * 0.72, h * 0.8 + 3, 42, 0, TAU); c.lineWidth = 5; c.strokeStyle = an ? '#1e6bff' : '#ffffff'; c.stroke();
        var gy = M.knopf(c, w * 0.9, h * 0.8, 26, '#9b5de5', false); M.icon(c, 'note', w * 0.9, gy, 16);
        if (an) {
            var g = c.createRadialGradient(w / 2, 0, 0, w / 2, 0, w * 0.6);
            g.addColorStop(0, 'rgba(30,107,255,.35)'); g.addColorStop(1, 'rgba(30,107,255,0)');
            c.fillStyle = g; c.fillRect(0, 0, w, fuss);
        }
    }

    // ---------- demos for screenshots ----------
    function demo(s, name) {
        var fz = { feuerwehr: 'feuerwehr', polizei: 'polizei', bagger: 'bagger', kranken: 'kranken', feuer: 'feuerwehr', erde: 'bagger', patient: 'kranken' }[name];
        if (fz) { setzeFahrzeug(s, fz, true); }
        s.autoGas = name !== 'stand' && name !== 'erde' && name !== 'patient';
        s.v = FZ[s.fz].vmax * 0.7;
        if (name === 'stand') { s.v = 0; }
        if (name === 'feuerwehr' || name === 'polizei' || name === 'kranken') { s.an.sirene = true; s.lenk = 0.4; }
        if (name === 'polizei') { s.autos = []; neuesAuto(s, 12, 0.5); neuesAuto(s, 22, -0.5); s.megafonBis = 99; }
        if (name === 'feuerwehr') { s.an.leiter = true; s.an.blinkR = true; s.druck.blinkR = 0; }
        if (name === 'nacht') { setzeWetter(s, 'nacht', true); s.an.licht = true; s.zone = 'dorf'; s.obj = []; s.naechstPfosten = s.naechstDeko = s.naechstLampe = s.strecke; s.zoneBis = s.strecke + 200; fuellen(s); s.autos = []; neuesAuto(s, 14, 0.5); neuesAuto(s, 30, -0.5); }
        if (name === 'regen') { setzeWetter(s, 'regen', true); for (var i = 0; i < 45; i++) { s.tropfen.push({ x: AF.zz(80, s.w - 80), y: AF.zz(40, FUSS - 30), r: AF.zz(6, 13), rutsch: 0 }); } s.an.wischer = true; s.wischPhase = 0.0001; }
        if (name === 'schnee') { setzeWetter(s, 'schnee', true); for (var j = 0; j < 40; j++) { s.tropfen.push({ x: AF.zz(80, s.w - 80), y: AF.zz(40, FUSS - 30), r: AF.zz(7, 13), schnee: true }); } }
        if (name === 'tunnel') { var o = neuesEreignis(s, 'tunnel', 2); s.strecke += 6; s.an.licht = true; o.gesagt = true; s.tunnel.b = s.strecke + 30; }
        if (name === 'enten') { s.autoGas = false; s.v = 0; var e = neuesEreignis(s, 'enten', 5.5); e.phase = 'laufen'; e.laut = 0; e.quer = 0.9; }
        if (name === 'reh') { s.autoGas = false; s.v = 0; var r = neuesEreignis(s, 'reh', 9); r.phase = 'laufen'; r.laut = 9; r.quer = -1.6; }
        if (name === 'ampel') { s.autoGas = false; s.v = 0; var a = neuesEreignis(s, 'ampel', 7.5); a.gesagt = true; }
        if (name === 'bahn') { s.autoGas = false; s.v = 0; var b = neuesEreignis(s, 'bahn', 9); b.phase = 'zug'; b.schranke = 1; b.zugX = 6; }
        if (name === 'bruecke') { neuesEreignis(s, 'bruecke', 1); s.obj = s.obj.filter(function (x) { return !(x.typ === 'pfosten' && x.P > s.bruecke.a); }); s.naechstPfosten = s.bruecke.a; fuellen(s); }
        if (name === 'tankstelle') { s.autoGas = false; s.v = 2; neuesEreignis(s, 'tankstelle', 7); }
        if (name === 'feuer') { s.autoGas = false; s.v = 0; var f = neuesEreignis(s, 'feuer', 7); f.gesagt = true; f.staerke = 0.9; s.spritzt = true; s.strahl = null; }
        if (name === 'erde') { s.v = 0; var g = neuesEreignis(s, 'erde', 3.1); g.gesagt = true; g.x = s.camX; s.hebelWert = [0.85, 0.2]; s.arm = [0.6, 0.2]; }
        if (name === 'patient') { s.an.sirene = true; gast(s, 'patient'); s.spiegelGast.bis = 999; s.monitorPuls = 0; }
    }
})();
