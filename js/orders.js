// 點單紀錄：所有人都看得到。上方選日期（有資料的日期和今天，只到今天），下面列出那一天每個品項的數量，
// 最後是總客單、總便當數（Item_id 6～23）、總羹數（Item_id 1～3）。
// 店長另外有輸入區：MENU 每個品項一行「品項按鈕（+1）｜數量｜−（-1）」，按「送出紀錄」加到上方選的那一天
// （同一天同一品項累加；可以減，但加完不能小於 0）。
// 權限、計算、檢查都在後台（orders.gs），這裡只負責畫面。輸入區要等後台說是店長（canEdit）才出現。

let orRequestSeq = 0;  // 快速切換日期時，只顯示最後一次查詢的結果
let orData = null;     // 目前畫面上的資料
let orMenu = [];       // 店長輸入區的品項（後台 MENU）

function showOrderRecords() {
  hideAllViews();
  document.getElementById("orders-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "點單紀錄";
  fetchOrderRecords();
}

async function fetchOrderRecords() {
  const date = document.getElementById("or-date-select").value;
  const seq = ++orRequestSeq;
  const list = document.getElementById("or-list");
  orData = null;
  list.innerText = "查詢中...";

  try {
    const url = gasUrl + "?action=orderRecords&userId=" + encodeURIComponent(userId) + (date ? "&date=" + encodeURIComponent(date) : "");
    const response = await gasFetch(url);
    const result = await response.json();
    if (seq !== orRequestSeq) return;

    if (!result.success) {
      list.innerText = result.status === "未知的查詢"
        ? "後台尚未更新，暫時無法使用點單紀錄。"
        : "查詢失敗：" + (result.status || "後台沒有說明原因");
      return;
    }
    if (!showOrderData(result)) {
      list.innerText = "後台尚未更新，暫時無法使用點單紀錄。";
    }
  } catch (error) {
    if (seq !== orRequestSeq) return;
    list.innerText = "查詢失敗：" + error.message;
  }
}

// 顯示一份資料（查詢的結果，或送出後後台一起帶回來的）。格式不對回傳 false
function showOrderData(result) {
  if (!result || !result.date || !Array.isArray(result.dates) || !Array.isArray(result.items) ||
      typeof result.customers !== "number" || typeof result.bentoTotal !== "number" || typeof result.soupTotal !== "number") {
    return false;
  }
  orData = result;
  fillOrderDates(result.dates, result.date);
  renderOrderList();

  if (Array.isArray(result.menu)) renderOrderEntry(result.menu);
  document.getElementById("or-entry").style.display = (result.canEdit && orMenu.length) ? "block" : "none";
  return true;
}

// 日期下拉選單：後台回傳的日期（含今天，新的在前），顯示成「2026/12/19 (六)」
function fillOrderDates(dates, selected) {
  const select = document.getElementById("or-date-select");
  const current = [...select.options].map(option => option.value).join();
  if (current !== dates.join()) {
    select.innerHTML = "";
    dates.forEach(date => {
      const option = document.createElement("option");
      option.value = date;
      option.textContent = prDayLabel(date);
      select.appendChild(option);
    });
  }
  select.value = selected;
}

function renderOrderList() {
  const list = document.getElementById("or-list");
  if (!orData.hasData) {
    list.innerHTML = '<div class="records-empty">這一天沒有點單紀錄</div>';
    return;
  }
  const row = (name, total, extraClass = "") =>
    `<div class="or-item ${extraClass}"><span class="or-name">${escapeHtml(name)}</span><span class="or-total">${Number(total).toLocaleString()}</span></div>`;

  list.innerHTML =
    orData.items.map(item => row(item.name, item.total)).join("") +
    row("總客單", orData.customers, "is-customers") +
    row("總便當數", orData.bentoTotal, "is-summary") +
    row("總羹數", orData.soupTotal, "is-summary");
}

// ---------- 店長輸入區

// 品項清單有變才重畫，已經輸入的數字照品項保留
function renderOrderEntry(menu) {
  const same = menu.length === orMenu.length &&
    menu.every((m, i) => m.itemId === orMenu[i].itemId && m.name === orMenu[i].name);
  if (same) return;

  const kept = {};
  document.querySelectorAll("#or-entry-rows .or-qty").forEach(input => { kept[input.dataset.itemId] = input.value; });
  orMenu = menu.slice();

  const rows = document.getElementById("or-entry-rows");
  rows.innerHTML = orMenu.map(m => {
    const id = escapeHtml(m.itemId);
    const name = escapeHtml(m.name);
    return `
      <div class="or-entry-row">
        <button type="button" class="or-item-btn" data-click="incOrderQty" data-arg="${id}">${name}</button>
        <input class="or-qty" id="or-qty-${id}" data-item-id="${id}" type="text" inputmode="numeric" maxlength="5"
               autocomplete="off" placeholder="0" aria-label="${name} 數量">
        <button type="button" class="or-minus-btn" data-click="decOrderQty" data-arg="${id}" aria-label="${name} 減 1">−</button>
      </div>`;
  }).join("");

  Object.keys(kept).forEach(id => {
    const input = document.getElementById("or-qty-" + id);
    if (input) setOrderQty(input, kept[id] === "" ? 0 : Number(kept[id]) || 0);
  });
}

function orderQtyInput(itemId) {
  return document.getElementById("or-qty-" + itemId);
}

// 輸入框裡的數字（空白、只有負號都當 0）
function readOrderQty(input) {
  const value = Number(input.value);
  return Number.isInteger(value) ? value : 0;
}

function setOrderQty(input, qty) {
  qty = Math.max(-9999, Math.min(9999, qty));
  input.value = qty === 0 ? "" : String(qty);
  input.dataset.lastValid = input.value;
  input.classList.toggle("is-negative", qty < 0);
}

function incOrderQty(itemId) {
  const input = orderQtyInput(itemId);
  if (input) setOrderQty(input, readOrderQty(input) + 1);
}

function decOrderQty(itemId) {
  const input = orderQtyInput(itemId);
  if (input) setOrderQty(input, readOrderQty(input) - 1);
}

// 數量欄只能輸入整數（可以有負號，用來修正）；其他字元退回上一個正確的值。
// 全形數字轉半形；輸入法還在選字時不動，等選完再檢查。
function cleanOrderQty(event) {
  const input = event.target;
  if (!input.classList || !input.classList.contains("or-qty")) return;
  if (event.isComposing) return;
  const value = input.value
    .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[－−]/g, "-");
  if (/^-?[0-9]{0,4}$/.test(value)) {
    if (value !== input.value) input.value = value;
    input.dataset.lastValid = value;
  } else {
    input.value = input.dataset.lastValid || "";
  }
  input.classList.toggle("is-negative", readOrderQty(input) < 0);
}
document.addEventListener("input", cleanOrderQty);
document.addEventListener("compositionend", cleanOrderQty);

