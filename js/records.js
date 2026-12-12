// 員工專區「打卡紀錄」：選月份 → 列出當月打卡紀錄 → 可匯出成 xlsx
// 一般員工只會拿到自己的紀錄；店長、管理員拿到全部員工的（由後台決定，見 Code.gs getClockRecords）。

const RECORDS_MONTH_COUNT = 12;   // 月份下拉選單列出最近幾個月
const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
let recordsRequestSeq = 0;        // 快速切換月份時，只顯示最後一次查詢的結果
let recordsData = null;           // 目前畫面上的紀錄，匯出時用

function showClockRecords(month) {
  hideAllViews();
  document.getElementById("records-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "打卡紀錄";

  initRecordsMonthOptions();
  const select = document.getElementById("records-month-select");
  if (month && [...select.options].some(option => option.value === month)) {
    select.value = month;
  }
  fetchClockRecords();
}

function initRecordsMonthOptions() {
  const select = document.getElementById("records-month-select");
  if (select.options.length > 0) return;

  // 以台北時間的當月為準
  const [year, month] = taipeiDateString().split("-").map(Number);
  for (let i = 0; i < RECORDS_MONTH_COUNT; i++) {
    const d = new Date(year, month - 1 - i, 1);
    const option = document.createElement("option");
    option.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    option.textContent = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`;
    select.appendChild(option);
  }
  select.selectedIndex = 0; // 預設當月
}

async function fetchClockRecords() {
  const month = document.getElementById("records-month-select").value;
  if (!month) return;

  const seq = ++recordsRequestSeq;
  const list = document.getElementById("records-list");
  recordsData = null;
  updateRecordsExportButton();
  document.getElementById("records-summary").innerText = "";
  list.innerText = "查詢中...";

  try {
    const url = gasUrl
      + "?action=clockRecords"
      + "&userId=" + encodeURIComponent(userId)
      + "&month=" + encodeURIComponent(month);
    const response = await gasFetch(url);
    const result = await response.json();
    if (seq !== recordsRequestSeq) return;

    if (!result.success) {
      list.innerText = result.status === "未知的查詢"
        ? "後台尚未更新，暫時無法查詢打卡紀錄。"
        : "查詢失敗：" + (result.status || "後台沒有說明原因");
      return;
    }

    recordsData = result;
    renderClockRecords(result);
  } catch (error) {
    if (seq !== recordsRequestSeq) return;
    list.innerText = "查詢失敗：" + error.message;
  }
  updateRecordsExportButton();
}

function renderClockRecords(result) {
  const scopeText = result.scope === "all" ? "全部員工" : "本人";
  document.getElementById("records-summary").innerText = `${scopeText}，共 ${result.records.length} 筆`;

  const list = document.getElementById("records-list");
  if (result.records.length === 0) {
    list.innerHTML = '<div class="records-empty">這個月份沒有打卡紀錄</div>';
    return;
  }

  const rows = result.records.map(record => `
    <tr>
      <td class="records-when">
        <div class="records-date">${escapeHtml(recordMonthDay(record.date))}</div>
        <div class="records-time">${escapeHtml(record.time)}</div>
      </td>
      <td>${escapeHtml(record.name)}</td>
      <td class="${record.type === "上班" ? "records-type-on" : record.type === "下班" ? "records-type-off" : ""}">${escapeHtml(record.type)}</td>
      <td><span class="records-status ${recordStatusClass(record.status)}">${escapeHtml(record.status || "－")}</span></td>
    </tr>`).join("");

  list.innerHTML = `
    <table class="records-table">
      <thead><tr><th>日期/時間</th><th>姓名</th><th>類型</th><th>狀態</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// "2026-11-05" → "11/05 (四)"
function recordMonthDay(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(year, month - 1, day).getDay()];
  return `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")} (${weekday})`;
}

function recordStatusClass(status) {
  if (status === "正常") return "is-ok";
  if (status === "主管補登核准") return "is-approved";
  if (status === "重複打卡") return "is-muted";
  return "is-warn"; // 距離過遠、員工已停用等
}

function updateRecordsExportButton() {
  const button = document.getElementById("records-export-btn");
  const hasData = !!(recordsData && recordsData.records.length > 0);
  button.disabled = !hasData;
}

// ---------- 匯出 xlsx

function exportClockRecords() {
  if (!recordsData || recordsData.records.length === 0) return;

  const [year, month] = recordsData.month.split("-");
  const who = recordsData.scope === "all" ? "全體員工" : (recordsData.name || userName);
  const title = `${year}年${Number(month)}月打卡紀錄`;
  const filename = `${who}_${title}.xlsx`.replace(/[\\\/:*?"<>|]/g, "_");

  const blob = buildXlsx({
    name: title,
    columns: [
      { header: "打卡日期/時間", width: 22 },
      { header: "姓名", width: 14 },
      { header: "打卡類型", width: 10 },
      { header: "打卡狀態", width: 24 }
    ],
    rows: recordsData.records.map(record => [
      record.date.replace(/-/g, "/") + " " + record.time,
      record.name,
      record.type,
      record.status
    ])
  });

  saveBlobFile(blob, filename);
}

// 存檔：手機上用分享選單（可「儲存到檔案」或傳到 LINE 聊天室），電腦上直接下載。
// LINE 內建瀏覽器多半不能直接下載檔案；連分享也不支援時，改用手機的瀏覽器開啟這一頁再匯出。
// 注意：分享要在按下按鈕的當下呼叫，前面不能先 await 別的東西，否則瀏覽器會擋下。
function saveBlobFile(blob, filename) {
  const inLineApp = !isLocalDev && typeof liff !== "undefined" && liff.isInClient();
  const isMobile = inLineApp || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isMobile && typeof navigator.canShare === "function") {
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: filename }).catch(function(error) {
        if (error && error.name === "AbortError") return; // 使用者自己取消
        showCustomAlert("匯出失敗", "無法開啟分享選單：" + error.message, false, true);
      });
      return;
    }
  }

  if (inLineApp) {
    openRecordsInExternalBrowser();
    return;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
}

function openRecordsInExternalBrowser() {
  const params = new URLSearchParams();
  params.set("open", "records");
  params.set("month", recordsData.month);
  if (isDevEnv) params.set("env", "dev");
  const url = location.origin + location.pathname + "?" + params.toString();

  afterModalClose = function() {
    liff.openWindow({ url: url, external: true });
  };
  showCustomAlert("請改用瀏覽器下載",
    "LINE 內建瀏覽器無法直接下載檔案。\n按「確定」後會用手機的瀏覽器開啟打卡紀錄，再按一次「匯出」即可。",
    false, true);
}

// 從外部瀏覽器開啟（網址帶 ?open=records）時，登入後直接進打卡紀錄
function openStartupView() {
  const params = new URLSearchParams(location.search);
  if (params.get("open") === "records") {
    showClockRecords(params.get("month"));
  }
}
