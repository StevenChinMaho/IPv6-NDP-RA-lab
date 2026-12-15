const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, ImageRun,
  AlignmentType, SectionType,
  Table, TableRow, TableCell, WidthType, ShadingType,
} = require('docx');

const EV = '/home/claude/ipv6-ndp-ra-lab/docs/evidence';
const FONT = { ascii: 'Times New Roman', hAnsi: 'Times New Roman', eastAsia: '標楷體' };
const MONO = { ascii: 'DejaVu Sans Mono', hAnsi: 'DejaVu Sans Mono', eastAsia: '標楷體' };
const S = { title: 32, author: 22, body: 20, h1: 24, h2: 22, cap: 20, mono: 16, abs: 20 };

function run(text, o = {}) {
  return new TextRun({ text, font: o.mono ? MONO : FONT, size: o.size || S.body, bold: !!o.bold, color: o.color });
}
function body(text) {
  return new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 100 }, indent: { firstLine: 480 }, children: [run(text)] });
}
function h1(text) { return new Paragraph({ spacing: { before: 200, after: 90 }, keepNext: true, children: [run(text, { size: S.h1, bold: true })] }); }
function h2(text) { return new Paragraph({ spacing: { before: 140, after: 70 }, keepNext: true, children: [run(text, { size: S.h2, bold: true })] }); }
function mono(text) { return new Paragraph({ spacing: { after: 40 }, children: [run(text, { mono: true, size: S.mono })] }); }
function fig(file, w, h, cap) {
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 40 },
      children: [new ImageRun({ type: 'png', data: fs.readFileSync(file), transformation: { width: w, height: h } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 140 }, children: [run(cap, { size: S.cap, bold: true })] }),
  ];
}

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
    '本文實作並分析 IPv6 鄰居探索協定(NDP)中 Router Advertisement(RA)缺乏來源認證所造成的安全問題。在以 VirtualBox 建立、對外完全隔離的實驗網段中,攻擊者僅憑一台與受害者同網段的普通主機,即可偽造高優先權的 RA 搶下受害者的預設閘道,進而進行中間人攔截(MITM)、DNS 劫持與明文釣魚;本文並以被動偵測器、HTTPS/HSTS 憑證驗證與 apt 套件簽章作為對照,說明這些機制如何讓相同攻擊失效。實驗結果顯示,此弱點源於協定本身「無條件信任同網段任一 RA」的設計,而非特定軟體缺陷;其對明文與未簽章內容具高度危害,但對受加密與簽章保護的服務則無效。本文並區分「攔截」與「冒充」兩類攻擊的差異,說明兩者在技術前提與適用情境上的根本不同,以及雙協定環境對攻擊成效的影響。', { size: S.abs })] }),
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 80 }, children: [
    run('關鍵詞:', { size: S.abs, bold: true }),
    run('IPv6、鄰居探索協定、Router Advertisement、SLAAC、中間人攻擊、DNS 劫持、網路安全', { size: S.abs }),
  ] }),
];

const b = [];
const push = (...xs) => xs.forEach(x => Array.isArray(x) ? b.push(...x) : b.push(x));

