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

// Enlace para crear la llave con el formulario de GitHub ya lleno.
export const TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?name=wishlist-llave&description=Llave%20del%20sitio%20de%20la%20lista%20de%20deseos&target_name=ricardonovelot&expires_in=none&contents=write';
