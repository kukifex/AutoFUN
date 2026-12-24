/* AutoFUN - kern.js: namespace, helpers, the one canvas, the frame loop, scenes, touch, transitions, errors.
   Loaded first. Every game is a scene registered with AF.spiel(id, def); see README "Scene contract". */
(function () {
    'use strict';
    var AF = window.AF = {
        VERSION: '1.5.3',
        H: 1000,                // world height in units; world width = H * aspect ratio (s.w)
        fehler: [],
        spiele: {},             // id -> scene definition
        jetzt: null             // running scene state
    };

    // ---- URL switches (?spiel=alarm&demo=katze ...) ----
    var suche = {};
    (location.search || '').replace(/^\?/, '').split('&').forEach(function (teil) {
        if (!teil) { return; }
        var p = teil.split('=');
        suche[decodeURIComponent(p[0])] = p.length > 1 ? decodeURIComponent(p.slice(1).join('=')) : '1';
    });
    AF.param = function (name, sonst) { return Object.prototype.hasOwnProperty.call(suche, name) ? suche[name] : sonst; };
    AF.entwickler = location.protocol === 'file:' || AF.param('zeig') === '1';

    // ---- maths ----
    AF.klemm = function (x, a, b) { return x < a ? a : (x > b ? b : x); };
    AF.misch = function (a, b, t) { return a + (b - a) * t; };
    AF.zz = function (a, b) { return a + Math.random() * (b - a); };                  // random number a..b
    AF.ganz = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };  // random integer a..b
    AF.wahl = function (liste) { return liste[Math.floor(Math.random() * liste.length)]; };
    AF.mische = function (liste) {
        var a = liste.slice(), i, j, t;
        for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    };
    AF.abst = function (x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); };
    // easing 0..1 -> 0..1
    AF.ease = {
        rein: function (t) { return t * t; },
        raus: function (t) { return 1 - (1 - t) * (1 - t); },
        sanft: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
        feder: function (t) {     // overshoots and settles: for things that pop in
            if (t <= 0) { return 0; } if (t >= 1) { return 1; }
            return 1 + Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3);
        },
        huepf: function (t) {     // bounce at the end: for things that land
            var n = 7.5625, d = 2.75;
            if (t < 1 / d) { return n * t * t; }
            if (t < 2 / d) { t -= 1.5 / d; return n * t * t + 0.75; }
            if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + 0.9375; }
            t -= 2.625 / d; return n * t * t + 0.984375;
        }
    };
    // a value that moves smoothly towards a target: x = AF.hin(x, ziel, dt, 8)
    AF.hin = function (x, ziel, dt, tempo) { return x + (ziel - x) * (1 - Math.exp(-tempo * dt)); };

    // ---- small store ----
    AF.lies = function (name, sonst) {
        try { var t = localStorage.getItem('af-' + name); return t == null ? sonst : JSON.parse(t); } catch (e) { return sonst; }
    };
    AF.merk = function (name, wert) {
        try { localStorage.setItem('af-' + name, JSON.stringify(wert)); } catch (e) { /* private mode: ignore */ }
    };
    AF.einst = AF.lies('einst', { ton: true, stimme: true, qualitaet: 'auto', feierabend: 0 });

    // ---- events ----
    var horcher = {};
    AF.an = function (name, fn) { (horcher[name] = horcher[name] || []).push(fn); };
    AF.melde = function (name, daten) { (horcher[name] || []).forEach(function (fn) { try { fn(daten); } catch (e) { AF.fehl(e); } }); };

    // ---- errors: collected; shown on screen only for developers (opened as a file, or ?zeig=1) ----
    var fehlerBox = null;
    AF.fehl = function (e, wo) {
        var text = (wo ? wo + ': ' : '') + (e && e.message ? e.message : String(e));
        if (e && e.stack && AF.entwickler) { text += ' | ' + String(e.stack).split('\n').slice(0, 3).join(' / '); }
        if (AF.fehler.length < 60) { AF.fehler.push(text); }
        if (AF.entwickler && document.body) {
            if (!fehlerBox) {
                fehlerBox = document.createElement('div');
                fehlerBox.style.cssText = 'position:fixed;left:8px;bottom:8px;right:8px;max-height:40%;overflow:auto;z-index:99;background:rgba(160,0,0,.88);color:#fff;font:12px/1.35 monospace;padding:6px 8px;border-radius:6px;white-space:pre-wrap';
                document.body.appendChild(fehlerBox);
            }
            fehlerBox.textContent = AF.fehler.join('\n');
        }
    };
    window.addEventListener('error', function (ev) { AF.fehl(ev.error || ev.message, 'Skript'); });
    window.addEventListener('unhandledrejection', function (ev) { AF.fehl(ev.reason, 'Promise'); });

    // ---- report for tools\Test-Seite.ps1 (?bericht=1) ----
    AF.bericht = function (daten) {
        if (AF.param('bericht') !== '1') { return; }
        if (daten.fertig && AF.stimme && AF.stimme.ohneClip.length) {        // a sentence the device voice would have to speak
            daten.ok = false; daten.fehler = (daten.fehler || []).concat('Ohne Stimm-Clip (tools/stimme/Build-Stimme.ps1): ' + AF.stimme.ohneClip.join(' | '));
        }
        try {
            var x = new XMLHttpRequest();
            x.open('POST', '/_bericht', true);
            x.setRequestHeader('Content-Type', 'application/json');
            x.send(JSON.stringify(daten));
        } catch (e) { /* not served by Test-Seite.ps1 */ }
    };

    // ---- scenes ----
    // AF.spiel('alarm', { start(s), schritt(s, dt), male(s, c), runter(s, p), zieh(s, p), hoch(s, p), tipp(s, p), ende(s),
    //                     demo(s, name), kachel: { platz: 1..6, male(c, w, h, t) } })
    AF.spiel = function (id, def) { def.id = id; AF.spiele[id] = def; };

    var cv = null, c = null, skala = 1, dpr = 1, breite = 0, hoehe = 0;
    var wechsel = null;          // { phase: 'zu'|'auf', t, x, y, ziel, opts }
    var overlays = [];           // things the kernel draws above the scene (AF.ueber)

    AF.welt = function () { return { w: breite / skala, h: AF.H }; };

    function neuerZustand(id, opts) {
        var w = AF.welt();
        return { id: id, def: AF.spiele[id], w: w.w, h: AF.H, t: 0, opts: opts || {}, zeiger: {}, aus: false };
    }

    function starte(id, opts) {
        var alt = AF.jetzt;
        if (alt) {
            try { if (alt.def.ende) { alt.def.ende(alt); } } catch (e) { AF.fehl(e, alt.id + '.ende'); }
            alt.aus = true;
        }
        if (AF.ton) { AF.ton.allesStop(); }
        if (AF.stimme) { AF.stimme.stop(); }
        overlays = [];
        var s = neuerZustand(id, opts);
        AF.jetzt = s;
        document.body.setAttribute('data-szene', id);
        // announce first: listeners (usage statistics) book the scene, then the game may book a finer thing in start()
        AF.melde('szene', id);
        try { if (s.def.start) { s.def.start(s); } } catch (e) { AF.fehl(e, id + '.start'); }
        if (opts && opts.demo && s.def.demo) {
            try { s.def.demo(s, opts.demo); } catch (e2) { AF.fehl(e2, id + '.demo'); }
        }
    }

    // go to another scene with a circle wipe that closes on (x, y) and opens again
    AF.geh = function (id, opts) {
        if (!AF.spiele[id]) { AF.fehl('Unbekannte Szene ' + id); return; }
        if (wechsel) { return; }
        if (AF.feierabend) { id = AF.feierabend.statt(id); }      // the parents' time limit
        opts = opts || {};
        var w = AF.welt();
        wechsel = { phase: 'zu', t: 0, x: opts.x != null ? opts.x : w.w / 2, y: opts.y != null ? opts.y : w.h / 2, ziel: id, opts: opts };
        if (AF.ton) { AF.ton.spiel('whoosh'); }
    };
    AF.heim = function () { AF.geh('start', { x: 60, y: 60 }); };

    // overlay drawn by the kernel above the scene, in world units: AF.ueber({ dauer, male(c, t, s), fertig() })
    AF.ueber = function (o) { o.t = 0; overlays.push(o); return o; };

    // ---- canvas and size ----
    function qualitaetDpr() {
        var roh = window.devicePixelRatio || 1;
        var p = parseFloat(AF.param('dpr', ''));
        if (p > 0) { return p; }
        if (AF.einst.qualitaet === 'hoch') { return Math.min(roh, 2); }
        if (AF.einst.qualitaet === 'spar') { return Math.min(roh, 1); }
        return Math.min(roh, AF.lies('autodpr', 2));
    }
    function passe() {
        var bw = window.innerWidth, bh = window.innerHeight;
        dpr = qualitaetDpr();
        breite = bw; hoehe = bh;
        cv.style.width = bw + 'px'; cv.style.height = bh + 'px';
        cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr);
        skala = bh / AF.H;
        if (AF.jetzt) {
            AF.jetzt.w = bw / skala;
            if (AF.jetzt.def.groesse) { try { AF.jetzt.def.groesse(AF.jetzt); } catch (e) { AF.fehl(e, AF.jetzt.id + '.groesse'); } }
        }
        var hoch = bh > bw * 1.05;
        document.body.classList.toggle('hochkant', hoch);
    }

    // ---- touch: pointer events -> world units ----
    function weltPunkt(ev) {
        var r = cv.getBoundingClientRect();
        return { x: (ev.clientX - r.left) / skala, y: (ev.clientY - r.top) / skala, id: ev.pointerId };
    }
    function ruf(name, s, p) {
        var fn = s.def[name];
        if (!fn) { return; }
        try { fn(s, p); } catch (e) { AF.fehl(e, s.id + '.' + name); }
    }
    function anTouch() {
        cv.addEventListener('pointerdown', function (ev) {
            ev.preventDefault();
            var s = AF.jetzt; if (!s || wechsel) { return; }
            try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
            var p = weltPunkt(ev);
            s.zeiger[p.id] = { x: p.x, y: p.y, x0: p.x, y0: p.y, t0: s.t, weg: 0 };
            ruf('runter', s, p);
        });
        cv.addEventListener('pointermove', function (ev) {
            var s = AF.jetzt; if (!s) { return; }
            var z = s.zeiger[ev.pointerId]; if (!z) { return; }
            var p = weltPunkt(ev);
            z.weg += AF.abst(z.x, z.y, p.x, p.y);
            p.dx = p.x - z.x; p.dy = p.y - z.y; p.x0 = z.x0; p.y0 = z.y0;
            z.x = p.x; z.y = p.y;
            ruf('zieh', s, p);
        });
        function los(ev) {
            var s = AF.jetzt; if (!s) { return; }
            var z = s.zeiger[ev.pointerId]; if (!z) { return; }
            var p = weltPunkt(ev);
            p.x0 = z.x0; p.y0 = z.y0;
            delete s.zeiger[ev.pointerId];
            ruf('hoch', s, p);
            if (ev.type === 'pointerup' && z.weg < 40 && s.t - z.t0 < 0.6) { ruf('tipp', s, p); }
        }
        cv.addEventListener('pointerup', los);
        cv.addEventListener('pointercancel', los);
        // no double-tap zoom, no context menu, no scrolling
        document.addEventListener('touchmove', function (ev) { ev.preventDefault(); }, { passive: false });
        document.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
        document.addEventListener('gesturestart', function (ev) { ev.preventDefault(); });
    }

    // ---- frame loop ----
    var letzte = 0, messung = [], messAb = 0;
    function rahmen(zeit) {
        requestAnimationFrame(rahmen);
        var dt = letzte ? (zeit - letzte) / 1000 : 0.016;
        letzte = zeit;
        if (dt > 0.05) { dt = 0.05; }
        if (dt <= 0) { dt = 0.001; }
        if (AF.film) { return; }      // tests\t-film.js and t-last.js advance the app themselves (AF.testBild)
        autoQualitaet(dt);
        bild(dt);
    }
    // one picture: step the scene by dt seconds and draw it with everything above it
    function bild(dt) {
        var s = AF.jetzt;
        if (!s) { return; }
        s.t += dt;
        try { if (s.def.schritt) { s.def.schritt(s, dt); } } catch (e) { AF.fehl(e, s.id + '.schritt'); }

        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, cv.width, cv.height);
        c.setTransform(skala * dpr, 0, 0, skala * dpr, 0, 0);
        c.lineJoin = 'round'; c.lineCap = 'round';
        c.save();
        try { if (s.def.male) { s.def.male(s, c); } } catch (e2) { AF.fehl(e2, s.id + '.male'); }
        c.restore();

        // overlays (celebrations ...)
        var i;
        for (i = 0; i < overlays.length; i++) {
            var o = overlays[i];
            o.t += dt;
            c.save();
            try { o.male(c, o.t, s); } catch (e3) { AF.fehl(e3, 'overlay'); o.dauer = 0; }
            c.restore();
            if (o.t >= o.dauer) {
                overlays.splice(i, 1); i--;
                if (o.fertig) { try { o.fertig(); } catch (e4) { AF.fehl(e4, 'overlay.fertig'); } }
            }
        }
        if (wechsel) { maleWechsel(dt); }
    }

    function maleWechsel(dt) {
        var w = AF.welt();
        var dauer = wechsel.phase === 'zu' ? 0.32 : 0.38;
        wechsel.t += dt;
        var k = AF.klemm(wechsel.t / dauer, 0, 1);
        var rmax = Math.sqrt(w.w * w.w + w.h * w.h) + 50;
        var r = wechsel.phase === 'zu' ? rmax * (1 - AF.ease.rein(k)) : rmax * AF.ease.raus(k);
        var x = wechsel.phase === 'zu' ? wechsel.x : w.w / 2, y = wechsel.phase === 'zu' ? wechsel.y : w.h / 2;
        c.save();
        c.beginPath();
        c.rect(-10, -10, w.w + 20, w.h + 20);
        c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2, true);
        c.fillStyle = '#1e1b4b';
        c.fill('evenodd');
        c.restore();
        if (k >= 1) {
            if (wechsel.phase === 'zu') {
                var ziel = wechsel.ziel, opts = wechsel.opts;
                wechsel.phase = 'auf'; wechsel.t = 0;
                starte(ziel, opts);
            } else { wechsel = null; }
        }
    }

    // lower the resolution once when the device cannot keep up (old iPad, big screen)
    function autoQualitaet(dt) {
        if (AF.einst.qualitaet !== 'auto' || AF.param('dpr')) { return; }
        if (!AF.jetzt || AF.jetzt.t < 1.5 || messAb < 0) { return; }
        messung.push(dt);
        if (messung.length < 90) { return; }
        var sortiert = messung.slice().sort(function (a, b) { return a - b; });
        var median = sortiert[Math.floor(sortiert.length / 2)];
        messung = [];
        if (median > 0.024 && dpr > 1.01) {
            var neu = Math.max(1, Math.round(dpr * 0.75 * 100) / 100);
            AF.merk('autodpr', neu);
            passe();
        } else { messAb = -1; }    // fine: stop measuring for this visit
    }
    AF.an('szene', function () { messung = []; if (messAb < 0) { messAb = 0; } });

    // ---- start ----
    AF.los = function () {
        cv = document.getElementById('feld');
        c = cv.getContext('2d', { alpha: false });
        AF.c = c;
        passe();
        window.addEventListener('resize', passe);
        window.addEventListener('orientationchange', function () { setTimeout(passe, 250); });
        anTouch();
        var heimKnopf = document.getElementById('heim');
        // Home only for a deliberate tap: finger down AND up on the button, no other finger on the picture (a small hand
        // resting on the corner of the tablet must not throw the child out of the game), not in the first moment of a game.
        var heimAb = 0;
        heimKnopf.addEventListener('pointerdown', function (ev) {
            ev.preventDefault(); ev.stopPropagation();
            heimAb = AF.jetzt && Object.keys(AF.jetzt.zeiger).length === 0 && AF.jetzt.t > 0.8 ? Date.now() : 0;
            try { heimKnopf.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        });
        heimKnopf.addEventListener('pointerup', function (ev) {
            ev.preventDefault(); ev.stopPropagation();
            if (heimAb && Date.now() - heimAb < 1500 && ev.width < 90) { AF.heim(); }
            heimAb = 0;
        });
        heimKnopf.addEventListener('pointerleave', function () { heimAb = 0; });
        AF.melde('bereit');
        var erstes = AF.param('spiel', 'start');
        if (!AF.spiele[erstes]) { erstes = 'start'; }
        if (AF.feierabend) { erstes = AF.feierabend.statt(erstes); }
        starte(erstes, { demo: AF.param('demo', '') });
        requestAnimationFrame(rahmen);
        if (AF.param('test') === '1') {
            [AF.param('schnell') === '1' ? 'tests/zeit.js' : '', 'tests/t-' + AF.param('testname', 'app') + '.js'].forEach(function (u) {
                if (!u) { return; }
                var sk = document.createElement('script');
                sk.src = u; sk.async = false;          // in this order
                document.body.appendChild(sk);
            });
        }
        // offline store and always the newest version (js/frisch.js); the sign is on the start screen
        if (window.FRISCH && AF.param('test') !== '1') {
            FRISCH.start({ version: AF.VERSION, aktiv: location.protocol === 'https:' || AF.param('sw') === '1',
                ruhig: function () { return AF.jetzt && AF.jetzt.id === 'start' && document.getElementById('eltern').hidden; } });
        }
    };
    // for tests: simulate pointer events in world units
    AF.testZeiger = function (art, x, y, id) {
        var r = cv.getBoundingClientRect();
        cv.dispatchEvent(new PointerEvent(art, { bubbles: true, cancelable: true, isPrimary: (id || 1) === 1, pointerId: id || 1, pointerType: 'touch',
            clientX: r.left + x * skala, clientY: r.top + y * skala }));
    };
    AF.testBild = function (dt) { bild(dt); };
    AF.testSzene = function (id, demo) { wechsel = null; starte(id, { demo: demo }); };
    AF.leinwand = function () { return cv; };
})();