push(h1('1. 前言'));
push(body('網際網路協定從 IPv4 邁向 IPv6,位址空間的擴充只是表面的改變,位址取得方式的轉變才是影響更深遠的一環。在 IPv4 網路中,主機通常透過人工設定或 DHCP 取得位址、閘道與 DNS;IPv6 則額外提供一套不需伺服器的機制——無狀態位址自動設定(SLAAC)。採用 SLAAC 時,主機不主動詢問任何伺服器,而是被動聆聽路由器在鏈路上週期性(或回應請求)廣播的 Router Advertisement(RA),從中得知網段字首、預設閘道,甚至遞迴 DNS 伺服器的位址。此設計讓 IPv6 網路幾乎可以「隨插即用」,省去 DHCP 的佈署成本。'));
push(body('然而,便利的代價是信任模型的鬆動。NDP 並未對 RA 提供任何來源認證或完整性保護,主機在預設情況下會無條件相信同一鏈路上收到的任何一則 RA,既無法分辨其真偽,也無從得知它是否來自被授權的路由器。於是,只要攻擊者與受害者位於同一個 L2 網段,就能偽造 RA、宣告自己是路由器,而協定本身沒有任何機制可以拒絕。更值得注意的是,許多網路管理者以為自己的環境「只有 IPv4」,但現代作業系統多半預設啟用 IPv6,使得此攻擊面常被忽視卻真實存在。'));
push(body('本文的目標即是在一個對外完全隔離的虛擬實驗環境中,完整重現並分析此一協定層級的弱點。具體貢獻包括:(1)實作一條從偽造路由器、搶奪預設閘道、中間人攔截、DNS 劫持到明文釣魚的完整攻擊鏈,並以封包擷取逐步佐證;(2)釐清「攔截」與「冒充」兩類攻擊在技術前提上的根本差異;(3)實作一支被動式 Rogue RA 偵測器作為防禦;(4)以 HTTPS/HSTS 憑證驗證與 apt 套件簽章對照,說明既有機制如何使相同攻擊失效。本文其餘章節安排如下:第 2 節介紹相關協定,第 3 節說明實驗環境,第 4 節呈現攻擊實作與結果,第 5 節討論防禦,第 6 節為討論與發現,第 7 節為結論與未來工作。'));

push(h1('2. 相關通訊協定'));
push(body('鄰居探索協定(NDP,RFC 4861)以一組 ICMPv6 訊息取代 IPv4 中 ARP、ICMP Router Discovery 與重導等功能,運作於鏈路本地範圍。其主要訊息有四:Router Solicitation(型別 133),主機開機時向 all-routers 群播 ff02::2 請求路由器立即回應;Router Advertisement(型別 134),路由器向 all-nodes 群播 ff02::1 宣告自身與網段資訊,為本攻擊的核心;Neighbor Solicitation 與 Neighbor Advertisement(型別 135、136),負責將 IPv6 位址解析為鏈路層(MAC)位址,並執行重複位址偵測(DAD)。由於 RA 送往群播位址,同網段的每一台主機都會收到。其中 DAD 的運作方式為:主機在正式啟用一個位址之前,會先以 NS 向網段詢問是否已有他人使用該位址,若收到對應的 NA 回應,便放棄該位址;此機制在本實驗的虛擬機大量複製情境中,會與位址產生模式交互作用而可能導致位址衝突,詳見第 6 節的討論。'));
push(body('在位址自動設定方面,主機先以介面識別碼(IID)組成 fe80::/10 的 link-local 位址,再依 RA 所帶的 Prefix Information 選項組出全域位址。IID 的產生方式有二:傳統的 EUI-64 直接由網卡 MAC 推導,因此位址與 MAC 綁定;較新的 stable-privacy(RFC 7217)則以一組穩定金鑰(常衍生自 machine-id)加上介面名與字首雜湊而成,與 MAC 無關。此差異在本實驗的虛擬機複製情境中造成不同結果,詳見第 6 節。RA 另可透過 RDNSS 選項(RFC 8106)夾帶 DNS 伺服器,使主機連 DNS 都由 RA 決定;並以 M、O 旗標指示是否改用 DHCPv6 取得位址或其他組態。'));
push(body('RA 中的路由器優先權(Router Preference)欄位可標示為低、中、高三級。主機維護一份預設路由器清單,當啟用 accept_ra_rtr_pref 時,會優先採用優先權較高者。這正是攻擊的著力點:合法路由器通常以預設的「中」優先權宣告,攻擊者只要以「高」優先權廣播,系統便賦予其較佳的路由權重而優先採用,完全不必先將合法路由器移除或癱瘓。需強調的是,上述 RS、RA、NS、NA 等訊息皆無任何來源認證,攻擊者只要在同一 L2 網段即可任意偽造,這是本攻擊得以成立的共同根本原因。'));

