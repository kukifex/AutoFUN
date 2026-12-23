/* AutoFUN - zeit.js: fast-forward clock for the scripted tests (add &schnell=1 to the address; kern.js loads it before the
   test). Date.now, setTimeout and setInterval run on simulated time; every step draws one picture and moves the clock by
   1/30 s. The tests need no change, run several times faster than real time and no longer depend on how busy the machine is. */
(function () {
    'use strict';
    var AF = window.AF, DT = 1 / 30, jetzt = Date.now(), nr = 1e6, liste = [], kanal = new MessageChannel();
    var echtWeg = window.clearTimeout.bind(window), echtWegI = window.clearInterval.bind(window);
    AF.film = true;
    Date.now = function () { return Math.round(jetzt); };
    function neu(fn, ms, wieder) { var id = ++nr; liste.push({ id: id, t: jetzt + Math.max(0, +ms || 0), fn: fn, alle: wieder ? Math.max(10, +ms || 0) : 0 }); return id; }
    window.setTimeout = function (fn, ms) { var a = Array.prototype.slice.call(arguments, 2); return neu(a.length ? function () { fn.apply(null, a); } : fn, ms, false); };
    window.setInterval = function (fn, ms) { return neu(fn, ms, true); };
    window.clearTimeout = window.clearInterval = function (id) { if (id > 1e6) { liste = liste.filter(function (z) { return z.id !== id; }); } else { echtWeg(id); echtWegI(id); } };
    // one step of the simulated time; tests that drive the app in their own loop call it themselves (t-dauer.js)
    AF.testTakt = function (dt) {
        AF.testBild(dt); jetzt += dt * 1000;
        liste.filter(function (z) { return z.t <= jetzt; }).sort(function (a, b) { return a.t - b.t; }).forEach(function (z) {
            if (liste.indexOf(z) < 0) { return; }
            if (z.alle) { z.t += z.alle; } else { liste.splice(liste.indexOf(z), 1); }
            try { z.fn(); } catch (e) { AF.fehl(e, 'Zeitgeber'); }
        });
    };
    kanal.port1.onmessage = function () { AF.testTakt(DT); kanal.port2.postMessage(0); };
    if (AF.param('testname') !== 'dauer') { kanal.port2.postMessage(0); }
})();
