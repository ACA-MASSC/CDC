const CONFIG = {
  MAIN_SPREADSHEET_ID: "1vsSRJgGrwO9SAylUIMn3A_s13A4mu_xbmj79n0xHUi8",
  CDC_SPREADSHEET_ID: "17FZWQlBqlxHjP5hQtHX-QttzsfjX8-1qYFgr71R6gfM",
  FOLDER_FOTOS_ID: "13XcKVBxkPaBufpGb8d6_rM4im163_v_9",
  FOLDER_PDF_ID: "1UXnQ0dscNMSiiRzEz-pvphGsCmhw9WaI",

  SHEET_REFERENCIA: "REFERENCIA",
  SHEET_RESPUESTAS: "RESPUESTAS",
  SHEET_RELEVAMIENTOS: "RELEVAMIENTOS",

  CDC_SHEET_NAME: "",
  CDC_COLUMN_INDEX: 2
};

function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || "getData");
  const callback = e && e.parameter && e.parameter.callback;

  let output;

  try {
    if (action === "getData") {
      output = getData_();
    } else {
      output = { ok: false, error: "Acción no reconocida: " + action };
    }
  } catch (err) {
    output = { ok: false, error: String((err && err.message) || err) };
  }

  const text = callback
    ? callback + "(" + JSON.stringify(output) + ");"
    : JSON.stringify(output);

  return ContentService
    .createTextOutput(text)
    .setMimeType(callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON);
}

function doPost(e) {
  let output;

  try {
    const raw = e && e.parameter && e.parameter.payload;
    if (!raw) throw new Error("No llegó payload.");

    const payload = JSON.parse(raw);

    if (payload.action !== "submitSurvey") {
      throw new Error("Acción POST no reconocida.");
    }

    output = submitSurvey_(payload);

  } catch (err) {
    output = { ok: false, error: String((err && err.message) || err) };
  }

  return ContentService
    .createTextOutput(JSON.stringify(output))
    .setMimeType(ContentService.MimeType.JSON);
}

function getData_() {
  const mainSS = SpreadsheetApp.openById(CONFIG.MAIN_SPREADSHEET_ID);
  const cdcSS = SpreadsheetApp.openById(CONFIG.CDC_SPREADSHEET_ID);

  const refSheet = mainSS.getSheetByName(CONFIG.SHEET_REFERENCIA);
  if (!refSheet) {
    throw new Error("No existe la hoja REFERENCIA en el archivo principal.");
  }

  const cdcSheet = CONFIG.CDC_SHEET_NAME
    ? cdcSS.getSheetByName(CONFIG.CDC_SHEET_NAME)
    : cdcSS.getSheets()[0];

  if (!cdcSheet) {
    throw new Error("No se pudo abrir la hoja del archivo CDC.");
  }

  const reference = parseReference_(refSheet.getDataRange().getValues());
  const cdc = parseCdc_(cdcSheet.getDataRange().getValues());

  return {
    ok: true,
    reference: reference,
    referencia: reference,
    cdc: cdc,
    debug: {
      referenceCount: reference.length,
      cdcCount: cdc.length,
      cdcSheetName: cdcSheet.getName()
    }
  };
}

function parseReference_(values) {
  if (!values || values.length < 2) return [];

  const headerRowIndex = findHeaderRow_(values);
  const rows = [];

  for (let r = headerRowIndex + 1; r < values.length; r++) {
    const row = values[r];

    const unidad = clean_(row[0]);
    const riesgoCritico = clean_(row[1]);
    const lugar = clean_(row[2]) || "Sin lugar";
    const item1 = clean_(row[3]);
    const item2 = clean_(row[4]);
    const riesgoPeso = numberOrOne_(row[5]);

    if (!unidad && !riesgoCritico && !lugar && !item1 && !item2) continue;
    if (!unidad || (!item1 && !item2)) continue;

    rows.push({
      id: "REF-" + (r + 1),
      unidad: unidad,
      riesgoCritico: riesgoCritico,
      lugar: lugar,
      item1: item1,
      item2: item2,
      lugarPeso: 1,
      riesgoPeso: riesgoPeso,
      pesoItem: riesgoPeso
    });
  }

  return rows;
}

function parseCdc_(values) {
  const out = [];
  const seen = {};
  const col = CONFIG.CDC_COLUMN_INDEX - 1;

  for (let r = 0; r < values.length; r++) {
    const value = clean_(values[r][col]);
    if (!value) continue;

    const low = value.toLowerCase();
    if (r === 0 && (low === "cdc" || low === "lugar" || low === "nombre")) continue;

    if (seen[value]) continue;
    seen[value] = true;
    out.push(value);
  }

  return out;
}

