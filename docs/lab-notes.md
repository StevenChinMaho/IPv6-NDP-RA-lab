# CSC521 網路通訊協定專題 — IPv6 RA/NDP 欺騙 實驗紀錄

> 完整實驗過程:各 VM 的設定、下過的指令、以及所有嘗試(含成功與失敗/放棄的路線)。
> 分析與結論見 `writeup.md`;展示步驟見 `demo-runbook.md`。

- 日期:2026-12-13 起
- 宿主機:主力機(Ryzen 7 7700 / 64GB RAM / VirtualBox 7.2.22)

---

## 1. VM 一覽

| VM | hostname | 角色 | labnet 介面 | MAC | labnet 位址 |
|---|---|---|---|---|---|
| vm-base | vm-base | 基礎映像(複製來源) | — | — | — |
| r-router | router | 合法路由器(radvd) | enp0s8 | 08:00:27:40:7d:4a | 2001:db8:1::1(靜態) |
| a-attacker | attacker | 攻擊者 | enp0s8 | 08:00:27:ef:2f:fc | 2001:db8:1:0:a00:27ff:feef:2ffc(SLAAC) |
| v-victim | victim | 受害者(Server 版) | enp0s8 | 08:00:27:4e:e2:4a | 2001:db8:1:0:a00:27ff:fe4e:e24a(SLAAC) |
| v-victim-gui | victim | 受害者(Desktop,瀏覽器展示用) | enp0s3 | (單卡) | stable-privacy(用 `ip -6 addr` 查) |

- 網路:全部接 VirtualBox **Internal Network「labnet」**;攻擊者 labnet 卡混雜模式設 **Deny**(見 §4 問題表「側錄 vs 攔截」)。
- 管理:Server 版各有一張 NAT 卡 + SSH 連接埠轉發(見下);Desktop 版直接在桌面操作。

### SSH(Server 版,宿主 ~/.ssh/config 別名)
| VM | Host Port | 指令 |
|---|---|---|
| vm-base | 2221 | `ssh vm-base` |
| router | 2222 | `ssh router` |
| attacker | 2223 | `ssh attacker` |
| victim | 2224 | `ssh victim` |

---

## 2. 建置流程與指令

### 2.1 基礎 VM
- Ubuntu Server 26.04 LTS,2 vCPU / 2048 MB / 20 GB。
- 裝工具:`sudo apt install -y tcpdump tshark radvd ndisc6 python3-scapy dnsmasq bind9-dnsutils openssl build-essential`
- 加 openssh-server;NAT 轉發 host 127.0.0.1:2221 → VM:22。

### 2.2 連結複製三台(r/a/v)
- 複製時勾「為所有網卡產生新 MAC」。
- 每台改 NAT 轉發埠:router 2222、attacker 2223、victim 2224;宿主設 ~/.ssh/config 別名。
- 每台設 hostname、免密碼 SSH 金鑰、免密碼 sudo:
  `echo "$USER ALL=(ALL) NOPASSWD:ALL" | sudo tee /etc/sudoers.d/nopasswd`

### 2.3 網路設定(見 configs/)
- R:`configs/netplan-router.yaml`(enp0s8 靜態 2001:db8:1::1/64,enp0s3 關 IPv6)
- A/V:`configs/netplan-host.yaml`(enp0s8 收 RA,enp0s3 關 IPv6)
- R 的 radvd:`configs/radvd.conf` + `sudo sysctl -w net.ipv6.conf.all.forwarding=1`

### 2.4 Desktop victim(v-victim-gui,後期加入)
- 目的:用真瀏覽器展示釣魚/HTTPS 畫面。
- 只留一張 labnet 卡(介面 enp0s3,NetworkManager 連線名 `netplan-enp0s3`)。
- 設純 IPv6(關 IPv4,避免雙協定逃生路):
  ```
  sudo nmcli con mod "netplan-enp0s3" ipv4.method disabled ipv4.dns "" ipv4.addresses "" ipv4.gateway "" ipv6.method auto
  sudo nmcli con up "netplan-enp0s3"
  ```
- 還原 IPv4(改回自動取得;labnet 無 DHCP 時仍取不到,要真的 IPv4 外網需在 VBox 接回 NAT 卡):
  ```
  sudo nmcli con mod "netplan-enp0s3" ipv4.method auto
  sudo nmcli con up "netplan-enp0s3"
  ```

---

## 3. 攻擊與防禦結果(皆已驗證)

