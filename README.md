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
2. Pega y corre, en orden, los archivos de `supabase/migrations/`: `0001_inicial.sql` y luego `0002_fotos.sql` (crea el bucket privado `mascotas` para las fotos).
3. En **Authentication > URL Configuration**, agrega `http://localhost:5173` en las URLs de redirección para que funcione el correo de confirmación.

Cada tabla tiene reglas RLS: cada persona solo ve y edita lo suyo.

## Stack

- Vite + React
- Supabase (auth y base de datos) con `@supabase/supabase-js`
- `vite-plugin-pwa` para que se pueda instalar desde el navegador
- Estilos propios con los tokens de `DESIGN.md`, en `src/styles/tokens.css`
