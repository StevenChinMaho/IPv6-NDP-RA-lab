# 證據蒐集總表

報告與投影片要用的實測資料。**分八類放在對應子資料夾**,收完 `git add . && git commit && git push`。

## 怎麼收(三種方式)
- **文字輸出**:在該 VM 上 `指令 | tee ~/檔名.txt`;或從宿主 `ssh <vm> '指令' > 檔名.txt`。
- **封包 pcap**:在要抓的 VM 上 `sudo tcpdump -i <介面> -w ~/檔名.pcap <過濾>`,Ctrl-C 停;再從宿主 `scp <vm>:~/檔名.pcap docs/evidence/<資料夾>/`。之後用 Wireshark 開、截圖。
- **截圖 png**:Desktop victim 用內建截圖;終端機 / Wireshark / VBox 設定在宿主用系統截圖。

## 速記
- 介面:Desktop victim = `enp0s3`;Server victim / attacker / R = `enp0s8`
- 位址:R = `2001:db8:1::1`(LL `fe80::a00:27ff:fe40:7d4a`,MAC `08:00:27:40:7d:4a`);attacker = `2001:db8:1:0:a00:27ff:feef:2ffc`

## 八類
| 資料夾 | 內容 | 對應報告章節 |
|---|---|---|
| `00-environment` | 拓撲圖、VBox 設定、各台 ip a / MAC | 實驗環境 |
| `01-baseline` | 攻擊前 victim 位址 / 路由、合法 RA | 合法基準 |
| `02-ra-spoof` | 搶閘道 before / after、偽造 RA 封包 | RA 欺騙 |
| `03-mitm` | ping 攔截、攔截 B 明文 Follow Stream | MITM 攔截 |
| `04-dns-hijack` | resolvectl、DNS 污染封包 | DNS 劫持 |
| `05-phishing-https` | 瀏覽器假頁、帳密被攔、HTTPS 憑證警告 | 釣魚 vs HTTPS |
| `06-defense` | 偵測器告警 | 防禦 |
| `99-video` | 完整 demo 錄影 | 展示備援 |

> 每個資料夾裡的 `README.md` 有該類要收的清單與指令,照著打勾放進去就好。
