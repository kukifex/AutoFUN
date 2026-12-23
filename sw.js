/* AutoFUN - sw.js: offline. The app files are stored at installation; a new version replaces them.
   VERSION, STAND and the list are written by tools\Update-Dateilisten.ps1 - do not edit by hand. */
var VERSION = '1.3.0';
var STAND = 'ce4ffe09b0';
var KERN = 'autofun-' + VERSION + '-' + STAND;
var LISTE = [
    /* LISTE-ANFANG */
    './',
    'css/app.css',
    'img/app-120.png',
    'img/app-152.png',
    'img/app-167.png',
    'img/app-180.png',
    'img/app-192.png',
    'img/app-512.png',
    'img/app-maske-512.png',
    'js/fahrzeuge.js',
    'js/feierabend.js',
    'js/fx.js',
    'js/kern.js',
    'js/mal.js',
    'js/nutzung-app.js',
    'js/nutzung.js',
    'js/spiele/alarm.js',
    'js/spiele/baustelle.js',
    'js/spiele/cockpit.js',
    'js/spiele/stadt.js',
    'js/spiele/waschanlage.js',
    'js/start.js',
    'js/stimme.js',
    'js/ton.js',
    'kukifex.json',
    'manifest.webmanifest'
    /* LISTE-ENDE */
];

self.addEventListener('install', function (ev) {
    ev.waitUntil(caches.open(KERN).then(function (c) { return c.addAll(LISTE.map(function (u) { return new Request(u, { cache: 'reload' }); }));   // past the browser cache: never mix files of two versions
    }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (ev) {
    ev.waitUntil(caches.keys().then(function (namen) {
        return Promise.all(namen.map(function (n) {
            if (n !== KERN && n.indexOf('autofun-') === 0) { return caches.delete(n); }
        }));
    }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (ev) {
    var anfrage = ev.request;
    if (anfrage.method !== 'GET') { return; }
    var url = new URL(anfrage.url);
    if (url.origin !== self.location.origin) { return; }
    ev.respondWith(caches.match(anfrage, { ignoreSearch: true }).then(function (treffer) {
        if (treffer) { return treffer; }
        return fetch(anfrage).then(function (antwort) {
            if (antwort && antwort.status === 200 && antwort.type === 'basic') {
                var kopie = antwort.clone();
                caches.open(KERN).then(function (c) { c.put(anfrage, kopie); });
            }
            return antwort;
        });
    }));
});
