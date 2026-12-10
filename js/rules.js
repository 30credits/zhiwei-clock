// 工作守則

function showRulesView() {
  hideAllViews();
  document.getElementById("rules-view").style.display = "block";
  document.getElementById("page-subtitle").innerText = "知味店務工作守則";
}

function toggleRule(id) {
  const el = document.getElementById(id);
  el.style.display = (el.style.display === "none" || el.style.display === "") ? "block" : "none";
}