push(h1('3. 實驗環境'));
push(body('實驗以 VirtualBox 7.2.22 建立三台 Ubuntu Server 26.04,分別擔任合法路由器 R、攻擊者 A 與受害者 V;另建一台 Ubuntu Desktop 作為需要真實瀏覽器展示的受害者。四台主機皆接於 VirtualBox 的 Internal Network「labnet」,這是一個對外完全隔離的 L2 網段,確保所有偽造封包都不會外洩到真實網路。各主機的角色與 labnet 位址整理於表 1,整體拓撲與攻擊鏈則如圖 1 所示。所用工具包括:scapy(偽造與解析封包)、radvd(合法 RA 廣播)、dnsmasq(惡意 DNS)、tcpdump 與 Wireshark(封包擷取與分析),以及 openssl(自簽憑證)。'));

push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 60 }, children: [run('表 1　實驗主機角色與位址', { size: S.cap, bold: true })] }));
function cell(text, w, bold) {
  return new TableCell({ width: { size: w, type: WidthType.DXA },
    shading: bold ? { type: ShadingType.CLEAR, fill: 'E8EEF4' } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [new Paragraph({ children: [run(text, { size: 18, bold: !!bold })] })] });
}
const COLS = [900, 1550, 2050];
push(new Table({ columnWidths: COLS, width: { size: 4500, type: WidthType.DXA }, rows: [
  new TableRow({ children: [cell('主機', COLS[0], true), cell('角色', COLS[1], true), cell('labnet 位址', COLS[2], true)] }),
  new TableRow({ children: [cell('R', COLS[0]), cell('合法路由器(radvd)', COLS[1]), cell('2001:db8:1::1(靜態)', COLS[2])] }),
  new TableRow({ children: [cell('A', COLS[0]), cell('偽造RA/假DNS/假站', COLS[1]), cell('2001:db8:1:0:a00:27ff:feef:2ffc', COLS[2])] }),
  new TableRow({ children: [cell('V', COLS[0]), cell('受害者(純 IPv6)', COLS[1]), cell('2001:db8:1:0:a00:27ff:feb7:d5da', COLS[2])] }),
]}));
push(new Paragraph({ spacing: { after: 80 }, children: [run('', { size: 10 })] }));
push(...fig(EV + '/00-environment/topology.png', 285, 163, '圖 1　實驗網路拓撲與攻擊鏈'));

push(body('為忠實反映真實交換網路,攻擊者 labnet 網卡的混雜模式設為 Deny。若設為 Allow All,VirtualBox 虛擬交換器會將封包氾濫給該埠,攻擊者即使不發動攻擊也能被動側錄整個網段的流量;但真實交換器會依 MAC 學習,不會把單播氾濫給無關埠。關閉混雜模式後,攻擊者只會收到「因攻擊而真正繞送到它」的封包,實驗的因果關係才能成立,也才不會把單純的側錄誤認為中間人攻擊的成果。'));
push(body('建置過程亦遭遇數個會污染實驗結果的設定,一併記錄以供後續參考。其一,連結複製(linked clone)後各機 MAC 改變,導致安裝程式以舊 MAC 綁定的 netplan 找不到對應介面而報錯,須改以介面名比對並停用 cloud-init 的網路覆寫。其二,VirtualBox 的 NAT 網卡本身會自動發出 IPv6 RA,使受害者同時擁有兩條 IPv6 預設路由而污染 MITM 判讀,須於各主機關閉 NAT 卡的 IPv6。其三,enp0s8 介面由 systemd-networkd 在使用者空間處理 RA,核心的 accept_ra 旗標顯示為 0 屬正常現象,不代表未接受 RA,應以是否取得位址與路由等實際行為判斷。'));
push(body('需特別強調實驗的有效性:受害者全程維持原廠預設值,而「接受 RA」本就是所有 IPv6 主機的預設行為。上述所有調整僅是移除虛擬環境所產生的雜訊(NAT 發 RA、複製後的 MAC 綁定),以及補上真實區網本就存在的路由器角色,並未削弱受害者的任何防禦。換言之,若將一台全新、未經任何設定的主機接入此網段,其結果將完全相同。'));

