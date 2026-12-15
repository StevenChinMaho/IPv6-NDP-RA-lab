# IPv6 NDP / RA 欺騙攻擊：實驗文件

CSC521 網路通訊協定 期末專題 — 國立高雄大學 資訊工程學系

---

## 摘要

本實驗在隔離的虛擬網段中，示範並分析 IPv6 鄰居探索協定（NDP）中 Router Advertisement（RA）缺乏來源認證所導致的攻擊。攻擊者僅憑同網段的一台普通主機，即可偽造 RA 搶下受害者的預設閘道，進而進行中間人攔截（MITM）、DNS 劫持與明文釣魚。我們同時實作被動偵測器作為防禦，並以 HTTPS 憑證驗證與 apt 套件簽章對照，說明這些機制如何讓相同的攻擊失效。實驗證實：此漏洞源於**協定設計**（信任任何 RA），而非特定軟體缺陷。

## 1. 背景與動機

IPv4 主機多半透過手動設定或 DHCP 取得網路參數；IPv6 則預設使用 **SLAAC（無狀態位址自動設定）**：主機不需詢問伺服器，而是**聆聽路由器定期廣播的 RA**，從中得知網段字首、預設閘道，甚至 DNS 伺服器（RDNSS 選項）。

這個便利設計的代價是：**NDP 沒有任何來源認證機制，主機會信任同網段上收到的任何 RA**，無法分辨合法與偽造。於是，同網段上的任何機器都能宣告自己是路由器。本專題即針對此協定缺陷設計攻擊與防禦。

## 2. 相關通訊協定

- **NDP（RFC 4861）**：IPv6 取代 IPv4 ARP 的鄰居探索協定，使用 ICMPv6 訊息。
  - Router Solicitation（type 133）：主機開機時主動向 `ff02::2` 詢問路由器。
  - **Router Advertisement（type 134）**：路由器向 `ff02::1`（all-nodes 群播）宣告自己與網段資訊。本攻擊的核心。
  - Neighbor Solicitation / Advertisement（type 135 / 136）：位址解析與重複位址偵測（DAD）。
- **SLAAC（RFC 4862）**：主機依 RA 提供的字首，自行組出全域位址（介面識別碼 IID 可用 EUI-64 或 stable-privacy 產生）。
- **RDNSS（RFC 8106）**：RA 中夾帶遞迴 DNS 伺服器位址，讓主機連 DNS 都由 RA 決定。
- **Router Preference**：RA 可標示 Low / Medium / High 偏好；主機（`accept_ra_rtr_pref=1`）會優先採用偏好較高者。這使攻擊者能以 High 蓋過預設為 Medium 的合法路由器，而無需先將其移除。

核心缺陷：上述所有訊息皆**無來源認證**。攻擊者只要在同一 L2 網段，即可偽造任何一種。

## 3. 實驗環境

| 項目 | 內容 |
|---|---|
| 虛擬化 | VirtualBox 7.2.22（宿主：Ryzen 7 7700 / 64 GB RAM） |
| 來賓系統 | Ubuntu Server 26.04 LTS ×3（連結複製自同一基礎 VM）；另加一台 Ubuntu Desktop（v-victim-gui）作瀏覽器展示 |
| 網段 | VirtualBox Internal Network「labnet」（隔離 L2 網段）；攻擊者 labnet 卡混雜模式設 **Deny**（見 §4.3） |
| 管理 | 另一張 NAT 卡，透過連接埠轉發 SSH（IPv6 已於此卡關閉） |
| 工具 | scapy、radvd、dnsmasq、tcpdump / tshark、ndisc6、openssl |

三台角色：

| 主機 | 角色 | labnet 位址 |
|---|---|---|
| router (R) | 合法路由器，radvd | 2001:db8:1::1（靜態） |
| attacker (A) | 偽造 RA、假 DNS、假 web server | 2001:db8:1:0:a00:27ff:feef:2ffc（SLAAC） |
| victim (V) | 受害主機（Server 版；瀏覽器展示另用 Desktop 版 v-victim-gui，單網卡純 IPv6） | 2001:db8:1:0:a00:27ff:fe4e:e24a（SLAAC） |

### 3.1 環境建置要點（與陷阱）

建立「乾淨的 IPv6 區網」在 VM 中需注意數個會污染實驗的設定，這些本身即是重要觀察：

