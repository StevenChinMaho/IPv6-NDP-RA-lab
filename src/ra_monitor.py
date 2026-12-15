#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ra_monitor.py — Rogue RA 被動偵測器(防禦端 / 資安系統)

被動監聽所有 RA,記住合法路由器,對來源不同的 RA 立即告警。
參數預設讀 lab.conf(介面、合法路由器 MAC),展示時 `sudo python3 ra_monitor.py` 即可。

需求:Linux + Python3 + scapy
"""
import argparse
import configparser
import os
import sys
from datetime import datetime

try:
    from scapy.all import (
        sniff, Ether, IPv6, ICMPv6ND_RA, ICMPv6NDOptPrefixInfo, ICMPv6NDOptRDNSS,
    )
except ImportError:
    sys.exit("找不到 scapy,請先安裝:sudo apt install -y python3-scapy")

DEFAULTS = {"interface": "enp0s8", "router_mac": ""}


def load_config():
    cfg = dict(DEFAULTS)
    here = os.path.dirname(os.path.abspath(__file__))
    for path in (os.path.join(os.getcwd(), "lab.conf"),
                 os.path.join(here, "lab.conf"),
                 os.path.join(here, "..", "configs", "lab.conf")):
        if os.path.isfile(path):
            p = configparser.ConfigParser()
            p.read(path)
            if p.has_section("lab"):
                for k in DEFAULTS:
                    if p.has_option("lab", k):
                        cfg[k] = p.get("lab", k)
            cfg["_path"] = path
            break
    return cfg


class Detector:
    def __init__(self, allow_mac=None):
        self.trusted = allow_mac.lower() if allow_mac else None
        self.seen = set()

    def ts(self):
        return datetime.now().strftime("%H:%M:%S")

    def handle(self, pkt):
        if not pkt.haslayer(ICMPv6ND_RA):
            return
        mac = pkt[Ether].src.lower()
        ip = pkt[IPv6].src
        prefix = (f"{pkt[ICMPv6NDOptPrefixInfo].prefix}/{pkt[ICMPv6NDOptPrefixInfo].prefixlen}"
                  if pkt.haslayer(ICMPv6NDOptPrefixInfo) else None)
        rdnss = ",".join(pkt[ICMPv6NDOptRDNSS].dns) if pkt.haslayer(ICMPv6NDOptRDNSS) else None

        if self.trusted is None:
            self.trusted = mac
            print(f"[{self.ts()}] 已信任第一台路由器 MAC={mac} IP={ip} prefix={prefix}")
            return
        if mac == self.trusted or mac in self.seen:
            return
        self.seen.add(mac)
        print("\n" + "!" * 56)
        print(f"[{self.ts()}] 偵測到可疑 Rogue RA")
        print(f"    可疑來源 MAC : {mac}")
        print(f"    來源 IP      : {ip}")
        print(f"    廣播字首     : {prefix}")
        if rdnss:
            print(f"    塞入的 DNS   : {rdnss}  <-- DNS 也被劫持")
        print(f"    合法路由器   : {self.trusted}")
        print(f"    => 同網段出現第二台路由器,極可能是 RA 欺騙")
        print("!" * 56 + "\n")


def main():
    cfg = load_config()
    ap = argparse.ArgumentParser(description="Rogue RA 被動偵測器")
    ap.add_argument("-i", "--iface", default=cfg["interface"])
    ap.add_argument("--allow", default=cfg["router_mac"], help="合法路由器 MAC;空則自動信任第一台")
    args = ap.parse_args()

    det = Detector(allow_mac=(args.allow or None))
    print(f"[*] 設定檔:{cfg.get('_path', '(內建預設)')}")
    print(f"[*] 在 {args.iface} 監聽 RA(type 134),信任 {args.allow or '第一台出現的'};Ctrl-C 停")
    sniff(iface=args.iface, filter="icmp6 and ip6[40] == 134", prn=det.handle, store=0)


if __name__ == "__main__":
    main()