| 階段 | 指令/動作 | 結果 |
|---|---|---|
| 基準 | victim `ip -6 route` | `default via fe80::a00:27ff:fe40:7d4a proto ra`(R, pref medium) |
| RA 欺騙 | attacker `rogue_ra.py` | victim 新增 `default via <攻擊者 link-local> metric 512 pref high`,蓋過 R(1024/medium)。RA 來源用攻擊者自己的 link-local |
| MITM | attacker forwarding + tcpdump;victim ping 外部 | victim 封包出現在攻擊者網卡;**發現**攻擊者轉送時自動送 ICMPv6 Redirect(需 ip6tables 擋 type 137 才隱蔽) |
| DNS 劫持 | dnsmasq + RDNSS;victim `resolvectl query discord.com` | 回攻擊者位址(即使 R 的 RDNSS 仍在,R 無 DNS→resolved 自動改用攻擊者) |
| 釣魚 HTTP | evil_web :80;victim curl/瀏覽器 | 攻擊者印出明文 `帳號='alice' 密碼='Secret123'` |
| 攔截 B | R 架 legit_site(off-link 2001:db8:2::1);attacker forwarding + 往 R 的路由 + 擋 Redirect + tcpdump -A | victim 連真站,攻擊者在途中讀到明文帳密 |
| HTTPS 擋下 | evil_web :443 自簽;victim `curl -v https://discord.com` | `SSL certificate ... self-signed (18)` 被拒 |
| 防禦 | victim `ra_monitor.py --allow <R MAC>` | 當場告警:可疑 `08:00:27:ef:2f:fc` vs 合法 `08:00:27:40:7d:4a` |

---

## 4. 遇到的問題與嘗試(含失敗/放棄)

| 問題/嘗試 | 原因 | 結果/解法 |
|---|---|---|
| 複製後只有一台 SSH 進得去 | NAT 轉發埠被一起複製,host 2221 只有先開機那台搶到 | 每台改不同 host port(2221–2224) |
| `Cannot find unique matching interface for enp0s3` | installer netplan 以**舊 MAC** 比對,複製後 MAC 變更 | 停用 cloud-init 網路覆寫、刪 installer 檔、改用介面名的單一 netplan |
| victim 出現兩條 IPv6 預設路由 | VirtualBox NAT 卡會自動發 IPv6 RA | 各主機 netplan 關閉 enp0s3 的 IPv6 |
| `accept_ra` sysctl 顯示 0 卻仍收 RA | enp0s8 由 networkd 在使用者空間處理 RA,核心 sysctl 被設 0 | 正常現象,以行為(取得位址/路由)判斷,非故障 |
| 擔心 machine-id 相同造成位址相撞 | 連結複製共用 machine-id | 桌面版(NetworkManager)預設 `addr_gen_mode=1`(stable-privacy),理論上可能撞;但本實驗各機實際取得 EUI-64 位址(依各機 MAC),故未相撞,**不需修** |
| MITM 轉送洩漏攻擊 | Linux 路由器轉送時自動送 ICMPv6 Redirect | `sudo ip6tables -A OUTPUT -p icmpv6 --icmpv6-type redirect -j DROP` 隱蔽化 |
| 沒攻擊也抓得到封包 | 攻擊者 labnet 卡開了混雜模式 Allow All,VBox 交換器氾濫封包給它 | 這是被動側錄、非 MITM;改設 **Deny**,讓「有攻擊才看得到」才是攻擊的效果 |
| (放棄)讓 victim 透過 R 連「真外網」 | R 上游(VBox NAT)只有 IPv4;要給 IPv6-only victim 真外網需 NAT64/DNS64,給真外網則需雙協定 | **放棄**:(1) RA 攻擊只控 IPv6,無法 MITM victim 的 IPv4 真實瀏覽(那要 ARP 欺騙);(2) 雙協定會讓 IPv6 DNS 劫持從 IPv4 逃走、變不可靠。結論:victim 採**純 IPv6**,demo 最乾淨 |
| (釐清)「電腦優先走 IPv6」 | RFC 6724 僅在「目標有 AAAA 且有可用 IPv6 路徑」時成立 | 真實世界的 mitm6 主要打 **Windows**(預設採用攻擊者的 IPv6 DNS,再用 WPAD 代理連 IPv4 流量都吃);本專題用 Linux victim,屬機制示範,列為限制/未來工作 |

---

## 5. 腳本與設定檔

- 參數集中在 `configs/lab.conf`(介面、字首、RDNSS/攻擊者位址、R 的 MAC);腳本讀它,展示時指令很短。
- `src/rogue_ra.py`(偽造 RA,停止自動撤回)、`src/ra_monitor.py`(偵測器)、`src/evil_web.py`(釣魚頁+自簽 HTTPS)、`src/legit_site.py`(攔截 B 的真站)。

## 6. 證據清單(放 docs/evidence/)
- `ip6route-before.txt` / `ip6route-after.txt`
- 截圖:攻擊後雙預設路由、MITM(tcpdump/Wireshark)、`resolvectl query`、偵測器告警、curl/瀏覽器 HTTP vs HTTPS
- pcap:`01-baseline`、`02-rogue-ra`、`03-mitm`、`04-dns`(用 Wireshark 開後截圖)
