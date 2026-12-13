# CSC521 網路通訊協定專題 — IPv6 RA/NDP 欺騙 實驗紀錄

> 逐步實驗紀錄。完整分析見 `writeup.md`。
> 對應關係：第1節→報告「實驗設定」、第2節→「實驗過程與結果」、第3節→「討論」、第4節→圖表來源。

- 組別 / 成員：
- 日期：2026-12-13
- 宿主機：主力機（Ryzen 7 7700 / 64GB RAM / VirtualBox 7.2.22）

---

## 1. 實驗環境

- Hypervisor：VirtualBox 7.2.22
- 來賓系統：Ubuntu Server 26.04 LTS ×3（連結複製自同一基礎 VM）
- 每台規格：2 vCPU / 2048 MB / 20 GB 動態磁碟
- 網路設定：
  - Adapter 1 = NAT（對外網 + SSH 連接埠轉發，IPv6 已關閉）
  - Adapter 2 = Internal Network「labnet」（隔離攻擊網段）；攻擊者該卡設混雜模式 Allow All
- 已安裝工具：tcpdump、tshark、radvd、ndisc6、python3-scapy、dnsmasq、bind9-dnsutils、openssl、build-essential

### SSH 連線對照（宿主 ~/.ssh/config 別名）
| VM | hostname | Host Port | 連線指令 |
|---|---|---|---|
| vm-base | vm-base | 2221 | `ssh vm-base` |
| r-router | router | 2222 | `ssh router` |
| a-attacker | attacker | 2223 | `ssh attacker` |
| v-victim | victim | 2224 | `ssh victim` |

### 三台身分（實測）
| VM | labnet 介面 | MAC | link-local | labnet 全域位址 |
|---|---|---|---|---|
| router | enp0s8 | 08:00:27:40:7d:4a | fe80::a00:27ff:fe40:7d4a | 2001:db8:1::1（靜態） |
| attacker | enp0s8 | 08:00:27:ef:2f:fc | fe80::a00:27ff:feef:2ffc | 2001:db8:1:0:a00:27ff:feef:2ffc（SLAAC） |
| victim | enp0s8 | 08:00:27:4e:e2:4a | fe80::a00:27ff:fe4e:e24a | 2001:db8:1:0:a00:27ff:fe4e:e24a（SLAAC） |

- 位址產生模式：`addr_gen_mode = 0`（EUI-64，三台皆是）

### 拓撲
```
   Internal Network「labnet」(一個 L2 網段)
   ┌──────────┬──────────┬──────────┐
 [router]   [attacker]  [victim]
 radvd      偽造RA/DNS   被劫持
```

---

## 2. 步驟紀錄

### [done] 建基礎 VM + 裝工具
- 裝 scapy/radvd/dnsmasq/tcpdump 等；加 openssh-server，NAT 轉發 2221→22
- 結果：OK

### [done] 連結複製三台
- 複製時為所有網卡產生新 MAC（三台 labnet MAC 皆不同，見上表）
- NAT 轉發埠：base 2221 / router 2222 / attacker 2223 / victim 2224；宿主設 ~/.ssh/config 別名
- 設 hostname；設免密碼 SSH 金鑰與 sudo
- machine-id 未改（見下方，EUI-64 環境不受影響）
- 結果：OK

### [done] 修 netplan（複製後遺症）
- `00-installer-config.yaml` 以 `match: macaddress: 08:00:27:b5:f2:e2`（基礎 VM 舊 MAC）比對 enp0s3，複製後 MAC 變更導致 `Cannot find unique matching interface for enp0s3`
- 解法：停用 cloud-init 網路覆寫、刪除 installer 檔、改用介面名的單一 `99-lab.yaml`（見 configs/）
- 同時關閉 enp0s3（NAT）的 IPv6，消除 VBox NAT 發 RA 造成的雙預設路由
- 結果：OK

### [done] R 設定 radvd（合法路由器）
- `net.ipv6.conf.all.forwarding=1` + `configs/radvd.conf`（廣播 2001:db8:1::/64）
- `systemctl status radvd` → active (running)
- 結果：OK

### [done] 基準：V 正常從 R 取得 IPv6 與預設路由
- victim 自動取得全域位址 `2001:db8:1:0:a00:27ff:fe4e:e24a`
- `ip -6 route`：`default via fe80::a00:27ff:fe40:7d4a dev enp0s8 proto ra`（R, pref medium）
- 證據：`ip6route-before.txt`
- 結果：OK（攻擊前乾淨狀態）

### [done] machine-id / 位址衝突查驗
- 三台 machine-id 相同（`5e2b76e454ef4ce68d4124405d699e0a`），但 `addr_gen_mode=0`（EUI-64）
- → SLAAC 位址依各自 MAC 產生，attacker（…feef:2ffc）與 victim（…fe4e:e24a）位址不同，**未發生衝突**
- 結論：本環境 machine-id 相同不影響定址（不需修）；若為 stable-privacy（mode 2/3）則會相撞（IID 以 machine-id+介面名+字首為種子）
- 結果：OK（以 EUI-64 branch 記錄於報告）

