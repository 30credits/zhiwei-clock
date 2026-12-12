// 啟動：LINE LIFF 初始化與頁面載入

async function initLiff() {
  try {
    let profile;

    if (isLocalDev) {
      // 本機測試模式：不經過 LINE，直接用假的員工資料
      profile = getLocalMockProfile();
      idToken = await loadLocalMockToken(); // 密碼要和測試環境後台的 LOCAL_MOCK_SECRET 一樣
    } else {
      setLoading("正在初始化 LINE...");
      await liff.init({ liffId: liffId });

      if (!liff.isLoggedIn()) {
        liff.login();
        return;
      }

      setLoading("正在讀取員工資料...");
      profile = await liff.getProfile();
      // LIFF 需勾選 openid 權限才拿得到；拿不到時為空字串，交給後台判斷
      idToken = liff.getIDToken() || "";
    }

    userName = profile.displayName;
    userId = profile.userId;

    document.getElementById("user-name").innerText = userName;
    document.getElementById("user-picture").src = profile.pictureUrl || "";

    initRole(); // 不等它：主管功能在職權確認後才出現（上次記住的會先套用）
    document.getElementById("loading").style.display = "none";
    document.getElementById("main-content").style.display = "block";
    openStartupView(); // 網址指定要開哪一頁時（例如從 LINE 改用瀏覽器開啟打卡紀錄）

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