push(h1('4. 攻擊實作與結果'));

push(h2('4.1 合法基準'));
push(body('首先建立攻擊前的正常狀態作為對照。R 啟動 radvd 並開啟 IPv6 轉送後,受害者依 SLAAC 自動取得全域位址,其預設路由指向 R 的 link-local 位址:'));
push(mono('default via fe80::a00:27ff:fe40:7d4a dev enp0s3 proto ra metric 20100 pref medium   (R)'));
push(body('此時受害者可正常與網段內主機通訊,預設閘道明確為合法的 R,優先權為 medium。後續各節的攻擊效果,皆以此基準作為比較。'));

push(h2('4.2 RA 欺騙:搶奪預設閘道'));
push(body('攻擊者執行偽造 RA 發送程式,以「高」優先權、並以攻擊者自身的 link-local 為來源,週期性向 ff02::1 廣播 RA。受害者收到後隨即在路由表新增一條優先權更高的預設路由,蓋過合法的 R:'));
push(mono('default via fe80::a00:27ff:feef:2ffc ... metric 20100 pref high     (攻擊者)'));
push(mono('default via fe80::a00:27ff:fe40:7d4a ... metric 20101 pref medium  (R)'));
push(body('值得注意的是,攻擊者並未移除或癱瘓 R,兩條預設路由同時存在,只是系統因「高」優先權而優先採用攻擊者。由圖 2 的封包內容可見,該偽造 RA 的 Router Preference 欄位確為 High、Router lifetime 為 1800 秒,並夾帶 Prefix 與 RDNSS 選項。路由決策依據的是下一跳的 IP,但真正導向封包的是下一跳的 MAC:RA 所帶的來源鏈路位址(Source Link-Layer Address)選項,會在受害者的鄰居快取中把該閘道位址對應到攻擊者的 MAC,因此受害者送往該閘道的封包會實際進入攻擊者。此外,本程式在停止時會送出 lifetime 為 0 的撤回 RA,使受害者立即恢復原狀,避免實驗殘留。'));
push(...fig(EV + '/02-ra-spoof/rogue-ra.png', 285, 160, '圖 2　偽造 RA(Wireshark):Router Preference 為 High,並夾帶 RDNSS'));

push(h2('4.3 中間人攔截'));
push(body('成為受害者的預設閘道後,攻擊者尚須「會轉送」且「不洩漏」,才能成為透明的中間人。因此攻擊者開啟 IPv6 轉送,並以 ip6tables 丟棄輸出的 ICMPv6 Redirect(型別 137)。當受害者 ping 一個網段外位址時,其封包如圖 3 出現在攻擊者的網卡上,證明流量確實經過攻擊者。此處有一重要觀察:Linux 作為路由器轉送封包時,若發現更佳的下一跳與來源在同一鏈路,會自動送出 ICMPv6 Redirect 告知受害者改走該路徑,等於主動提示受害者繞過攻擊者;若不以 ip6tables 抑制,MITM 將不穩定、甚至被還原。這說明「天真的轉送」本身會洩漏攻擊,隱蔽的中間人必須主動處理此副作用。由圖 3 亦可觀察到,同一份擷取中同時出現來自合法 R 與攻擊者的兩種 Router Advertisement,以及受害者送往外部位址的 Echo Request 封包,直接佐證了偽造 RA 已經生效、且受害者的流量確實被繞送經過攻擊者這兩項事實。'));
push(...fig(EV + '/03-mitm/mitm-ping.png', 285, 160, '圖 3　受害者對外封包經過攻擊者(封包中同時可見合法與偽造兩種 RA)'));

push(h2('4.4 攔截真站明文'));
push(body('為進一步展示「受害者連真站、攻擊者在中間讀取明文」,由 R 以一個網段外位址(2001:db8:2::1)架設一個正常的 HTTP 登入站。由於該位址不屬於受害者的 on-link 字首(2001:db8:1::/64),受害者會判定其為網段外目標,將封包交給預設閘道(此時已是攻擊者),攻擊者再轉給 R。受害者以瀏覽器登入該真站時,攻擊者於轉送途中即可讀到明文的帳號與密碼。此例的關鍵在於:攻擊者讀取的是受害者與「真伺服器」之間的流量,只要成為閘道即可達成,並不需要 DNS 劫持;若真站改放在 on-link 位址,受害者會直接送達而繞過攻擊者,那時便需改用鄰居快取欺騙。'));

