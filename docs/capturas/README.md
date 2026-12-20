# Capturas de pantalla

Capturas para revisar el responsive, una carpeta por pantalla del panel.

## Estructura

```
capturas/
  01-inicio/
    movil.png        390 × 844   (teléfono)
    tablet.png       768 × 1024  (tableta vertical)
    escritorio.png   1280 × 800  (laptop — control: no debe cambiar)
  02-ventas/
  ...
```

## Cómo tomarlas

Con el servidor en marcha (`npm run dev`) y la sesión de admin iniciada en el
navegador, con Chrome sin ventana:

```bash
# Página pública (p. ej. el login), sin sesión:
chrome --headless --window-size=390,844 --screenshot=movil.png "http://localhost:3000/admin/login"
```

Las pantallas del panel necesitan sesión de admin, así que se capturan con el
navegador ya conectado (no sirve el perfil limpio de `--headless` a secas).

> Las imágenes `.png` no se versionan (ver `.gitignore`); sí esta estructura.
