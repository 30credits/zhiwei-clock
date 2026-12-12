// 設備清潔紀錄

function showCleanForm() {
  hideAllViews();
  document.getElementById("clean-form").style.display = "block";
  document.getElementById("page-subtitle").innerText = "設備清潔紀錄";

  document.getElementById("clean-device").value = "冰箱 A";
  document.getElementById("clean-note").value = "";
  document.getElementById("clean-history-box").style.display = "none";
}

async function submitClean() {
  const device = document.getElementById("clean-device").value;
  const note = document.getElementById("clean-note").value.trim();

  const result = await submitToAppsScript({
    action: "clean",
    name: userName,
    userId: userId,
    device: device,
    note: note
  }, "登記失敗");
  if (!result) return;

  const msg = `清潔紀錄已送出！\n設備：${device}`;
  showCustomAlert("登記成功", msg, true, false);

  // 留在清潔頁：清掉備註；若已展開上次清潔紀錄，順便更新
  document.getElementById("clean-note").value = "";
  if (document.getElementById("clean-history-box").style.display !== "none") {
    fetchLastCleanRecords();
  }
}

async function fetchLastCleanRecords() {
  const historyBox = document.getElementById("clean-history-box");
  const historyContent = document.getElementById("clean-history-content");
  historyBox.style.display = "block";
  historyContent.innerHTML = "⏳ 正在查詢最新清潔紀錄...";

  const targetDevices = ["冰箱 A", "冰箱 B", "冰箱 C", "冰箱 D", "冷氣 (1)", "冷氣 (2)"];

  try {
    const url = gasUrl + "?action=getLastClean";
    const res = await gasFetch(url);
    const result = await res.json();

    if (!result.success) {
      historyContent.innerText = "❌ 查詢失敗：" + (result.status || "後端異常");
      return;
    }

    const data = result.data || {};
    let html = "<strong>📌 各設備上次清潔狀況：</strong><br><br>";

    targetDevices.forEach(dev => {
      if (data[dev]) {
        const item = data[dev];
        const noteText = item.note ? ` (${escapeHtml(item.note)})` : "";
        html += `• <b>${dev}</b>：${escapeHtml(item.date)} <span style="color:#666;">[${escapeHtml(item.person)}]</span>${noteText}<br>`;
      } else {
        html += `• <b>${dev}</b>：<span style="color:#999;">尚未有清潔紀錄</span><br>`;
      }
    });

    historyContent.innerHTML = html;
  } catch (err) {
    historyContent.innerText = "❌ 連線錯誤：" + err.message;
  }
}