push(h2('4.5 DNS 劫持'));
push(body('攻擊者以 dnsmasq 設定將所有網域一律解析為自己,並讓偽造 RA 的 RDNSS 選項指向攻擊者,使受害者採用它為 DNS 伺服器。受害者的查詢因而遭污染:如圖 4 所示,discord.com 的 AAAA 回應被解析為攻擊者位址;受害者端以 resolvectl 查詢亦確認同一結果:'));
push(mono('discord.com: 2001:db8:1:0:a00:27ff:feef:2ffc   (攻擊者)'));
push(body('值得一提的是,即使合法 R 的 RDNSS 仍在受害者的 DNS 清單中,由於 R 本身並未提供 DNS 服務(回應 port unreachable),系統解析器會自動改用清單中的攻擊者,劫持依然成立。'));
push(...fig(EV + '/04-dns-hijack/dns.png', 285, 160, '圖 4　DNS 回應遭污染,discord.com 指向攻擊者'));

push(h2('4.6 冒充釣魚與 HTTPS 的對照'));
push(body('結合 DNS 劫持與攻擊者架設的假站,即可進行冒充式釣魚。當受害者在瀏覽器輸入一個仍使用 HTTP 的網址(本例為 zero.webappsecurity.com)時,實際連到的是攻擊者的頁面:網址列顯示的是真實網域、卻沒有任何安全警告(圖 5),受害者送出的帳號密碼隨即以明文被攻擊者攔截(圖 6)。然而面對 HTTPS 網站(discord.com),攻擊者只能提供自簽、非受信任 CA 的憑證,瀏覽器因憑證驗證失敗並受 HSTS 政策限制而直接阻擋,甚至不允許使用者略過(圖 7)。此一對照清楚地顯示:冒充攻擊對明文 HTTP 完全成立,但 HTTPS 的憑證驗證與 HSTS 使其失效,這正是這些機制存在的根本理由。'));
push(...fig(EV + '/05-phishing-https/phishing.png', 285, 160, '圖 5　HTTP 釣魚:網址列為真實網域、內容為攻擊者假頁且無安全警告'));
push(...fig(EV + '/05-phishing-https/captured-creds.png', 285, 160, '圖 6　受害者送出的帳號密碼以明文被攔截'));
push(...fig(EV + '/05-phishing-https/https-warning.png', 285, 160, '圖 7　HTTPS:憑證驗證與 HSTS 擋下攻擊'));

push(h2('4.7 套件投毒的界線'));
push(body('一個自然的延伸攻擊是:既然能劫持流量,是否能替換受害者下載的軟體套件?實測顯示,嘗試透過 MITM 或 DNS 劫持替換 apt 套件會被其 GPG 簽章機制擋下:攻擊者無法為官方套件庫產生有效簽章,apt 會因簽章或雜湊不符而拒絕安裝。此結果雖為「攻擊失敗」,卻本身就證明了套件簽章對此類中間人攻擊的防護價值,也呼應了第 5 節的分層防禦觀點。'));

