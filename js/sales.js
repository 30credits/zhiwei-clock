// 每日銷售紀錄（可選過去的日期補登）

const SALES_MAX_BACKFILL_DAYS = 31;   // 最多補登幾天前；要和後台 Code.gs 的 MAX_SALES_BACKFILL_DAYS 一致
let salesBackfillSupported = false;   // 後台查詢有回傳日期，才代表後台已支援補登
let salesSummaryRequestId = 0;        // 快速切換日期時，只採用最後一次查詢的結果

// 台北時間的日期 yyyy-MM-dd，offsetDays 天後（負數 = 幾天前）
function taipeiDateString(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(d);
}

// "2026-12-10" → "12/10"
function salesMonthDay(dateStr) {
  const parts = dateStr.split("-");
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

function getSelectedSalesDate() {
  return document.getElementById("sales-date").value || taipeiDateString();
}

async function showSalesForm() {
  hideAllViews();
  document.getElementById("sales-form").style.display = "block";
  document.getElementById("page-subtitle").innerText = "每日銷售紀錄";

  // 每次打開都回到今天，避免上次選的補登日期留著而記錯天
  const today = taipeiDateString();
  const dateInput = document.getElementById("sales-date");
  dateInput.max = today;
  dateInput.min = taipeiDateString(-SALES_MAX_BACKFILL_DAYS);
  dateInput.value = today;
  updateSalesDateHint();

  document.getElementById("sales-soup").value = "";
  document.getElementById("sales-rice").value = "";
  document.getElementById("sales-remain-soup").value = "";
  document.getElementById("sales-remain-rice").value = "";
  document.getElementById("sales-expense").value = "";
  document.getElementById("sales-note").value = "";

  fetchSalesSummary();
}

// 日期選單改變時
function onSalesDateChange() {
  const dateInput = document.getElementById("sales-date");
  const today = taipeiDateString();
  if (!dateInput.value) {
    dateInput.value = today;
  } else if (dateInput.value > today) {
    showCustomAlert("提示", "不能登記未來的日期！", false, true);
    dateInput.value = today;
  } else if (dateInput.value < dateInput.min) {
    showCustomAlert("提示", `只能補登 ${SALES_MAX_BACKFILL_DAYS} 天內的紀錄！`, false, true);
    dateInput.value = today;
  }
  updateSalesDateHint();
  fetchSalesSummary();
}

// 選的不是今天時，日期欄變色並提示「補登」
function updateSalesDateHint() {
  const date = getSelectedSalesDate();
  const isBackfill = date !== taipeiDateString();
  const hint = document.getElementById("sales-date-hint");
  document.getElementById("sales-date-group").classList.toggle("is-backfill", isBackfill);
  hint.style.display = isBackfill ? "block" : "none";
  hint.innerText = isBackfill ? `⚠️ 目前是補登 ${salesMonthDay(date)} 的紀錄，不是今天` : "";
}

async function fetchSalesSummary() {
  const summaryDiv = document.getElementById("today-sales-summary");
  const date = getSelectedSalesDate();
  const isToday = date === taipeiDateString();
  const label = isToday ? `今日 ${salesMonthDay(date)}` : `${salesMonthDay(date)}（補登）`;
  const requestId = ++salesSummaryRequestId;

  salesBackfillSupported = false;
  summaryDiv.innerText = `讀取 ${label} 已登記紀錄...`;

  try {
    const url = gasUrl + "?action=getTodaySales&date=" + encodeURIComponent(date);
    const res = await gasFetch(url);
    const result = await res.json();
    if (requestId !== salesSummaryRequestId) return;   // 已經換了別的日期

    if (result.success) {
      const data = result.data;

      // 舊版後台不認得日期（回應裡沒有 date），只會回今天的資料：
      // 今天照常顯示；選過去日期時不能把今天的資料當成那天顯示，也不能補登
      if (data.date === undefined) {
        if (!isToday) {
          summaryDiv.innerText = "⚠️ 後台尚未更新，暫時無法補登過去的日期，請先登記今天或通知店長";
          return;
        }
      } else if (data.date !== date) {
        summaryDiv.innerText = `📌 ${label} 紀錄讀取失敗`;
        return;
      } else {
        salesBackfillSupported = true;
      }

      const soupText = data.soupList.length > 0 ? escapeHtml(data.soupList.join(" + ")) : "無";
      const riceText = data.riceList.length > 0 ? escapeHtml(data.riceList.join(" + ")) : "無";
      const expenseText = data.expenseList.length > 0 ? escapeHtml(data.expenseList.join("  ")) : "無";

      // 計算目前淨總數
      const soupTotal = Math.round((data.totalSoup || 0) * 100) / 100;
      const riceTotal = Math.round((data.totalRice || 0) * 100) / 100;

      summaryDiv.innerHTML = `
        <strong>📌 ${escapeHtml(label)} 已記錄：</strong><br>
        • 羹 = ${soupText} <b>(共 ${soupTotal} )</b><br>
        • 飯 = ${riceText} <b>(共 ${riceTotal})</b><br>
        • 支出金額 = ${expenseText}
      `;
    } else {
      summaryDiv.innerText = `📌 ${label} 尚無登記紀錄`;
    }
  } catch (e) {
    if (requestId !== salesSummaryRequestId) return;
    summaryDiv.innerText = `📌 ${label} 紀錄讀取失敗`;
  }
}

async function submitSales() {
  const salesDate = getSelectedSalesDate();
  const isBackfill = salesDate !== taipeiDateString();
  const soupCount = document.getElementById("sales-soup").value;
  const riceCount = document.getElementById("sales-rice").value;
  const remainSoup = document.getElementById("sales-remain-soup").value;
  const remainRice = document.getElementById("sales-remain-rice").value;
  const expense = document.getElementById("sales-expense").value;
  const note = document.getElementById("sales-note").value.trim();

  if (!soupCount && !riceCount && !remainSoup && !remainRice && !expense) {
    showCustomAlert("提示", "請至少填寫一項登記資料！", false, true);
    return;
  }

  // 舊版後台會忽略日期、直接記成今天，所以沒確認後台支援前不能補登
  if (isBackfill && !salesBackfillSupported) {
    showCustomAlert("無法補登", `還無法確認後台可以補登 ${salesMonthDay(salesDate)} 的紀錄。\n請等上方紀錄讀取完成再送出；若一直無法讀取，請通知店長。`, false, true);
    return;
  }

  const submitBtn = document.querySelector("#sales-form .btn-blue");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = "⏳ 傳送中，請勿重複點擊...";
    submitBtn.style.opacity = "0.6";
  }

  try {
    const result = await submitToAppsScript({
      action: "sales",
      name: userName,
      userId: userId,
      salesDate: salesDate,
      soupCount: soupCount || 0,
      riceCount: riceCount || 0,
      expense: expense || 0,
      note: note,
      remainSoup: remainSoup || 0,
      remainRice: remainRice || 0
    }, "登記失敗");
    if (!result) return;

    let summaryList = [];
    summaryList.push("日期：" + salesMonthDay(salesDate) + (isBackfill ? "（補登）" : ""));
    if (soupCount) summaryList.push("登記羹：" + soupCount);
    if (riceCount) summaryList.push("登記飯：" + riceCount);
    if (remainSoup) summaryList.push("剩餘羹：" + remainSoup);
    if (remainRice) summaryList.push("剩餘飯：" + remainRice);
    if (expense) summaryList.push("支出：$" + expense + " 元 " + (note ? '(' + note + ')' : ''));

    const msg = "每日銷售紀錄已送出！\n" + summaryList.join("\n");
    showCustomAlert("登記成功", msg, true, false);

    // 留在銷售頁：清掉剛填的數字（日期保留），並更新上方的當日紀錄
    ["sales-soup", "sales-rice", "sales-remain-soup", "sales-remain-rice", "sales-expense", "sales-note"]
      .forEach(id => { document.getElementById(id).value = ""; });
    fetchSalesSummary();
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = "確認送出";
      submitBtn.style.opacity = "1";
    }
  }
}
