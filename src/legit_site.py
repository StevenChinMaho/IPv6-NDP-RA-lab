#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
legit_site.py — 一個「正常的」HTTP 登入網站,放在 R 上,當攔截(B)的真站。

victim 用瀏覽器連它、登入,攻擊者在中間讀到明文帳密。
注意:這不是釣魚頁,是「被攻擊的那個正常站」,所以不標示攻擊者字樣。

用法:sudo python3 legit_site.py              # port 80,監聽所有位址(含 IPv6)
      sudo python3 legit_site.py --port 8080
"""
import argparse
import socket
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs

PAGE = """<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">
<title>校園資訊系統 登入</title></head>
<body style="font-family:sans-serif;max-width:480px;margin:48px auto;line-height:1.6">
<h2>校園資訊系統</h2>
<p>請輸入帳號密碼登入:</p>
<form method="POST" action="/login">
  <p>帳號:<input name="user"></p>
  <p>密碼:<input name="pass" type="password"></p>
  <button type="submit">登入</button>
</form>
<p style="color:#888;font-size:.9em">(本站以 HTTP 傳輸,課程示範用)</p>
</body></html>"""

OK_PAGE = """<!doctype html><meta charset="utf-8">
<body style="font-family:sans-serif;max-width:480px;margin:48px auto">
<h2>登入成功</h2><p>歡迎回來,{user}。</p></body>"""


class Handler(BaseHTTPRequestHandler):
    def _send(self, body):
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(body.encode("utf-8"))

    def do_GET(self):
        self._send(PAGE)

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        q = parse_qs(self.rfile.read(n).decode("utf-8", "replace"))
        self._send(OK_PAGE.format(user=(q.get("user", [""])[0] or "使用者")))

    def log_message(self, *a):
        pass


class HTTPServerV6(HTTPServer):
    address_family = socket.AF_INET6


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=80)
    args = ap.parse_args()
    httpd = HTTPServerV6(("::", args.port), Handler)
    print(f"[*] 正常登入站啟動:http  port {args.port}(Ctrl-C 停)")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n[*] 停止。")


if __name__ == "__main__":
    main()
