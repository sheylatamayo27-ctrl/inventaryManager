# Diseño

Verde y blanco, sobrio, pensado para usarse con prisa en un mostrador. Los tokens viven en `src/app/globals.css` y se aplican a shadcn/ui.

## Color

| Token | Hex | Uso |
| --- | --- | --- |
| `bosque` | `#146B3A` | Color de marca: botones, tarjeta principal, barra de hoy |
| `hoja` | `#0E4F2B` | Texto sobre `brote`, estados presionados |
| `savia` | `#5E9E78` | Barras del gráfico que no son hoy (contraste ≥ 3:1 sobre blanco) |
| `brote` | `#E6F2EA` | Elemento activo del menú, avisos neutros |
| `papel` | `#F4F7F5` | Fondo de la app (frío, no crema) |
| blanco | `#FFFFFF` | Tarjetas |
| `tinta` | `#1B2A22` | Texto principal |
| `musgo` | `#5B6B62` | Texto secundario |
| `linea` | `#DFE6E1` | Bordes y divisores |
| `aviso` | `#8A6A00` | Avisos (mostaza: nada de naranja) |
| `error` | `#B42318` | Errores, siempre con icono y texto |

## Tipografía

- **Instrument Sans** (variable): toda la interfaz, también títulos (`h1`–`h3`) y cifras destacadas, en peso más alto. Una sola familia: es la más fácil de leer con prisa en el mostrador. (Antes los títulos iban en Bricolage Grotesque; se cambió por legibilidad.)
- Cifras tabulares activadas en todo el documento: los importes no bailan al cambiar.
- Base de 15 px y escala 1,25. Sin mayúsculas sostenidas en etiquetas.

## Forma

- Radios por jerarquía: controles 10 px, tarjetas 16 px, tarjeta principal 24 px.
- Sombras casi planas y teñidas de verde, solo para separar del fondo.
- **Rasgo propio:** la tarjeta «Vendido hoy» termina con el borde en zigzag de un ticket de caja (`.borde-ticket`). Es el único adorno del sistema.

## Movimiento

Una sola animación orquestada: las barras del gráfico crecen desde la base al cargar. Con «reducir movimiento» activado no se anima nada.

## Reglas de interfaz

- Español, montos como `1 250,00 CUP` y fechas en hora de Cuba.
- Botones de al menos 44 px de alto en formularios y 48 px en el POS.
- Foco visible en verde en todo elemento interactivo.
- Los errores dicen qué pasó y qué hacer; un estado vacío dice qué va a aparecer ahí.
- El panel funciona desde 360 px de ancho: la barra lateral pasa a un menú deslizante.
- **Fotos de producto:** siempre cuadradas y encuadradas por quien las sube, así que se muestran enteras en cualquier marco cuadrado. Si el marco no es cuadrado (tarjeta 4:3 del POS) se usa `object-contain` sobre blanco, nunca un recorte. Sin foto, la inicial del nombre sobre `brote`.
- **Modales para tareas cortas del día a día** (abastecer, ajustar stock): se abren sobre la pantalla donde se está y, al terminar, se vuelve a ella con un aviso. En el móvil ocupan toda la pantalla con el botón principal siempre a la vista. Si se cierran con algo escrito, preguntan antes de descartarlo.
- **Productos en lista o cuadrícula:** la lista (tabla en escritorio, filas en móvil) sirve para comparar precios, costos y márgenes; la cuadrícula, para reconocer los productos por su foto. El selector está junto al número de resultados y la elección se recuerda en el navegador.

## Gráficos

Una serie: la barra de hoy en `bosque` con su importe escrito; las demás en `savia`. Tooltip al pasar el ratón y tabla oculta para lectores de pantalla. Sin datos, se muestra qué va a aparecer en vez de una escala vacía.
