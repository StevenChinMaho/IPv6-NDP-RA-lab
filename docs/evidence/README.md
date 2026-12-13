# 證據 / 圖表來源

報告與投影片要用的實測證據放這裡。

- `ip6route-before.txt` / `ip6route-after.txt`：攻擊前後 victim 路由
- `*.png`：終端機截圖（攻擊後雙預設路由、MITM、resolvectl、偵測器告警、curl HTTP/HTTPS）
- `*.pcap`：各階段封包擷取（用 Wireshark 開後截圖進報告）

## 建議擷取的 pcap

| 檔名 | 在哪台跑 | 指令 |
|---|---|---|
| 01-baseline.pcap | victim | `sudo tcpdump -i enp0s8 -w 01-baseline.pcap icmp6`（只有 R 在跑時，看合法 RA） |
| 02-rogue-ra.pcap | victim | 同上指令，於攻擊進行時擷取，看偽造 RA（prf=High） |
| 03-mitm.pcap | attacker | `sudo tcpdump -i enp0s8 -w 03-mitm.pcap`（victim ping 網段外時，看流量經過攻擊者） |
| 04-dns.pcap | attacker | `sudo tcpdump -i enp0s8 -w 04-dns.pcap port 53`（victim 查詢時） |

擷取幾秒後 Ctrl-C 停止。再從宿主 `scp victim:~/01-baseline.pcap .` 之類拉回來。
