// "Separado" marks from guests, stored in reservations.json of the data repo.
// Every change re-reads the file first, so two guests cannot take the same gift.
const MAX_TRIES = 4;

export function createReservations(store) {
  async function withRetry(change) {
    for (let i = 0; i < MAX_TRIES; i++) {
      const { map, sha } = await store.loadReservations();
      if (change(map) === false) return;
      try {
        await store.saveReservations(map, sha);
        return;
      } catch (e) {
        // 409/422: someone else saved in between. Read again and retry.
        if (![409, 422].includes(e.status) || i === MAX_TRIES - 1) throw e;
      }
    }
  }

  return {
    async list() {
      return (await store.loadReservations()).map;
    },
    reserve(id, by, opt = '') {
      return withRetry((map) => {
        if (map.has(id)) {
          const err = new Error('Ya estaba separado');
          err.code = 'taken';
          throw err;
        }
        map.set(id, { by, at: new Date().toISOString(), ...(opt ? { opt } : {}) });
      });
    },
    release(id) {
      return withRetry((map) => {
        if (!map.has(id)) return false;
        map.delete(id);
      });
    },
  };
}