push(h1('5. 防禦'));
push(h2('5.1 被動 Rogue RA 偵測器'));
push(body('本文實作一支被動式偵測器,持續監聽網段上所有的 RA,記住第一個(或指定的合法)路由器,並對來源 MAC 與之不同的 RA 立即告警。此作法對應 RA Guard 的核心概念,但部署於主機端,不需交換器支援。攻擊進行時其輸出如圖 8,正確指出可疑來源(攻擊者 MAC)與合法路由器(R MAC),並標示 RDNSS 亦遭劫持,可作為偵測此類攻擊的簡易工具。'));
push(...fig(EV + '/06-defense/ra-monitor.png', 285, 160, '圖 8　Rogue RA 偵測器當場告警'));
push(h2('5.2 RA Guard'));
push(body('交換器層級的 RA Guard(RFC 6105)是此攻擊最根本的防禦:它在網路邊緣直接丟棄由非授權埠送出的 RA,使偽造 RA 根本無法到達其他主機。然而一般無網管交換器(如本實驗的虛擬網段,或許多家用與小型環境)並不具備此功能,因此主機端的偵測是退而求其次、卻實用的補強手段。'));
push(h2('5.3 HTTPS 的強制與 HSTS'));
push(body('值得澄清的是,伺服器端的 http→https 轉址並無法抵擋 DNS 劫持,因為該轉址是由真伺服器送出,而受害者此時已連到攻擊者,攻擊者自然不會發出轉址。真正有效的是 HSTS(RFC 6797):瀏覽器一旦得知某網域「只走 HTTPS」(曾見過其 HSTS 標頭,或該網域已列於瀏覽器內建的 HSTS preload 清單,如 google.com、discord.com),便會在送出任何封包前就將 http 改寫為 https,於是連到攻擊者時以 HTTPS 進行,再被憑證驗證擋下。因此此類 HTTP 釣魚實際上只對未啟用 HTTPS/HSTS 的網站成立,這也是「全站 HTTPS」趨勢下此類攻擊日益困難的原因。'));
push(h2('5.4 攔截與冒充的區別'));
push(body('本文特別釐清兩類常被混為一談的攻擊。攔截(透明 MITM)是讀取受害者與「真伺服器」之間的流量,其技術前提只是「成為閘道」,並不需要 DNS 劫持;冒充則是把受害者導向攻擊者「自己的站」,此時 DNS 劫持才是必要工具,且攻擊者甚至不必位於流量路徑上,只要擔任 DNS 伺服器即可。RA 欺騙的危險之處正在於,它同時賦予攻擊者「成為閘道」與「成為 DNS」兩種能力,因此兩類攻擊皆可發動。'));

push(h1('6. 討論與發現'));
push(body('其一,位址產生模式影響虛擬機的「複製陷阱」。本實驗環境的 addr_gen_mode 為 0(EUI-64),SLAAC 位址依各機 MAC 產生,故連結複製即使共用相同的 machine-id,各主機的位址仍不相同、不會相撞;但若採用 stable-privacy 模式,其 IID 以 machine-id、介面名與字首為種子,相同 machine-id 將導致多台主機算出相同位址,觸發重複位址偵測失敗。此一差異在建置時容易被忽略,卻會直接影響實驗能否順利進行。'));
push(body('其二,雙協定(dual-stack)盲區。RA 攻擊僅能控制 IPv6,受害者的 IPv4 路徑不受影響,因此若要攔截 IPv4 流量,需另行搭配 ARP 欺騙。「主機會優先走 IPv6」此一常見說法,其實只在 RFC 6724 的條件下成立(目標同時具 AAAA 記錄且主機有可用的 IPv6 路徑)。真實世界中最具威脅的相關攻擊是 mitm6:在雙協定網路裡,Windows 會預設採用攻擊者透過 RA 塞入的 IPv6 DNS,再搭配 WPAD 代理,將連往 IPv4 的流量也一併導向攻擊者,其危害遠大於本實驗所示。'));
push(body('其三,側錄與攔截之別。如第 3 節所述,虛擬交換器對開啟混雜模式的埠會氾濫封包,因而可被動側錄,但真實交換器不會氾濫單播;本實驗刻意關閉混雜模式,以確保所擷取者確為「因攻擊而繞送」的流量,而非環境產物。其四,防禦應分層看待。本實驗中,攻擊對明文與未簽章內容幾乎全破,但對 HTTPS/HSTS 與 GPG 簽章保護的服務則全敗,顯示應用層的加密與簽章有效地補足了網路層先天缺乏認證的不足。其五,就實作經驗而言,本實驗真正耗時的環節並非攻擊本身,而是逐一釐清並排除虛擬環境所產生的假象——例如 NAT 網卡自動發出的 RA、連結複製造成的 MAC 綁定錯誤,以及混雜模式帶來的側錄幻象。唯有確認每一條被擷取的流量都確實「因攻擊而繞送」,而非環境產物,實驗結果才具有說服力;因此分辨「被動側錄」與「真正的中間人攻擊」、釐清攻擊的技術前提與有效邊界,其重要性不亞於讓攻擊能夠跑通。整體而言,本實驗凸顯了一個常被忽略的現實:在作業系統普遍預設啟用 IPv6 的今日,僅憑「網路看起來只有 IPv4」的假設來維持安全是相當危險的;唯有在交換器層(RA Guard)與應用層(HTTPS/HSTS、套件簽章)同時佈署防護,並搭配主機端的監控,才能真正縮小此一長期被輕忽的攻擊面。'));

