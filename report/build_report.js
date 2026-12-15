const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, ImageRun,
  AlignmentType, SectionType,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
} = require('docx');

const EV = '/home/claude/ipv6-ndp-ra-lab/docs/evidence';
const FONT = { ascii: 'Times New Roman', hAnsi: 'Times New Roman', eastAsia: '標楷體' };
const MONO = { ascii: 'DejaVu Sans Mono', hAnsi: 'DejaVu Sans Mono', eastAsia: '標楷體' };

// sizes in half-points
const S = { title: 32, author: 22, body: 20, h1: 24, h2: 22, cap: 20, mono: 16, abs: 20 };

function run(text, o = {}) {
  return new TextRun({ text, font: o.mono ? MONO : FONT, size: o.size || S.body, bold: !!o.bold, color: o.color });
}
function body(text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 100 },
    indent: { firstLine: 480 },
    children: [run(text)],
  });
}
function h1(text) {
  return new Paragraph({ spacing: { before: 200, after: 90 }, keepNext: true, children: [run(text, { size: S.h1, bold: true })] });
}
function h2(text) {
  return new Paragraph({ spacing: { before: 140, after: 70 }, keepNext: true, children: [run(text, { size: S.h2, bold: true })] });
}
function mono(text) {
  return new Paragraph({ spacing: { after: 40 }, children: [run(text, { mono: true, size: S.mono })] });
}
function fig(file, w, h, cap) {
  const img = new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 40 },
    children: [new ImageRun({ type: 'png', data: fs.readFileSync(file), transformation: { width: w, height: h } })],
  });
  const caption = new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 140 },
    children: [run(cap, { size: S.cap, bold: true })],
  });
  return [img, caption];
}

// ---------- Title block (single column) ----------
const titleChildren = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 },
    children: [run('IPv6 鄰居探索協定 Router Advertisement 欺騙攻擊之實作與防禦', { size: S.title, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 },
    children: [run('姓名一　　姓名二　　姓名三　　姓名四', { size: S.author, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 },
    children: [run('國立高雄大學　資訊工程學系　三年級', { size: S.author })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 },
    children: [run('學號:A0000000 / A0000000 / A0000000 / A0000000(請自行填寫)', { size: 18 })] }),
  new Paragraph({ spacing: { before: 60, after: 60 }, children: [run('摘要', { size: S.h1, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 100 }, indent: { firstLine: 480 }, children: [run(
    '本文實作並分析 IPv6 鄰居探索協定(NDP)中 Router Advertisement(RA)缺乏來源認證所造成的安全問題。在以 VirtualBox 建立、對外完全隔離的實驗網段中,攻擊者僅憑一台與受害者同網段的普通主機,即可偽造高優先權的 RA 搶下受害者的預設閘道,進而進行中間人攔截(MITM)、DNS 劫持與明文釣魚;本文並以被動偵測器、HTTPS/HSTS 憑證驗證與 apt 套件簽章作為對照,說明這些機制如何讓相同攻擊失效。實驗結果顯示,此弱點源於協定本身「無條件信任同網段任一 RA」的設計,而非特定軟體缺陷;其對明文與未簽章內容具高度危害,但對受加密與簽章保護的服務則無效。', { size: S.abs })] }),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 80 }, children: [
    run('關鍵詞:', { size: S.abs, bold: true }),
    run('IPv6、鄰居探索協定、Router Advertisement、SLAAC、中間人攻擊、DNS 劫持、網路安全', { size: S.abs }),
  ] }),
];

// ---------- Body (two columns) ----------
const b = [];
const push = (...xs) => xs.forEach(x => Array.isArray(x) ? b.push(...x) : b.push(x));

