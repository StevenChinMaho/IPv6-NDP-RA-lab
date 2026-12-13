# CSC521 網路通訊協定專題 — IPv6 RA/NDP 欺騙 實驗紀錄

> 邊做邊填。最後直接餵給書面報告(論文格式，約 5000 字)。
> 對應關係：第1節→報告的「實驗設定」、第2節→「實驗過程與結果」、第3節→「討論」、第4節→圖表來源。

- 組別 / 成員：
- 日期：2026-12-13 起
- 宿主機：主力機（Ryzen 7 7700 / 64GB RAM / VirtualBox 7.2.22）

---

## 1. 實驗環境

- Hypervisor：VirtualBox 7.2.22
- 來賓系統：Ubuntu Server 26.04 LTS ×3（連結複製自同一基礎 VM）
- 每台規格：2 vCPU / 2048 MB / 20 GB 動態磁碟
- 網路設定：
  - Adapter 1 = NAT（對外網 + SSH 連接埠轉發）
  - Adapter 2 = Internal Network「labnet」（隔離的攻擊網段，封包不外漏）
- 已安裝工具：tcpdump、tshark、radvd、ndisc6、python3-scapy、build-essential

### SSH 連線對照（已設宿主 ~/.ssh/config 別名）
| VM | hostname | Host Port | 連線指令 |
|---|---|---|---|
| vm-base | vm-base | 2221 | `ssh vm-base` |
| r-router | router | 2222 | `ssh router` |
| a-attacker | attacker | 2223 | `ssh attacker` |
| v-victim | victim | 2224 | `ssh victim` |

宿主 `~/.ssh/config`：

```
Host vm-base
  HostName 127.0.0.1
  Port 2221
  User user
Host router
  HostName 127.0.0.1
  Port 2222
  User user
Host attacker
  HostName 127.0.0.1
  Port 2223
  User user
Host victim
  HostName 127.0.0.1
  Port 2224
  User user
```

### 三台身分（開機後填，證據用）
| VM | labnet 介面 | MAC | link-local (fe80::) | SLAAC 位址 |
|---|---|---|---|---|
| router |  |  |  |  |
| attacker |  |  |  |  |
| victim |  |  |  |  |

### 拓撲
```
   Internal Network「labnet」(一個 L2 網段)
   ┌──────────┬──────────┬──────────┐
 [router]   [attacker]  [victim]
 radvd      發偽造RA    被劫持
```

---

## 2. 步驟紀錄
> 每步記四件事：做了什麼(指令) / 預期 / 實際結果 / 證據檔名

### [2026-12-13] 建基礎 VM + 裝工具 ✅
- `apt install -y tcpdump tshark radvd ndisc6 python3-scapy build-essential ...`
- 加裝 openssh-server，NAT 轉發 host 127.0.0.1:2221 → VM:22
- 結果：OK

### [2026-12-13] 連結複製三台 ✅
- 複製時：為所有網卡產生新 MAC
- NAT 轉發埠：vm-base 2221、router 2222、attacker 2223、victim 2224；宿主 ~/.ssh/config 已設別名
- 設 hostname
- machine-id：**尚未改**，三台目前相同（`5e2b76e454ef4ce68d4124405d699e0a`）→ 刻意保留，先在下方示範它會導致 IPv6 相撞，再修
- 結果：

### [ ] R 設定 radvd（合法路由器）
- 指令：
- 結果：

### [ ] 基準：V 正常從 R 取得 IPv6 與預設路由
- 證據：`01-baseline.pcap`、`ip6route-before.txt`
- 結果：

### [ ] （插曲）證明 machine-id 相同 → SLAAC 位址相撞
- 預期：radvd 給出字首後，attacker 與 victim 會配到**相同的全域 IPv6 位址**（stable-privacy 的 IID 來自 machine-id＋介面名＋字首，與 MAC 無關），觸發 DAD（重複位址偵測）
- 指令：兩台各跑 `ip -6 addr show dev enp0s8`；看 DAD：`journalctl -u systemd-networkd | grep -i dad`
- 修復：每台 `sudo rm -f /etc/machine-id /var/lib/dbus/machine-id && sudo systemd-machine-id-setup && sudo reboot`，再確認位址變不同
- 證據：`machineid-collision.txt`、DAD 的 pcap
- 結果：

### [ ] 攻擊：A 發偽造 RA，V 預設閘道被換成 A
- 證據：`02-after-ra.pcap`、`ip6route-after.txt`
- 結果：

### [ ] 攔截：A 開 IPv6 forwarding，Wireshark 看到 V 的流量經過 A
- 證據：`03-mitm.pcap`
- 結果：

### [ ] DNS：RDNSS 選項劫持 V 的 DNS
- 證據：
- 結果：

### [ ] 防禦：偵測器告警 + RA Guard 說明
- 證據：`04-detect.txt`
- 結果：

---

## 3. 問題與解法
> 這一區最值錢，報告的「討論」直接用

| 問題 | 原因 | 解法 |
|---|---|---|
| 複製後只有一台 SSH 進得去 | NAT 轉發埠被一起複製，host 2221 只有先開機那台搶得到 | 每台改成不同 host port（vm-base 2221、r/a/v 2222–2224） |
| 三台 SLAAC 全域位址相同、DAD 失敗 | 連結複製共用 machine-id，stable-privacy IID 以 machine-id＋介面名＋字首為種子（與 MAC 無關） | 先刻意示範衝突（見第2節），再每台重生 machine-id 後 reboot |
|  |  |  |

---

## 4. 證據清單
- pcap 檔：
- 截圖（投影片用，before/after `ip -6 route`）：
- 指令輸出：
