# IPv6 NDP / RA 欺騙攻擊實驗

> **CSC521 網路通訊協定 — 期末分組專題**
> 國立高雄大學 資訊工程學系

> ⚠️ **僅供教學與研究使用。** 本專案的所有攻擊腳本只能在**完全隔離的虛擬實驗網段**、對**自己建立的虛擬機**執行。嚴禁用於任何真實網路、校園網路或未經授權的對象。

## 專題簡介

本專題示範 IPv6 鄰居探索協定（NDP, Neighbor Discovery Protocol）的一項**協定設計缺陷**：
**Router Advertisement（RA）沒有任何來源認證，主機會無條件信任同一網段上收到的任何 RA。**

因此，同網段上的任何一台機器都能偽造 RA、宣告自己是路由器，而協定本身無法分辨真假。我們在隔離實驗網段中，一步步示範從「偽造路由器」到「竊取明文密碼」的完整攻擊鏈，並對照 HTTPS、HSTS、套件簽章、RA Guard 等防禦機制為何能擋下攻擊。

這個漏洞長在**協定本身**，而非某個軟體的 bug——這正是本題與「某個 CVE 剛好透過網路」類題目的根本差異。

## 攻擊鏈

| 階段 | 動作 | 涉及協定 |
|---|---|---|
| ① RA 欺騙 | 以高路由器偏好（High）的偽造 RA 蓋過合法路由器，成為受害者的預設閘道 | NDP / RA、SLAAC |
| ② MITM 攔截 | 攻擊者開 IPv6 轉送並抑制 ICMPv6 Redirect，受害者連「真伺服器」的流量經過攻擊者、明文被讀取 | IPv6 forwarding |
| ③ DNS 劫持 | 偽造 RA 的 RDNSS 指向攻擊者，dnsmasq 將所有域名解析到自己 | RDNSS、DNS |
| ④ 冒充／釣魚 | 受害者連到的其實是攻擊者自己的假站（HTTP 無警告），送出帳密 | HTTP |
| ⑤ 防禦對照 | HTTPS 憑證驗證、HSTS、apt GPG 簽章擋下攻擊；被動偵測器與 RA Guard 偵測／阻擋偽造 RA | TLS、HSTS、GPG、RA Guard |

> ②「攔截」與 ④「冒充」是**兩種不同的攻擊**：攔截是讀取受害者與**真站**之間的流量（只需成為閘道）；冒充是把受害者導到攻擊者**自己的站**（靠 DNS 劫持）。詳見 `docs/writeup.md` §5.4。

## 實驗拓撲

四台 VM，全部接在 VirtualBox 的 **Internal Network「labnet」**（隔離的 L2 網段）。Server 版各另有一張 NAT 卡僅供管理與套件安裝（IPv6 已關閉）；攻擊者 labnet 卡的混雜模式設為 **Deny**，讓擷取到的流量反映真正的 MITM 繞送，而非虛擬交換器的氾濫。

- **router (R)**：合法路由器，radvd 廣播 `2001:db8:1::/64`
- **attacker (A)**：發偽造 RA、假 DNS（dnsmasq）、假 web server
- **victim (V)**：受害主機；Server 版 `v-victim`，另有 Desktop 版 `v-victim-gui`（單網卡、純 IPv6）供真瀏覽器展示

```
            Internal Network「labnet」(一個 L2 網段)
       ┌──────────────┬──────────────┬──────────────┐
  ┌────┴────┐    ┌─────┴────┐    ┌────┴────┐
  │ router  │    │ attacker │    │ victim  │
  │  (R)    │    │   (A)    │    │  (V)    │
  │ radvd   │    │ 偽造RA   │    │ 被劫持  │
  │ 合法閘道│    │ 假DNS/web│    │         │
  └─────────┘    └──────────┘    └─────────┘
   2001:db8:1::1   SLAAC 位址      SLAAC 位址
```

## 檔案結構

