// Repositorio privado donde viven la lista, las fotos y los regalos separados.
// El sitio lee y escribe ahí con la llave de js/keys.js.
export const DATA = {
  owner: 'ricardonovelot',
  repo: 'wishlist-data',
  branch: 'main',
  listPath: 'list.json',
  reservationsPath: 'reservations.json',
  questionsPath: 'preguntas.json', // Claude's questions for the owner; only editor mode reads it
};

// Modo demo (solo en localhost con ?demo): todo se guarda en este navegador, sin GitHub.
export const DEMO =
  ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('demo');

// Enlace para crear la llave con el formulario de GitHub ya lleno.
export const TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?name=wishlist-llave&description=Llave%20del%20sitio%20de%20la%20lista%20de%20deseos&target_name=ricardonovelot&expires_in=none&contents=write';
