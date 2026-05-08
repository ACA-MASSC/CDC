# Relevamientos de riesgo ACA

Versión corregida final con nuevo link de implementación.

## URL Apps Script

https://script.google.com/macros/s/AKfycbznnxoIr1vMad4cqXKIKUjbH3dT8rqWruGk41FfzVl4TzpWMAE562T4A2KOw2j2C0RfwQ/exec

## Archivos incluidos

- index.html
- style.css
- app.js
- config.js
- Code.gs
- README.md
- logo-aca.png

## Carga en el repo

Subir los archivos sueltos, no el ZIP entero.

## Prueba rápida

Abrí:

https://script.google.com/macros/s/AKfycbznnxoIr1vMad4cqXKIKUjbH3dT8rqWruGk41FfzVl4TzpWMAE562T4A2KOw2j2C0RfwQ/exec?action=getData&callback=cb

Tiene que devolver:

cb({"ok":true,"reference":[...],"cdc":[...]});

Si devuelve ok:false, el error se muestra en esa misma pantalla.
