// 請假與加班：請假、加班、特休查詢、主管審核

function toggleLeaveTimeInputs() {
  const mode = document.getElementById("leave-mode").value;
  const startGroup = document.getElementById("leave-start-time-group");
  const endGroup = document.getElementById("leave-end-time-group");
  if (mode === "整天") {
    startGroup.style.display = "none";
    endGroup.style.display = "none";
  } else {
    startGroup.style.display = "block";
    endGroup.style.display = "block";
  }
}

function showLeaveForm() {
  hideAllViews();
  document.getElementById("leave-form").style.display = "block";
  document.getElementById("page-subtitle").innerText = "請填寫請假申請";
  toggleLeaveTimeInputs();
}

async function submitLeave() {
  const leaveMode = document.getElementById("leave-mode").value;
  const leaveType = document.getElementById("leave-type").value;
  const startDate = document.getElementById("leave-start").value;
  const startTime = document.getElementById("leave-start-time").value;
  const endDate = document.getElementById("leave-end").value;
  const endTime = document.getElementById("leave-end-time").value;
  const reason = document.getElementById("leave-reason").value.trim();

  if (!startDate) { showCustomAlert("提示", "請選擇開始日期", false, true); return; }
  if (leaveMode === "時段" && !startTime) { showCustomAlert("提示", "請選擇開始時間", false, true); return; }
  if (!endDate) { showCustomAlert("提示", "請選擇結束日期", false, true); return; }
  if (leaveMode === "時段" && !endTime) { showCustomAlert("提示", "請選擇結束時間", false, true); return; }
  if (!reason) { showCustomAlert("提示", "請輸入請假原因", false, true); return; }

  const result = await submitToAppsScript({
    action: "leave",
    name: userName,
    userId: userId,
    leaveMode: leaveMode,
    leaveType: leaveType,
    startDate: startDate,
    startTime: startTime || "00:00",
    endDate: endDate,
    endTime: endTime || "23:59",
    reason: reason
  }, "請假申請失敗");
  if (!result) return;

  showCustomAlert("申請已送出", "請假申請已送出，狀態：待審核", true, false);

  document.getElementById("leave-start").value = "";
  document.getElementById("leave-start-time").value = "";
  document.getElementById("leave-end").value = "";
  document.getElementById("leave-end-time").value = "";
  document.getElementById("leave-reason").value = "";
}

function showOvertimeForm() {
  hideAllViews();
  document.getElementById("overtime-form").style.display = "block";
  document.getElementById("page-subtitle").innerText = "請填寫加班申請";
}

async function submitOvertime() {
  const overtimeDate = document.getElementById("overtime-date").value;
  const startTime = document.getElementById("overtime-start-time").value;
  const endTime = document.getElementById("overtime-end-time").value;
  const reason = document.getElementById("overtime-reason").value.trim();

  if (!overtimeDate) { showCustomAlert("提示", "請選擇加班日期", false, true); return; }
  if (!startTime) { showCustomAlert("提示", "請選擇開始時間", false, true); return; }
  if (!endTime) { showCustomAlert("提示", "請選擇結束時間", false, true); return; }
  if (!reason) { showCustomAlert("提示", "請輸入加班原因", false, true); return; }

  const result = await submitToAppsScript({
    action: "overtime",
    name: userName,
    userId: userId,
    overtimeDate: overtimeDate,
    startTime: startTime,
    endTime: endTime,
    reason: reason
  }, "加班申請失敗");
  if (!result) return;

  showCustomAlert("申請已送出", "加班申請已送出，狀態：待審核", true, false);

  document.getElementById("overtime-date").value = "";
  document.getElementById("overtime-start-time").value = "";
  document.getElementById("overtime-end-time").value = "";
  document.getElementById("overtime-reason").value = "";
}

