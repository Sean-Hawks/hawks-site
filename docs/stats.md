# 聽歌與遊戲紀錄

## 正式網站

Hawks-PC 上的 WSL 以 systemd 使用者計時器每五分鐘檢查一次。Spotify 透過 stats.fm 每五分鐘同步，Windows Steam 每半小時，Nintendo 和 stats.fm 排行每小時。失敗的來源保留最後一次成功結果。頁面載入後每五分鐘讀取一次公開快照，無須重新部署。Windows 睡眠或關機時，Cloudflare KV 繼續提供上次同步內容。

WSL 目錄為 `~/apps/hawks-stats`，部署 `scripts/sync-stats.mjs`、`scripts/stats-auth.mjs` 和 `scripts/wsl/`，將服務與計時器放入 `~/.config/systemd/user/`。私有設定檔 `.env.stats` 指定 STATSFM_USER、STEAM_LOCAL_FILE、NINTENDO_SESSION_FILE、STATS_PUBLISH_FILE。最後兩項是僅限本人讀寫的檔案路徑，分別存 Nintendo session 與 Worker 寫入金鑰。Mac 登出不會刪除 WSL 的授權副本。

```sh
systemctl --user status hawks-stats.timer
journalctl --user -u hawks-stats.service -n 15
cd ~/apps/hawks-stats
~/.local/opt/hawks-agent-node/bin/node --env-file=.env.stats scripts/wsl/update.mjs --force
```

公開端點為 https://hawks-stats-live.sean-hawks.workers.dev/v1/stats 。Worker 只接受指定欄位，使用 WRITE_TOKEN 驗證寫入。停止計時器不會清除已公開資料。若要撤下快照，先停用計時器，再刪除 KV 的 current 鍵。只有設定在 WSL 的來源會公開。

## macOS 本機登入

在專案根目錄執行以下指令。先完成一個平台，再開啟下一個。初次安裝依賴請用 `npm ci`，本機需有 Xcode Command Line Tools。

```sh
npm run auth:nintendo
npm run auth:playstation
npm run stats
```

登入工具使用 macOS 系統授權視窗。確認 Nintendo 或 Sony 網域後，依畫面完成登入和兩步驟驗證。Nintendo 如有選擇使用者的畫面，直接選擇本人的帳號。關閉 Hawks Stats 視窗可取消，十分鐘後會逾時。無須複製密碼、回傳網址或 Cookie。這兩種串接都使用非官方介面，可能受服務條款限制或因平台改版而失效。

首次登入會先測試能否讀取遊戲清單，再將 Nintendo session token 或 PSN refresh token 存入 macOS 鑰匙圈的 `tw.hawks.stats` 項目。同步時自動換取短效權杖。長效憑證被撤銷或失效時請重新登入。若同時設定多個來源，JSON 檔優先，其次是環境變數中的短效權杖，最後才是本機鑰匙圈。CI 不會讀取鑰匙圈。

用 `npm run auth:nintendo -- --status` 檢查本機是否已儲存憑證，用 `npm run auth:nintendo -- --logout` 刪除本機憑證。PlayStation 請改用 `auth:playstation`。刪除不會撤銷平台端授權，也不會更動已匯出的頁面。若要移除舊紀錄，刪除對應的環境變數與快照後重新同步並建置。

## 其他資料來源

在專案根目錄建立本機專用的 `.env.stats`，只填想同步的來源。執行 `npm run stats` 後重新建置，或在開發模式重新載入 `/stats/`。每個來源最多顯示五筆，時間顯示為台北時間。這是手動更新的快照。

| 設定 | 來源 |
| --- | --- |
| `STATSFM_USER` | stats.fm 公開帳號，取得近四週排行榜和標示為 Spotify 的近期播放。依賴 stats.fm 現行介面及帳號公開範圍。 |
| `SPOTIFY_ACCESS_TOKEN` | 選填。使用具備 `user-read-recently-played` 權限的 Spotify OAuth access token，直接取代 stats.fm 的近期播放來源。 |
| `STEAM_LOCAL_USER` | macOS Steam userdata 下的數字資料夾名。讀取本機快取的最近遊戲和累計分鐘，向 Steam 商店查詢遊戲名稱。本機快取可能不含其他裝置的新紀錄。 |
| `STEAM_API_KEY` 和 `STEAM_ID` | 兩者齊備時優先使用 Steam Web API 和 17 位 SteamID64，僅含近兩週遊玩的項目。 |
| `NINTENDO_FILE` 或 `NINTENDO_ACCESS_TOKEN` | Nintendo Store Play History 的 JSON，或該服務已授權的短效 bearer token。 |
| `PLAYSTATION_FILE` 或 `PLAYSTATION_ACCESS_TOKEN` | PSN Game List 的 JSON，或該服務已授權的短效 bearer token。 |

Nintendo 和 PlayStation 使用非公開開發者介面，參考 [nintendo-go](https://github.com/robtme/nintendo-go) 和 [psn-api](https://github.com/achievements-app/psn-api)。服務條款或介面可能限制存取。手動填寫的短效權杖到期後需自行更換。也可將自己的紀錄整理為以下格式，檔案優先於權杖。請勿填入帳號密碼或瀏覽器 Cookie。

`NINTENDO_FILE=.activity/nintendo.json`

```json
{"playHistories":[{"titleName":"遊戲名稱","lastPlayedAt":"2026-10-20","totalPlayedMinutes":90}]}
```

`PLAYSTATION_FILE=.activity/playstation.json`

```json
{"titles":[{"name":"遊戲名稱","lastPlayedDateTime":"2026-10-20T12:00:00Z","playDuration":"PT1H30M"}]}
```

## 公開範圍

`.env.stats`、`.activity/` 不進 Git。每次成功同步會用本次成功的來源重建 `.activity/stats.json`，全部失敗時保留舊檔。移除快照即可清空頁面上的同步內容。無主機紀錄時只顯示已公開的站內收藏。

**從這台電腦建置的 out/stats/ 會包含快照中的曲名、遊戲及時數**，即使原本 Steam 帳號為私人。發佈前先檢閱。GitHub Pages 的正式建置不讀取本機快照。
