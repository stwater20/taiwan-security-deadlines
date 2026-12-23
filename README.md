# 台灣資安活動報名截止倒數 Taiwan Security Activity Deadlines

[![GitHub Pages](https://img.shields.io/badge/demo-online-brightgreen)](https://taiwan-security-deadlines.sectools.tw)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-blue.svg)](https://github.com/stwater20/taiwan-security-deadlines/pulls)

鑑於常常忘記報名時間，這個專案提供台灣資安教育活動（課程、競賽、研討會）的報名截止倒數。

👉 **線上瀏覽：[taiwan-security-deadlines](https://taiwan-security-deadlines.sectools.tw)**

收錄範圍包含：AIS3 暑期課程、AIS3 Junior、MyFirstCTF、臺灣好厲駭、HITCON、CYBERSEC 臺灣資安大會、金盾獎、全國技能競賽、資安實習與獎學金、iPAS 資訊安全工程師等。

本專案源自 [ai-deadlines](https://aideadlin.es)（@abhshkdz）與 [sec-deadlines](https://github.com/sec-deadlines/sec-deadlines.github.io)，由 [SecTools.tw](https://sectools.tw) 開源資安工具共享平台維護。本網站提供的所有資訊僅供參考，報名前請以主辦單位公告為準！

## 📅 訂閱行事曆

不想常來看網站？直接把截止日訂閱進你的行事曆：

* **Google 日曆**：[點此一鍵訂閱](https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Ftaiwan-security-deadlines.sectools.tw%2Fical%2Fdeadlines-all.ical)，或在 Google 日曆「其他日曆 → 加入 → 加入網址」貼上下方 iCal 連結
* **Apple / Mac 日曆**：點擊網站上的「加入 Apple / Mac 日曆」按鈕（webcal 連結），或在行事曆 App「檔案 → 新增行事曆訂閱」貼上下方連結
* **iCal 連結**：
  * 全部活動：`https://taiwan-security-deadlines.sectools.tw/ical/deadlines-all.ical`
  * 實體活動：`https://taiwan-security-deadlines.sectools.tw/ical/deadlines-onsite.ical`
  * 線上活動：`https://taiwan-security-deadlines.sectools.tw/ical/deadlines-online.ical`

網站上每筆截止日旁也有「＋加入 Google 日曆」可以單筆加入。

## 🙌 如何貢獻（新增／更新活動）

**你只需要改一個檔案：[`_data/conferences.yml`](_data/conferences.yml)**，完全不用懂 Jekyll。

### 最簡單的方式（GitHub 網頁直接改）

1. 開啟 [`_data/conferences.yml`](https://github.com/stwater20/taiwan-security-deadlines/edit/main/_data/conferences.yml)，點右上角鉛筆 ✏️（GitHub 會自動幫你 fork）
2. 參考下方格式，新增或更新一筆活動
3. 送出 Pull Request，說明資料來源（主辦單位公告連結）
4. Merge 之後 GitHub Pages 會自動重新部署，網站與 iCal 都會更新

### 活動資料格式

```yaml
- name: 初階資安攻防演練(AIS3 MyFirstCTF)   # 活動名稱（不含年份）
  year: 2026                               # 活動年份
  date: May 16 09:30 - May 16 17:30        # 活動舉辦時間（顯示用）
  description: 教育部跨領域資通訊安全人才培育計畫舉辦之初階資安攻防演練。
  link: https://ais3.org/mfctf/            # 活動官網
  deadline:
    - "2026-4-19 17:00"                    # 報名截止時間（可多筆）
  timezone: Asia/Taipei                    # 台灣活動請務必加這行！
  place: Hsinchu, Taiwan                   # 活動地點
  tags: [EDU, ONSITE]                      # 標籤，見 _data/types.yml
```

| 欄位 | 必填 | 說明 |
|------|:---:|------|
| `name` | ✅ | 活動名稱，不含年份 |
| `year` | ✅ | 活動年份（注意是 `year:` 不是 `tag:`） |
| `link` | ✅ | 活動官網或報名頁 |
| `deadline` | ✅ | 截止時間清單（`"YYYY-MM-DD HH:MM"`），就算只有一筆也要用清單格式；時程未公布請填 `"TBA"` |
| `timezone` |  | [tz 格式](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)時區。**台灣活動請填 `Asia/Taipei`**，不填會被當成 AoE (UTC-12) |
| `date` |  | 活動舉辦日期（顯示用文字，沒有 `start` 時才會顯示） |
| `start` / `end` |  | 活動起訖日（`YYYY-MM-DD`），用來顯示日期並產生 Google 搜尋的活動結構化資料，建議填寫 |
| `added` |  | 收錄日期（`YYYY-MM-DD`）。填寫後會出現在 `/feed.xml`，並於 14 天內標示「新收錄」 |
| `sessions` |  | 分段舉行時各段的 `start`／`end`／`label`（例如初賽、決賽），供「即將舉行」與月曆標示實際日期 |
| `description` |  | 活動簡介 |
| `comment` |  | 補充說明，例如多個 deadline 各代表什麼 |
| `deadline_labels` |  | 與 `deadline` 順序相同的期限名稱，例如 `[早鳥徵稿截止, 正式徵稿截止]`；省略時顯示「報名截止」，同時用於網頁與行事曆 |
| `deadline_kind` |  | 議程徵稿填 `cfp`，區分講者投稿與會眾報名 |
| `source` / `verified` |  | 官方公告網址與實際查核日期（`YYYY-MM-DD`），會顯示在活動卡片；未填 `source` 時使用 `link` |
| `place` |  | 地點 |
| `series` |  | 所屬活動系列，對應 [`_series/`](_series) 底下的介紹頁（例如 `ais3`、`golden-shield`），會出現在 `/events/<series>/` 頁面 |
| `tags` |  | `EDU`（教育活動）、`ONLINE`（線上）、`ONSITE`（實體），定義在 [`_data/types.yml`](_data/types.yml) |

### Deadline 格式細節

1. 一般格式：`"2026-4-19 17:00"`（注意要包在清單裡）
2. 每年固定的截止日可用樣板：`%y` 代表活動年份、`%Y` 代表前一年，例如 `"%y-01-15 23:59"`
3. 多個截止日就列多筆，並用 `comment` 說明各是什麼：

```yaml
  deadline:
    - "2026-5-2 18:00"    # Pre-exam 報名截止
    - "2026-5-31 18:00"   # 甄選資料繳交截止
```

截止時間會按公告的時區計算，網頁顯示為瀏覽者的當地時間；例如台北時間 12/7 24:00 請存成 `12/8 00:00`，不要改成中午或提前一秒。

### 收錄標準

* 台灣本地或與台灣資安社群高度相關的活動
* 以「教育型」為主：課程、營隊、CTF、人才培育計畫、大型資安研討會
* 有明確的報名／徵稿截止時間
* 請附上官方公告來源，方便審核

### 常見錯誤

* ❌ `tag: 2026` → ✅ `year: 2026`
* ❌ `deadline: "2026-4-19 17:00"` → ✅ 要用清單：`deadline:` 換行 `- "2026-4-19 17:00"`
* ❌ 台灣活動忘記加 `timezone: Asia/Taipei`（會差 20 小時！）

## 🛠 本地開發

```bash
git clone https://github.com/stwater20/taiwan-security-deadlines.git
cd taiwan-security-deadlines
gem install bundler jekyll
jekyll serve   # http://localhost:4000/
```

純資料修改不需要本地環境，直接在 GitHub 網頁上改即可。

### 搜尋收錄與 SEO

網站使用 Jekyll 產生可直接爬取的活動、分類與系列頁面，並提供 canonical、分享摘要、活動及麵包屑結構化資料。`sitemap.xml` 以活動的 `verified` 或頁面的 `updated` 作為更新日期，修改內容時請一併更新，`/robots.txt` 提供網站地圖位置。

部署後可在 [Google Search Console](https://search.google.com/search-console) 驗證 `taiwan-security-deadlines.sectools.tw`，提交 `https://taiwan-security-deadlines.sectools.tw/sitemap.xml`，並用網址檢查工具查看首頁、`/conferences/` 與活動系列頁的收錄狀態。網站地圖與結構化資料不保證排名或複合式搜尋結果；應持續更新官方期限與有用內容。

研究與研討會投稿準備工具：[研知 Research Toolkit](https://research.sectools.tw/)。

## 🐛 已知問題

* iPhone Safari 顯示可能有 bug，歡迎 PR 修復

## 📄 License

[MIT](LICENSE)。本專案基於 [ai-deadlines](https://github.com/abhshkdz/ai-deadlines)（MIT License, © Abhishek Das）並參考 [sec-deadlines](https://github.com/sec-deadlines/sec-deadlines.github.io) 修改而成，沿用相同授權並保留原作者聲明。

### 分享與社群收錄

- `/getting-started/`：第一次選擇 CTF、營隊或研討會的新手指南。
- `/share/`：可複製的網站介紹、Markdown 連結與 GitHub 活動推薦表。
- `/careers/`、`/certifications/`：實習・獎學金與資安證照分類頁，分類定義在 `_data/categories.yml`，活動的分類取自所屬 `_series/` 頁面的 `category`。
- 實習、獎學金與考試不屬於 Google 定義的活動，請不要填 `start`／`end`，改用 `date` 說明時間。
- `/high-school/` 收錄 `_series/` 中 `audiences` 含 `high-school` 的活動；`/calendar/` 依月份列出期限與往年時程。
- 各分類有獨立 iCal，例如 `/ical/ctf.ical`；新收錄活動可用 `/feed.xml` 訂閱。
- 分享圖位於 `static/img/og/`，新增系列或分類後執行 `python3 .github/scripts/make_og.py`（需要 Pillow 與 macOS 中文字型）；缺圖時使用首頁圖。
- 首頁可切換列表與月曆；收藏與深淺色設定只存在使用者的瀏覽器。
- 首頁支援 `q`、`tags`（例如 `ctf,ONLINE`；類型之間為「或」，與形式之間為「且」）、`window=7|30`、`kind=registration|cfp` 篩選網址；按「分享這組篩選」即可複製。分享不會代替使用者發文。
- `.github/ISSUE_TEMPLATE/event.yml` 收集官方來源與期限，由維護者核實後收錄。
- 頁尾「活動資料最近查核」取自資料的 `verified` 欄位，與頁面建置時間分開顯示。

### 發布前檢查

```bash
jekyll build
ruby .github/scripts/check_site.rb _site
ruby .github/scripts/check_ical.rb
node .github/scripts/check_filters.cjs
node --check static/js/main.js
node --check static/js/share.js
```

活動列表在建置時即分為待截止、期限待公布與歷年資料，JavaScript 會隨時間更新分區。建置分類目前支援台北時間與 AoE；新增其他時區前請先擴充 `_includes/deadline-lists.html` 與驗證腳本。