```
.
├── src/
│   ├── rogue_ra.py     # 偽造 RA 發送器:搶閘道 + 注入 RDNSS,來源用攻擊者 link-local,停止自動撤回
│   ├── ra_monitor.py   # 被動 Rogue RA 偵測器(防禦端 / 資安系統)
│   ├── evil_web.py     # 攻擊者 web server:HTTP 明文帳密 logger + 自簽 HTTPS(冒充/釣魚用)
│   └── legit_site.py   # R 上的正常登入站(攔截 B 的「真站」)
├── configs/
│   ├── lab.conf             # 共用參數(介面、字首、RDNSS、R 的 MAC);腳本讀它,指令才短
│   ├── radvd.conf           # R:合法路由器的 RA 廣播設定
│   ├── netplan-router.yaml  # R 的網路設定
│   ├── netplan-host.yaml    # A / V 的網路設定
│   └── dnsmasq-evil.conf    # A:惡意 DNS(所有域名 → 攻擊者)
└── docs/
    ├── writeup.md       # 完整實驗文件(背景、協定、步驟、防禦、討論)
    ├── demo-runbook.md  # 報告當天的展示腳本(短指令)
    ├── lab-notes.md     # 逐步實驗紀錄(含失敗/放棄的嘗試)
    └── evidence/        # 截圖、pcap、路由輸出
```

## 快速開始

參數集中在 `configs/lab.conf`，所以指令很短。完整展示步驟見 [`docs/demo-runbook.md`](docs/demo-runbook.md)。概要：

1. **建環境**：三台 Server + 一台 Desktop victim（連結複製）接上 `labnet`；關閉 NAT 卡的 IPv6；攻擊者混雜模式設 Deny。
2. **合法基準**：R 套用 `configs/radvd.conf` 並開 forwarding，受害者正常從 R 取得位址與預設路由。
3. **攻擊**：攻擊者 `sudo python3 src/rogue_ra.py`（讀 `lab.conf`，含 RDNSS），受害者預設閘道被換成攻擊者。
4. **MITM／攔截／釣魚**：攻擊者開 forwarding、擋 Redirect，用 tcpdump／Wireshark 讀明文；`evil_web.py` 做冒充釣魚，`legit_site.py` 做真站攔截。
5. **防禦**：`sudo python3 src/ra_monitor.py` 偵測器當場告警；對照 HTTPS／HSTS 與 apt 簽章擋下攻擊。

## 主要發現

- **協定缺陷**：NDP/RA 無來源認證，High preference 的偽造 RA 即可蓋過合法路由器而無需將其移除。
- **雙協定盲區**：RA 攻擊僅控制 IPv6；受害者的 IPv4 路徑不受影響（要攔 IPv4 需另用 ARP 欺騙）。「主機優先走 IPv6」只在 RFC 6724 條件下成立；真實世界最具威脅的是 **mitm6**（雙協定下 Windows 採用攻擊者的 IPv6 DNS + WPAD）。
- **天真轉送會洩漏**：攻擊者當路由器轉送時，Linux 會自動送 ICMPv6 Redirect 提示受害者繞過攻擊者；隱蔽 MITM 需主動抑制。
- **側錄 vs 攔截**：虛擬交換器對開混雜模式的埠會氾濫封包，可被動側錄；但真實交換器不會氾濫單播。本實驗關閉混雜模式，確保「有攻擊才看得到」才是 RA 攻擊的效果。
- **防禦有效性**：HTTP 明文帳密全被讀取，但 HTTPS 憑證驗證 / HSTS 與 apt GPG 簽章讓同樣的攻擊失效——這正是這些機制存在的理由。

## 安全聲明

本專案為課程教學用途。所有程式僅在對外完全隔離的虛擬實驗網段中、對實驗者自行建立的虛擬機執行，不對任何真實或第三方系統造成影響。請勿在任何未經授權的網路或裝置上使用。
