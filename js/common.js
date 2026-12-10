// 共用：全域狀態、送出資料、畫面切換、提示視窗、載入訊息

let userName = "";
let userId = "";
let isErrorModal = false;

function submitToAppsScript(data) {
  const iframeName = "hidden-submit-frame";

  let iframe = document.getElementById(iframeName);
  if (!iframe) {
    iframe = document.createElement("iframe");
    iframe.name = iframeName;
    iframe.id = iframeName;
    iframe.style.display = "none";
    document.body.appendChild(iframe);
  }

  const form = document.createElement("form");
  form.method = "POST";
  form.action = gasUrl;
  form.target = iframeName;
  form.style.display = "none";

  const input = document.createElement("input");
  input.name = "payload";
  input.value = JSON.stringify(data);

  form.appendChild(input);
  document.body.appendChild(form);

  form.submit();

  setTimeout(function() {
    document.body.removeChild(form);
  }, 1000);
}

function resetUI() {
  document.getElementById("loading").style.display = "none";
  document.getElementById("main-content").style.display = "block";
}

function hideAllViews() {
  document.getElementById("home-menu").style.display = "none";
  document.getElementById("staff-menu").style.display = "none";
  document.getElementById("clock-menu").style.display = "none";
  document.getElementById("missed-clock-form").style.display = "none";
  document.getElementById("attendance-view").style.display = "none";
  document.getElementById("leave-form").style.display = "none";
  document.getElementById("overtime-form").style.display = "none";
  document.getElementById("annual-leave-view").style.display = "none";
  document.getElementById("leave-review-view").style.display = "none";
  document.getElementById("salary-view").style.display = "none";
  document.getElementById("petty-cash-form").style.display = "none";
  document.getElementById("sales-form").style.display = "none";
  document.getElementById("clean-form").style.display = "none";
  document.getElementById("rules-view").style.display = "none";
}

function showHomeMenu() {
  hideAllViews();
  document.getElementById("home-menu").style.display = "grid";
  document.getElementById("page-subtitle").innerText = "請選擇服務項目";
}

function showStaffMenu() {
  hideAllViews();
  document.getElementById("staff-menu").style.display = "block";
  document.getElementById("page-subtitle").innerText = "員工專區";
}

function showCustomAlert(title, msg, isSuccess, isError = false) {
  isErrorModal = isError;
  document.getElementById("modal-title").innerText = title;
  document.getElementById("modal-msg").innerText = msg;
  document.getElementById("result-modal").style.display = "flex";
}

function closeModal() {
  document.getElementById("result-modal").style.display = "none";
  if (!isErrorModal) {
    showHomeMenu();
  }
}

function setLoading(message) {
  document.getElementById("loading").innerText = message;
}
