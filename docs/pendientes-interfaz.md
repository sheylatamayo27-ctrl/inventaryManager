# Pendientes · Interfaz responsive (móvil y tablet)

Repaso pantalla por pantalla para que la interfaz se vea **elegante, estructurada y
limpia** en móvil y tablet. Trabajamos **una pantalla a la vez**, empezando por Inicio:
se arregla, se revisa y solo entonces se pasa a la siguiente.

## Regla de oro

- **El escritorio ya está bien: no se toca.** Todo cambio va con prefijos de móvil/tablet
  (`sm:`, `lg:` para restaurar el escritorio) y no debe alterar cómo se ve en laptop.
- Botones de al menos 44 px de alto (48 en el POS), foco verde visible, español.
- El panel funciona desde 360 px de ancho.

## Capturas

En `docs/capturas/<pantalla>/` guardamos una imagen por resolución para revisar:

| Nombre | Ancho × alto | Representa |
| --- | --- | --- |
| `movil.png` | 390 × 844 | Teléfono |
| `tablet.png` | 768 × 1024 | Tableta vertical |
| `escritorio.png` | 1280 × 800 | Laptop (control: no debe cambiar) |

Las imágenes no se versionan (ocupan y se regeneran); sí la estructura de carpetas.

---

## Mejoras transversales (se aplican en varias pantallas)

Estas son las decisiones de diseño que se repiten; cada pantalla las adopta cuando le toca.

- [x] **Filtros en rejilla adaptable** (la barra lateral solo aparece en `lg`, así que la
  rejilla se guía por el ancho real, no por el `sm:` de siempre): móvil en **dos columnas**
  (Desde/Hasta y selects emparejados), tablet en **tres columnas parejas**, y escritorio
  (`lg`) vuelve a la fila de una sola línea. Hecho en el componente común
  `FormularioFiltros`, así que lo aprovechan Ventas, Salidas y Auditoría a la vez.
- [x] **El botón «Filtrar» pasa a decir «Buscar»** en todos los filtros: en móvil va al
  final a todo el ancho, en tablet alineado a la derecha en su fila, y en escritorio en
  línea a la derecha como antes (el envoltorio se disuelve con `lg:contents`).
- [ ] **Selects nativos** (los `<select>` de los filtros): se mantienen porque abren el
  selector del sistema operativo, que es lo mejor para tocar en móvil y no tapa nada con el
  teclado. Solo se cuida su alto (≥ 44 px) y que no desborden.
- [ ] **Teclado en pantalla:** en formularios dentro de modales, el botón principal queda a
  la vista aunque suba el teclado (ya se cuida en los modales; revisar caso a caso).
- [ ] **Sidebar con transición** al abrir y cerrar (no «de golpe»): entra y sale deslizando.

---

## Pantalla por pantalla

### 1. Inicio (`/admin`) — ✅ REVISADO

- [x] Sidebar móvil: entra y sale con transición suave (deslizado + fundido del fondo).
- [x] «Vendido hoy»: la cifra grande baja de tamaño solo en móvil para no desbordar.
- [x] Resumen revisado en móvil: se apila bien, sin desbordes. Aprobado por el dueño.

### 6. Vender (`/admin/vender`) — EN CURSO

- [x] **Modal de «Cobrar» sobre el teclado:** al enfocar «Recibido» y abrirse el teclado,
  el modal se recentra en el área visible (sigue al «visual viewport»), así el pie
  (Confirmar venta) ya no queda tapado. Es inerte sin teclado, así que no cambia nada en
  escritorio. Se aplicó en el `DialogContent` común, por lo que también lo aprovecha el
  modal de peso y los demás modales.
- [x] **Quitar un producto de la orden:** se dejó **sin animación** (instantáneo, como
  antes). Se probó un colapso con desvanecido, pero al dueño no le convenció cómo se
  reacomodaba la lista, así que se revirtió a lo original.
- [x] **Feedback al añadir (vuela al mostrador):** al tocar un producto, una copia de su
  foto «vuela» desde la tarjeta hasta el panel «La venta» y, al llegar, el total da un
  pequeño rebote. La tarjeta también se hunde un poco al pulsarla. Web Animations API
  nativa (sin dependencias); respeta «reducir movimiento».
- [x] **Contador en la tarjeta:** cada producto muestra en la esquina superior derecha un
  badge verde con cuánto hay ya en el mostrador (p. ej. 4 → 5 al tocar; en libras, el peso).
  Se muestra en todos los tamaños, incluido escritorio (a petición del dueño).
- [ ] Probar en el teléfono/tableta (no puedo emular el teclado del SO ni la sesión de
  admin desde aquí).
- [x] **Catálogo + orden en móvil:** «La venta» ya no va debajo de todo el catálogo (había
  que bajar hasta el final para cobrar). En móvil y tablet vertical hay una **barra fija
  abajo** (artículos, total y «Cobrar») que aparece al añadir el primer producto; al
  tocarla sube una **hoja** con el detalle de la venta (cantidades, peso, vaciar y cobrar;
  se cierra con la ✕ o tocando fuera). En escritorio (`lg`) sigue el panel fijo a la derecha, sin cambios.
  La foto que «vuela» al añadir apunta al carrito de la barra en móvil.