### [done] 攻擊：A 發偽造 RA，V 預設閘道被換成 A
- `sudo python3 src/rogue_ra.py -i enp0s8 --prefix 2001:db8:1::`（High preference）
- victim `ip -6 route` 出現兩條預設路由，攻擊者勝出：
  ```
  default via fe80::dead:beef           metric 512  pref high    ← 攻擊者
  default via fe80::a00:27ff:fe40:7d4a   metric 1024 pref medium  ← R
  ```
- 攻擊者未移除 R，僅以 High 偏好取得更低 metric 而勝出；`fe80::dead:beef` 經 SLLA 選項對應到攻擊者真實 MAC
- 腳本 Ctrl-C 送 lifetime=0 撤回 RA → victim 立即恢復
- 證據：`ip6route-after.txt` + 截圖
- 結果：OK

### [done] 攔截：A 開 forwarding，Wireshark/tcpdump 看到 V 流量經過 A
- victim `ping -6 2001:4860:4860::8888`，封包出現在攻擊者 enp0s8：
  `IP6 <victim> > 2001:4860:4860::8888: ICMP6, echo request`
- **發現**：攻擊者 Linux 轉送時自動送出 ICMPv6 Redirect，提示 victim 繞過攻擊者；隱蔽化需
  `sudo ip6tables -A OUTPUT -p icmpv6 --icmpv6-type redirect -j DROP`
- 證據：`03-mitm.pcap`（待正式存檔）+ 截圖
- 結果：OK

### [done] DNS 劫持
- 攻擊者 dnsmasq（`configs/dnsmasq-evil.conf`，所有域名 → 攻擊者）+ rogue_ra 加 `--rdnss <attacker>`
- victim：`resolvectl query discord.com` → `2001:db8:1:0:a00:27ff:feef:2ffc`（攻擊者）
- 備註：DNS 清單同時有 R（2001:db8:1::1）與攻擊者；R 無 DNS 回 port-unreachable，resolved 自動改用攻擊者，劫持仍成立
- 證據：`resolvectl` 輸出截圖
- 結果：OK

### [done] 防禦：Rogue RA 偵測器
- victim：`sudo python3 src/ra_monitor.py -i enp0s8 --allow 08:00:27:40:7d:4a`
- 攻擊進行時當場告警：可疑來源 `08:00:27:ef:2f:fc`（攻擊者）vs 合法 `08:00:27:40:7d:4a`（R）
- 證據：告警畫面截圖
- 結果：OK

### [done] 明文釣魚（HTTP）vs HTTPS 擋下
- 攻擊者 `src/evil_web.py`（HTTP :80 明文帳密 logger；HTTPS :443 自簽憑證 CN=discord.com）
- HTTP：victim `curl -d "user=alice&pass=Secret123" http://login.fakechat.lab/login`
  → 攻擊者印出 `*** 攔截到明文帳密 ***  帳號='alice'  密碼='Secret123'`；
  `curl http://login.fakechat.lab/` 取得攻擊者的 DEMO 假頁
- HTTPS：victim `curl -v https://discord.com/login`（DNS 已劫持到攻擊者）
  → `curl: (60) SSL certificate OpenSSL verify result: self-signed certificate (18)`；
  憑證 CN=discord.com「matched」但自簽、非受信任 CA → 被拒
- 結論：攻擊者掌握 DNS 與整條路徑，HTTPS 仍以憑證驗證擋下
- 證據：curl 輸出截圖、攻擊者攔截 log 截圖
- 結果：OK

### [todo] apt 套件簽章界線
- 說明 MITM/DNS 劫持下替換套件會被 apt GPG 簽章拒絕（簽章/雜湊不符）
- 結果：**待補（可選，示範拒絕畫面）**

---

## 3. 問題與解法

| 問題 | 原因 | 解法 |
|---|---|---|
| 複製後只有一台 SSH 進得去 | NAT 轉發埠被一起複製，host 2221 只有先開機那台搶得到 | 每台改不同 host port（base 2221、r/a/v 2222–2224） |
| `Cannot find unique matching interface for enp0s3` | installer netplan 以舊 MAC 比對，複製後 MAC 變更 | 停用 cloud-init 網路覆寫、改用介面名比對的單一 netplan |
| victim 有兩條 IPv6 預設路由 | VBox NAT（enp0s3）會自動發 IPv6 RA | 於各主機 netplan 關閉 enp0s3 的 IPv6 |
| `accept_ra` sysctl 顯示 0 卻仍收 RA | enp0s8 由 networkd 在使用者空間處理 RA，核心 sysctl 被設 0 | 正常現象，以行為（取得位址/路由）判斷 |
| machine-id 相同 | 連結複製共用磁碟 | 本環境 EUI-64 不受影響；stable-privacy 才需重生 machine-id |
| MITM 轉送洩漏 | Linux 路由器自動送 ICMPv6 Redirect | `ip6tables` drop ICMPv6 type 137（redirect） |

---

## 4. 證據清單
- `ip6route-before.txt` / `ip6route-after.txt`：攻擊前後 victim 路由
- 截圖：攻擊後雙預設路由、MITM tcpdump、`resolvectl query`、偵測器告警
- pcap（待正式 `-w` 存檔）：`01-baseline.pcap`、`02-after-ra.pcap`、`03-mitm.pcap`
