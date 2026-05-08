# Relevamientos de riesgo ACA

Versión final actualizada con el Apps Script probado.

## URL Apps Script configurada

https://script.google.com/macros/s/AKfycbxqpLF_kxTxLELaouHbeW35_VMyo1OymTGFAmswxzMQoFIos5wYMEGVp-TdESPhUEGeOQ/exec

## Confirmaciones

- `action=test` devuelve `ok:true`.
- `action=getData` devuelve `ok:true`, carga `reference` y `cdc`.
- Archivo principal actual: `1vsSRJgGrwO9SAylUIMn3A_s13A4mu_xbmj79n0xHUi8`.
- CDC externo: columna B del archivo `17FZWQlBqlxHjP5hQtHX-QttzsfjX8-1qYFgr71R6gfM`.

## Archivos incluidos

- `index.html`
- `style.css`
- `app.js`
- `config.js`
- `Code.gs`
- `README.md`
- `logo-aca.png`

## Cómo subirlo

Subí los archivos sueltos al repo, no el ZIP entero.

Después hacé refresh fuerte:

`Ctrl + F5`

o probá en incógnito.

## Test rápido

Abrí:

https://script.google.com/macros/s/AKfycbxqpLF_kxTxLELaouHbeW35_VMyo1OymTGFAmswxzMQoFIos5wYMEGVp-TdESPhUEGeOQ/exec?action=getData&callback=cb

Debe devolver:

`cb({"ok":true,...});`
