# IPv6 NDP / RA 欺騙攻擊實驗

> **CSC521 網路通訊協定 — 期末分組專題**
> 國立高雄大學 資訊工程學系

> ⚠️ **僅供教學與研究使用。** 本專案的所有攻擊腳本只能在**完全隔離的虛擬實驗網段**、對**自己建立的虛擬機**執行。嚴禁用於任何真實網路、校園網路或未經授權的對象。

## 專題簡介

本專題示範 IPv6 鄰居探索協定（NDP, Neighbor Discovery Protocol）的一項**協定設計缺陷**：
**Router Advertisement（RA）沒有任何來源認證，主機會無條件信任同一網段上收到的任何 RA。**

因此，同網段上的任何一台機器都能偽造 RA、宣告自己是路由器，而協定本身無法分辨真假。我們在隔離實驗網段中，一步步示範從「偽造路由器」到「竊取明文密碼」的完整攻擊鏈，並對照 HTTPS、套件簽章、RA Guard 等防禦機制為何能擋下攻擊。

這個漏洞長在**協定本身**，而非某個軟體的 bug——這正是本題與「某個 CVE 剛好透過網路」類題目的根本差異。

## 攻擊鏈

| 階段 | 動作 | 涉及協定 |
|---|---|---|
| ① RA 欺騙 | 攻擊者以高路由器偏好（High preference）的偽造 RA 蓋過合法路由器，成為受害者的預設閘道 | NDP / RA、SLAAC |
| ② MITM | 攻擊者開啟 IPv6 轉送，受害者對外流量全數經過攻擊者 | IPv6 forwarding |
| ③ DNS 劫持 | 偽造 RA 的 RDNSS 指向攻擊者，攻擊者以 dnsmasq 將所有域名解析到自己 | RDNSS、DNS |
| ④ 明文釣魚 | HTTP 流量被導向攻擊者假頁，帳密以明文被攔截 | HTTP |
| ⑤ 防禦對照 | HTTPS 憑證驗證、apt GPG 簽章擋下攻擊；被動偵測器與 RA Guard 偵測/阻擋偽造 RA | TLS、GPG、RA Guard |

## 實驗拓撲

三台 Ubuntu Server 26.04，全部接在 VirtualBox 的 **Internal Network「labnet」**（一個隔離的 L2 網段），另各有一張 NAT 卡僅供管理與套件安裝（IPv6 已關閉）。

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
│   ├── rogue_ra.py     # 偽造 RA 發送器（scapy）：搶閘道 + 可注入 RDNSS，停止時自動撤回
│   ├── ra_monitor.py   # 被動 Rogue RA 偵測器（防禦端 / 資安系統）
│   └── evil_web.py     # 攻擊者 web server：HTTP 明文帳密 logger + 自簽 HTTPS
├── configs/
│   ├── radvd.conf           # R：合法路由器的 RA 廣播設定
│   ├── netplan-router.yaml  # R 的網路設定
│   ├── netplan-host.yaml    # A / V 的網路設定
│   └── dnsmasq-evil.conf    # A：惡意 DNS（所有域名 → 攻擊者）
└── docs/
    ├── writeup.md      # 完整實驗文件（背景、步驟、結果、討論）
    └── lab-notes.md    # 逐步實驗紀錄
```

## 快速開始

詳細步驟與驗證指令見 [`docs/writeup.md`](docs/writeup.md)。概要：

1. **建環境**：三台 Ubuntu Server 連結複製，接上 `labnet` Internal Network；關閉 NAT 卡的 IPv6，避免雙預設路由。
2. **合法基準**：R 套用 `configs/radvd.conf` 並開啟 forwarding，受害者正常從 R 取得位址與預設路由。
3. **攻擊**：攻擊者執行 `sudo python3 src/rogue_ra.py -i enp0s8 --prefix 2001:db8:1::`，受害者預設閘道被換成攻擊者。
4. **MITM / DNS / 釣魚**：加上 `--rdnss`、dnsmasq、`evil_web.py`，完成攔截與明文帳密竊取。
5. **防禦**：執行 `sudo python3 src/ra_monitor.py -i enp0s8 --allow <R的MAC>`，偵測器當場告警；對照 HTTPS 與 apt 簽章擋下攻擊。

## 主要發現

- **協定缺陷**：NDP/RA 無來源認證，High preference 的偽造 RA 即可蓋過合法路由器而無需將其移除。
- **雙協定盲區**：攻擊僅作用於 IPv6；受害者的 IPv4（NAT）路徑未受影響，說明 dual-stack 環境下 IPv6 常是被忽略的攻擊面。
- **天真轉送會洩漏**：攻擊者當路由器轉送時，Linux 會自動送出 ICMPv6 Redirect，反而提示受害者繞過攻擊者；隱蔽的 MITM 需主動抑制 Redirect。
- **防禦有效性**：HTTP 明文帳密全被攔截，但 HTTPS 憑證驗證與 apt 的 GPG 簽章讓同樣的 MITM 完全失效——這正是這些機制存在的理由。

## 安全聲明

本專案為課程教學用途。所有程式僅在對外完全隔離的虛擬實驗網段中、對實驗者自行建立的虛擬機執行，不對任何真實或第三方系統造成影響。請勿在任何未經授權的網路或裝置上使用。