1. **連結複製的 MAC 綁定**：subiquity 寫的 `00-installer-config.yaml` 以 MAC 比對介面；複製後 MAC 改變導致 `Cannot find unique matching interface`。解法：改用介面名比對，並停用 cloud-init 網路覆寫。
2. **VirtualBox NAT 會發 IPv6 RA**：NAT 卡自動取得 ULA 位址與預設路由，造成受害者有兩條 IPv6 預設路由，污染 MITM。解法：於各主機 netplan 關閉 NAT 卡的 IPv6（`dhcp6: false`、`accept-ra: false`）。
3. **networkd 的 accept_ra sysctl 顯示為 0**：enp0s8 由 systemd-networkd 管理並在使用者空間處理 RA，故核心 `accept_ra` sysctl 被設為 0 屬正常，不代表未接受 RA——應以行為（是否取得位址/路由）判斷。

> **實驗有效性說明**：受害者全程維持原廠預設（接受 RA 為所有 IPv6 主機的預設行為）。上述調整只是「移除 VM 環境產物」與「補上真實區網本來就有的路由器」，並未削弱受害者的任何防禦。換言之，若將一台全新未設定的主機丟進此網段，一樣會中招。

## 4. 攻擊實作與結果

### 4.1 合法基準

R 套用 `configs/radvd.conf` 並開啟 `net.ipv6.conf.all.forwarding=1` 後，受害者自動取得全域位址，預設路由指向 R 的 link-local：

```
default via fe80::a00:27ff:fe40:7d4a dev enp0s8 proto ra  (R, pref medium)
```

### 4.2 RA 欺騙：搶奪預設閘道

攻擊者執行 `src/rogue_ra.py`（以 High 偏好廣播 RA，參數讀自 `configs/lab.conf`）：

```
sudo python3 src/rogue_ra.py
```

受害者路由表隨即新增一條**偏好更高、metric 更低**的預設路由，蓋過 R：

```
default via fe80::a00:27ff:feef:2ffc   metric 512  pref high     ← 攻擊者
default via fe80::a00:27ff:fe40:7d4a   metric 1024 pref medium   ← R（合法）
```

攻擊者並未移除 R，只是以 High preference 讓系統優先採用自己(RA 來源用攻擊者自己的 link-local)。路由選的是「下一跳的 IP」，但真正導向封包的是「下一跳的 MAC」：RA 中的 Source Link-Layer Address 選項(以及必要時的鄰居請求)把該閘道位址對應到攻擊者的 MAC，因此受害者送往該閘道的封包會實際進入攻擊者。

腳本以 `lifetime=0` 的撤回 RA 作為停止機制，可讓受害者於停止攻擊時立即恢復。

### 4.3 MITM 攔截

成為閘道後，攻擊者要能「轉送 + 不洩漏」才是透明中間人。攻擊者端設定：

```
sudo sysctl -w net.ipv6.conf.all.forwarding=1                         # 轉送
sudo ip6tables -A OUTPUT -p icmpv6 --icmpv6-type redirect -j DROP     # 擋 Redirect
```

受害者 `ping -6` 一個網段外位址，封包如實出現在攻擊者網卡上：

```
IP6 <victim> > 2001:4860:4860::8888: ICMP6, echo request
```

**觀察一（天真轉送會洩漏）**：攻擊者的 Linux 核心在轉送時會自動送出 ICMPv6 Redirect，告知受害者改用 R，等於提示受害者繞過攻擊者；故需以上面的 ip6tables 規則抑制 type 137，MITM 才穩定。

**觀察二（側錄 vs 攔截）**：攻擊者的 labnet 卡混雜模式須設 **Deny**。VirtualBox 內部交換器會把封包氾濫給開啟混雜模式的埠，若開著 Allow All，攻擊者**不攻擊也能被動側錄**整個網段——但真實交換器不會氾濫單播。關閉混雜模式後，攻擊者只收到「因 RA 攻擊而真正繞送到它」的封包，擷取結果才能證明是攻擊的效果，而非交換器氾濫。

### 4.3.1 攔截示範（B）：讀取受害者與真站之間的明文

為了展示「受害者連真站、攻擊者在中間讀明文」，R 以一個**網段外**位址架設正常登入站（`src/legit_site.py`）：

```
# R：
sudo ip -6 addr add 2001:db8:2::1/64 dev enp0s8
sudo python3 src/legit_site.py --port 80
# 攻擊者：加一條往 R 的路由，並擷取
sudo ip -6 route add 2001:db8:2::/64 via <R 的 link-local> dev enp0s8
sudo tcpdump -i enp0s8 -A -n 'tcp port 80 and host 2001:db8:2::1'
```

