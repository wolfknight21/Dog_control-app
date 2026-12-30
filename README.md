# Control de mascotas

App para llevar las vacunas, tratamientos, baños, comidas y agua de tu mascota (perro, gato, ave, conejo y más): perfil con foto, carné imprimible, rutinas y recordatorios con aviso.

[![Descargar APK](https://img.shields.io/github/v/release/wolfknight21/Dog_control-app?label=Descargar%20APK&logo=android&color=db2777)](https://github.com/wolfknight21/Dog_control-app/releases/latest/download/control-mascotas.apk)
[![Abrir en el navegador](https://img.shields.io/badge/Abrir-en%20el%20navegador-2563eb?logo=googlechrome&logoColor=white)](https://wolfknight21.github.io/Dog_control-app/)

## Qué hace

- **Perfil** de cada mascota (perro, gato, ave, conejo, hurón, roedor, reptil, pez, caballo u otro que escribas) con foto opcional y vacunas sugeridas según el animal, y tu nombre y correo visibles al entrar (saludo en Inicio y menú lateral en computadora).
- **Vacunas y desparasitación** con la siguiente fecha calculada; los tratamientos se editan o borran tocándolos (la lista muestra los 10 más recientes, el resto queda en el carné).
- **Peso** con curva y aviso si cambia 10 % o más en 60 días.
- **Rutinas** de comida, agua y baño con botón Hecho; se abren para editarlas o borrarlas.
- **Comida por acabarse:** con el peso del saco y la fecha en que lo abriste, calcula cuántos días quedan y avisa 3 días y 1 día antes.
- **Diario de salud** con fecha y foto opcional, para mostrarlo a la veterinaria; se corrige o borra tocando la nota.
- **Recordatorios** con día y hora exactos (máximo 10 pendientes por persona).
- **Carné** imprimible o en PDF con vacunas, tratamientos, pesos y diario.
- **Cuidar en familia:** invita a otras personas con un código de un solo uso.
- **Diseño adaptable:** una columna en teléfono, dos en tablet y menú lateral en computadora.
- **Panel del día:** saludo, tarjetas de resumen de colores y la línea de tiempo de lo que toca hoy. Pantalla de bienvenida y foto grande de la mascota en teléfono. Cada tarjeta y cada evento de Hoy te lleva a su sección en el perfil de la mascota. Debajo están las Anotaciones (citas y recordatorios por hacer o hechos, tratamientos en curso, vacunas y diario) y el Informe de tus mascotas con nombre, estado y próxima cita. Las Anotaciones muestran 5 como máximo: lo hecho o terminado se quita a los 7 días y las vacunas y notas del diario a los 30.
- **Tema guardado en tu cuenta:** el claro, oscuro o el del equipo se mantiene al cambiar de navegador o de teléfono.

## Descargar y usar

| | Dónde | Notas |
|---|---|---|
| **Android (APK)** | [control-mascotas.apk](https://github.com/wolfknight21/Dog_control-app/releases/latest/download/control-mascotas.apk) | Siempre es la versión más reciente. Todas las versiones están en [Releases](https://github.com/wolfknight21/Dog_control-app/releases), y qué cambió en cada una en [CHANGELOG.md](CHANGELOG.md). |
| **Web** | [wolfknight21.github.io/Dog_control-app](https://wolfknight21.github.io/Dog_control-app/) | Funciona en computadora y teléfono sin instalar nada. |

**Instalar el APK en Android**

1. Abre el enlace del APK desde el teléfono y espera a que se descargue.
2. Toca el archivo descargado. Si Android lo pide, permite *instalar apps desconocidas* para tu navegador.
3. Pulsa **Instalar**. Si ya tenías una versión anterior y quieres el sonido de avisos nuevo, desinstálala primero.
4. Entra con tu cuenta y activa los avisos en **Ajustes > Avisos**.

> El APK se genera solo con GitHub Actions cada vez que se sube un cambio a `main` (workflow [APK Android](.github/workflows/android.yml)). Es una compilación de prueba (debug), pensada para instalar directamente, no para la Play Store.

## Para desarrollo

### Arrancar en tu compu

```bash
npm install
cp .env.example .env.local   # ya trae la URL y la clave pública de Supabase
npm run dev
```

## Base de datos

1. Entra a tu proyecto en Supabase, abre **SQL Editor**.
2. Pega y corre, en orden, los archivos de `supabase/migrations/`: `0001_inicial.sql`, `0002_fotos.sql` (bucket de fotos), `0004_recordatorios.sql` (recordatorios con día y hora), `0005_rutinas_y_limite.sql` (zona horaria de rutinas y máximo 10 recordatorios pendientes), `0006_comida_y_diario.sql` (saco de comida y diario de salud), `0007_familia.sql` (cuidar en familia, y arreglos de condiciones de carrera). El `0003_avisos.sql` es solo para avisos en la web.
3. En **Authentication > URL Configuration**, agrega `http://localhost:5173` en las URLs de redirección para que funcione el correo de confirmación.

Cada tabla tiene reglas RLS: cada persona solo ve y edita lo suyo.

## Stack

- Vite + React
- Supabase (auth y base de datos) con `@supabase/supabase-js`
- `vite-plugin-pwa` para que se pueda instalar desde el navegador
- Estilos propios con los tokens de `DESIGN.md` (naranja, morado y vino; Bowlby One y DM Sans), en `src/styles/tokens.css`

## Correo de confirmación

En Supabase > Authentication > Emails > **Confirm signup**: asunto `¡Creaste tu cuenta exitosamente!` y en el cuerpo pega `supabase/templates/confirmar-registro.html`.

## Web publicada

Cada push a `main` publica la web en GitHub Pages: https://wolfknight21.github.io/Dog_control-app/
En Supabase > Authentication > URL Configuration pon esa dirección como **Site URL** y agrégala en **Redirect URLs**.

## Avisos push

Los avisos los manda la función `supabase/functions/enviar-avisos`, que corre cada 5 minutos con `pg_cron`.

1. **Claves VAPID.** En tu terminal: `npx web-push generate-vapid-keys`. Te da una clave pública y una privada.
2. **App.** Pon la pública en `.env.local` como `VITE_VAPID_PUBLIC_KEY=...` y reinicia `npm run dev`.
3. **Función.** En Supabase > Edge Functions > *Deploy a new function* > *Via Editor*, ponle de nombre `enviar-avisos`, pega `supabase/functions/enviar-avisos/index.ts` y despliégala. En los ajustes de la función, apaga **Verify JWT**.
   (Con la CLI: `npx supabase functions deploy enviar-avisos --project-ref rrvsfichuybdbcvqxlwr`.)
4. **Secretos de la función.** En Edge Functions > Secrets agrega:
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (por ejemplo `mailto:tu@correo.com`) y `CRON_SECRET` (una frase larga que inventes).
5. **SQL.** Abre `supabase/migrations/0003_avisos.sql`, cambia `CAMBIA_ESTE_SECRETO` por tu mismo `CRON_SECRET` y córrelo en el SQL Editor.
6. **En la app.** Ajustes > Avisos > Activar, y luego Probar.

Cuándo avisa: vacunas y tratamientos 3 días antes y el mismo día desde las 10:00 hora local; comidas y agua a cada hora de la rutina; el baño el día que toca a las 10:00 y otra vez cada día hasta que lo marques como hecho.

## Carné

En Cuidados > Ver el carné. El botón *Imprimir o guardar PDF* abre la impresión del navegador; elige "Guardar como PDF".

## Android (APK)

Cada push a `main` compila el APK en GitHub Actions y lo publica en Releases.
Enlace directo a la última versión:
https://github.com/wolfknight21/dog_control-app/releases/latest/download/control-mascotas.apk

En el APK los avisos se programan en el propio teléfono (no hace falta la función de Supabase).

Para compilarlo en tu compu necesitas Android Studio:

```bash
npm run build
npx cap sync android
npx cap open android   # y dale Run en Android Studio
```

## Cuidar en familia

El dueño invita desde "Quién cuida a…" en el perfil de la mascota: se crea un código de un solo uso que vence en 48 horas. Quien lo recibe abre el enlace o escribe el código en Inicio > "Tengo un código de invitación".

- **Dueño:** todo, incluso editar el perfil, invitar y quitar gente.
- **Cuidador:** ve todo, anota, marca Hecho y Listo, y corrige o borra lo que él mismo anotó.

Condiciones de carrera resueltas en `0007_familia.sql`:

- "Hecho" doble: `marcar_hecho()` bloquea la rutina y, si alguien la marcó en los últimos 30 minutos, no la repite.
- Perfil editado a la vez: se mandan solo los campos cambiados y se compara `updated_at`; si otra persona guardó antes, se avisa en vez de pisar.
- Número de dosis: lo calcula un trigger con candado por mascota y vacuna.
- Invitación usada por dos personas a la vez: el `UPDATE ... WHERE used_by IS NULL` deja entrar solo a una.

## Historial de cambios

<!-- historial:inicio -->
Cada versión del APK y qué cambió en la app (lo más nuevo arriba). El detalle de cada una está en [CHANGELOG.md](CHANGELOG.md) y en [Releases](https://github.com/wolfknight21/Dog_control-app/releases).

- **[apk-30](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-30)** · 30/12/2026: Cuidados ordenado: tarjeta de perfil, mosaicos y dos columnas sin huecos
- **[apk-29](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-29)** · 21/12/2026: Hecho queda en la toma que se toca;  sin efecto ni resaltado al tocar en Android
- **[apk-28](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-28)** · 20/12/2026: Tema claro por defecto para quien no ha elegido uno
- **[apk-27](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-27)** · 19/12/2026: Hecho por toma aunque haya otro reciente;  Anotaciones caducan;  sin resaltado azul al tocar
- **[apk-26](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-26)** · 19/12/2026: Hoy: cada Hecho cuenta para la hora que ya llegó, no para la primera del día
- **[apk-25](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-25)** · 18/12/2026: Rutina: cada pestaña con su propio nombre;  Anotaciones sin peso, con citas y tratamientos
- **[apk-24](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-24)** · 18/12/2026: Anotaciones e informe de mascotas en el panel;  el tema se guarda en la cuenta
- **[apk-23](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-23)** · 18/12/2026: Las tarjetas y eventos del panel llevan a su sección del perfil
- **[apk-22](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-22)** · 18/12/2026: Nuevo diseño: panel del día, bienvenida y paleta naranja, morado y vino
- **[apk-21](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-21)** · 18/12/2026: Otras especies: elegir qué animal es al crear el perfil
- **[apk-20](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-20)** · 18/12/2026: Contraseña fuerte al crear cuenta y opción de cambiarla en Ajustes
- **[apk-18](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-18)** · 17/12/2026: Mostrar quién entró: saludo en Inicio y usuario en el menú lateral
- **[apk-17](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-17)** · 17/12/2026: Diario: flecha y aviso para corregir o borrar una nota
- **[apk-16](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-16)** · 17/12/2026: Cuidar en familia con dueño y cuidadores, y arreglos de condiciones de carrera
- **[apk-15](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-15)** · 17/12/2026: Comida por acabarse, diario de salud y curva de peso
- **[apk-14](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-14)** · 17/12/2026: Diseño adaptable: menú lateral en computadora y columnas en tablet
- **[apk-13](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-13)** · 16/12/2026: Rutinas editables y avisos que no insisten cuando ya están permitidos
- **[apk-12](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-12)** · 16/12/2026: Mostrar ¡Creaste tu cuenta exitosamente! al llegar desde el enlace del correo
- **[apk-11](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-11)** · 16/12/2026: Tratamientos: tocar para editar o borrar, y máximo 10 en la lista
- **[apk-10](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-10)** · 16/12/2026: APK: insistir con los avisos al abrir la app si están apagados
- **[apk-9](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-9)** · 16/12/2026: Recordatorios editables, límite de 10, pedir avisos al empezar
- **[apk-8](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-8)** · 15/12/2026: APK: imprimir o guardar el carné en PDF con la impresión de Android
- **[apk-5](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-5)** · 15/12/2026: Ajustes: "Como el equipo" en la web y texto de avisos más claro
- **[apk-4](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-4)** · 15/12/2026: Página "¡Creaste tu cuenta exitosamente!" para el enlace del correo
- **[apk-3](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-3)** · 15/12/2026: Recordatorios con día y hora, sonido propio, web en GitHub Pages
- **[apk-2](https://github.com/wolfknight21/Dog_control-app/releases/tag/apk-2)** · 15/12/2026: Base del proyecto: Vite + React, PWA, Supabase y esquema inicial; Pantalla de Cuidados con perfil y foto opcional de la mascota; Carné imprimible y avisos push; APK Android con Capacitor y avisos en el teléfono; Android: actualizar a Android Gradle Plugin 9.4 y Gradle 9.6
<!-- historial:fin -->

## Pendientes

Cambios identificados, a hacer más adelante:

- **Avisos desde el servidor en el APK (Firebase Cloud Messaging).** Limitación actual: cada teléfono programa sus propios avisos. Si Ana da el agua a las 8:05, tu teléfono igual suena a las 8:00, porque se entera hasta que abres la app (al abrirla sí ves que ya está hecho). Solución: que el servidor (Supabase, cada minuto) revise qué toca y si alguien ya lo marcó, y solo si nadie lo hizo mande el aviso por FCM a todos los que cuidan la mascota. Requiere crear un proyecto de Firebase (gratis), guardar su clave privada en los secretos de Supabase y de GitHub, y "reservar" cada aviso antes de mandarlo para que no llegue dos veces.

- **Placa QR "Si me encuentras".** Un QR para el collar que abre una página pública con foto, teléfono del dueño, alergias y medicinas, sin mostrar el resto de datos. Idea guardada para después.

- **Avisos web sin duplicados (hacer al activar los avisos web).** En `enviar-avisos`, si dos ejecuciones se pisan, un recordatorio o una rutina puede avisar dos veces. Solución: "reservar" cada aviso con un `UPDATE ... WHERE notified_at IS NULL RETURNING` (o una función SQL) antes de mandarlo, igual que ya hace `avisos_enviados` con vacunas y tratamientos.
- **Fotos huérfanas.** Si dos dispositivos cambian la foto a la vez, una puede quedar en Storage sin usarse. Bajo impacto; se puede limpiar con una tarea periódica.
