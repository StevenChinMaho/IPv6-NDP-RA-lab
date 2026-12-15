# 00 環境

- [ ] `topology.png` — 拓撲圖(可照專案 README 的 ASCII 圖用 draw.io 重畫)
- [ ] `vbox-labnet.png` — VM 網路設定截圖:Internal Network「labnet」+ 混雜模式 **Deny**
- [ ] `iplink-router.txt` / `iplink-attacker.txt` / `iplink-victim.txt` — 各台介面與 MAC
  - 每台:`ip a | tee ~/iplink-<角色>.txt`
- [ ] `addr-gen-mode.txt` — `cat /proc/sys/net/ipv6/conf/enp0s8/addr_gen_mode | tee ~/addr-gen-mode.txt`(記錄實際值;本實驗位址為 EUI-64 形式)
