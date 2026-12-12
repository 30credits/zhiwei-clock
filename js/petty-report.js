// 買菜金報告（只有店長看得到，見 role.js）：選月份 → 依日期列出當月每一筆（分類｜金額｜備註）。
// 每一筆後面有編輯（筆）和刪除（垃圾桶）按鈕：
//   編輯：這一筆變成和買菜金記帳一樣的欄位（分類下拉、金額整數、備註），送出前確認，規則和記帳一樣
//   刪除：確認後刪除
// 每一筆用後台給的 8 碼編號辨認。權限、檢查都在後台（petty-report.gs），這裡只負責畫面。

const PR_WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
let prRequestSeq = 0;   // 快速切換月份時，只顯示最後一次查詢的結果
let prData = null;      // 目前畫面上的報告
let prEditingId = null; // 正在編輯的那一筆

function showPettyCashReport() {
  hideAllViews();
  document.getElementById("petty-report-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "買菜金報告";
  fetchPettyCashReport();
}

// 顯示「店長才有」的報告入口（見 role.js applyRole）
function setPettyReportEnabled(enabled) {
  const button = document.getElementById("petty-report-button");
  if (button) button.style.display = enabled ? "flex" : "none";
  const view = document.getElementById("petty-report-view");
  if (!enabled && view && view.style.display !== "none") showHomeMenu();
}

async function fetchPettyCashReport() {
  const select = document.getElementById("pr-month-select");
  const month = select.value;
  const seq = ++prRequestSeq;
  const list = document.getElementById("pr-list");
  prData = null;
  prEditingId = null;
  document.getElementById("pr-summary").innerText = "";
  list.innerText = "查詢中...";

  try {
    const url = gasUrl + "?action=pettyCashReport" + (month ? "&month=" + encodeURIComponent(month) : "");
    const response = await gasFetch(url);
    const result = await response.json();
    if (seq !== prRequestSeq) return;

    if (!result.success) {
      list.innerText = result.status === "未知的查詢"
        ? "後台尚未更新，暫時無法使用買菜金報告。"
        : "查詢失敗：" + (result.status || "後台沒有說明原因");
      return;
    }
    // 沒有編號就無法修改、刪除：當作後台還沒更新
    if (!Array.isArray(result.items) || result.items.some(item => !item.id)) {
      list.innerText = "後台尚未更新，暫時無法使用買菜金報告。";
      return;
    }

    prData = result;
    fillPettyReportMonths(result.months || [], result.month);
    renderPettyCashReport();
  } catch (error) {
    if (seq !== prRequestSeq) return;
    list.innerText = "查詢失敗：" + error.message;
  }
}

// 月份下拉選單：後台回傳有資料的月份（含當月），顯示成「2026/12」
function fillPettyReportMonths(months, selected) {
  const select = document.getElementById("pr-month-select");
  const current = [...select.options].map(option => option.value).join();
  if (current !== months.join()) {
    select.innerHTML = "";
    months.forEach(month => {
      const option = document.createElement("option");
      option.value = month;
      option.textContent = month.replace("-", "/");
      select.appendChild(option);
    });
  }
  select.value = selected;
}

function renderPettyCashReport() {
  const list = document.getElementById("pr-list");
  const summary = document.getElementById("pr-summary");
  const items = prData.items;

  summary.innerText = `共 ${items.length} 筆｜支出 $${prMoney(prData.totalExpense)}｜入金 $${prMoney(prData.totalDeposit)}`;
  if (items.length === 0) {
    list.innerHTML = '<div class="records-empty">這個月份沒有買菜金紀錄</div>';
    return;
  }

  // 依日期分組（後台已經排好：新的在前）
  let html = "";
  let lastDate = "";
  items.forEach(item => {
    if (item.date !== lastDate) {
      if (lastDate) html += "</div>";
      html += `<div class="pr-day"><div class="pr-day-title">${escapeHtml(prDayLabel(item.date))}</div>`;
      lastDate = item.date;
    }
    html += prItemHtml(item);
  });
  html += "</div>";
  list.innerHTML = html;
}

function prItemHtml(item) {
  const id = escapeHtml(item.id);
  const isDeposit = item.type === "入金";
  return `
    <div class="pr-item" id="pr-item-${id}">
      <div class="pr-cell pr-category">
        <div class="pr-category-name">${escapeHtml(item.category)}</div>
        <div class="pr-meta">${escapeHtml(item.time)} ${escapeHtml(item.name)}</div>
      </div>
      <div class="pr-cell pr-amount ${isDeposit ? "is-deposit" : ""}">${isDeposit ? "+" : ""}$${prMoney(item.amount)}</div>
      <div class="pr-cell pr-note">${escapeHtml(item.note) || '<span class="pr-muted">－</span>'}</div>
      <div class="pr-cell pr-actions">
        <button type="button" class="pr-icon-btn" data-click="editPettyReportItem" data-arg="${id}" aria-label="編輯" title="編輯">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4"/></svg>
        </button>
        <button type="button" class="pr-icon-btn is-danger" data-click="deletePettyReportItem" data-arg="${id}" aria-label="刪除" title="刪除">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/></svg>
        </button>
      </div>
    </div>`;
}

function findPettyReportItem(id) {
  return prData ? prData.items.find(item => item.id === id) : null;
}

// ---------- 編輯

function editPettyReportItem(id) {
  const item = findPettyReportItem(id);
  if (!item) return;
  if (prEditingId) cancelPettyReportEdit(); // 一次只編輯一筆

  const row = document.getElementById("pr-item-" + id);
  if (!row) return;

  // 和買菜金記帳同一組欄位（index.html 的 pc-row-template）
  const editId = "pr-edit-" + id;
  const fields = document.getElementById("pc-row-template").content.querySelector(".pc-row-fields").cloneNode(true);
  const editor = document.createElement("div");
  editor.className = "pr-edit";
  editor.id = editId;
  editor.appendChild(fields);
  const select = editor.querySelector(".pc-category");
  select.dataset.arg = editId; // 選「其他」時顯示自訂分類（onPettyCashCategoryChange）
  applyOwnerDepositOption(select);
  fillPettyCashFields(editor, item.category, item.amount, item.note);

  const actions = document.createElement("div");
  actions.className = "pr-edit-actions";
  actions.innerHTML = `
    <button type="button" class="btn-clock btn-blue" data-click="submitPettyReportEdit" data-arg="${escapeHtml(id)}">送出</button>
    <button type="button" class="btn-clock btn-gray" data-click="cancelPettyReportEdit">取消</button>`;
  editor.appendChild(actions);

  row.replaceWith(editor);
  prEditingId = id;
  editor.querySelector(".pc-amount").focus();
}

function cancelPettyReportEdit() {
  const id = prEditingId;
  prEditingId = null;
  if (!id) return;
  const editor = document.getElementById("pr-edit-" + id);
  const item = findPettyReportItem(id);
  if (!editor) return;
  if (!item) { editor.remove(); return; }
  const holder = document.createElement("div");
  holder.innerHTML = prItemHtml(item);
  editor.replaceWith(holder.firstElementChild);
}

async function submitPettyReportEdit(id) {
  const item = findPettyReportItem(id);
  const editor = document.getElementById("pr-edit-" + id);
  if (!item || !editor) return;

  const fields = readPettyCashFields(editor);
  if (fields.problem) {
    showCustomAlert("提示", fields.problem, false, true);
    return;
  }

  const before = `${item.category} $${prMoney(item.amount)}${item.note ? "（" + item.note + "）" : ""}`;
  const after = `${fields.category} $${prMoney(fields.amount)}${fields.note ? "（" + fields.note + "）" : ""}`;
  if (before === after) {
    cancelPettyReportEdit();
    return;
  }
  if (!confirm(`確定要修改這筆資料嗎？\n\n${prDayLabel(item.date)} ${item.time} ${item.name}\n修改前：${before}\n修改後：${after}`)) {
    return;
  }

  const result = await submitToAppsScript({
    action: "pettyCashEdit",
    userId: userId,
    id: id,
    category: fields.category,
    amount: fields.amount,
    note: fields.note
  }, "修改失敗");
  if (!result) return;

  showCustomAlert("修改成功", `${prDayLabel(item.date)} ${item.time}\n${after}`, true, false);
  fetchPettyCashReport(); // 重新讀取，金額合計和其他人的變動都會更新
}

// ---------- 刪除

async function deletePettyReportItem(id) {
  const item = findPettyReportItem(id);
  if (!item) return;

  const label = `${item.category} $${prMoney(item.amount)}${item.note ? "（" + item.note + "）" : ""}`;
  if (!confirm(`確定要刪除這筆資料嗎？\n\n${prDayLabel(item.date)} ${item.time} ${item.name}\n${label}\n\n刪除後無法復原。`)) {
    return;
  }

  const result = await submitToAppsScript({ action: "pettyCashDelete", userId: userId, id: id }, "刪除失敗");
  if (!result) return;

  showCustomAlert("刪除成功", `${prDayLabel(item.date)} ${item.time}\n${label}`, true, false);
  fetchPettyCashReport();
}

// ---------- 小工具

function prMoney(value) {
  return Number(value).toLocaleString();
}

// "2026-12-12" → "2026/12/12 (六)"
function prDayLabel(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const weekday = PR_WEEKDAYS[new Date(year, month - 1, day).getDay()];
  return `${dateStr.replace(/-/g, "/")} (${weekday})`;
}
