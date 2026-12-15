const pptxgen = require('pptxgenjs');
const p = new pptxgen();
p.layout = 'LAYOUT_WIDE';            // 13.33 x 7.5
const W = 13.33, H = 7.5;

const EV = '/home/claude/ipv6-ndp-ra-lab/docs/evidence';
const NAVY='14213D', INK='1A2332', RED='C62828', GREEN='2E7D32',
      MUTED='5B6B7B', WHITE='FFFFFF', ICE='CADCFC', PANEL='F3F6FA';
const CJK='Microsoft JhengHei', MONO='Consolas';

const img = (f)=>EV+'/'+f;
function shadow(){ return { type:'outer', color:'9AA7B4', blur:6, offset:3, angle:90, opacity:0.45 }; }

// ---- slide helpers -------------------------------------------------
function pageNo(s,n){ s.addText(String(n), {x:12.5,y:7.0,w:0.6,h:0.35,fontFace:CJK,fontSize:11,color:MUTED,align:'right',isTextBox:true}); }

function titleTop(s, t, color){
  s.addText(t, {x:0.6,y:0.42,w:12.1,h:0.95,fontFace:CJK,fontSize:32,bold:true,color:color||INK,align:'left',valign:'middle',isTextBox:true});
}

// hero image centered, with caption under it
function heroSlide(n, title, file, ratio, caption){
  const s = p.addSlide(); s.background={color:WHITE};
  titleTop(s,title);
  let w=8.9, h=w*ratio;
  if (1.55+h > 6.45){ h=4.9; w=h/ratio; }
  const x=(W-w)/2, y=1.6;
  s.addImage({path:img(file), x, y, w, h, shadow:shadow()});
  s.addText(caption, {x:0.8,y:y+h+0.12,w:11.73,h:0.6,fontFace:CJK,fontSize:15,color:MUTED,align:'center',isTextBox:true});
  pageNo(s,n); return s;
}

// ---- 1. cover ------------------------------------------------------
(()=>{ const s=p.addSlide(); s.background={color:NAVY};
  s.addText('IPv6 鄰居探索協定 RA 欺騙攻擊\n之實作與防禦',
    {x:0.9,y:2.05,w:11.5,h:1.9,fontFace:CJK,fontSize:40,bold:true,color:WHITE,align:'left',lineSpacingMultiple:1.05,isTextBox:true});
  s.addText([
    {text:'CSC521 網路通訊協定  期末分組專題',options:{breakLine:true,fontSize:20,color:ICE}},
    {text:'國立高雄大學  資訊工程學系',options:{breakLine:true,fontSize:16,color:'9FB2D8'}},
  ],{x:0.92,y:4.35,w:11.3,h:1.1,fontFace:CJK,align:'left',paraSpaceAfter:6,isTextBox:true});
  s.addText('組員:姓名一 · 姓名二 · 姓名三 · 姓名四         2026.12',
    {x:0.92,y:6.55,w:11.5,h:0.5,fontFace:CJK,fontSize:14,color:'8595B5',align:'left',isTextBox:true});
  s.addNotes('開場:今天示範一條從偽造路由器到竊取明文密碼的完整攻擊鏈,以及對應防禦。全部在對外完全隔離的 VirtualBox 虛擬環境、對自己建立的 VM 進行。重點不是「跑得通」,而是說明這個漏洞長在協定本身。');
})();

// ---- 2. background: SLAAC -----------------------------------------
(()=>{ const s=p.addSlide(); s.background={color:WHITE};
  titleTop(s,'IPv6 如何自動上線:SLAAC');
  const steps=[['①','主機開機,送出 Router Solicitation'],
               ['②','路由器廣播 RA:網段字首 · 預設閘道 · DNS'],
               ['③','主機據此自動組出位址 — 不需 DHCP 伺服器']];
  let y=2.0;
  steps.forEach(([n,t])=>{
    s.addShape(p.ShapeType.ellipse,{x:0.9,y:y,w:0.95,h:0.95,fill:{color:NAVY}});
    s.addText(n,{x:0.9,y:y,w:0.95,h:0.95,fontFace:CJK,fontSize:28,bold:true,color:WHITE,align:'center',valign:'middle',isTextBox:true});
    s.addText(t,{x:2.1,y:y,w:10.4,h:0.95,fontFace:CJK,fontSize:23,color:INK,align:'left',valign:'middle',isTextBox:true});
    y+=1.5;
  });
  s.addNotes('IPv4 靠人工設定或 DHCP;IPv6 多了一套不需伺服器的 SLAAC,主機被動聆聽路由器廣播的 RA 就能上線。RA 送往群播 ff02::1,同網段每台主機都收得到。方便的代價,就是這份「開機就自動信任 RA」——正是下一頁的破口。');
})();

