# 05 釣魚 vs HTTPS

- [ ] `phishing.png` — Desktop victim 瀏覽器開 `http://zero.webappsecurity.com`:落到攻擊者假頁、網址列是真域名、**無鎖頭、無警告**
- [ ] `captured-creds.png` — attacker 的 evil_web 終端機:攔到明文帳密那行
- [ ] `https-warning.png` — Desktop victim 瀏覽器開 `https://discord.com`:**憑證警告**畫面(連不進去)
- [ ] `https-curl.txt`(可選)— victim:`curl -v https://discord.com 2>&1 | tee ~/https-curl.txt`(self-signed 被拒)
