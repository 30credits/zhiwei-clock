// 設定：LIFF ID、後台網址、?env=dev 測試環境切換

const liffId = "2010509536-AYeAZGh2";
// 正式環境（知味打卡後台API → 知味員工打卡系統）
const gasUrl_prod = "https://script.google.com/macros/s/AKfycbyYpWpgCNsoX490cCUpEryu8Jb8ShDg_frwZOwcDDh1RboTU-PsVpoTq8BSQxIfi2OuNA/exec";
// 測試環境（知味打卡後台API測試環境 → 知味員工打卡系統測試機），部署作業「20261210測試」
const gasUrl_dev = "https://script.google.com/macros/s/AKfycbwm95XXgsLXpkY-MVGo1YWeEkVMajTmGoxjBwQkAtyHAOvOqaAS0L3pfIXxbhcXPJko/exec";

// 網址帶 ?env=dev 時改用測試環境。
// 從 https://liff.line.me/{liffId}?env=dev 開啟時，LIFF 一開始會把參數包在 liff.state 裡，所以兩處都要看。

function getEnvParam() {
  const params = new URLSearchParams(location.search);
  if (params.get("env")) return params.get("env");
  const liffState = params.get("liff.state");
  if (liffState) {
    const query = liffState.includes("?") ? liffState.slice(liffState.indexOf("?") + 1) : "";
    return new URLSearchParams(query).get("env");
  }
  return null;
}

// 本機測試模式：在 localhost / 127.0.0.1 或直接開檔案時啟用。
// 會跳過 LINE 登入、改用假的員工資料，並且一律連到測試環境，不會寫到正式資料。
// 可用網址參數換成別的測試身分，例如：?mockUserId=Uxxxx&mockName=小明
const isLocalDev = ["localhost", "127.0.0.1"].includes(location.hostname) || location.protocol === "file:";

function getLocalMockProfile() {
  const params = new URLSearchParams(location.search);
  return {
    displayName: params.get("mockName") || "本機測試員",
    userId: params.get("mockUserId") || "U_LOCAL_TEST",
    pictureUrl: ""
  };
}

// 本機測試密碼放在 local-secret.json（已列入 .gitignore，只存在自己的電腦，不會上傳到 GitHub）。
// 要和測試環境 GAS 的指令碼屬性 LOCAL_MOCK_SECRET 一樣，後台才會接受本機測試模式。
async function loadLocalMockToken() {
  let secret = "";
  try {
    const response = await fetch("local-secret.json", { cache: "no-store" });
    if (response.ok) {
      secret = String((await response.json()).localMockSecret || "").trim();
    }
  } catch (error) {
    // 讀不到檔案（例如直接用 file:// 開啟）時，下面統一提示
  }

  if (!secret) {
    throw new Error("找不到本機測試密碼。\n請照 local-secret.example.json 建立 local-secret.json，並用本機伺服器開啟（不要直接開檔案）。");
  }
  return "LOCAL_MOCK:" + secret;
}

const isDevEnv = isLocalDev || (getEnvParam() || "").toLowerCase() === "dev";
const gasUrl = isDevEnv ? gasUrl_dev : gasUrl_prod;

if (isDevEnv) {
  const devBadge = document.createElement("div");
  devBadge.textContent = isLocalDev ? "本機測試模式（測試環境）" : "測試環境";
  devBadge.style.cssText = "position:fixed; top:0; left:0; right:0; z-index:9999; background:#dc3545; color:#fff; text-align:center; font-size:12px; font-weight:bold; padding:3px 0; pointer-events:none;";
  document.body.appendChild(devBadge);
  document.body.style.paddingTop = "30px";
}