function submitSurvey_(payload) {
  const ss = SpreadsheetApp.openById(CONFIG.MAIN_SPREADSHEET_ID);

  const respuestasSheet = getOrCreateSheet_(ss, CONFIG.SHEET_RESPUESTAS, [
    "ID_Relevamiento",
    "Fecha",
    "Auditor",
    "CDC",
    "Unidad_Negocio",
    "Riesgo_Critico",
    "Lugar_Categoria",
    "Item",
    "Subitem",
    "Respuesta",
    "Observacion",
    "Puntaje_Item",
    "Puntaje_Obtenido",
    "Cumple",
    "Foto_URL"
  ]);

  const relevamientosSheet = getOrCreateSheet_(ss, CONFIG.SHEET_RELEVAMIENTOS, [
    "ID_Relevamiento",
    "Fecha",
    "Auditor",
    "CDC",
    "Unidad_Negocio",
    "Total_Items",
    "Items_OK",
    "Items_NO",
    "Puntaje_Total",
    "Puntaje_Obtenido",
    "Calificacion_%",
    "PDF_URL"
  ]);

  const fotosFolder = DriveApp.getFolderById(CONFIG.FOLDER_FOTOS_ID);
  const pdfFolder = DriveApp.getFolderById(CONFIG.FOLDER_PDF_ID);

  const relevamiento = payload.relevamiento;
  const respuestas = payload.respuestas || [];

  if (!relevamiento) {
    throw new Error("No llegó objeto relevamiento.");
  }

  if (!respuestas.length) {
    throw new Error("No llegaron respuestas.");
  }

  const responseRows = respuestas.map(resp => {
    let fotoUrl = "";

    if (resp.fotoBase64) {
      fotoUrl = savePhoto_(fotosFolder, relevamiento.idRelevamiento, resp);
    }

    resp.fotoUrl = fotoUrl;

    return [
      relevamiento.idRelevamiento,
      relevamiento.fecha,
      relevamiento.auditor,
      relevamiento.cdc,
      relevamiento.unidad,
      resp.riesgoCritico,
      resp.lugar,
      resp.item1,
      resp.item2,
      resp.respuesta,
      resp.observacion,
      resp.pesoItem,
      resp.puntajeObtenido,
      resp.respuesta === "SI" ? "SI" : "NO",
      fotoUrl
    ];
  });

  respuestasSheet
    .getRange(respuestasSheet.getLastRow() + 1, 1, responseRows.length, responseRows[0].length)
    .setValues(responseRows);

  const pdfUrl = createStyledPdf_(pdfFolder, relevamiento, respuestas);

  relevamientosSheet.appendRow([
    relevamiento.idRelevamiento,
    relevamiento.fecha,
    relevamiento.auditor,
    relevamiento.cdc,
    relevamiento.unidad,
    relevamiento.totalItems,
    relevamiento.itemsOk,
    relevamiento.itemsNo,
    relevamiento.puntajeTotal,
    relevamiento.puntajeObtenido,
    relevamiento.calificacion,
    pdfUrl
  ]);

  return {
    ok: true,
    idRelevamiento: relevamiento.idRelevamiento,
    pdfUrl: pdfUrl
  };
}

function savePhoto_(folder, idRelevamiento, resp) {
  const parts = String(resp.fotoBase64).split(",");
  if (parts.length < 2) return "";

  const bytes = Utilities.base64Decode(parts[1]);

  const safeName = sanitizeFileName_(
    idRelevamiento + "_" + resp.idReferencia + "_" + (resp.fotoNombre || "foto.jpg")
  );

  const blob = Utilities.newBlob(bytes, "image/jpeg", safeName);
  const file = folder.createFile(blob);

  return file.getUrl();
}

function createStyledPdf_(folder, relevamiento, respuestas) {
  const html = buildPdfHtml_(relevamiento, respuestas);

  const blob = Utilities
    .newBlob(html, "text/html", relevamiento.idRelevamiento + ".html")
    .getAs("application/pdf")
    .setName("Informe_" + sanitizeFileName_(relevamiento.idRelevamiento) + ".pdf");

  const file = folder.createFile(blob);
  return file.getUrl();
}

