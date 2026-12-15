# 04 DNS 劫持

- [ ] `resolvectl.txt` — victim:
  `(resolvectl status enp0s3; echo ---; resolvectl query discord.com) | tee ~/resolvectl.txt`
  → DNS 指向攻擊者;`discord.com` 解析成攻擊者位址
- [ ] `04-dns.pcap` — attacker:`sudo tcpdump -i enp0s8 -w ~/04-dns.pcap port 53`;victim 查詢時
- [ ] `dns.png` — Wireshark 看被污染的 AAAA 回應(指向攻擊者)