受害者瀏覽器開 `http://[2001:db8:2::1]/` 登入。因 `2001:db8:2::1` 不在受害者的 on-link 字首（`2001:db8:1::/64`）內，屬**網段外**，受害者會把它丟給預設閘道（已是攻擊者）→ 攻擊者轉給 R。於是攻擊者在途中讀到明文 `user=...&pass=...`：受害者連的是**真站**，帳密卻在中間被讀走。（真站須放網段外；若放 on-link 位址，受害者會直接送達 R 而繞過攻擊者，那需另用 NDP 鄰居快取欺騙。）

### 4.4 DNS 劫持

攻擊者以 dnsmasq（`configs/dnsmasq-evil.conf`）將所有域名解析成自己，並以帶 RDNSS 的偽造 RA 讓受害者採用它為 DNS：

```
sudo python3 src/rogue_ra.py        # RDNSS 已寫在 configs/lab.conf
```

受害者驗證：

```
$ resolvectl query discord.com
discord.com: 2001:db8:1:0:a00:27ff:feef:2ffc   ← 攻擊者
```

即使 R 的 RDNSS 仍在列表中，由於 R 未提供 DNS（回 port unreachable），resolved 會自動改用攻擊者，劫持依然成立。

### 4.5 明文釣魚（HTTP）vs HTTPS

攻擊者以 `src/evil_web.py` 架設 web server（明確標示的虛構示範頁，非真品牌仿冒）。

- **HTTP**：受害者連向被 DNS 導向攻擊者的網址，送出的帳密以**明文**被攔截：
  ```
  [時間] *** 攔截到明文帳密 ***  帳號='alice'  密碼='Secret123'
  ```
- **HTTPS**：受害者 `curl -v https://discord.com/login`（DNS 已被劫持到攻擊者），因攻擊者只能提供自簽、非受信任 CA 的憑證，TLS 驗證失敗：
  ```
  curl: (60) SSL certificate problem: self-signed certificate
  ```
  **攻擊者掌握了 DNS 與整條網路路徑，HTTPS 仍以憑證驗證將其擋在門外。**

### 4.6 套件投毒的界線（apt 簽章）

嘗試透過 MITM/DNS 劫持替換 apt 套件（如 cowsay → 他物）會被 **apt 的 GPG 簽章**擋下：攻擊者無法為官方套件庫產生有效簽章，apt 會以簽章/雜湊不符拒絕安裝。此結果本身即證明套件簽章對此類 MITM 的防護價值。

## 5. 防禦

### 5.1 被動偵測器（本專題實作）

`src/ra_monitor.py` 被動監聽所有 RA，記住合法路由器，對來源不同的 RA 立即告警：

```
sudo python3 src/ra_monitor.py      # 介面與 R 的 MAC 讀自 configs/lab.conf
```

攻擊進行時輸出：

```
!!! 偵測到可疑 Rogue RA
    可疑來源 MAC : 08:00:27:ef:2f:fc   ← 攻擊者
    合法路由器   : 08:00:27:40:7d:4a   ← R
```

### 5.2 RA Guard

交換器層級的 **RA Guard（RFC 6105）** 可在網路邊緣直接丟棄非授權埠送出的 RA，是此攻擊最根本的防禦。一般無網管交換器（如本實驗的虛擬網段）不具此功能，故主機端偵測是退而求其次的手段。

### 5.3 HTTPS 的強制與繞過（301 / HSTS / HTTPS-First）

DNS 劫持的 HTTP 釣魚能否得逞，取決於客戶端會不會先改用 HTTPS。有兩種「強制 HTTPS」，防護力完全不同：

- **伺服器端 301 轉址（http→https）：擋不住 DNS 劫持。** 轉址是由真伺服器送出的，但劫持後受害者連到的是攻擊者，攻擊者不會發轉址，直接以 HTTP 回假頁。
- **HSTS（RFC 6797，客戶端記住的政策）：這個才有效。** 瀏覽器一旦知道某網域須「只走 HTTPS」（看過其 HSTS 標頭，或該網域在瀏覽器內建的 HSTS preload 清單中，如 google.com、discord.com），會在送出任何封包前就把 `http://` 自行改寫為 `https://`，於是連到攻擊者時以 HTTPS 進行、被憑證驗證擋下。
- **HTTPS-First / HTTPS-Only：** 現代瀏覽器逐漸預設優先嘗試 HTTPS，進一步縮小明文 HTTP 的空窗。