push(h1('1. 前言'));
push(body('在 IPv4 網路中,主機通常透過手動設定或 DHCP 取得網路參數;IPv6 則預設採用無狀態位址自動設定(SLAAC):主機不需詢問伺服器,而是聆聽路由器定期在鏈路上廣播的 Router Advertisement(RA),從中得知網段字首、預設閘道,甚至遞迴 DNS 伺服器。此設計省去 DHCP 的佈署,卻帶來一個根本問題:NDP 並未對 RA 提供任何來源認證,主機會無條件相信同網段上收到的任何 RA,無法分辨合法與偽造。'));
push(body('因此,同網段上的任何一台機器都能宣告自己是路由器,而協定本身無從拒絕。本文在隔離實驗網段中完整重現此弱點的攻擊鏈——從偽造路由器、搶奪預設閘道、中間人攔截、DNS 劫持,到明文釣魚——並實作一支被動偵測器,配合 HTTPS/HSTS 與套件簽章等既有機制,討論其防禦效果。本文的重點在於強調:此漏洞長在協定設計本身,而非某個軟體的實作缺陷。'));

push(h1('2. 相關通訊協定'));
push(body('鄰居探索協定(NDP,RFC 4861)以 ICMPv6 訊息取代 IPv4 的 ARP,主要訊息包括:Router Solicitation(型別 133,主機開機時向路由器詢問)、Router Advertisement(型別 134,路由器向 all-nodes 群播 ff02::1 宣告網段資訊,為本攻擊核心)、以及 Neighbor Solicitation/Advertisement(型別 135/136,負責位址解析與重複位址偵測)。'));
push(body('SLAAC(RFC 4862)讓主機依 RA 提供的字首自行組出全域位址;RDNSS 選項(RFC 8106)則讓 RA 可一併指定 DNS 伺服器。RA 另帶有路由器優先權(Router Preference)欄位,可標示為低、中、高;當主機啟用 accept_ra_rtr_pref 時會優先採用優先權較高者。這使攻擊者能以「高」優先權蓋過預設為「中」的合法路由器,而無需先將其移除。上述所有訊息皆無來源認證,是本攻擊得以成立的根本原因。'));

push(h1('3. 實驗環境'));
push(body('實驗以 VirtualBox 7.2.22 建立三台 Ubuntu Server 26.04(合法路由器 R、攻擊者 A、受害者 V),另建一台 Ubuntu Desktop 作為瀏覽器展示之受害者。四台皆接於 VirtualBox 的 Internal Network「labnet」,這是一個對外完全隔離的 L2 網段,確保偽造封包不外洩。各角色與位址如表 1,整體拓撲與攻擊鏈如圖 1。'));

// Table 1 caption (above) + table
push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 60 }, children: [run('表 1　實驗主機角色與位址', { size: S.cap, bold: true })] }));
function cell(text, w, bold) {
  return new TableCell({ width: { size: w, type: WidthType.DXA },
    shading: bold ? { type: ShadingType.CLEAR, fill: 'E8EEF4' } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [new Paragraph({ children: [run(text, { size: 18, bold: !!bold })] })] });
}
const COLS = [900, 1550, 2050];
const tbl = new Table({
  columnWidths: COLS,
  width: { size: 4500, type: WidthType.DXA },
  rows: [
    new TableRow({ children: [cell('主機', COLS[0], true), cell('角色', COLS[1], true), cell('labnet 位址', COLS[2], true)] }),
    new TableRow({ children: [cell('R', COLS[0]), cell('合法路由器(radvd)', COLS[1]), cell('2001:db8:1::1(靜態)', COLS[2])] }),
    new TableRow({ children: [cell('A', COLS[0]), cell('偽造RA/假DNS/假站', COLS[1]), cell('2001:db8:1:0:a00:27ff:feef:2ffc', COLS[2])] }),
    new TableRow({ children: [cell('V', COLS[0]), cell('受害者(純 IPv6)', COLS[1]), cell('2001:db8:1:0:a00:27ff:feb7:d5da', COLS[2])] }),
  ],
});
push(tbl);
push(new Paragraph({ spacing: { after: 100 }, children: [run('', { size: 10 })] }));
push(...fig(EV + '/00-environment/topology.png', 285, 163, '圖 1　實驗網路拓撲與攻擊鏈'));

