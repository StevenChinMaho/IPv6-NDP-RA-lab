# 02 RA 欺騙(搶閘道)

- [ ] `route-before.txt` — 攻擊前 victim:`ip -6 route | tee ~/route-before.txt`(default via R)
- [ ] `route-after.txt` — 攻擊中 victim:`ip -6 route | tee ~/route-after.txt`
  → 兩條 default:攻擊者 `metric 512 pref high`、R `metric 1024 pref medium`
- [ ] `rogue_ra.png` — attacker 跑 `sudo python3 src/rogue_ra.py` 的終端機截圖
- [ ] `02-rogue-ra.pcap` — `sudo tcpdump -i enp0s8 -w ~/02-rogue-ra.pcap icmp6`(攻擊進行時)
- [ ] `rogue-ra.png` — Wireshark 開上檔,點偽造 RA,截圖看 **Router Preference = High、來源 = 攻擊者、RDNSS = 攻擊者**
