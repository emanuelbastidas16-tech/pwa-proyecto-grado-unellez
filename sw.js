const CACHE_NAME = 'pwa-pg-unellez-v25';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './css/tokens.css',
  './css/layout.css',
  './css/componentes.css',
  './css/defensa-presencial.css',
  './css/estudiante.css',
  './css/jefe-programa.css',
  './js/app.js',
  './js/supabase.js',
  './js/utils.js',
  './js/modulo-gobernanza.js',
  './js/modulo-estudiante.js',
  './js/modulo-docente.js',
  './js/modulo-docente-pg.js',
  './js/modulo-comision.js',
  './js/modulo-trabajo-grado.js',
  './js/generador-acta-defensa.js',
  './js/modulo-defensa.js',
  './vistas/acceso.html',
  './vistas/docente.html',
  './vistas/estudiante.html',
  './vistas/rol-superusuario.html',
  './vistas/rol-jefe-programa.html',
  './vistas/rol-jefe-subprograma.html',
  './vistas/rol-docente-proyecto-grado.html',
  './vistas/defensa-presencial-docente.html',
  './vistas/rol-comision-jurado.html',
  './vistas/rol-docente-trabajo-grado.html'
];

// 1. Fase de Instalación: guarda los archivos base en caché
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// 2. Fase de Activación: limpia cachés viejas si actualizamos la versión
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// 3. Interceptación de peticiones: Estrategia Network-First (Red primero, Caché de respaldo)
self.addEventListener('fetch', (event) => {
  // No cachear peticiones a la API de Supabase para tener siempre datos frescos
  if (event.request.url.includes('supabase.co')) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});