push(body('為忠實反映真實交換網路,攻擊者 labnet 網卡的混雜模式設為 Deny;若設為 Allow All,VirtualBox 虛擬交換器會將封包氾濫給該埠,攻擊者即使不攻擊也能被動側錄整個網段,但真實交換器並不會如此。關閉混雜模式後,攻擊者只會收到「因攻擊而真正繞送到它」的封包,實驗因果才成立。'));
push(body('建置過程亦遭遇數個會污染實驗的設定,值得記錄:其一,連結複製後 MAC 改變,導致安裝程式以舊 MAC 綁定的 netplan 找不到介面,須改以介面名比對;其二,VirtualBox 的 NAT 網卡會自動發出 IPv6 RA,使受害者出現兩條預設路由,須於各主機關閉 NAT 卡的 IPv6;其三,enp0s8 由 systemd-networkd 在使用者空間處理 RA,核心 accept_ra 顯示為 0 屬正常,應以行為判斷。需強調:受害者全程維持原廠預設(接受 RA 為所有 IPv6 主機的預設行為),上述調整僅為移除虛擬環境產物與補上真實區網本有的路由器,並未削弱受害者的任何防禦。'));

push(h1('4. 攻擊實作與結果'));

push(h2('4.1 合法基準'));
push(body('R 啟動 radvd 並開啟 IPv6 轉送後,受害者自動取得全域位址,預設路由指向 R 的 link-local,代表攻擊前的正常狀態:'));
push(mono('default via fe80::a00:27ff:fe40:7d4a dev enp0s3 proto ra metric 20100 pref medium   (R)'));

push(h2('4.2 RA 欺騙:搶奪預設閘道'));
push(body('攻擊者執行偽造 RA 發送程式,以「高」優先權、並以攻擊者自身 link-local 為來源廣播 RA。受害者的路由表隨即新增一條優先權更高的預設路由,蓋過合法的 R:'));
push(mono('default via fe80::a00:27ff:feef:2ffc ... metric 20100 pref high     (攻擊者)'));
push(mono('default via fe80::a00:27ff:fe40:7d4a ... metric 20101 pref medium  (R)'));
push(body('攻擊者並未移除 R,只是以「高」優先權讓系統優先採用自己。由圖 2 的封包可見,該 RA 的 Router Preference 欄位為 High、Router lifetime 為 1800 秒,並夾帶 Prefix 與 RDNSS 選項。路由選擇依據的是下一跳的 IP,但真正導向封包的是下一跳的 MAC:RA 的來源鏈路位址選項會把該閘道位址對應到攻擊者的 MAC,因此受害者送往該閘道的封包會實際進入攻擊者。'));
push(...fig(EV + '/02-ra-spoof/rogue-ra.png', 285, 160, '圖 2　偽造 RA(Wireshark):Router Preference 為 High,並夾帶 RDNSS'));

push(h2('4.3 中間人攔截'));
push(body('成為閘道後,攻擊者開啟 IPv6 轉送並以 ip6tables 抑制 ICMPv6 Redirect,才能成為透明的中間人。受害者 ping 一個網段外位址時,其封包如圖 3 出現在攻擊者的網卡上,證明流量確實經過攻擊者。此處有一重要觀察:Linux 路由器在轉送時會自動送出 ICMPv6 Redirect,提示受害者改用 R 而繞過攻擊者;若不以 ip6tables 丟棄型別 137,MITM 會不穩定,這也是「天真轉送會洩漏」的教訓。'));
push(...fig(EV + '/03-mitm/mitm-ping.png', 285, 160, '圖 3　受害者對外封包經過攻擊者(封包同時可見合法與偽造兩種 RA)'));

push(h2('4.4 攔截真站明文'));
push(body('為展示「受害者連真站、攻擊者在中間讀明文」,R 另以一個網段外位址(2001:db8:2::1)架設正常登入站。由於該位址不在受害者的 on-link 字首內,受害者會將封包交給預設閘道(已是攻擊者),攻擊者再轉給 R。受害者以瀏覽器登入該真站時,攻擊者於轉送途中即可讀到明文帳號密碼(POST 內容)。此例說明:只要成為閘道即可讀取受害者與真站之間的明文,並不需要 DNS 劫持。'));

push(h2('4.5 DNS 劫持'));
push(body('攻擊者以 dnsmasq 將所有網域解析為自己,並讓偽造 RA 的 RDNSS 指向攻擊者。受害者查詢時即被污染,如圖 4 所示,discord.com 的 AAAA 回應被解析為攻擊者位址;受害者端 resolvectl 亦確認:'));
push(mono('discord.com: 2001:db8:1:0:a00:27ff:feef:2ffc   (攻擊者)'));
push(...fig(EV + '/04-dns-hijack/dns.png', 285, 160, '圖 4　DNS 回應遭污染,discord.com 指向攻擊者'));