// ---- 3. core flaw (dark statement) --------------------------------
(()=>{ const s=p.addSlide(); s.background={color:NAVY};
  s.addText('核心缺陷',{x:0.9,y:1.2,w:11.5,h:0.7,fontFace:CJK,fontSize:22,bold:true,color:ICE,align:'left',isTextBox:true});
  s.addText('RA 沒有任何來源認證',{x:0.9,y:2.3,w:11.5,h:1.4,fontFace:CJK,fontSize:46,bold:true,color:WHITE,align:'left',isTextBox:true});
  s.addText('主機會無條件相信同網段上收到的任何一則 RA,無法分辨真假、\n也無從得知是否來自授權的路由器。',
    {x:0.92,y:3.9,w:11.3,h:1.4,fontFace:CJK,fontSize:22,color:ICE,align:'left',lineSpacingMultiple:1.15,isTextBox:true});
  s.addNotes('這是協定設計上的缺陷,不是某個軟體的 bug。只要攻擊者與受害者在同一個 L2 網段,就能偽造 RA、宣告自己是路由器,而協定本身沒有任何機制可以拒絕。這也是本專題跟「某個 CVE 剛好透過網路」類題目的根本差異——漏洞在協定,不在實作。');
})();

// ---- 4. related protocols (rows) ----------------------------------
(()=>{ const s=p.addSlide(); s.background={color:WHITE};
  titleTop(s,'用到的協定與機制');
  const rows=[
    ['Router Advertisement','ICMPv6 type 134,路由器宣告自己與網段資訊',INK],
    ['Router Preference','低 / 中 / 高;「高」優先被採用 —— 攻擊著力點',RED],
    ['RDNSS (RFC 8106)','RA 夾帶 DNS 伺服器,連 DNS 都由 RA 決定',INK],
    ['SLAAC (RFC 4862)','依 RA 的字首自動組出全域位址',INK],
  ];
  let y=1.95;
  rows.forEach(([h,d,c])=>{
    s.addShape(p.ShapeType.roundRect,{x:0.8,y:y,w:11.7,h:1.08,rectRadius:0.08,fill:{color:PANEL}});
    s.addText(h,{x:1.1,y:y+0.12,w:5.0,h:0.84,fontFace:CJK,fontSize:20,bold:true,color:c,align:'left',valign:'middle',isTextBox:true,margin:0});
    s.addText(d,{x:6.1,y:y+0.12,w:6.2,h:0.84,fontFace:CJK,fontSize:16,color:MUTED,align:'left',valign:'middle',isTextBox:true,margin:0});
    y+=1.26;
  });
  pageNo(s,4);
  s.addNotes('攻擊者只要以「高」偏好廣播 RA,系統就給它較佳的路由權重、優先採用,完全不必把合法路由器移除或癱瘓。RDNSS 讓攻擊者連受害者的 DNS 都能指定。這幾項訊息全都沒有來源認證。');
})();

// ---- 5. environment / topology -----------------------------------
heroSlide(5,'實驗環境與拓撲','00-environment/topology.png',800/1400,
  'VirtualBox 隔離網段 labnet(2001:db8:1::/64) · 三台 Server + 一台 Desktop 受害者 · 攻擊者混雜模式設 Deny');