push(h1('7. 結論與未來工作'));
push(body('本文在隔離環境中完整重現了 IPv6 RA 欺騙的攻擊鏈,並驗證其根本原因為 NDP 協定缺乏來源認證的設計,而非個別軟體的實作瑕疵。在防禦面上,交換器層級的 RA Guard 為根本解,主機端的被動偵測與應用層的加密、簽章則為有效的補充。未來工作包括:將拓撲調整為受害者與攻擊者皆為單一網卡、並由 R 擔任真實對外閘道(含 NAT64/66),使攻擊情境更貼近真實環境;以 C 語言搭配 libpcap 與 raw socket 重新實作 RA 的發送與偵測,更貼近「直接編撰與解讀封包」的學習目標;實作 SSL stripping 並驗證 HSTS 的防禦效果;以及以 Windows 受害者實測 mitm6,示範雙協定環境下不需中斷 IPv4 即可達成的完整劫持。'));
push(body('最後,本專題的核心啟示在於:一個協定若為了便利而省略來源認證,便可能成為整個網路的攻擊面;而面對此類協定層級的弱點,與其追求讓攻擊「跑得通」,更重要的是清楚界定攻擊的技術前提與防禦的有效邊界。這種對因果與界線的誠實認識,正是從協定角度理解資訊安全的關鍵所在。'));

push(h1('參考文獻'));
[
  '[1] T. Narten, et al., "Neighbor Discovery for IP version 6 (IPv6)," RFC 4861, IETF, 2007.',
  '[2] S. Thomson, et al., "IPv6 Stateless Address Autoconfiguration," RFC 4862, IETF, 2007.',
  '[3] J. Jeong, et al., "IPv6 Router Advertisement Options for DNS Configuration," RFC 8106, IETF, 2017.',
  '[4] E. Levy-Abegnoli, et al., "IPv6 Router Advertisement Guard," RFC 6105, IETF, 2011.',
  '[5] F. Gont, "A Method for Generating Semantically Opaque Interface Identifiers (IIDs)," RFC 7217, IETF, 2014.',
  '[6] J. Hodges, et al., "HTTP Strict Transport Security (HSTS)," RFC 6797, IETF, 2012.',
  '[7] D. Mollema, "mitm6 — compromising IPv4 networks via IPv6," Fox-IT, 2018.',
].forEach(r => push(new Paragraph({ spacing: { after: 40 }, indent: { left: 300, hanging: 300 }, children: [run(r, { size: 18 })] })));

const PAGE = { margin: { top: 1417, bottom: 1417, left: 1417, right: 1417 }, size: { width: 11906, height: 16838 } };
const doc = new Document({
  styles: { default: { document: { run: { font: FONT, size: S.body } } } },
  sections: [
    { properties: { page: PAGE }, children: titleChildren },
    { properties: { type: SectionType.CONTINUOUS, page: PAGE, column: { count: 2, space: 283, equalWidth: true } }, children: b },
  ],
});
Packer.toBuffer(doc).then(buf => { fs.writeFileSync('/home/claude/ipv6-ndp-ra-lab/report/report.docx', buf); console.log('written', buf.length, 'bytes'); });