async function checkAnnualLeave() {
  hideAllViews();
  document.getElementById("annual-leave-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "特休查詢";
  document.getElementById("annual-leave-result").innerText = "查詢中...";

  try {
    const url = gasUrl
      + "?action=annualLeave"
      + "&userId=" + encodeURIComponent(userId);

    const response = await gasFetch(url);
    const textData = await response.text();

    if (textData.startsWith("<")) {
      document.getElementById("annual-leave-result").innerText = "系統連線忙碌中，請稍候重試！";
      return;
    }

    const result = JSON.parse(textData);

    if (result.success) {
      document.getElementById("annual-leave-result").innerHTML =
        `<b>年度：</b>${escapeHtml(result.year)} 年<br>` +
        `<b>總特休：</b>${escapeHtml(result.totalDays)} 天 (${escapeHtml(result.totalHours)} 小時)<br>` +
        `<b>已使用：</b>${escapeHtml(result.usedHours)} 小時<br>` +
        `<b style="color: #198754; font-size: 16px;">剩餘特休：${escapeHtml(result.displayText)} (${escapeHtml(result.remainingHours)} 小時)</b>`;
    } else {
      document.getElementById("annual-leave-result").innerText =
        result.status || "查詢失敗";
    }
  } catch (error) {
    document.getElementById("annual-leave-result").innerText = "查詢失敗，請重試。";
  }
}

async function checkReviewerPermission() {
  try {
    const url = gasUrl
      + "?action=pendingLeaves"
      + "&userId=" + encodeURIComponent(userId);

    const response = await gasFetch(url);
    const result = await response.json();

    if (result.success) {
      // 後台只對店長、管理員回傳成功
      const btn = document.getElementById("review-leave-button");
      if (btn) {
        btn.style.display = "flex";
      }
      enableOwnerDeposit();
    }
  } catch (error) {
    console.log("審核權限檢查失敗", error);
  }
}

async function showLeaveReview() {
  hideAllViews();
  document.getElementById("leave-review-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "主管審核";
  document.getElementById("leave-review-list").innerText = "讀取中...";

  try {
    const url = gasUrl
      + "?action=pendingLeaves"
      + "&userId=" + encodeURIComponent(userId);

    const response = await gasFetch(url);
    const result = await response.json();

    if (!result.success) {
      document.getElementById("leave-review-list").innerText =
        result.status || "無法讀取審核資料";
      return;
    }

    const items = result.items || [];

    if (items.length === 0) {
      document.getElementById("leave-review-list").innerText = "目前沒有待審核事項";
      return;
    }

    pendingReviewItems = items;
    let html = "";

    items.forEach(function(item, index) {
      const isOvertime = (item.type === "加班");
      const isMissedClock = (item.type === "補卡");
      let tagColor = "#0d6efd";
      if (isOvertime) tagColor = "#20c997";
      if (isMissedClock) tagColor = "#198754";

      html += `
        <div style="text-align:left; border:1px solid #e0e0e0; border-radius:10px; padding:15px; margin:12px 0; background-color:#fff;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-size:16px; font-weight:bold;">${escapeHtml(item.name)}</span>
            <span style="background:${tagColor}; color:#fff; font-size:12px; padding:3px 8px; border-radius:12px;">${escapeHtml(item.type)} - ${escapeHtml(item.subType)}</span>
          </div>
          <div style="font-size:14px; color:#444; margin-bottom:4px;"><strong>時間：</strong>${escapeHtml(item.startDate)} ${escapeHtml(item.startTime)} ~ ${escapeHtml(item.endDate)} ${escapeHtml(item.endTime)}</div>
          ${(!isOvertime && !isMissedClock) ? `<div style="font-size:14px; color:#444; margin-bottom:4px;"><strong>請假時數：</strong>${escapeHtml(item.hours)} 小時</div>` : ''}
          <div style="font-size:14px; color:#444; margin-bottom:12px;"><strong>原因：</strong>${escapeHtml(item.reason)}</div>
          <button class="btn-clock btn-on" style="margin:5px 0;" data-click="reviewItem" data-arg="${index}" data-arg2="已核准">核准</button>
          <button class="btn-clock btn-off" style="margin:5px 0;" data-click="reviewItem" data-arg="${index}" data-arg2="已駁回">駁回</button>
        </div>
      `;
    });

    document.getElementById("leave-review-list").innerHTML = html;

  } catch (error) {
    document.getElementById("leave-review-list").innerText =
      "讀取失敗：" + error.message;
  }
}

// 待審清單：按鈕只帶清單裡的序號，工作表名稱與列號從這裡取，不經過 HTML
let pendingReviewItems = [];

async function reviewItem(index, decision) {
  const item = pendingReviewItems[Number(index)];
  if (!item) return;

  if (!confirm("確定要" + decision + "這筆申請嗎？")) {
    return;
  }

  const result = await submitToAppsScript({
    action: "reviewLeave",
    reviewerUserId: userId,
    sheetName: item.sheetName,
    rowNumber: item.rowNumber,
    decision: decision
  }, "審核失敗");
  if (!result) return;

  showCustomAlert("審核完成", "已送出：" + decision, true, false);

  // 後台已經處理完才會回應，可以直接重新整理待審清單
  showLeaveReview();
}