push(h2('4.6 冒充釣魚與 HTTPS 的對照'));
push(body('結合 DNS 劫持與攻擊者架設的假站,受害者在瀏覽器輸入一個仍使用 HTTP 的網址(zero.webappsecurity.com)時,實際連到的是攻擊者的頁面:網址列顯示的是真實網域、卻沒有任何安全警告(圖 5),送出的帳號密碼隨即以明文被攔截(圖 6)。然而對 HTTPS 網站(discord.com),攻擊者只能提供自簽、非受信任 CA 的憑證,瀏覽器因憑證驗證失敗與 HSTS 政策而直接阻擋(圖 7)。此對照清楚說明:冒充攻擊對明文 HTTP 成立,但 HTTPS 的憑證驗證與 HSTS 使其失效。'));
push(...fig(EV + '/05-phishing-https/phishing.png', 285, 160, '圖 5　HTTP 釣魚:網址列為真實網域、內容為攻擊者假頁且無安全警告'));
push(...fig(EV + '/05-phishing-https/captured-creds.png', 285, 160, '圖 6　受害者送出的帳號密碼以明文被攔截'));
push(...fig(EV + '/05-phishing-https/https-warning.png', 285, 160, '圖 7　HTTPS:憑證驗證與 HSTS 擋下攻擊'));

push(h2('4.7 套件投毒的界線'));
push(body('嘗試透過 MITM 或 DNS 劫持替換 apt 套件會被其 GPG 簽章擋下:攻擊者無法為官方套件庫產生有效簽章,apt 會以簽章或雜湊不符而拒絕安裝。此結果本身即證明套件簽章對此類攻擊的防護價值。'));

push(h1('5. 防禦'));
push(h2('5.1 被動 Rogue RA 偵測器'));
push(body('本文實作一支被動偵測器,監聽所有 RA 並記住合法路由器,對來源 MAC 不同的 RA 立即告警。攻擊進行時其輸出如圖 8,正確指出可疑來源(攻擊者 MAC)與合法路由器(R MAC),並標示 RDNSS 亦遭劫持。'));
push(...fig(EV + '/06-defense/ra-monitor.png', 285, 160, '圖 8　Rogue RA 偵測器當場告警'));
push(h2('5.2 RA Guard'));
push(body('交換器層級的 RA Guard(RFC 6105)可在網路邊緣直接丟棄非授權埠送出的 RA,是此攻擊最根本的防禦。一般無網管交換器(如本實驗的虛擬網段)不具此功能,故主機端偵測是退而求其次的手段。'));
push(h2('5.3 HTTPS 的強制與 HSTS'));
push(body('伺服器端的 http→https 轉址無法抵擋 DNS 劫持,因為轉址由真伺服器送出,而受害者已連到攻擊者。真正有效的是 HSTS(RFC 6797):瀏覽器記住某網域「只走 HTTPS」(或該網域已在 HSTS preload 清單中,如 google.com、discord.com),便會在送出任何封包前將 http 改寫為 https,於是連到攻擊者時以 HTTPS 進行、被憑證驗證擋下。因此此類 HTTP 釣魚實際上只對未啟用 HTTPS/HSTS 的網站成立。'));
push(h2('5.4 攔截與冒充的區別'));
push(body('攔截(透明 MITM)是讀取受害者與「真伺服器」之間的流量,只需成為閘道,不需要 DNS 劫持;冒充則是把受害者導到攻擊者「自己的站」,此時 DNS 劫持才是必要工具,且不必在路徑上、只要當 DNS 伺服器即可。RA 欺騙同時賦予「成為閘道」與「成為 DNS」兩種能力,故兩類攻擊皆可發動。'));