- [x] **Categorías en chips** (móvil y tablet): un toque, sin abrir el desplegable. En
  escritorio se queda el desplegable de siempre.
- [x] **Más vendidos:** fila de acceso rápido con los 12 productos que más importe dejaron
  en los últimos 30 días (ranking de Estadísticas). Se oculta al buscar y si aún no hay
  ventas. Si la consulta falla, la pantalla sigue sin esa fila.
- [x] **Venta en la tablet (`/pos/venta`):** la orden va fija a la derecha desde `md` (768 px)
  y no desde `lg`: las tablets de 8" (p. ej. Huawei MediaPad T5) reportan unos 600 px en
  vertical y 960 en horizontal, así que antes nunca veían el panel. Tarjetas compactas (foto
  de alto fijo, 3 columnas desde 480 px) y fila «Más vendidos» calculada con las ventas
  guardadas en la tablet (últimos 7 días, sin internet). La hoja de la orden se cierra con
  una ✕; se quitó «Seguir añadiendo productos».

### 2. Ventas (`/admin/ventas`) — EN CURSO

- [x] Filtros en dos columnas + botón «Buscar» ancho al final (móvil). En móvil quedan
  «Desde»/«Hasta» en una fila y «Vendió»/«Estado» en la siguiente.
- [x] **Se quitó el filtro «Tablet»** (no hacía falta): la lista quedó con cuatro filtros,
  así que en móvil forman una rejilla 2×2 limpia.
- [ ] Tabla con scroll horizontal: revisar que se entienda en móvil.

### 3. Salidas (`/admin/salidas`)

- [x] Filtros adaptables (móvil 2 col, tablet 3 col, escritorio en fila) + botón «Buscar»
  — vía el componente común. En tablet Salidas queda: Desde/Hasta/Registró arriba,
  Motivo/Estado debajo y «Buscar» alineado a la derecha; parejo y profesional.
- [ ] Filas de la lista: el botón «Anular» no debe quedar suelto/flotando.

### 4. Auditoría (`/admin/auditoria`)

- [x] Filtros en dos columnas + botón «Buscar» ancho al final (móvil) — vía el componente
  común.
- [ ] Cada entrada: acción a la izquierda y autor/fecha debajo alineados, sin que el bloque
  de la derecha quede descolgado en móvil.

### 5. Dependientes (`/admin/dependientes`) — EN CURSO

- [x] Tarjeta de cada dependiente en móvil/tablet: en vez de cuatro botones por tarjeta
  («sopa de botones») cada una queda limpia —foto, nombre, usuario y las cifras del mes
  debajo, discretas— y a la derecha un solo botón **«⋯»**. Al tocarlo abre un menú
  (`Popover`) con *Cambiar nombre · Cambiar contraseña · Desactivar/Activar* y, separado
  abajo, *Eliminar* en rojo. Así el basurero deja de quedar flotando suelto y el borrado
  queda protegido de toques accidentales. El disparador «⋯» mide 44 px. En **escritorio
  (sm+) no cambia nada**: se sigue viendo la fila de botones de siempre (el menú es
  `sm:hidden` y la fila `hidden sm:flex`). Se descartó la primera idea (rejilla 2×2) por
  recargada.
- [ ] Probar en el teléfono/tableta (no puedo emular la sesión de admin desde aquí).

### 7. Resumen del día (`/admin/resumen-dia`)

- [x] Barra de elegir día: en móvil la fecha larga pasa arriba a lo ancho (como título del
  día) y debajo quedan las flechas + selector + «Ver». En escritorio, en una sola fila
  como antes.
- [ ] Revisar las tablas («Por persona») en móvil: comprobar que no desbordan a 360 px.

### 8. Productos (`/admin/productos`)

- [ ] Revisar lista/cuadrícula, buscador y filtro por categoría en móvil.
- [x] **Ficha del producto (`/admin/productos/[id]`) — acciones del encabezado:** en móvil
  y tablet los botones (Desactivar / Ajustar stock / Abastecer / Editar) pasan de una fila
  que se desbordaba a una **rejilla de dos columnas** con botones parejos y más altos
  (≥ 44 px). Con el producto inactivo (tres botones) «Editar» ocupa el ancho para no dejar
  un hueco. En escritorio (sm+) vuelve a la fila de siempre: no se tocó. Se hizo con una
  prop opcional `accionesClassName` en `EncabezadoPagina` (su valor por defecto no cambia,
  así que las demás pantallas quedan igual).
- [ ] Revisar el resto de la ficha en móvil (foto, datos y cambios de precio).

### 9. Categorías (`/admin/categorias`)

- [ ] Revisar filas y acciones en móvil.

### 10. Conteos (`/admin/conteos` y hoja de conteo)

- [ ] Revisar en móvil.

### 11. Estadísticas (`/admin/estadisticas`)

- [ ] Revisar tarjetas y gráficos en móvil.

### 12. Configuración (`/admin/configuracion`)

- [ ] Revisar formularios, foto de perfil y lista de tablets en móvil.

---

Lo más reciente, cuando una pantalla quede terminada y revisada, pasa a `docs/tareas.md`.
