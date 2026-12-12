// 買菜金記帳

function showPettyCashForm() {
  hideAllViews();
  document.getElementById("petty-cash-form").style.display = "block";
  document.getElementById("page-subtitle").innerText = "買菜金記帳";

  document.getElementById("pc-category").value = "菜";
  document.getElementById("pc-custom-category").value = "";
  document.getElementById("pc-amount").value = "";
  document.getElementById("pc-note").value = "";
  checkCustomCategory();
}

// 「店主入金」只給店長、管理員：選單預設沒有這個選項，依職權加入或移除（見 role.js）。
// （後台也會檢查，員工就算自己送出店主入金也會被拒絕）
function setOwnerDepositEnabled(enabled) {
  const select = document.getElementById("pc-category");
  if (!select) return;
  const existing = select.querySelector('option[value="店主入金"]');

  if (!enabled) {
    if (!existing) return;
    const wasSelected = select.value === "店主入金";
    existing.remove();
    if (wasSelected) {
      select.value = "菜";
      checkCustomCategory();
    }
    return;
  }

  if (existing) return;
  const option = document.createElement("option");
  option.value = "店主入金";
  option.textContent = "💵 店主入金 (+錢)";
  select.insertBefore(option, select.querySelector('option[value="其他"]'));
}

function checkCustomCategory() {
  const cat = document.getElementById("pc-category").value;
  const customGroup = document.getElementById("pc-custom-category-group");
  customGroup.style.display = (cat === "其他") ? "block" : "none";
}

async function submitPettyCash() {
  let category = document.getElementById("pc-category").value;
  const customCategory = document.getElementById("pc-custom-category").value.trim();
  const amount = document.getElementById("pc-amount").value;
  const note = document.getElementById("pc-note").value.trim();

  if (category === "其他") {
    if (!customCategory) {
      showCustomAlert("提示", "請輸入自訂分類名稱！", false, true);
      return;
    }
    category = customCategory;
  }

  if (!amount || Number(amount) <= 0) {
    showCustomAlert("提示", "請輸入正確的金額！", false, true);
    return;
  }

  const submitBtn = document.querySelector("#petty-cash-form .btn-blue");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = "⏳ 傳送中，請勿重複點擊...";
    submitBtn.style.opacity = "0.6";
  }

  try {
    const result = await submitToAppsScript({
      action: "pettyCash",
      name: userName,
      userId: userId,
      category: category,
      amount: amount,
      note: note
    }, "記帳失敗");
    if (!result) return;

    const isDeposit = (category === "店主入金");
    const actionText = isDeposit ? "入金" : "支出";
    // 後台會直接回傳記帳後的餘額，不用再查一次
    const balanceMsg = (result.currentBalance !== undefined)
      ? `\n💰 目前買菜金餘額：$${Number(result.currentBalance).toLocaleString()} 元`
      : "";

    showCustomAlert("記帳成功", `${actionText}項目：${category}\n金額：$${Number(amount).toLocaleString()} 元${balanceMsg}`, true, false);

    // 留在記帳頁：清掉金額和備註（分類保留，方便連續記同類），避免重複送出同一筆
    document.getElementById("pc-amount").value = "";
    document.getElementById("pc-note").value = "";
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = "確認送出";
      submitBtn.style.opacity = "1";
    }
  }
}
