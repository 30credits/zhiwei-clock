// 產生 Excel（.xlsx）檔案，不靠外部套件。
// 頁面的 CSP 只允許本站的程式，不能從 CDN 載入 SheetJS，所以自己組：
// .xlsx 其實是一個 zip，裡面放幾個 XML 檔。這裡只做這個系統需要的部分：
// 一張工作表、文字或數字儲存格、粗體標題列、凍結標題列、欄寬。
// 文字一律存成「文字儲存格」，就算內容是 =xxx 也不會被 Excel 當成公式執行。

/**
 * @param {object} sheet
 * @param {string} sheet.name     工作表名稱
 * @param {Array<{header: string, width: number}>} sheet.columns
 * @param {Array<Array<string|number>>} sheet.rows  資料列（不含標題）
 * @returns {Blob}
 */
function buildXlsx(sheet) {
  const files = [
    ["[Content_Types].xml", XLSX_CONTENT_TYPES],
    ["_rels/.rels", XLSX_ROOT_RELS],
    ["xl/workbook.xml", xlsxWorkbookXml(sheet.name)],
    ["xl/_rels/workbook.xml.rels", XLSX_WORKBOOK_RELS],
    ["xl/styles.xml", XLSX_STYLES],
    ["xl/worksheets/sheet1.xml", xlsxSheetXml(sheet.columns, sheet.rows)]
  ];
  const encoder = new TextEncoder();
  const zip = buildZip(files.map(([name, text]) => ({ name, data: encoder.encode(text) })));
  return new Blob([zip], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const XLSX_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const XLSX_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const XLSX_CONTENT_TYPES = XML_HEAD +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
  '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
  '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
  '</Types>';

const XLSX_ROOT_RELS = XML_HEAD +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="' + XLSX_REL_NS + '/officeDocument" Target="xl/workbook.xml"/>' +
  '</Relationships>';

const XLSX_WORKBOOK_RELS = XML_HEAD +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="' + XLSX_REL_NS + '/worksheet" Target="worksheets/sheet1.xml"/>' +
  '<Relationship Id="rId2" Type="' + XLSX_REL_NS + '/styles" Target="styles.xml"/>' +
  '</Relationships>';

// 樣式 0：一般；樣式 1：粗體、淺灰底（標題列）
const XLSX_STYLES = XML_HEAD +
  '<styleSheet xmlns="' + XLSX_NS + '">' +
  '<fonts count="2"><font><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFE9ECEF"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>';

function xlsxWorkbookXml(sheetName) {
  // 工作表名稱：最多 31 字、不能有 \ / ? * [ ] :
  const name = String(sheetName || "Sheet1").replace(/[\\\/?*\[\]:]/g, "_").slice(0, 31) || "Sheet1";
  return XML_HEAD +
    '<workbook xmlns="' + XLSX_NS + '" xmlns:r="' + XLSX_REL_NS + '">' +
    '<sheets><sheet name="' + xmlEscape(name) + '" sheetId="1" r:id="rId1"/></sheets>' +
    '</workbook>';
}

function xlsxSheetXml(columns, rows) {
  const cols = columns.map((col, i) =>
    `<col min="${i + 1}" max="${i + 1}" width="${Number(col.width) || 12}" customWidth="1"/>`).join("");

  const allRows = [columns.map(col => col.header)].concat(rows);
  const sheetData = allRows.map((row, r) => {
    const style = r === 0 ? ' s="1"' : "";
    const cells = row.map((value, c) => {
      const ref = xlsxColumnName(c) + (r + 1);
      if (typeof value === "number" && isFinite(value)) {
        return `<c r="${ref}"${style}><v>${value}</v></c>`;
      }
      return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
    }).join("");
    return `<row r="${r + 1}">${cells}</row>`;
  }).join("");

  return XML_HEAD +
    '<worksheet xmlns="' + XLSX_NS + '">' +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    '<cols>' + cols + '</cols>' +
    '<sheetData>' + sheetData + '</sheetData>' +
    '</worksheet>';
}

// 0 → A、25 → Z、26 → AA
function xlsxColumnName(index) {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + (n - 1) % 26) + name;
  }
  return name;
}

// XML 特殊符號轉義，並拿掉 XML 不允許的控制字元（否則 Excel 會說檔案毀損）
function xmlEscape(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------- zip（不壓縮，檔案很小，不需要）

let crc32Table = null;

function crc32(bytes) {
  if (!crc32Table) {
    crc32Table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      crc32Table[n] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) crc = crc32Table[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function buildZip(files) {
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const encoder = new TextEncoder();

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  files.forEach(file => {
    const name = encoder.encode(file.name);
    const crc = crc32(file.data);
    const size = file.data.length;

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034B50, true);   // local file header
    local.setUint16(4, 20, true);           // version needed
    local.setUint16(6, 0x0800, true);       // flags: 檔名是 UTF-8
    local.setUint16(8, 0, true);            // 不壓縮
    local.setUint16(10, dosTime, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    localParts.push(new Uint8Array(local.buffer), name, file.data);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014B50, true); // central directory header
    central.setUint16(4, 20, true);         // version made by
    central.setUint16(6, 20, true);         // version needed
    central.setUint16(8, 0x0800, true);
    central.setUint16(10, 0, true);
    central.setUint16(12, dosTime, true);
    central.setUint16(14, dosDate, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, size, true);
    central.setUint32(24, size, true);
    central.setUint16(28, name.length, true);
    central.setUint16(30, 0, true);         // extra
    central.setUint16(32, 0, true);         // comment
    central.setUint16(34, 0, true);         // disk
    central.setUint16(36, 0, true);         // internal attr
    central.setUint32(38, 0, true);         // external attr
    central.setUint32(42, offset, true);    // local header 位置
    centralParts.push(new Uint8Array(central.buffer), name);

    offset += 30 + name.length + size;
  });

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054B50, true);       // end of central directory
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  const parts = localParts.concat(centralParts, [new Uint8Array(end.buffer)]);
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let pos = 0;
  parts.forEach(part => { out.set(part, pos); pos += part.length; });
  return out;
}
