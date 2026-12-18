---
name: Lugar feliz
colors:
  primary: "#c2410c"
  accent: "#ea6a0c"
  secondary: "#5b2a86"
  wine: "#3b0a0a"
  lilac: "#ecdcfb"
  orange-soft: "#ffe4cc"
  pink-soft: "#fbd6f1"
  lime-soft: "#e7f0b5"
  success: "#15803d"
  warning: "#b45309"
  danger: "#dc2626"
  background: "#fff8ee"
  surface: "#ffffff"
  text: "#2a0f0f"
  neutral: "#ffffff"
typography:
  display:
    fontFamily: "Bowlby One"
    use: "títulos en mayúsculas, números grandes"
  body-md:
    fontFamily: "DM Sans"
    fontSize: 1rem
  sourceScale: "14/16/18/24/32/40"
  weights: "400, 500, 600, 700"
rounded:
  sm: 12px
  md: 20px
  lg: 28px
  pill: 999px
spacing:
  sourceScale: "4/8/12/16/24/32"
---

## Idea

Una app cálida y con carácter: fondo crema, títulos gruesos en mayúsculas con una
palabra en naranja, botones vino en forma de píldora y tarjetas de colores pastel.
Tomado de las referencias "Pet Care" que eligió el dueño del proyecto.

## Colores

| Token | Claro | Oscuro | Para qué |
|---|---|---|---|
| `--primary` | #c2410c | #ff8a3d | Texto e íconos en naranja, botón secundario |
| `--acento` | #ea6a0c | #ff8a3d | La palabra destacada de un título grande, pestaña activa del menú |
| `--secondary` | #5b2a86 | #c9a3f2 | Morado: enlaces y tarjetas lila |
| `--vino` | #3b0a0a | #120303 | Menú lateral, panel de bienvenida, botón principal |
| `--cta` | vino | naranja | Fondo del botón principal (en oscuro pasa a naranja con letra oscura) |
| `--bg` | #fff8ee | #1a0707 | Fondo de página (crema) |
| `--surface` | #ffffff | #2a0d0d | Tarjetas y listas |
| `--text` | #2a0f0f | #fbeee6 | Texto |
| `--text-muted` | #6b4a45 | #c9a9a0 | Texto secundario |

Tarjetas de color (`tono-*`): lila con morado, naranja suave con naranja, rosa
(#fbd6f1 con #a3237f) y lima (#e7f0b5 con #4d6b12). En oscuro cada fondo pasa a
un tono profundo del mismo color.

Estados (éxito, aviso, peligro) quedan reservados para eso y siempre llevan texto.

## Tipografía

- Títulos: **Bowlby One**, en mayúsculas. La palabra clave va en `--acento`.
- Texto y botones: **DM Sans** 400 a 700.
- Escala 14/16/18/24/32/40. Saludo del panel: 30px teléfono, 38px tableta, 44px computadora.

## Formas

- Esquinas: 12px en campos, 20px en tarjetas y listas, 28px en tarjetas de color y hojas.
- Botones y pestañas activas: píldora (999px).
- Paneles curvos: bienvenida con borde superior en arco, foto de la mascota con esquinas de 40px abajo.

## Gráficas

Una sola serie en naranja: #c2410c en claro y #f2741f en oscuro (validados contra
la superficie; #ff8a3d quedó fuera de la banda de luminosidad en oscuro).
