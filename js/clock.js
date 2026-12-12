// 打卡：上下班打卡、補卡申請、今日出勤

function handleClock(type) {
  const btnOn = document.querySelector(".btn-on");
  const btnOff = document.querySelector(".btn-off");
  if (btnOn) btnOn.disabled = true;
  if (btnOff) btnOff.disabled = true;

  document.getElementById("main-content").style.display = "none";
  document.getElementById("loading").style.display = "block";
  setLoading("正在取得 GPS 定位...");

  navigator.geolocation.getCurrentPosition(
    async function(position) {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      setLoading("正在送出打卡資料...");

      const result = await submitToAppsScript({
        name: userName,
        userId: userId,
        type: type,
        lat: lat,
        lng: lng
      }, "打卡失敗");

      if (!result) {
        // 被拒絕（例如重複打卡、未授權員工）或連線失敗：恢復畫面讓員工可以再試
        if (btnOn) btnOn.disabled = false;
        if (btnOff) btnOff.disabled = false;
        resetUI();
        return;
      }

      const statusNote = (result.status && result.status !== "正常") ? "\n狀態：" + result.status : "";
      // 提示視窗在 main-content 裡面，要先恢復畫面才看得到
      if (btnOn) btnOn.disabled = false;
      if (btnOff) btnOff.disabled = false;
      resetUI();
      showCustomAlert("打卡成功", type + "打卡成功！" + statusNote, true);

      if (!isLocalDev && liff.isInClient()) {
        // 有狀態提醒（例如距離過遠）時多留一點時間讓員工看到
        setTimeout(() => { liff.closeWindow(); }, statusNote ? 3000 : 1200);
      }
    },
    function(error) {
      showCustomAlert("打卡失敗", "無法取得定位：" + error.message, false);
      if (btnOn) btnOn.disabled = false;
      if (btnOff) btnOff.disabled = false;
      resetUI();
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function showClockMenu() {
  hideAllViews();
  document.getElementById("clock-menu").style.display = "block";
  document.getElementById("page-subtitle").innerText = "請選擇打卡類型";
}

function showMissedClockForm() {
  hideAllViews();
  document.getElementById("missed-clock-form").style.display = "block";
  document.getElementById("page-subtitle").innerText = "填寫補卡申請";
  
  const now = new Date();
  document.getElementById("mc-date").value = now.toISOString().split("T")[0];
  document.getElementById("mc-time").value = "";
  document.getElementById("mc-reason").value = "";
}

async function submitMissedClock() {
  const clockDate = document.getElementById("mc-date").value;
  const type = document.getElementById("mc-type").value;
  const clockTime = document.getElementById("mc-time").value;
  const reason = document.getElementById("mc-reason").value.trim();

  if (!clockDate || !clockTime || !reason) {
    showCustomAlert("提示", "請填寫完整日期、時間及原因！", false, true);
    return;
  }

  const result = await submitToAppsScript({
    action: "missedClock",
    name: userName,
    userId: userId,
    clockDate: clockDate,
    type: type,
    clockTime: clockTime,
    reason: reason
  }, "補卡申請失敗");
  if (!result) return;

  showCustomAlert("申請已送出", "補卡申請已送出，待主管審核！", true, false);

  // 留在補卡頁：清掉時間和原因，避免不小心重複送出同一筆
  document.getElementById("mc-time").value = "";
  document.getElementById("mc-reason").value = "";
}

async function showTodayAttendance() {
  hideAllViews();
  document.getElementById("attendance-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "今日出勤動態";
  document.getElementById("attendance-list").innerText = "讀取中...";

  try {
    const url = gasUrl + "?action=getTodayAttendance";
    const res = await gasFetch(url);
    const result = await res.json();

    if (!result.success) {
      document.getElementById("attendance-list").innerText = "讀取失敗：" + result.status;
      return;
    }

    let html = "";
    result.data.forEach(emp => {
      let badge = `<span style="background:#6c757d; color:#fff; font-size:12px; padding:2px 8px; border-radius:10px;">未出勤</span>`;
      let detail = "尚無今日打卡紀錄";

      if (emp.records.length > 0) {
        badge = `<span style="background:#198754; color:#fff; font-size:12px; padding:2px 8px; border-radius:10px;">出勤中 (${emp.records.length}筆)</span>`;
        detail = emp.records.map(r => `• ${escapeHtml(r.type)}：<b>${escapeHtml(r.time)}</b>`).join("<br>");
      }

      html += `
        <div style="text-align:left; border:1px solid #e0e0e0; border-radius:10px; padding:12px; margin-bottom:10px; background:#fff;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span style="font-weight:bold; font-size:15px;">${escapeHtml(emp.name)}</span>
            ${badge}
          </div>
          <div style="font-size:13px; color:#555; line-height:1.5;">${detail}</div>
        </div>
      `;
    });

    document.getElementById("attendance-list").innerHTML = html;
  } catch (e) {
    document.getElementById("attendance-list").innerText = "讀取失敗：" + e.message;
  }
}
