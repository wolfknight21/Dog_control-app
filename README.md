# Control de mascotas

App para llevar las vacunas, tratamientos, baños, comidas y agua de tu perro. Primero web (PWA) y luego Android con Capacitor.

## Arrancar en tu compu

```bash
npm install
cp .env.example .env.local   # ya trae la URL y la clave pública de Supabase
npm run dev
```

## Base de datos

1. Entra a tu proyecto en Supabase, abre **SQL Editor**.
2. Pega y corre, en orden, los archivos de `supabase/migrations/`: `0001_inicial.sql`, `0002_fotos.sql` (bucket de fotos), `0004_recordatorios.sql` (recordatorios con día y hora). El `0003_avisos.sql` es solo para avisos en la web.
3. En **Authentication > URL Configuration**, agrega `http://localhost:5173` en las URLs de redirección para que funcione el correo de confirmación.

Cada tabla tiene reglas RLS: cada persona solo ve y edita lo suyo.

## Stack

- Vite + React
- Supabase (auth y base de datos) con `@supabase/supabase-js`
- `vite-plugin-pwa` para que se pueda instalar desde el navegador
- Estilos propios con los tokens de `DESIGN.md`, en `src/styles/tokens.css`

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

## Pendientes

Cambios identificados, a hacer más adelante:

- **Avisos web sin duplicados (hacer al activar los avisos web).** En `enviar-avisos`, si dos ejecuciones se pisan, un recordatorio o una rutina puede avisar dos veces. Solución: "reservar" cada aviso con un `UPDATE ... WHERE notified_at IS NULL RETURNING` (o una función SQL) antes de mandarlo, igual que ya hace `avisos_enviados` con vacunas y tratamientos.
- **Editar perfil a la vez desde dos dispositivos.** El formulario guarda todos los campos y el último en guardar pisa al otro. Solución: mandar solo los campos cambiados y avisar si alguien editó mientras tanto (columna `updated_at` y comparar antes de guardar). Importante si se agregan cuentas compartidas.
- **Número de dosis duplicado.** `dose_number` se calcula en la app contando las dosis previas; dos registros simultáneos de la misma vacuna pueden quedar con el mismo número. Solución: calcularlo en la base de datos con un trigger.
- **Fotos huérfanas.** Si dos dispositivos cambian la foto a la vez, una puede quedar en Storage sin usarse. Bajo impacto; se puede limpiar con una tarea periódica.