(()=>{ const s=p.slides[p.slides.length-1];
  s.addNotes('四台 VM 全接在 VirtualBox Internal Network「labnet」,一個隔離的 L2 網段,對外不通。攻擊者 labnet 卡的混雜模式設為 Deny:確保抓到的是「因 RA 攻擊而真正繞送過來」的流量,而不是虛擬交換器把封包氾濫給它——這點讓 demo 誠實、也擋掉「你只是在側錄」的質疑。'); })();

// ---- 6. attack 1: rogue RA ---------------------------------------
heroSlide(6,'攻擊①:偽造 RA 搶下預設閘道','02-ra-spoof/rogue-ra.png',1080/1920,
  '以「高」偏好廣播偽造 RA → 受害者的預設閘道翻成攻擊者');
(()=>{ const s=p.slides[p.slides.length-1];
  s.addNotes('展示受害者 route before / after:預設路由從 R 翻成攻擊者(pref high)。Wireshark 可見這則偽造 RA 的 Router Preference = High,並夾帶 Prefix 與 RDNSS。RA 的 SLLA 選項把閘道位址對應到攻擊者的 MAC,封包因此真的進到攻擊者。兩條預設路由並存,只是高偏好勝出,不需癱瘓 R;腳本停止時送 lifetime=0 撤回,環境立即復原。'); })();

// ---- 7. attack 2: MITM -------------------------------------------
heroSlide(7,'攻擊②:成為透明中間人 (MITM)','03-mitm/mitm-ping.png',1080/1920,
  '開 IPv6 轉送 + 抑制 ICMPv6 Redirect → 受害者對外流量經過攻擊者');
(()=>{ const s=p.slides[p.slides.length-1];
  s.addNotes('成為閘道還不夠,要「會轉送」且「不洩漏」。攻擊者開 IPv6 forwarding;但 Linux 轉送時會自動送 ICMPv6 Redirect(type 137)提示受害者改走 R、繞過攻擊者,所以要用 ip6tables 擋掉,MITM 才穩定。圖中受害者 ping 網段外位址,封包出現在攻擊者網卡上。'); })();

// ---- 8. attack 2B: read real site plaintext ----------------------
heroSlide(8,'攔截真站:在中間讀到明文帳密','03-mitm/follow-stream.png',1080/1920,
  '受害者連的是「真站」,攻擊者於轉送途中讀到明文 user / pass');
(()=>{ const s=p.slides[p.slides.length-1];
  s.addNotes('R 在一個網段外(off-link)位址 2001:db8:2::1 架設正常登入站。因為不在受害者的 on-link 字首內,受害者把封包交給預設閘道(已是攻擊者)→ 攻擊者再轉給 R。於是攻擊者在途中讀到明文帳密。關鍵:這是「攔截」——讀受害者與真伺服器之間的流量,只要成為閘道即可,不需要 DNS 劫持。'); })();

// ---- 9. attack 3: DNS hijack -------------------------------------
heroSlide(9,'攻擊③:DNS 劫持','04-dns-hijack/dns.png',1080/1920,
  'RA 的 RDNSS 指向攻擊者,dnsmasq 把所有域名解析到攻擊者');
(()=>{ const s=p.slides[p.slides.length-1];
  s.addNotes('偽造 RA 的 RDNSS 讓受害者採用攻擊者當 DNS。即使清單裡還留著合法 R,因 R 本身不提供 DNS(回 port unreachable),解析器會自動改用攻擊者,劫持仍成立。這是「冒充」的前置:把受害者導向攻擊者自己的站。'); })();

