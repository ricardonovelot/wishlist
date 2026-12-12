# 🎁 Lista de deseos

Sitio: **https://ricardonovelot.github.io/wishlist/**

Una lista de regalos para cualquier ocasión. Tiene dos pestañas:

- **Lista de deseos**: artículos específicos, con precio, prioridad, enlaces, foto y comentario. Los invitados pueden **separar** un regalo para que nadie más lo compre.
- **Intereses**: categorías generales (por ejemplo, utensilios de madera u ollas de barro) con enlaces a tiendas.

## Cómo funciona

| Qué | Dónde vive | Quién lo cambia |
| --- | --- | --- |
| Artículos, intereses y ajustes | `data/list.json` en este repositorio | Tú (modo editor) o Claude (con un commit) |
| Fotos subidas desde el sitio | carpeta `images/` | El modo editor |
| Regalos separados | Cloud Firestore (Firebase, plan gratis) | Los invitados |

Los regalos separados **no** están en el repositorio. Así no los ves por accidente.

### Para ti (el dueño)

- Cada dispositivo pregunta una vez: «Voy a regalar algo» o «Soy el dueño». Elige **Soy el dueño** en tus dispositivos. Así los regalos separados quedan ocultos.
- Para editar, entra en **Administrar** (abajo de la página) con tu token de GitHub. En modo editor:
  - **+** agrega un artículo o un interés.
  - **⠿** arrastra una tarjeta para cambiar la prioridad. También puedes escribir la prioridad en el formulario.
  - **✏️** edita, **✓** «ya lo tengo» (lo pasa a *Recibidos / archivados*), **🗑** elimina.
  - **Ajustes**: título, mensaje, tu nombre, moneda y Firebase.
  - **Ver separados**: muestra qué te separaron. Pide escribir `VER`, para que sea a propósito. Sirve para corregir un separado que ya no aplica.
- Cada cambio es un commit. El sitio público se actualiza en ~1 minuto. El historial completo está en GitHub.

### Para los invitados

Abren el enlace, eligen «Voy a regalar algo» y tocan **Lo regalo yo**. Pueden escribir su nombre (opcional). Los demás invitados ven «Separado por …». Cualquiera puede quitar un separado, con confirmación.

## Configuración (una sola vez)

### 1. Firebase, para separar regalos (~5 min)

1. Abre https://console.firebase.google.com y crea un proyecto (por ejemplo `wishlist-regalos`). Google Analytics no hace falta.
2. En el menú: **Compilación → Firestore Database → Crear base de datos**. Edición *Standard*, cualquier ubicación, **modo de producción**.
3. En la pestaña **Reglas**, borra todo, pega el contenido de [`firestore.rules`](firestore.rules) y toca **Publicar**.
4. Copia el **ID del proyecto** (⚙️ → Configuración del proyecto → General).
5. En el sitio: **Administrar → Ajustes → Firebase → Project ID**. Toca **Probar conexión** y después **Guardar**.

### 2. Token de GitHub, para el modo editor

1. Abre https://github.com/settings/personal-access-tokens/new
2. Nombre: `wishlist`. Expiration: la más larga que te deje.
3. Repository access: **Only select repositories** → `wishlist`.
4. Permissions → Repository permissions → **Contents: Read and write**.
5. Genera el token y pégalo en **Administrar**. Se guarda solo en ese dispositivo.

Cuando el token expire, crea otro igual y vuelve a entrar.

## Probar sin tocar nada real

```bash
python3 -m http.server 8765
```

Abre http://localhost:8765/?demo. El modo demo guarda todo en el navegador y acepta cualquier texto como token.
