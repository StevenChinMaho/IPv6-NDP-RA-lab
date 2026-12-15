# 01 合法基準(攻擊前)

- [ ] `victim-baseline.txt` — victim(Desktop 用 enp0s3):
  `(ip -6 addr show dev enp0s3; echo ---ROUTE---; ip -6 route) | tee ~/victim-baseline.txt`
  → 應有 `2001:db8:1::/64` 位址 + `default via R`
- [ ] `01-baseline.pcap` — 只有 R 在跑時,victim 抓合法 RA(約 15 秒):
  `sudo tcpdump -i enp0s3 -w ~/01-baseline.pcap icmp6`
- [ ] `legit-ra.png` — Wireshark 開 `01-baseline.pcap`,點 RA(type 134)截圖(看 prefix、來源是 R)
