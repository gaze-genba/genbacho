// 領収書の文字から、合計・日付・店名を取り出し、計算で確かめる。AIも外部サービスも使わない
const YOMI={
 norm(s){return s.normalize("NFKC").replace(/[￥¥\\]/g,"¥").replace(/[，､]/g,",").replace(/(\d)\s*([,.])\s*(?=\d{3}(?!\d))/g,"$1,").replace(/(?<=[一-龠ぁ-んァ-ヶー])[ \t]+(?=[一-龠ぁ-んァ-ヶー])/g,"")},
 nums(l){const o=[];for(const m of l.matchAll(/(¥\s*)?-?(\d{1,3}(?:,\d{3})+|\d+)(\s*[円%])?/g)){if(m[3]?.trim()=="%"||l[m.index-1]=="(" && /%/.test(l.slice(m.index,m.index+5)))continue;const n=+m[2].replace(/,/g,"");if(n<1e7&&!(m[2].length>1&&m[2][0]=="0"))o.push({n,y:!!(m[1]||m[3]||m[2].includes(","))})}return o},
 parse(text,rough){
  const L=YOMI.norm(text).split("\n").map(s=>s.trim()).filter(Boolean),g={sum:[],sub:[],tax:[],tgt:[],cash:[],change:[]};
  const K=[["sub",/小計|税抜|本体/],["change",/釣|つり|お返|ぉ釣/],["cash",/預|お預|現金|クレジット|カード|PayPay|支払/i],["sum",/合計|総計|総額|領収金額|ご?請求|お買上げ?額|お会計/],["tax",/税|対象/]];
  L.forEach((l,i)=>{if(/登録番号|TEL|電話|No\.?\s*\d|点数|ポイント|point/i.test(l))return;const k=K.find(([k,r])=>r.test(l));if(!k)return;let v=YOMI.nums(l).filter(x=>!/^\d+点/.test(l));
   if(!v.length&&/合計|総計|金額|釣|預|小計/.test(l)&&L[i+1]&&!K.some(([,r])=>r.test(L[i+1])))v=YOMI.nums(L[i+1]).filter(x=>x.y);
   if(!v.length)return;if(k[0]!="tax"){g[k[0]].push(v[v.length-1].n);return}
   // 「10%対象 1,100円 (内税 100円)」のように、対象額と税額が一行に並ぶことがある
   if(/対象/.test(l)){g.tgt.push(v[0].n);if(v.length>1)g.tax.push(v[v.length-1].n)}else g.tax.push(v[v.length-1].n)});
  const big=L.filter(l=>/^金?\s*¥?\s*[\d,]+\s*(円|-|ー|※)*$/.test(l)&&/¥|円|金|,/.test(l)).flatMap(l=>YOMI.nums(l).map(x=>x.n));
  let yen=null,sure=false;const C=[...new Set([...g.sum,...g.cash,...big])].filter(n=>n>0);
  // 確かめ算：預り−釣り＝合計／小計＋税＝合計／合計と支払額が同じ
  for(const a of g.cash)for(const b of g.change)if(a>b&&g.sum.includes(a-b)){yen=a-b;sure=true}
  const tx=[...g.tax.map(t=>[t]),...g.tax.flatMap((a,i)=>g.tax.slice(i+1).map(b=>[a,b]))],tg=[...g.tgt.map(t=>[t]),...g.tgt.flatMap((a,i)=>g.tgt.slice(i+1).map(b=>[a,b]))],add=a=>a.reduce((x,y)=>x+y,0),near=(t,x)=>t>0&&Math.abs(t-x)<=1;
  // 外税：小計（または対象額）＋税＝合計。税は8%か10%、両方あれば二つの和
  if(!sure)for(const a of[...g.sub,...tg.map(add)])for(const q of tx){const t=add(q);if(g.sum.includes(a+t)&&t>=a*.08-2&&t<=a*.1+2){yen=a+t;sure=true}}
  // 内税：税が 10/110 か 8/108 と合うだけでは下一桁まで確かめられない。同じ金額がほかの行にもあるか、品物の足し算が合う時だけ確かとする
  const at=L.findIndex(l=>/小計|合計|総計/.test(l)),items=(at>0?L.slice(0,at):[]).filter(l=>!/登録番号|TEL|電話|20\d\d|No|点数|単価|対象|税|@/i.test(l)).map(l=>YOMI.nums(l).filter(x=>x.y).pop()?.n).filter(Boolean),tot=add(items);
  if(!sure)for(const n of g.sum)for(const t of g.tax)if(n>=200&&(near(t,n*10/110)||near(t,n*8/108))&&(tot==n||[...g.sub,...g.tgt].includes(n))){yen=n;sure=true}
  if(!sure)for(const q of tg)if(q.length==2&&g.sum.includes(add(q))&&g.tax.some(t=>q.some(a=>a>=200&&(near(t,a*10/110)||near(t,a*8/108))))){yen=add(q);sure=true}
  if(!sure)for(const n of g.sum)if(g.cash.includes(n)||g.sum.filter(x=>x==n).length>1){yen=n;sure=true}
  if(yen==null)for(const a of g.cash)for(const b of g.change)if(a>b&&b>0&&yen==null)yen=a-b;
  if(yen==null||!sure&&g.sum.length)yen=g.sum.length?Math.max(...g.sum):yen;if(yen==null&&big.length)yen=Math.max(...big);if(yen==null&&C.length==1)yen=C[0];
  let date=null;const T=YOMI.norm(text).replace(/[ \t]/g,"");let m=T.match(/(20\d\d)[年\/\-.](\d{1,2})[月\/\-.](\d{1,2})/);if(m)date=[+m[1],+m[2],+m[3]];else if(m=T.match(/(?:令和|R)(\d{1,2})[年\/\-.](\d{1,2})[月\/\-.](\d{1,2})/))date=[2018+ +m[1],+m[2],+m[3]];
  if(date){const[y,mo,d]=date,x=new Date(y,mo-1,d);date=x.getMonth()==mo-1&&x.getDate()==d&&y>2018&&x<Date.now()+864e5?`${y}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`:null}
  const shop=(L.find(l=>/(店|会社|センター|駐車場|石油|商店|金物|建材|パーキング|薬局|食堂|有限)/.test(l)&&l.length<32&&!/返品|交換|ください|なります|領収|まで|様/.test(l))||"").replace(/\s*(TEL|電話).*$/i,"").replace(/\s+\S*\d{6,}.*$/,"").replace(/[^一-龠々ぁ-んァ-ヶーA-Za-z0-9 ・()]/g,"").trim().slice(0,30).replace(/^.{0,3}$/,"");
  return{yen,sure,date,shop,sums:g.sum}},
 // 影やムラに負けないよう、まわりとの明るさの差で白黒にする
 bw(c){const x=c.getContext("2d",{willReadFrequently:true}),w=c.width,h=c.height,I=x.getImageData(0,0,w,h),d=I.data,S=new Float64Array((w+1)*(h+1)),G=new Uint8Array(w*h);
  for(let j=0;j<h;j++){let r=0;for(let i=0;i<w;i++){const k=j*w+i,v=(d[k*4]*3+d[k*4+1]*6+d[k*4+2])/10;G[k]=v;r+=v;S[(j+1)*(w+1)+i+1]=S[j*(w+1)+i+1]+r}}
  const R=Math.max(12,Math.round(w/45));for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=Math.max(0,i-R),b=Math.min(w,i+R+1),e=Math.max(0,j-R),f=Math.min(h,j+R+1),m=(S[f*(w+1)+b]-S[e*(w+1)+b]-S[f*(w+1)+a]+S[e*(w+1)+a])/((b-a)*(f-e)),v=G[j*w+i]<m*.86?0:255,k=(j*w+i)*4;d[k]=d[k+1]=d[k+2]=v}x.putImageData(I,0,0);return c},
 // 数字だけを集めた一覧から、計算で合計を決める。P=[{n,y,w}]：金額、紙の上での高さ、読み方の信用度
 solve(P,label,sums=[]){const M=new Map();for(const p of P){const e=M.get(p.n)||{n:p.n,w:0,ys:[]};e.w+=p.w;if(!e.ys.some(q=>Math.abs(q-p.y)<.022))e.ys.push(p.y);M.set(p.n,e)}
  const A=[...M.values()].filter(e=>e.w>=1),pr=new Map(),ok=(n,s)=>pr.set(n,(pr.get(n)||0)+s),near=(t,n)=>t==Math.floor(n*10/110)||t==Math.round(n*10/110)||t==Math.floor(n*8/108)||t==Math.round(n*8/108);
  // 合計のすぐ下（紙の15%以内）に釣りがある。逆の並びは釣りと合計の取り違え
  const above=(c,b)=>c.ys.some(p=>b.ys.some(q=>q-p>.008&&q-p<.15));
  for(const a of A)for(const c of A){if(c.n<100||c.n>=a.n)continue;const b=M.get(a.n-c.n);if(!b||b.w<1||b.n==c.n)continue;const s=Math.min(a.w,b.w,c.w);
   if(a.n%10==0&&above(c,b)&&!above(b,c)&&(a.ys.some(p=>c.ys.some(q=>Math.abs(p-q)<.15)))&&(label.pay||a.n%100==0&&s>=2.5))ok(c.n,s);
   if(label.tax&&b.n<c.n&&b.n>=c.n*.08-2&&b.n<=c.n*.1+2&&b.n>=10&&!above(a,c))ok(a.n,s)}
  for(const e of A)if(e.n>=200&&e.ys.length>=2&&e.w>=4&&label.tax&&sums.includes(e.n)){const t=A.filter(x=>x.n>=10&&near(x.n,e.n)).sort((p,q)=>q.w-p.w)[0];if(t)ok(e.n,Math.min(t.w,e.w))}
  const R=[...pr].sort((a,b)=>b[1]-a[1]||b[0]-a[0]);if(R.length){
   // 決めた合計より大きい金額がはっきり読めているのに、預り金では説明がつかない時は、確かとしない
   const t=R[0][0],odd=sums.some(n=>n>t&&n%1000!=0&&M.has(n)&&!M.has(n-t))||A.some(e=>e.n>t&&e.w>=3&&e.n%1000!=0&&!M.get(e.n-t));
   return{yen:odd?Math.max(t,...A.filter(e=>e.w>=3&&e.n%1000!=0).map(e=>e.n)):t,sure:!odd&&R[0][1]>=2&&(R.length==1||R[0][1]>=R[1][1]*1.6),R}}
  return{yen:null,sure:false}},
 dates(text){const T=YOMI.norm(text).replace(/[ \t]/g,""),V={};for(const m of T.matchAll(/(?<!\d)(20\d\d|\d\d|令和\d{1,2}|R\d{1,2})[年\/\-.](\d{1,2})[月\/\-.](\d{1,2})(?!\d)/g)){let Y=m[1];const q=/^(令和|R)/.test(Y);Y=q?2018+ +Y.replace(/\D/g,""):Y.length==2?2000+ +Y:+Y;if(!q&&m[1].length==2&&!/年/.test(m[0]))continue;const x=new Date(Y,m[2]-1,m[3]);if(x.getMonth()!=m[2]-1||x>Date.now()+864e5||x<Date.now()-864e5*800)continue;const k=`${Y}-${String(m[2]).padStart(2,"0")}-${String(m[3]).padStart(2,"0")}`;V[k]=(V[k]||0)+1}
  const R=Object.entries(V).sort((a,b)=>b[1]-a[1]);return R.length?{date:R[0][0],dv:R[0][1]}:{date:null,dv:0}},
 w:null,
 async load(){if(!window.Tesseract)await new Promise((y,n)=>{const s=document.createElement("script");s.src="ocr/tesseract.min.js";s.onload=y;s.onerror=n;document.head.append(s)});
  const B=new URL("ocr/",location.href).href,o={workerPath:B+"worker.min.js",corePath:B,langPath:B,workerBlobURL:false},[j,n]=await Promise.all([Tesseract.createWorker("jpn",1,o),Tesseract.createWorker("eng",1,o)]);
  await j.setParameters({tessedit_pageseg_mode:"6",preserve_interword_spaces:"1"});await n.setParameters({tessedit_pageseg_mode:"6",tessedit_char_whitelist:"0123456789,¥()%"});return{j,n}},
 toks(t){const o=[];t=t.replace(/,\s+(?=\d)/g,",");for(const m of t.matchAll(/(¥?)((?:\d{1,3}(?:,\d{3})+)|\d{2,6})(\d?)(?![\d,])/g)){const pre=t[m.index-1]||"";if(/[\d,]/.test(pre))continue;const c=m[2].includes(",");if(!c&&(m[2][0]=="0"||m[2].length>5))continue;const n=+m[2].replace(/,/g,"");if(t[m.index+m[0].length]=="%")continue;
   // 「円」は数字の8などに化けやすい。1,8008 のような形は末尾を落とす
   o.push({n:c||!m[3]?n:+(m[2]+m[3]),w:c?(m[3]?1:2):m[1]?1.5:1});if(!c&&!m[1]&&m[2].length>=3&&m[2].length<=5){const k=m[2]+m[3];o.push({n:+k.slice(0,-1),w:.5})}}return o},
 async read(blob){YOMI.w??=YOMI.load().catch(e=>{YOMI.w=null;throw e});const{j,n}=await YOMI.w,bm=await createImageBitmap(blob);let c=KAMI.cut(bm);if(!c||c.width<200){const s=Math.min(1,2000/Math.max(bm.width,bm.height));c=KAMI.cv(bm.width*s,bm.height*s);c.getContext("2d").drawImage(bm,0,0,c.width,c.height)}
  {const s=Math.min(2.2,Math.max(.5,1150/c.width));if(Math.abs(s-1)>.15){const d=KAMI.cv(c.width*s,c.height*s);d.getContext("2d").drawImage(c,0,0,d.width,d.height);c=d}}
  const B=KAMI.bands(c),H=c.height,P=[];let T="";for(let i=0;i<B.length;i++){const b=B[i],y0=B.length==1?0:(H-b.height)*i/(B.length-1);T+=(await j.recognize(b)).data.text+"\n";
   for(const[q,s]of[[1,1],[.6,1],[.5,.8]]){const e=KAMI.cv(b.width*.6*q*s,b.height*s);e.getContext("2d").drawImage(b,b.width*.4,0,b.width*.6,b.height,0,0,e.width,e.height);for(const l of(await n.recognize(e)).data.lines||[]){const yy=(y0+(l.bbox.y0+l.bbox.y1)/2/s)/H;for(const t of YOMI.toks(l.text.trim()))P.push({...t,y:yy})}}}
  let U=YOMI.norm(T).replace(/[ \t]/g,""),label={pay:/預|頓|釣|現金|お返/.test(U),change:/釣|お返/.test(U),tax:/税|小計/.test(U)},old=YOMI.parse(T,true),r=YOMI.solve(P,label,old.sums);
  // 確かめられなければ、紙全体をそのまま・白黒の二通りで読み、行の見出し（小計・税・合計・預り・釣り）を使って計算する
  if(!r.sure)for(const f of[0,1]){const e=KAMI.cv(c.width,c.height);e.getContext("2d").drawImage(c,0,0);if(f)YOMI.bw(e);const t=(await j.recognize(e)).data.text,o=YOMI.parse(t);T+=t;
   if(o.sure&&!P.some(p=>p.n>o.yen&&p.w>=2&&p.n%1000!=0&&P.filter(x=>x.n==p.n).length>2&&!P.some(x=>x.n==p.n-o.yen))){r.yen=o.yen;r.sure=true;r.how="見出し";break}if(o.yen>=100&&(r.yen==null||f==0&&!r.R))r.yen=o.yen}
  if(r.yen==null&&old.yen>=100&&P.some(p=>p.n==old.yen))r.yen=old.yen;
  const d=YOMI.dates(T);return{...r,...d,shop:old.shop,text:T,P}}};