// ---- 10. attack 4: phishing vs HTTPS (two images) ----------------
(()=>{ const s=p.addSlide(); s.background={color:WHITE};
  titleTop(s,'攻擊④:HTTP 釣魚 vs HTTPS 防線');
  const w=5.75,h=w*(1080/1920),y=2.25,xl=0.73,xr=W-0.73-w;
  s.addText('HTTP:假頁、真網域、無警告',{x:xl,y:1.6,w:w,h:0.5,fontFace:CJK,fontSize:17,bold:true,color:RED,align:'center',isTextBox:true});
  s.addImage({path:img('05-phishing-https/phishing.png'),x:xl,y,w,h,shadow:shadow()});
  s.addText('HTTPS:憑證驗證 + HSTS 擋下',{x:xr,y:1.6,w:w,h:0.5,fontFace:CJK,fontSize:17,bold:true,color:GREEN,align:'center',isTextBox:true});
  s.addImage({path:img('05-phishing-https/https-warning.png'),x:xr,y,w,h,shadow:shadow()});
  s.addText('明文帳密全被攔截;HTTPS 站攻擊者只能自簽憑證,瀏覽器直接阻擋',
    {x:0.8,y:y+h+0.15,w:11.73,h:0.5,fontFace:CJK,fontSize:14,color:MUTED,align:'center',isTextBox:true});
  pageNo(s,10);
  s.addNotes('HTTP 站完全淪陷:網址列是真網域、沒有鎖頭也沒有警告,送出的帳密以明文被攔(captured-creds.png)。HTTPS 站(discord.com)攻擊者只能給自簽、非受信任 CA 的憑證,瀏覽器因憑證驗證失敗並受 HSTS 限制而直接阻擋、不允許略過。注意:伺服器端 http→https 轉址擋不住 DNS 劫持,真正有效的是 HSTS。');
})();

// ---- 11. defense -------------------------------------------------
heroSlide(11,'防禦:偵測與阻擋','06-defense/ra-monitor.png',1080/1920,
  '被動 RA 偵測器當場告警 · 根本解 RA Guard(交換器)· 應用層 HTTPS/HSTS、apt GPG 簽章');
(()=>{ const s=p.slides[p.slides.length-1];
  s.addNotes('自製的被動偵測器監聽網段上所有 RA,對來源 MAC 與合法路由器不同的 RA 立即告警——等於主機端版的 RA Guard。真正的根本解是交換器層的 RA Guard,在邊緣丟棄非授權埠送出的 RA。應用層則靠 HTTPS/HSTS 與 apt 的 GPG 簽章:實測用 MITM 替換套件會被簽章擋下。防禦要分層看。'); })();

// ---- 12. conclusion (dark bullets) ------------------------------
(()=>{ const s=p.addSlide(); s.background={color:NAVY};
  s.addText('結論與發現',{x:0.9,y:0.6,w:11.5,h:0.9,fontFace:CJK,fontSize:32,bold:true,color:WHITE,align:'left',isTextBox:true});
  const pts=[
    '缺陷在協定本身:NDP / RA 無來源認證,非軟體 bug',
    '雙協定盲區:RA 只控制 IPv6,受害者的 IPv4 路徑不受影響',
    '側錄 ≠ 攔截:關閉混雜模式,才證明是攻擊造成的繞送',
    '分層防禦:HTTPS/HSTS 與簽章,補足網路層先天無認證',
  ];
  s.addText(pts.map((t,i)=>({text:t,options:{bullet:{code:'2022'},breakLine:true,color:ICE,fontSize:21,paraSpaceAfter:16}})),
    {x:1.0,y:2.0,w:11.3,h:4.4,fontFace:CJK,align:'left',isTextBox:true});
  s.addNotes('收束四個重點。可補兩個延伸:真實世界最具威脅的是 mitm6(雙協定下 Windows 採用攻擊者的 IPv6 DNS + WPAD);以及 addr_gen_mode / EUI-64 的虛擬機複製陷阱。');
})();

// ---- 13. backup: demo / Q&A -------------------------------------
(()=>{ const s=p.addSlide(); s.background={color:NAVY};
  s.addText('實機展示 & Q&A',{x:0.9,y:2.7,w:11.5,h:1.3,fontFace:CJK,fontSize:40,bold:true,color:WHITE,align:'center',isTextBox:true});
  s.addText('demo 影片 · 謝謝聆聽',{x:0.9,y:4.0,w:11.5,h:0.7,fontFace:CJK,fontSize:20,color:ICE,align:'center',isTextBox:true});
  s.addNotes('播放錄影或現場 demo,然後開放提問。');
})();

p.writeFile({fileName:'/home/claude/ipv6-ndp-ra-lab/slides/ipv6-ra-slides.pptx'}).then(f=>console.log('wrote',f));
