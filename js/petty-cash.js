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

function checkCustomCategory() {
  const cat = document.getElementById("pc-category").value;
  const customGroup = document.getElementById("pc-custom-category-group");
  customGroup.style.display = (cat === "其他") ? "block" : "none";
}

function submitPettyCash() {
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

  if (!submitToAppsScript({
    action: "pettyCash",
    name: userName,
    userId: userId,
    category: category,
    amount: amount,
    note: note
  })) return;

  const isDeposit = (category === "店主入金");
  const actionText = isDeposit ? "入金" : "支出";

  setTimeout(async () => {
    try {
      const url = gasUrl + "?action=getPettyCashBalance";
      const res = await gasFetch(url);
      const data = await res.json();
      let balanceMsg = (data && data.success) ? `\n💰 目前買菜金餘額：$${Number(data.balance).toLocaleString()} 元` : "";
      
      showCustomAlert("記帳成功", `${actionText}項目：${category}\n金額：$${Number(amount).toLocaleString()} 元${balanceMsg}`, true, false);
    } catch(e) {
      showCustomAlert("記帳已送出", `${actionText}項目：${category}\n金額：$${Number(amount).toLocaleString()} 元`, true, false);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerText = "確認送出";
        submitBtn.style.opacity = "1";
      }
    }
  }, 800);
}
