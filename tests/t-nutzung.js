/* AutoFUN - t-nutzung.js: books a few game results through AF.nutzung and opens the parents' statistics view, so the
   view can be looked at with tools\Shot.ps1 -Seite 'index.html?test=1&testname=nutzung' -WarteMs 6000.
   Writes into this browser profile's localStorage only (Shot.ps1 uses a throw-away profile). Not part of the offline list. */
(function () {
    'use strict';
    var AF = window.AF;
    if (!window.NUTZUNG || !AF.nutzung) { AF.fehl('nutzung.js oder nutzung-app.js fehlt'); return; }
    AF.nutzung.ereignis('einsatz', 'katze', 'geschafft');
    AF.nutzung.ereignis('einsatz', 'haus', 'geschafft');
    AF.nutzung.ereignis('fahrzeug', 'lkw', 'gewählt', 'Lastwagen');
    AF.nutzung.ereignis('fahrzeug', 'lkw', 'Aufgabe geschafft', 'Lastwagen');
    AF.nutzung.ereignis('waesche', 'polizei', 'fertig gewaschen');
    AF.nutzung.ereignis('ding', 'kran', 'Haus fertig gebaut');
    AF.nutzung.ereignis('ding', 'eiswagen', 'angetippt');
    AF.nutzung.ereignis('bau', 'schatz-truhe', 'ausgegraben');
    AF.nutzung.ereignis('bau', 'kipper', 'voll beladen');
    NUTZUNG.ansicht(true);          // at once: headless Edge takes its picture at the load event
    AF.bericht({ fertig: true, ok: AF.fehler.length === 0, fehler: AF.fehler });
})();
