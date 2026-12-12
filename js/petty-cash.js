// 買菜金記帳：畫面上有多個輸入區塊，每個區塊是一筆（分類、金額、備註）。
// 按送出時把所有區塊放在同一個請求（items）一次送給後台；後台在試算表上一筆寫一列。
// 後台整批檢查，有一筆不對就全部不寫，所以失敗時畫面上的資料原封不動，修正後再送即可。

const PC_DEFAULT_ROWS = 5;
const PC_MAX_ITEMS = 30; // 和後台 PETTY_CASH_MAX_ITEMS 一致
let pcRowSeq = 0;
// 「店主入金」選項是否開放（依職權，見 role.js）；之後新增的區塊也要照這個設定
let pcOwnerDepositEnabled = false;

function showPettyCashForm() {
  hideAllViews();
  document.getElementById("petty-cash-form").style.display = "block";
  document.getElementById("page-subtitle").innerText = "買菜金記帳";
  resetPettyCashRows();
}

function resetPettyCashRows() {
  document.getElementById("pc-rows").innerHTML = "";
  for (let i = 0; i < PC_DEFAULT_ROWS; i++) addPettyCashRow();
}

function addPettyCashRow() {
  const template = document.getElementById("pc-row-template");
  const row = template.content.firstElementChild.cloneNode(true);
  const rowId = "pc-row-" + (++pcRowSeq);
  row.id = rowId;
  // 刪除鈕、分類選單用 data-arg 指到自己所在的區塊（見 events.js）
  row.querySelector(".pc-row-delete").dataset.arg = rowId;
  row.querySelector(".pc-category").dataset.arg = rowId;
  applyOwnerDepositOption(row.querySelector(".pc-category"));
  document.getElementById("pc-rows").appendChild(row);
  return row;
}

function removePettyCashRow(rowId) {
  const row = document.getElementById(rowId);
  if (row) row.remove();
}

function onPettyCashCategoryChange(rowId) {
  const row = document.getElementById(rowId);
  if (!row) return;
  const isCustom = row.querySelector(".pc-category").value === "其他";
  row.querySelector(".pc-custom-category-group").style.display = isCustom ? "block" : "none";
}

// 「店主入金」只給店長、管理員：選單預設沒有這個選項，依職權加入或移除（見 role.js）。
// （後台也會檢查，員工就算自己送出店主入金也會被拒絕）
function setOwnerDepositEnabled(enabled) {
  pcOwnerDepositEnabled = !!enabled;
  document.querySelectorAll("#pc-rows .pc-category").forEach(applyOwnerDepositOption);
}

function applyOwnerDepositOption(select) {
  const existing = select.querySelector('option[value="店主入金"]');

  if (!pcOwnerDepositEnabled) {
    if (!existing) return;
    if (select.value === "店主入金") select.value = "";
    existing.remove();
    return;
  }

  if (existing) return;
  const option = document.createElement("option");
  option.value = "店主入金";
  option.textContent = "💵 店主入金 (+錢)";
  select.insertBefore(option, select.querySelector('option[value="其他"]'));
}

// 金額欄只能輸入數字（大於 0 的整數）。
// 打字或貼上的內容只要有負號、小數點、逗號等非數字，就退回上一個正確的值並提示，
// 不偷偷刪掉那個字元（不然「12.5」會默默變成 125）。
// 中文輸入法的全形數字（１２０）轉成半形；輸入法還在選字時不動，等選完再檢查。
// （欄位是 type="text" + inputmode="numeric"，手機會跳數字鍵盤；type="number" 擋不住負號和小數點）
function cleanPettyCashAmount(event) {
  const input = event.target;
  if (!input.classList || !input.classList.contains("pc-amount")) return;
  if (event.isComposing) return;
  const value = input.value.replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0));
  if (/^[0-9]*$/.test(value)) {
    if (value !== input.value) input.value = value;
    input.dataset.lastValid = value;
    return;
  }
  input.value = input.dataset.lastValid || "";
  showPettyCashAmountHint(input);
}
document.addEventListener("input", cleanPettyCashAmount);
document.addEventListener("compositionend", cleanPettyCashAmount);

function showPettyCashAmountHint(input) {
  // 記帳的區塊（.pc-row）或買菜金報告的編輯欄（.pr-edit，見 petty-report.js）
  const row = input.closest(".pc-row, .pr-edit");
  const hint = row && row.querySelector(".pc-amount-hint");
  if (!hint) return;
  hint.style.display = "block";
  clearTimeout(hint._timer);
  hint._timer = setTimeout(() => { hint.style.display = "none"; }, 2500);
}

// 讀出一組欄位（記帳的區塊、報告的編輯欄共用）：
// { blank: 完全沒填, problem: 有問題時的說明, category, amount, note }
function readPettyCashFields(container) {
  const selected = container.querySelector(".pc-category").value;
  const custom = container.querySelector(".pc-custom-category").value.trim();
  const amount = container.querySelector(".pc-amount").value.trim();
  const note = container.querySelector(".pc-note").value.trim();

  const blank = !selected && !amount && !note;
  let problem = "";
  if (!selected) {
    problem = "請選擇分類";
  } else if (selected === "其他" && !custom) {
    problem = "請輸入自訂分類名稱";
  } else if (!/^[0-9]+$/.test(amount) || !(Number(amount) > 0)) {
    problem = "金額請輸入大於 0 的整數";
  }
  const category = selected === "其他" ? custom : selected;
  return { blank, problem, category, amount, note };
}

