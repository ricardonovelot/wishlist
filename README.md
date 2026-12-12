# 🎁 Lista de deseos

Sitio: **https://ricardonovelot.github.io/wishlist/**

Una lista de regalos para cualquier ocasión. Tiene dos pestañas:

- **Lista de deseos**: artículos específicos, con precio, prioridad, enlaces, foto y comentario. Los invitados pueden **separar** un regalo para que nadie más lo compre.
- **Intereses**: categorías generales (por ejemplo, utensilios de madera u ollas de barro) con enlaces a tiendas.

Cada artículo o interés puede tener dos tipos de enlaces, siempre separados:

- **«Lo eligió …»**: los enlaces que tú das.
- **«Opciones investigadas con IA»**: de 2 a 4 opciones que Claude investiga, al estilo Wirecutter: *Mejor opción*, *Económica*, *Premium* o *También buena*. La tarjeta solo dice cuántas hay; el detalle las muestra. Cada una dice por qué se eligió, y el artículo dice cómo se eligió, con fuentes y fecha.

Para pedir picks, dile a Claude «investiga Japan Donabe», o marca **Pedir investigación a Claude** al agregar un artículo y luego dile «investiga lo pendiente». Claude lee y actualiza `perfil.md` en `wishlist-data`, con lo que aprende de tus gustos.

## Cómo funciona

Todo vive en GitHub. No hay servidor ni otros servicios.

| Qué | Dónde vive |
| --- | --- |
| Código del sitio | este repo (`ricardonovelot/wishlist`, público) |
| Artículos, intereses y ajustes | `list.json` en `ricardonovelot/wishlist-data` (privado) |
| Fotos subidas desde el sitio | `images/` en `wishlist-data` |
| Regalos separados | `reservations.json` en `wishlist-data`, codificado para no leerlo por accidente |
| Lo que Claude sabe de tus gustos | `perfil.md` en `wishlist-data` (no se ve en el sitio) |

El sitio lee y escribe en `wishlist-data` con una llave de GitHub guardada, ofuscada, en `js/keys.js`.

**Seguridad (baja, a propósito):** alguien que sepa leer el código de la página podría sacar la llave y cambiar o borrar los datos de `wishlist-data`, o subir archivos a ese repo. No puede tocar el código del sitio ni tus otros repos. Todo cambio queda en el historial de GitHub y se puede recuperar.

### Para ti (el dueño)

- Los visitantes entran como invitados y ven qué está separado. **Tú no:** en cada dispositivo tuyo, entra primero en **Administrar** con tu contraseña. Desde ahí ese dispositivo oculta los separados, aunque salgas del modo editor.
- **Cuidado:** si abres la lista en un dispositivo o navegador nuevo sin entrar a «Administrar», verás los separados.
- La primera vez, en **Administrar** creas tu contraseña. En modo editor:
  - **+** agrega un artículo o un interés.
  - **⠿** arrastra una tarjeta para cambiar la prioridad. También puedes escribir la prioridad en el formulario.
  - **✏️** edita, **✓** «ya lo tengo» (lo pasa a *Recibidos / archivados*), **🗑** elimina.
  - **Ajustes**: título, mensaje, tu nombre, moneda y cambiar la contraseña.
  - **Ver separados**: muestra qué te separaron. Pide escribir `VER`, para que sea a propósito.
- Los cambios se ven al instante para todos.

### Para los invitados

Abren el enlace y tocan **Lo regalo yo**. Pueden escribir su nombre y cuál de las opciones van a regalar (las dos son opcionales). Los demás invitados ven «Separado por …». Cualquiera puede quitar un separado, con confirmación.

## Configuración (una sola vez)

1. Crea la llave con este formulario ya lleno: [crear llave](https://github.com/settings/personal-access-tokens/new?name=wishlist-llave&description=Llave%20del%20sitio%20de%20la%20lista%20de%20deseos&target_name=ricardonovelot&expires_in=none&contents=write).
   - En **Repository access**, elige **Only select repositories** → `wishlist-data`.
   - Revisa que **Contents** diga **Read and write**.
   - Toca **Generate token** y copia la llave.
2. En la carpeta del sitio, corre `node scripts/setup-key.mjs` y pega la llave. El script la prueba, la guarda ofuscada y publica el sitio.
3. Abre el sitio → **Administrar** → crea tu contraseña. Hazlo pronto: la primera persona que entre a «Administrar» es quien la crea.

Si la llave expira o la borras, crea otra igual y repite el paso 2.

## Probar sin tocar nada real

```bash
python3 -m http.server 8765
```

Abre http://localhost:8765/?demo. El modo demo guarda todo en el navegador.