function collectOrderEntries() {
  return orMenu
    .map(m => {
      const input = orderQtyInput(m.itemId);
      return { itemId: m.itemId, name: m.name, qty: input ? readOrderQty(input) : 0 };
    })
    .filter(entry => entry.qty !== 0);
}

function clearOrderEntries() {
  document.querySelectorAll("#or-entry-rows .or-qty").forEach(input => setOrderQty(input, 0));
}

function orderEntryLine(entry) {
  return `${entry.name} ${entry.qty > 0 ? "+" : ""}${entry.qty}`;
}

async function submitOrderRecords() {
  if (!orData || !orData.canEdit) return;
  if (isSubmitting) return;
  await closeKeyboard(); // 數字鍵盤會擋住提示和確認視窗

  const entries = collectOrderEntries();
  if (entries.length === 0) {
    showCustomAlert("提示", "請先輸入數量（點品項名稱可以 +1）", false, true);
    return;
  }

  const date = orData.date;
  const lines = entries.map(orderEntryLine).join("\n");
  if (!confirm(`確定要送出 ${prDayLabel(date)} 的點單紀錄嗎？\n\n${lines}`)) return;
  if (!requireFreshLogin()) return;

  const seq = orRequestSeq; // 送出期間換了日期，就不用這份資料蓋掉
  setSubmitting(true);
  let outcome;
  try {
    outcome = await postToAppsScript({
      action: "orderRecordAdd",
      userId: userId,
      date: date,
      items: entries.map(entry => ({ itemId: entry.itemId, qty: entry.qty }))
    });
  } finally {
    setSubmitting(false);
  }

  if (outcome.error) {
    showCustomAlert("送出失敗", outcome.error, false, true);
    if (outcome.uncertain && seq === orRequestSeq) fetchOrderRecords();
    return;
  }

  clearOrderEntries();
  const report = outcome.result.report;
  if (seq === orRequestSeq) {
    if (report && showOrderData(report)) {
      orRequestSeq++; // 之前還在查詢中的結果比較舊，不要再顯示
    } else {
      fetchOrderRecords();
    }
  }
  showCustomAlert("送出成功", `${prDayLabel(date)}\n${lines}`, true, false);
}
