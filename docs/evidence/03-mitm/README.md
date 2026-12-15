# 03 MITM 攔截

## ping 攔截
- [ ] `mitm-ping.pcap` — attacker:`sudo tcpdump -i enp0s8 -w ~/mitm-ping.pcap icmp6`;victim `ping6 -c3 2001:4860:4860::8888`
- [ ] `mitm-ping.png` — Wireshark 看 victim→8888 的封包出現在攻擊者

## 攔截 B(讀明文;需先 forwarding + 往 R 路由 + 擋 Redirect,見 demo-runbook)
- [ ] `intercept-http.pcap` — attacker:`sudo tcpdump -i enp0s8 -w ~/intercept-http.pcap 'tcp port 80 and host 2001:db8:2::1'`;victim 瀏覽器登入 `http://[2001:db8:2::1]/`
- [ ] `follow-stream.png` — Wireshark 右鍵 → Follow → HTTP Stream,截圖看 `user=...&pass=...` 明文
