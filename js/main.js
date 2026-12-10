// 啟動：LINE LIFF 初始化與頁面載入

async function initLiff() {
  try {
    let profile;

    if (isLocalDev) {
      // 本機測試模式：不經過 LINE，直接用假的員工資料
      profile = getLocalMockProfile();
    } else {
      setLoading("正在初始化 LINE...");
      await liff.init({ liffId: liffId });

      if (!liff.isLoggedIn()) {
        liff.login();
        return;
      }

      setLoading("正在讀取員工資料...");
      profile = await liff.getProfile();
    }

    userName = profile.displayName;
    userId = profile.userId;

    document.getElementById("user-name").innerText = userName;
    document.getElementById("user-picture").src = profile.pictureUrl || "";

    checkReviewerPermission();
    document.getElementById("loading").style.display = "none";
    document.getElementById("main-content").style.display = "block";

  } catch (error) {
    setLoading("LIFF 初始化失敗：\n" + error.message);
  }
}

window.onload = function() {
  if (!isLocalDev && typeof liff === "undefined") {
    setLoading("LIFF SDK 載入失敗，請確認網路連線或重新整理頁面");
    return;
  }

  initLiff();
};
