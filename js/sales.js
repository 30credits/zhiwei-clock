// 每日銷售紀錄

async function showSalesForm() {
  hideAllViews();
  document.getElementById("sales-form").style.display = "block";
  document.getElementById("page-subtitle").innerText = "每日銷售紀錄";

  document.getElementById("sales-soup").value = "";
  document.getElementById("sales-rice").value = "";
  document.getElementById("sales-remain-soup").value = "";
  document.getElementById("sales-remain-rice").value = "";
  document.getElementById("sales-expense").value = "";
  document.getElementById("sales-note").value = "";

  fetchTodaySalesSummary();
}

async function fetchTodaySalesSummary() {
  const summaryDiv = document.getElementById("today-sales-summary");
  summaryDiv.innerText = "讀取今日已登記紀錄...";

  const now = new Date();
  const monthDayStr = `${now.getMonth() + 1}/${now.getDate()}`;

  try {
    const url = gasUrl + "?action=getTodaySales";
    const res = await gasFetch(url);
    const result = await res.json();

    if (result.success) {
      const data = result.data;
      const soupText = data.soupList.length > 0 ? escapeHtml(data.soupList.join(" + ")) : "無";
      const riceText = data.riceList.length > 0 ? escapeHtml(data.riceList.join(" + ")) : "無";
      const expenseText = data.expenseList.length > 0 ? escapeHtml(data.expenseList.join("  ")) : "無";

      // 計算目前淨總數
      const soupTotal = Math.round((data.totalSoup || 0) * 100) / 100;
      const riceTotal = Math.round((data.totalRice || 0) * 100) / 100;

      summaryDiv.innerHTML = `
        <strong>📌 今日 ${monthDayStr} 已記錄：</strong><br>
        • 羹 = ${soupText} <b>(共 ${soupTotal} )</b><br>
        • 飯 = ${riceText} <b>(共 ${riceTotal})</b><br>
        • 支出金額 = ${expenseText}
      `;
    } else {
      summaryDiv.innerText = `📌 今日 ${monthDayStr} 尚無登記紀錄`;
    }
  } catch (e) {
    summaryDiv.innerText = `📌 今日 ${monthDayStr} 紀錄讀取失敗`;
  }
}

async function submitSales() {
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
      soupCount: soupCount || 0,
      riceCount: riceCount || 0,
      expense: expense || 0,
      note: note,
      remainSoup: remainSoup || 0,
      remainRice: remainRice || 0
    }, "登記失敗");
    if (!result) return;

    let summaryList = [];
    if (soupCount) summaryList.push("登記羹：" + soupCount);
    if (riceCount) summaryList.push("登記飯：" + riceCount);
    if (remainSoup) summaryList.push("剩餘羹：" + remainSoup);
    if (remainRice) summaryList.push("剩餘飯：" + remainRice);
    if (expense) summaryList.push("支出：$" + expense + " 元 " + (note ? '(' + note + ')' : ''));

    const msg = "每日銷售紀錄已送出！\n" + summaryList.join("\n");
    showCustomAlert("登記成功", msg, true, false);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = "確認送出";
      submitBtn.style.opacity = "1";
    }
  }
}
