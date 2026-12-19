// 點單紀錄（只有店長看得到，見 role.js）：上方選日期（有資料的日期和今天），
// MENU 每個品項一行「品項按鈕（+1）｜數量｜−（-1）」，按「送出紀錄」加到選的那一天
// （同一天同一品項累加；可以減，但加完不能小於 0）。查看數量在「點單統計」（order-stats.js）。
// 權限、檢查都在後台（orders.gs），這裡只負責畫面。

let oeLoadSeq = 0;
let oeMenu = [];       // 輸入區的品項（後台 MENU）

function showOrderEntry() {
  hideAllViews();
  document.getElementById("order-entry-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "點單紀錄";
  loadOrderEntry();
}

// 顯示「店長才有」的點單紀錄入口（見 role.js applyRole）
function setOrderEntryEnabled(enabled) {
  const button = document.getElementById("order-entry-button");
  if (button) button.style.display = enabled ? "flex" : "none";
  const view = document.getElementById("order-entry-view");
  if (!enabled && view && view.style.display !== "none") showHomeMenu();
}

// 讀 MENU 和日期清單（每次進來都重新讀，MENU 有改就會更新）
async function loadOrderEntry() {
  const select = document.getElementById("oe-date-select");
  const status = document.getElementById("oe-status");
  const form = document.getElementById("oe-form");
  const seq = ++oeLoadSeq;
  if (!oeMenu.length) {
    status.innerText = "讀取中...";
    status.style.display = "block";
    form.style.display = "none";
  }

  try {
    const result = await fetchOrderRecordsData(select.value);
    if (seq !== oeLoadSeq) return;
    if (result.error) {
      status.innerText = result.error;
      status.style.display = "block";
      form.style.display = "none";
      return;
    }
    const data = result.data;
    if (!data.canEdit || !Array.isArray(data.menu) || !data.menu.length) {
      status.innerText = data.canEdit ? "MENU 沒有品項" : "只有店長可以使用點單紀錄";
      status.style.display = "block";
      form.style.display = "none";
      return;
    }
    fillOrderDateSelect(select, data.dates, data.date);
    renderOrderEntry(data.menu);
    status.style.display = "none";
    form.style.display = "block";
  } catch (error) {
    if (seq !== oeLoadSeq) return;
    if (!oeMenu.length) status.innerText = "讀取失敗：" + error.message;
  }
}

// 品項清單有變才重畫，已經輸入的數字照品項保留
function renderOrderEntry(menu) {
  const same = menu.length === oeMenu.length &&
    menu.every((m, i) => m.itemId === oeMenu[i].itemId && m.name === oeMenu[i].name);
  if (same) return;

  const kept = {};
  document.querySelectorAll("#oe-rows .or-qty").forEach(input => { kept[input.dataset.itemId] = input.value; });
  oeMenu = menu.slice();

  document.getElementById("oe-rows").innerHTML = oeMenu.map(m => {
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
    const input = orderQtyInput(id);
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
  return oeMenu
    .map(m => {
      const input = orderQtyInput(m.itemId);
      return { itemId: m.itemId, name: m.name, qty: input ? readOrderQty(input) : 0 };
    })
    .filter(entry => entry.qty !== 0);
}

function clearOrderEntries() {
  document.querySelectorAll("#oe-rows .or-qty").forEach(input => setOrderQty(input, 0));
}

function orderEntryLine(entry) {
  return `${entry.name} ${entry.qty > 0 ? "+" : ""}${entry.qty}`;
}

async function submitOrderRecords() {
  if (!oeMenu.length || isSubmitting) return;
  await closeKeyboard(); // 數字鍵盤會擋住提示和確認視窗

  const select = document.getElementById("oe-date-select");
  const date = select.value;
  if (!date) {
    showCustomAlert("提示", "請選擇日期", false, true);
    return;
  }
  const entries = collectOrderEntries();
  if (entries.length === 0) {
    showCustomAlert("提示", "請先輸入數量（點品項名稱可以 +1）", false, true);
    return;
  }

  const lines = entries.map(orderEntryLine).join("\n");
  if (!confirm(`確定要送出 ${prDayLabel(date)} 的點單紀錄嗎？\n\n${lines}`)) return;

  const result = await submitToAppsScript({
    action: "orderRecordAdd",
    userId: userId,
    date: date,
    items: entries.map(entry => ({ itemId: entry.itemId, qty: entry.qty }))
  });
  if (!result) return; // 失敗原因已經顯示，輸入的數字保留

  clearOrderEntries();
  const report = result.report;
  if (isOrderRecordsData(report)) fillOrderDateSelect(select, report.dates, date);
  showCustomAlert("送出成功", `${prDayLabel(date)}\n${lines}`, true, false);
}