push(h1('6. 討論與發現'));
push(body('其一,位址產生模式影響「複製陷阱」:本環境 addr_gen_mode 為 0(EUI-64),SLAAC 位址依 MAC 產生,故連結複製即使共用 machine-id,各主機位址仍不相撞;若為 stable-privacy,則相同 machine-id 會造成位址相撞與重複位址偵測失敗。'));
push(body('其二,雙協定盲區:RA 攻擊僅控制 IPv6,受害者的 IPv4 路徑不受影響,要攔截 IPv4 流量需另用 ARP 欺騙。「主機優先走 IPv6」只在 RFC 6724 條件下成立(目標有 AAAA 且有可用 IPv6 路徑);真實世界最具威脅的是 mitm6——在雙協定網路中,Windows 預設採用攻擊者透過 RA 塞來的 IPv6 DNS,再以 WPAD 代理把連 IPv4 的流量也導向攻擊者。'));
push(body('其三,側錄與攔截之別:虛擬交換器對開啟混雜模式的埠會氾濫封包,因而可被動側錄,但真實交換器不會氾濫單播;本實驗關閉混雜模式,確保所擷取的是「因攻擊而繞送」的流量。其四,防禦分層:攻擊對明文與未簽章內容全破,對 HTTPS/HSTS 與 GPG 簽章全敗,顯示應用層的加密與簽章補足了網路層的不足。'));

push(h1('7. 結論與未來工作'));
push(body('本文完整重現 IPv6 RA 欺騙的攻擊鏈,並驗證其根因為 NDP 無來源認證的協定設計。防禦面上,RA Guard 為根本解,主機端偵測與應用層的加密/簽章為有效補充。未來工作包括:將拓撲改為受害者/攻擊者單一網卡、R 作為真實對外閘道(含 NAT64/66),使攻擊更貼近真實環境;以 C 搭配 libpcap 與 raw socket 重新實作 RA 發送與偵測,更貼近直接編撰與解讀封包的目標;實作 SSL stripping 並驗證 HSTS 的防禦;以及以 Windows 受害者實測 mitm6,示範雙協定環境下不需斷 IPv4 的完整劫持。'));

push(h1('8. 心得'));
push(body('本專題讓我們體會到:一個協定的「便利設計」若缺乏認證,便可能成為整個網路的攻擊面。實作過程中,許多時間並非花在攻擊本身,而是釐清虛擬環境的各種產物(NAT 發 RA、連結複製、混雜模式),並確保實驗的因果與有效性。最大的收穫是學會誠實看待自己 demo 的邊界——例如分辨「側錄」與「真正的 MITM」、理解雙協定環境下攻擊的侷限——這比單純「打得通」更接近資安的本質。'));

push(h1('參考文獻'));
const refs = [
  '[1] T. Narten, et al., "Neighbor Discovery for IP version 6 (IPv6)," RFC 4861, IETF, 2007.',
  '[2] S. Thomson, et al., "IPv6 Stateless Address Autoconfiguration," RFC 4862, IETF, 2007.',
  '[3] J. Jeong, et al., "IPv6 Router Advertisement Options for DNS Configuration," RFC 8106, IETF, 2017.',
  '[4] E. Levy-Abegnoli, et al., "IPv6 Router Advertisement Guard," RFC 6105, IETF, 2011.',
  '[5] F. Gont, "A Method for Generating Semantically Opaque Interface Identifiers," RFC 7217, IETF, 2014.',
  '[6] J. Hodges, et al., "HTTP Strict Transport Security (HSTS)," RFC 6797, IETF, 2012.',
  '[7] D. Mollema, "mitm6 — compromising IPv4 networks via IPv6," Fox-IT / GitHub, 2018.',
];
refs.forEach(r => push(new Paragraph({ spacing: { after: 40 }, indent: { left: 300, hanging: 300 }, children: [run(r, { size: 18 })] })));

// ---------- Document ----------
const PAGE = { margin: { top: 1417, bottom: 1417, left: 1417, right: 1417 }, size: { width: 11906, height: 16838 } };
const doc = new Document({
  styles: { default: { document: { run: { font: FONT, size: S.body } } } },
  sections: [
    { properties: { page: PAGE }, children: titleChildren },
    { properties: { type: SectionType.CONTINUOUS, page: PAGE, column: { count: 2, space: 283, equalWidth: true } }, children: b },
  ],
});

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync('/home/claude/ipv6-ndp-ra-lab/report/report.docx', buf);
  console.log('written', buf.length, 'bytes');
});
