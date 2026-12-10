// 薪資明細

function checkSalary() {
  hideAllViews();
  document.getElementById("salary-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "薪資明細";

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const currentMonth = `${year}-${month}`;

  const monthInput = document.getElementById("salary-month-select");
  if (!monthInput.value) {
    monthInput.value = currentMonth;
  }

  fetchSalaryData();
}

async function fetchSalaryData() {
  const selectedMonth = document.getElementById("salary-month-select").value;
  if (!selectedMonth) return;

  document.getElementById("salary-result").innerText = "查詢中...";

  try {
    const url = gasUrl
      + "?action=salary"
      + "&userId=" + encodeURIComponent(userId)
      + "&month=" + encodeURIComponent(selectedMonth);

    const response = await fetch(url);
    const result = await response.json();

    if (!result.success) {
      document.getElementById("salary-result").innerText = result.status || "查無此月份薪資紀錄";
      return;
    }

    let html = `
      <div style="text-align:left; border:1px solid #e0e0e0; border-radius:10px; padding:15px; margin:12px 0; background:#fff; white-space: pre-line; line-height: 1.6;">
        ${result.displayText}
      </div>
    `;

    document.getElementById("salary-result").innerHTML = html;

  } catch (error) {
    document.getElementById("salary-result").innerText = "查詢失敗：" + error.message;
  }
}