因此，DNS 劫持的 HTTP 釣魚實際上只對**未啟用 HTTPS/HSTS 的網站，或不檢查 HSTS 的客戶端**（例如預設不理 HSTS preload 的 curl）成立；對 HSTS preload 的大站，瀏覽器自行強制 HTTPS，攻擊被憑證驗證擋死。這正是「全站 HTTPS 時代」下此類攻擊越來越難的原因。

### 5.4 攔截 vs 冒充（兩種不同攻擊）

- **攔截（透明 MITM）：** 受害者連「真伺服器」，攻擊者在路徑中讀取或竄改明文。讀取真流量只需成為閘道，**不需要 DNS 劫持**。
- **冒充（DNS 劫持重導）：** 受害者連到「攻擊者自己的伺服器」，從未碰到真站。此時 DNS 劫持才是必要工具，且不必在路徑上、只要當 DNS 伺服器即可。

RA 欺騙同時賦予「成為閘道」與「成為 DNS（RDNSS）」兩種能力，故兩類攻擊皆可發動。

### 5.5 apt 套件簽章

HTTPS/TLS 憑證驗證與 apt 的 GPG 簽章（見 4.5、4.6）在應用層抵銷了網路層劫持的效果。

## 6. 討論與發現

1. **位址產生模式與「複製陷阱」**：Ubuntu 桌面版（NetworkManager）的 `addr_gen_mode` 預設為 1（stable-privacy），其 IID 以穩定金鑰＋介面名＋字首為種子（與 MAC 無關），若多台複製機種子來源相同，理論上可能算出相同 IID 並造成 DAD 失敗。但本實驗各機實際取得的位址均為 EUI-64 形式（依各自不同的 MAC 推導，見位址表），故即使共用 machine-id 也未相撞、未影響實驗；大量複製 VM 時仍值得留意此點。
2. **雙協定盲區**：RA 攻擊僅控制 IPv6；受害者的 IPv4（NAT）路徑不受影響，故要攔截 IPv4 流量需另用 ARP 欺騙。「主機優先走 IPv6」只在 RFC 6724 的條件下成立（目標有 AAAA 且有可用 IPv6 路徑）；真實世界最具威脅的是 **mitm6**：在雙協定網路中，Windows 預設採用攻擊者透過 RA 塞來的 IPv6 DNS，再以 WPAD 代理把連 IPv4 的流量也導向攻擊者。本專題用 Linux 受害者，systemd-resolved 不強制偏好 IPv6 DNS，故 DNS 劫持在純 IPv6 下最穩定。
3. **天真轉送洩漏**：攻擊者轉送時自動送出的 ICMPv6 Redirect 會提示受害者繞過攻擊者，隱蔽攻擊需主動抑制。
4. **側錄 vs 攔截**：VirtualBox 內部交換器對開啟混雜模式的埠會氾濫封包，因此開混雜模式可**被動側錄**整個網段——但真實交換器不會把單播氾濫給無關埠。本實驗將攻擊者混雜模式設為 Deny，確保擷取到的是「因 RA 攻擊而繞送過來」的流量，而非交換器氾濫，攻擊的因果才成立。
5. **防禦分層**：攻擊對明文、未簽章內容全破；對 HTTPS / HSTS、GPG 簽章全敗。安全性由應用層的加密與簽章補足了網路層的不足。

## 7. 結論與未來工作

本實驗完整重現 IPv6 RA 欺騙攻擊鏈，並驗證其根因為 NDP 無來源認證的協定設計。防禦面上，RA Guard 為根本解，主機端偵測與應用層加密/簽章為有效補充。

未來工作：
- 將拓撲改為受害者/攻擊者單一網卡、R 作為真實對外閘道（含 NAT66），使 MITM 與 DNS 劫持更貼近真實環境。
- 以 C + libpcap / raw socket 重新實作 RA 發送與偵測，更貼近「直接編撰與解讀封包」的課程目標。
- 實測並比較 RA Guard 在具網管交換器環境下的阻擋效果。
- 實作 SSL stripping（身為 MITM 將 HTTPS 悄悄降級為 HTTP，繞過「使用者未明確輸入 https」的空窗），並驗證 HSTS 如何防禦之。
- 以 Windows 受害者實測 mitm6（RA + DHCPv6 + WPAD），示範雙協定環境下不需斷 IPv4 的完整劫持。

## 8. 參考

- RFC 4861 Neighbor Discovery for IPv6
- RFC 4862 IPv6 Stateless Address Autoconfiguration
- RFC 8106 IPv6 RA Options for DNS Configuration
- RFC 6105 IPv6 Router Advertisement Guard
- RFC 7217 A Method for Generating Semantically Opaque Interface Identifiers (stable-privacy)