// 把一筆資料填進一組欄位；分類不在選單裡（以前自行輸入的）就選「其他」並填進自訂分類
function fillPettyCashFields(container, category, amount, note) {
  const select = container.querySelector(".pc-category");
  const inList = category && [...select.options].some(option => option.value === category && option.value !== "其他");
  select.value = inList ? category : "其他";
  container.querySelector(".pc-custom-category").value = inList ? "" : category;
  container.querySelector(".pc-custom-category-group").style.display = inList ? "none" : "block";
  // 舊資料可能有小數：金額欄留空，提示原本的金額，請店長改成整數（不自動四捨五入）
  const amountInput = container.querySelector(".pc-amount");
  const amountText = String(amount);
  const isInteger = /^[0-9]+$/.test(amountText);
  amountInput.value = isInteger ? amountText : "";
  amountInput.dataset.lastValid = amountInput.value;
  if (!isInteger) amountInput.placeholder = `原本 ${amountText}，請改成整數`;
  container.querySelector(".pc-note").value = note || "";
}

// 讀出所有區塊；完全沒填的區塊略過，有填一半的回報第幾筆缺什麼
function collectPettyCashEntries() {
  const rows = Array.from(document.querySelectorAll("#pc-rows .pc-row"));
  const entries = [];
  const problems = [];

  rows.forEach((row, index) => {
    row.classList.remove("pc-row-error");
    const fields = readPettyCashFields(row);
    if (fields.blank) return;

    if (fields.problem) {
      row.classList.add("pc-row-error");
      problems.push(`第 ${index + 1} 筆：${fields.problem}`);
      return;
    }
    entries.push({ row, blockNumber: index + 1, category: fields.category, amount: fields.amount, note: fields.note });
  });

  return { entries, problems };
}

async function submitPettyCash() {
  if (isSubmitting) return;

  const { entries, problems } = collectPettyCashEntries();
  if (problems.length) {
    showCustomAlert("提示", problems.join("\n"), false, true);
    return;
  }
  if (!entries.length) {
    showCustomAlert("提示", "請至少填寫一筆分類和金額！", false, true);
    return;
  }
  if (entries.length > PC_MAX_ITEMS) {
    showCustomAlert("提示", `一次最多記帳 ${PC_MAX_ITEMS} 筆，請分次送出。`, false, true);
    return;
  }
  if (!requireFreshLogin()) return;

  const submitBtn = document.getElementById("pc-submit");
  submitBtn.disabled = true;
  submitBtn.innerText = "⏳ 傳送中，請勿重複點擊...";
  submitBtn.style.opacity = "0.6";
  setSubmitting(true);

  let outcome;
  try {
    outcome = await postToAppsScript({
      action: "pettyCash",
      name: userName,
      userId: userId,
      items: entries.map(e => ({ category: e.category, amount: e.amount, note: e.note }))
    });
  } finally {
    setSubmitting(false);
    submitBtn.disabled = false;
    submitBtn.innerText = "確認送出";
    submitBtn.style.opacity = "1";
  }

  if (outcome.error) {
    showCustomAlert("記帳失敗", pettyCashErrorMessage(outcome, entries), false, true);
    return;
  }

  const result = outcome.result;
  const lines = entries.map(e => {
    const sign = e.category === "店主入金" ? "+" : "";
    return `・${e.category}：${sign}$${Number(e.amount).toLocaleString()} 元`;
  });
  // 後台會直接回傳記帳後的餘額，不用再查一次
  const balanceMsg = (result.currentBalance !== undefined)
    ? `\n💰 目前買菜金餘額：$${Number(result.currentBalance).toLocaleString()} 元`
    : "";
  showCustomAlert("記帳成功", `已記帳 ${entries.length} 筆\n${lines.join("\n")}${balanceMsg}`, true, false);
  // 留在記帳頁，回到預設的空白區塊，避免重複送出同一批
  resetPettyCashRows();
}

// 後台的錯誤訊息轉成使用者看得懂的說法
function pettyCashErrorMessage(outcome, entries) {
  let message = outcome.error;
  // 舊後台不認得 items，會回「請選擇記帳項目」（什麼都沒寫入）
  if (message === "請選擇記帳項目") {
    return "後台尚未更新，暫時無法一次送出多筆，這次沒有記到任何一筆。\n請通知管理員。";
  }
  // 後台的「第 N 筆」是送出的順序（空白區塊不送），換成畫面上的區塊編號並標紅框
  message = message.replace(/^第 (\d+) 筆/, (match, n) => {
    const entry = entries[Number(n) - 1];
    if (!entry) return match;
    entry.row.classList.add("pc-row-error");
    return `第 ${entry.blockNumber} 筆`;
  });
  if (outcome.uncertain) return message;
  return message + "\n\n這次沒有記到任何一筆，畫面上的資料都還在，修正後再按一次送出即可。";
}
