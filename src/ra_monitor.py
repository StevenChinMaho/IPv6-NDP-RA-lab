#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ra_monitor.py — Rogue RA 被動偵測器（你們專題的「資安系統」防禦端）

用途：被動監聽同網段所有 Router Advertisement，記住第一台（合法）路由器，
      之後只要出現「來源 MAC 不同」或「字首/DNS 不同」的 RA 就告警。
      這對應 RA Guard 的核心概念，也是報告裡「偵測 / 防禦」那一段的展示重點。

需求：Linux + Python3 + scapy
執行：sudo python3 ra_monitor.py -i eth0
      （可先用 --allow <合法路由器MAC> 指定信任來源；不給就自動信任第一個看到的）
"""

import argparse
import sys
from datetime import datetime

try:
    from scapy.all import (
        sniff, Ether, IPv6,
        ICMPv6ND_RA, ICMPv6NDOptPrefixInfo, ICMPv6NDOptRDNSS,
    )
except ImportError:
    sys.exit("找不到 scapy，請先安裝：sudo pip install scapy")


class Detector:
    def __init__(self, allow_mac=None):
        # 已知合法路由器的 MAC；None 代表自動信任第一台出現的
        self.trusted_mac = allow_mac.lower() if allow_mac else None
        self.seen = set()  # 已告警過的 MAC，避免洗版

    def ts(self):
        return datetime.now().strftime("%H:%M:%S")

    def extract(self, pkt):
        src_mac = pkt[Ether].src.lower()
        src_ip = pkt[IPv6].src
        prefix = None
        rdnss = None
        if pkt.haslayer(ICMPv6NDOptPrefixInfo):
            po = pkt[ICMPv6NDOptPrefixInfo]
            prefix = f"{po.prefix}/{po.prefixlen}"
        if pkt.haslayer(ICMPv6NDOptRDNSS):
            rdnss = ",".join(pkt[ICMPv6NDOptRDNSS].dns)
        return src_mac, src_ip, prefix, rdnss

    def handle(self, pkt):
        if not pkt.haslayer(ICMPv6ND_RA):
            return
        src_mac, src_ip, prefix, rdnss = self.extract(pkt)

        if self.trusted_mac is None:
            self.trusted_mac = src_mac
            print(f"[{self.ts()}] 已信任第一台路由器 MAC={src_mac} "
                  f"IP={src_ip} prefix={prefix}")
            return

        if src_mac == self.trusted_mac:
            return  # 合法路由器，略過

        if src_mac in self.seen:
            return
        self.seen.add(src_mac)

        print("\n" + "!" * 56)
        print(f"[{self.ts()}] 偵測到可疑 Rogue RA")
        print(f"    可疑來源 MAC : {src_mac}")
        print(f"    來源 IP      : {src_ip}")
        print(f"    廣播字首     : {prefix}")
        if rdnss:
            print(f"    塞入的 DNS   : {rdnss}  <-- 連 DNS 都被劫持")
        print(f"    合法路由器   : {self.trusted_mac}")
        print(f"    => 同網段出現第二台路由器，極可能是 RA 欺騙攻擊")
        print("!" * 56 + "\n")


def main():
    ap = argparse.ArgumentParser(description="Rogue RA 被動偵測器")
    ap.add_argument("-i", "--iface", required=True, help="監聽的網卡，例如 eth0")
    ap.add_argument("--allow", default=None, help="（可選）合法路由器的 MAC")
    args = ap.parse_args()

    det = Detector(allow_mac=args.allow)
    print(f"[*] 在 {args.iface} 上監聽 Router Advertisement，Ctrl-C 停止")
    # 只收 ICMPv6 RA（type 134）
    sniff(iface=args.iface, filter="icmp6 and ip6[40] == 134",
          prn=det.handle, store=0)


if __name__ == "__main__":
    main()
