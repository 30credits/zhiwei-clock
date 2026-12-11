// 薪資明細
// 店長可從「選擇員工」下拉選單查看其他員工的薪資；其他人只會看到自己的薪資。

const SALARY_MONTH_COUNT = 24; // 月份下拉選單列出最近幾個月
let salaryRequestSeq = 0; // 快速切換選單時，只顯示最後一次查詢的結果

function checkSalary() {
  hideAllViews();
  document.getElementById("salary-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "薪資明細";

  initSalaryMonthOptions();
  fetchSalaryData();
}

function initSalaryMonthOptions() {
  const select = document.getElementById("salary-month-select");
  if (select.options.length > 0) return;

  const now = new Date();
  for (let i = 0; i < SALARY_MONTH_COUNT; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const option = document.createElement("option");
    option.value = `${year}-${String(month).padStart(2, "0")}`;
    option.textContent = `${year} 年 ${month} 月`;
    select.appendChild(option);
  }
  select.selectedIndex = 0; // 預設當月
}

// 店長的「選擇員工」下拉選單。員工清單在開啟頁面時就跟著職權一起取得（見 role.js），
// 進薪資頁不用再等後台。staffList 為 null 代表不是店長，選單隱藏、只查本人。
function setSalaryStaffList(staffList) {
  const group = document.getElementById("salary-staff-group");
  const select = document.getElementById("salary-staff-select");

  if (!staffList) {
    const wasViewingOther = group.style.display !== "none" && select.value && select.value !== userId;
    group.style.display = "none";
    select.innerHTML = "";
    if (wasViewingOther && document.getElementById("salary-view").style.display !== "none") {
      fetchSalaryData(); // 原本在看別人的薪資，改回顯示本人
    }
    return;
  }

  const previous = select.value || userId;
  select.innerHTML = "";

  const self = document.createElement("option");
  self.value = userId;
  self.textContent = `${userName}（本人）`;
  select.appendChild(self);

  staffList.forEach(function(staff) {
    if (!staff || !staff.userId || staff.userId === userId) return;
    const option = document.createElement("option");
    option.value = staff.userId;
    option.textContent = staff.name + (staff.enabled ? "" : "（未啟用）");
    select.appendChild(option);
  });

  // 清單更新時保留原本選的人（那個人還在清單裡的話）
  select.value = previous;
  if (select.value !== previous) select.value = userId;
  group.style.display = "block";
}

function getSalaryTargetUserId() {
  const group = document.getElementById("salary-staff-group");
  const select = document.getElementById("salary-staff-select");
  if (group.style.display !== "none" && select.value) {
    return select.value;
  }
  return userId;
}

async function fetchSalaryData() {
  const selectedMonth = document.getElementById("salary-month-select").value;
  if (!selectedMonth) return;

  const seq = ++salaryRequestSeq;
  const targetUserId = getSalaryTargetUserId();

  document.getElementById("salary-result").innerText = "查詢中...";

  try {
    let url = gasUrl
      + "?action=salary"
      + "&userId=" + encodeURIComponent(userId)
      + "&month=" + encodeURIComponent(selectedMonth);

    if (targetUserId !== userId) {
      url += "&targetUserId=" + encodeURIComponent(targetUserId);
    }

    const response = await gasFetch(url);
    const result = await response.json();
    if (seq !== salaryRequestSeq) return;

    if (!result.success) {
      document.getElementById("salary-result").innerText = result.status || "查無此月份薪資紀錄";
      return;
    }

    let html = `
      <div style="text-align:left; border:1px solid #e0e0e0; border-radius:10px; padding:15px; margin:12px 0; background:#fff; white-space: pre-line; line-height: 1.6;">
        ${escapeHtml(result.displayText)}
      </div>
    `;

    document.getElementById("salary-result").innerHTML = html;

  } catch (error) {
    if (seq !== salaryRequestSeq) return;
    document.getElementById("salary-result").innerText = "查詢失敗：" + error.message;
  }
}