function buildPdfHtml_(rel, respuestas) {
  const rows = respuestas.map(r => {
    const cls = r.respuesta === "SI" ? "ok" : "no";

    const foto = r.fotoUrl
      ? '<a href="' + escapeHtml_(r.fotoUrl) + '">Ver foto</a>'
      : "";

    return `
      <tr>
        <td>${escapeHtml_(r.riesgoCritico)}</td>
        <td>${escapeHtml_(r.lugar)}</td>
        <td>${escapeHtml_(r.item1)}<br><span>${escapeHtml_(r.item2)}</span></td>
        <td class="${cls}">${escapeHtml_(r.respuesta)}</td>
        <td>${escapeHtml_(r.observacion)}</td>
        <td>${escapeHtml_(r.pesoItem)}</td>
        <td>${escapeHtml_(r.puntajeObtenido)}</td>
        <td>${foto}</td>
      </tr>`;
  }).join("");

  const pct = Number(rel.calificacion || 0).toFixed(2);

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <style>
      body {
        font-family: Arial, sans-serif;
        color: #17215f;
        margin: 26px;
        background: #ffffff;
      }

      .header {
        border-bottom: 5px solid #ff9514;
        padding-bottom: 16px;
        margin-bottom: 18px;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .logoText {
        font-size: 38px;
        font-weight: 900;
        color: #24339b;
      }

      .tag {
        color: #ff9514;
        text-transform: uppercase;
        font-weight: 900;
        letter-spacing: .12em;
        font-size: 12px;
      }

      h1 {
        font-size: 28px;
        margin: 6px 0 0;
        color: #24339b;
      }

      .grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        margin: 18px 0;
      }

      .card {
        border: 1px solid #d7ddf4;
        border-radius: 14px;
        padding: 12px;
        background: #f8f9ff;
      }

      .kpi {
        font-size: 26px;
        font-weight: 900;
        color: #24339b;
      }

      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11px;
        margin-top: 12px;
      }

      th {
        background: #24339b;
        color: #ffffff;
        padding: 8px;
        text-align: left;
      }

      td {
        border: 1px solid #d7ddf4;
        padding: 7px;
        vertical-align: top;
      }

      td span {
        color: #667085;
      }

      .ok {
        color: #137333;
        font-weight: 900;
        background: #e8f5ed;
      }

      .no {
        color: #b42318;
        font-weight: 900;
        background: #fff1f1;
      }

      .footer {
        margin-top: 20px;
        font-size: 10px;
        color: #667085;
        text-align: center;
      }
    </style>
  </head>

  <body>
    <div class="header">
      <div class="brand">
        <div class="logoText">ACA</div>
        <div>
          <div class="tag">Asociación de Cooperativas Argentinas</div>
          <h1>Informe de relevamiento - Riesgos críticos</h1>
        </div>
      </div>
    </div>

    <div class="grid">
      <div class="card"><strong>ID</strong><br>${escapeHtml_(rel.idRelevamiento)}</div>
      <div class="card"><strong>Fecha</strong><br>${escapeHtml_(rel.fecha)}</div>
      <div class="card"><strong>CDC</strong><br>${escapeHtml_(rel.cdc)}</div>
      <div class="card"><strong>Auditor</strong><br>${escapeHtml_(rel.auditor)}</div>
      <div class="card"><strong>Unidad de negocio</strong><br>${escapeHtml_(rel.unidad)}</div>
      <div class="card"><strong>Calificación</strong><br><span class="kpi">${pct}%</span></div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Riesgo crítico</th>
          <th>Lugar</th>
          <th>Ítem</th>
          <th>Resp.</th>
          <th>Observación</th>
          <th>Peso</th>
          <th>Puntaje</th>
          <th>Foto</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="footer">ACA · Relevamientos de seguridad operacional</div>
  </body>
  </html>`;
}

function getOrCreateSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);

  if (!sh) {
    sh = ss.insertSheet(name);
  }

  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  }

  return sh;
}

function findHeaderRow_(values) {
  for (let r = 0; r < Math.min(values.length, 10); r++) {
    const rowText = values[r].join(" ").toLowerCase();

    if (
      rowText.indexOf("unidad") >= 0 ||
      rowText.indexOf("riesgo") >= 0 ||
      rowText.indexOf("item") >= 0 ||
      rowText.indexOf("ítem") >= 0
    ) {
      return r;
    }
  }

  return 0;
}

function clean_(v) {
  return String(v === null || v === undefined ? "" : v).trim();
}

function numberOrOne_(v) {
  if (v === "" || v === null || v === undefined) return 1;

  const n = Number(String(v).replace(",", "."));

  return isFinite(n) && n > 0 ? n : 1;
}

function sanitizeFileName_(name) {
  return String(name).replace(/[\\/:*?"<>|]/g, "_");
}

function escapeHtml_(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
