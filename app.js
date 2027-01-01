{let BOOT=null;
const $=i=>document.getElementById(i),esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const md=s=>/^\d{4}-\d\d-\d\d$/.test(s||"")?(s.slice(0,4)==today().slice(0,4)?"":s.slice(0,4)+"/")+(+s.slice(5,7))+"/"+(+s.slice(8)):"期日なし";
const yen=n=>(+n||0).toLocaleString("ja-JP")+"円";
const toNum=s=>{const t=String(s??"").replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/[,，、円¥￥\s]/g,"");return /^\d+$/.test(t)?+t:null};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let me=null,owner=false,ready=false,st={tab:"site",site:null,who:"",form:null},D={sites:[],tasks:[],receipts:[],money:[],deals:[]},got={},tm;
const toast=m=>{$("toast").textContent=m;clearTimeout(tm);tm=setTimeout(()=>$("toast").textContent="",3500)};
const site=id=>D.sites.find(s=>s.id===id),sname=id=>site(id)?.name||"現場なし";
async function save(p,d){const[c,...k]=p.split("/");return put(c,k.join("/"),{...d,at:Date.now()})}
async function del(p){const[c,...k]=p.split("/");return put(c,k.join("/"),null)}
const strip=o=>{const{id,...r}=o;return r};
/* ---- 画面 ---- */
const ZE=`<section class="ze" aria-label="社是"><span>社是</span><p>彼を知り己を知れば、百戦して殆（あや）うからず<small>知彼知己　百戦不殆</small></p><p>戦わずして人の兵を屈するは、善の善なる者なり<small>不戦而屈人之兵　善之善者也</small></p></section>`;
const TABS=()=>[["site","現場"],...(owner?[["money","お金"]]:[]),["rec","領収書"]];
const V={
site(){
 const s=site(st.site);if(s)return siteView(s);
 const late=owner?D.money.filter(m=>!m.paid&&m.due&&m.due<today()):[];
 const act=D.sites.filter(s=>s.state!="完了"),fin=D.sites.filter(s=>s.state=="完了");
 const row=s=>{const t=D.tasks.filter(t=>t.site==s.id&&!t.done).length;return `<button class="row" data-a="open" data-id="${esc(s.id)}"><span class="g"><b>${esc(s.name)}</b><span class="sub">${esc(s.now||s.addr||"")}</span></span><span class="num ${t?"red":"sub"}">残り${t}件</span></button>`};
 return ZE+`${late.length?`<button class="row red" data-a="tab" data-id="money"><span class="g">期日を過ぎたお金が${late.length}件あります</span></button>`:""}
 <div class="bar"><h2>動いている現場</h2><button class="main" data-a="new" data-id="site">現場を足す</button></div>
 ${act.map(row).join("")||`<p class="empty">まだ現場がありません。「現場を足す」から、名前だけ入れて始められます。</p>`}
 ${fin.length?`<div class="bar"><h2>終わった現場</h2></div>${fin.map(row).join("")}`:""}`},
money(){
 const un=D.money.filter(m=>!m.paid),s=(k,f=()=>1)=>un.filter(m=>m.kind==k&&f(m)).reduce((a,m)=>a+(+m.yen||0),0),late=m=>m.due&&m.due<today();
 const by={};un.filter(m=>m.kind=="in").forEach(m=>{const k=site(m.site)?.client||sname(m.site);by[k]=(by[k]||0)+(+m.yen||0)});
 const L=[...un].sort((a,b)=>(a.due||"9")<(b.due||"9")?-1:1),P=D.money.filter(m=>m.paid).sort((a,b)=>b.at-a.at).slice(0,30);
 return `<div class="sum"><div>これから入る<strong>${yen(s("in"))}</strong></div><div>これから払う<strong>${yen(s("out"))}</strong></div><div class="red">期日過ぎの入金<strong>${yen(s("in",late))}</strong></div></div>
 <div class="bar"><h2>期日の近い順</h2><button class="main" data-a="new" data-id="money">お金を足す</button></div>
 ${L.map(mrow).join("")||`<p class="empty">入金と支払いの予定は、まだありません。</p>`}
 ${Object.keys(by).length?`<div class="bar"><h2>お客さんごとの未入金</h2></div>${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<div class="row"><span class="g">${esc(k)}</span><span class="num">${yen(n)}</span></div>`).join("")}`:""}
 ${P.length?`<div class="bar"><h2>済んだもの</h2></div>${P.map(mrow).join("")}`:""}`},
rec(){
 const ws=[...new Set(D.receipts.map(r=>r.who).filter(Boolean))],R=D.receipts.filter(r=>!st.who||r.who==st.who).sort((a,b)=>(b.date||"")<(a.date||"")?-1:1);
 const t=f=>R.filter(f).reduce((a,r)=>a+(+r.yen||0),0),bs={};R.forEach(r=>bs[sname(r.site)]=(bs[sname(r.site)]||0)+(+r.yen||0));
 return `<div class="sum"><div>まだ精算していない<strong>${yen(t(r=>!r.settled))}</strong></div><div>精算済み<strong>${yen(t(r=>r.settled))}</strong></div></div>
 <label class="main pick" for="many">写真から金額を足す<input id="many" type="file" accept="image/*" multiple></label><p class="sub" id="ms" role="status">${esc(st.ms||"何枚でもまとめて選べます。読み取った金額は、自動で合計に入ります。")}</p>${R.some(r=>r.check)?`<p class="red">金額を確かめてほしい領収書が${R.filter(r=>r.check).length}枚あります</p>`:""}<button class="line" style="width:100%;margin-top:8px" data-a="new" data-id="receipt">手で入れる</button>
 ${ws.length>1?`<div class="seg">${["",...ws].map(w=>`<button data-a="who" data-id="${esc(w)}" aria-pressed="${st.who==w}">${esc(w||"全員")}</button>`).join("")}</div>`:""}
 <div class="bar"><h2>領収書</h2></div>${R.map(r=>`<div class="row ${r.settled?"on":""}">${owner?`<button class="tick" data-a="settle" data-id="${esc(r.id)}" aria-label="精算済みを切り替え"><i>${r.settled?"✓":""}</i></button>`:""}<button class="g" style="text-align:start;padding:0" data-a="edit" data-k="receipt" data-id="${esc(r.id)}"><b>${esc(r.shop||"店名なし")}</b><span class="sub">${esc([md(r.date),r.who,sname(r.site)].filter(Boolean).join("・"))}</span>${r.check?`<span class="sub red">${esc(r.check)}</span>`:""}</button><span class="num">${yen(r.yen)}</span></div>`).join("")||`<p class="empty">まだありません。「写真から金額を足す」で、写真を選んでください。</p>`}
 ${R.length?`<div class="bar"><h2>現場ごとの合計</h2></div>${Object.entries(bs).map(([k,n])=>`<div class="row"><span class="g">${esc(k)}</span><span class="num">${yen(n)}</span></div>`).join("")}`:""}`}
};
const mrow=m=>{const l=!m.paid&&m.due&&m.due<today();return `<div class="row ${m.paid?"on":""}"><button class="tick" data-a="paid" data-id="${esc(m.id)}" aria-label="済みを切り替え"><i>${m.paid?"✓":""}</i></button><button class="g" style="text-align:start;padding:0" data-a="edit" data-k="money" data-id="${esc(m.id)}"><b>${esc(m.label||(m.kind=="in"?"入金":"支払い"))}</b><span class="sub">${esc(sname(m.site))}・<span class="${l?"red":""}">${md(m.due)}${l?" 期日過ぎ":""}</span>${m.kind=="in"&&!m.paid?"・"+(m.billed?"請求済み":"未請求"):""}</span></button><span class="num">${m.kind=="in"?"＋":"－"}${yen(m.yen)}</span></div>`};
function siteView(s){
 const T=D.tasks.filter(t=>t.site==s.id).sort((a,b)=>(a.due||"9")<(b.due||"9")?-1:1),d=D.deals.find(d=>d.id==s.id),M=D.money.filter(m=>m.site==s.id).sort((a,b)=>(a.due||"9")<(b.due||"9")?-1:1);
 const tr=t=>`<div class="row ${t.done?"on":""}"><button class="tick" data-a="done" data-id="${esc(t.id)}" aria-label="終わったを切り替え"><i>${t.done?"✓":""}</i></button><button class="g" style="text-align:start;padding:0" data-a="edit" data-k="task" data-id="${esc(t.id)}"><b>${esc(t.text)}</b><span class="sub">${esc([t.who,t.done?md(t.doneAt)+" 完了":t.due&&md(t.due)+"まで"].filter(Boolean).join("・"))}</span></button></div>`;
 const f=(l,x)=>x?`<div><span>${l}</span>${esc(x)}</div>`:"",tel=String(s.tel||"").replace(/[^\d+]/g,"");
 const inn=M.filter(m=>m.kind=="in"),rc=D.receipts.filter(r=>r.site==s.id).reduce((a,r)=>a+(+r.yen||0),0);
 return `<div class="bar"><button class="line" data-a="back">一覧へ</button><button class="line" data-a="edit" data-k="site" data-id="${esc(s.id)}">この現場を直す</button></div>
 <div class="info">${f("今どこまで",s.now)}${f("住所",s.addr)}${f("お客さん",s.client)}${tel?`<div><span>電話</span><a href="tel:${esc(tel)}">${esc(s.tel)}</a></div>`:""}${f("代わりに判断していい人と範囲",s.deputy)}${f("メモ",s.memo)}${!(s.now||s.addr||s.client||s.tel||s.memo||s.deputy)?"「この現場を直す」から、住所や連絡先を足せます。":""}</div>
 <div class="bar"><h2>やる事</h2><button class="main" data-a="new" data-id="task">やる事を足す</button></div>${T.filter(t=>!t.done).map(tr).join("")||`<p class="empty">残っている事はありません。</p>`}
 ${T.some(t=>t.done)?`<div class="bar"><h2>やった事</h2></div>${T.filter(t=>t.done).map(tr).join("")}`:""}
 ${owner?`<div class="sum"><div>請負金額<strong>${d?.yen?yen(d.yen):"未入力"}</strong></div><div>入金済み<strong>${yen(inn.filter(m=>m.paid).reduce((a,m)=>a+(+m.yen||0),0))}</strong></div><div>領収書の合計<strong>${yen(rc)}</strong></div></div>
 <div class="btns"><button class="line" data-a="edit" data-k="deal" data-id="${esc(s.id)}">請負金額を入れる</button><button class="line" data-a="new" data-id="money">入金・支払いを足す</button></div>${M.map(mrow).join("")}`:""}`}
function draw(){if(!me)return;document.body.className="in";
 if(st.tab=="money"&&!owner)st.tab="site";
 $("nav").innerHTML=TABS().map(([k,l])=>`<button data-a="tab" data-id="${k}" ${st.tab==k?'aria-current="page"':""}>${l}</button>`).join("");
 $("ttl").textContent=st.tab=="site"&&site(st.site)?site(st.site).name:{site:"現場",money:"お金",rec:"領収書"}[st.tab];
 if(ready)$("stt").textContent=((navigator.onLine?"":"電波なし・")+(Q.length?(busy?"保存しています…・":`未送信 ${Q.length}件・`):""))+(`やる事 残り${D.tasks.filter(t=>!t.done&&site(t.site)&&site(t.site).state!="完了").length}件`);
 $("v").innerHTML=V[st.tab]();photos()}
/* ---- 入力 ---- */
const S=()=>["", ...D.sites.filter(s=>s.state!="完了").map(s=>s.id)];
const F={
 site:["現場",[["name","現場の名前","text",1],["now","今どこまで進んだか","text"],["addr","住所","text"],["client","お客さんの名前","text"],["tel","電話番号","tel"],["deputy","代わりに判断していい人と範囲","text"],["memo","メモ","area"],["state","状態","pick",["進行中","完了"]]],"sites"],
 task:["やる事",[["text","何をやるか","text",1],["who","だれが","text"],["due","いつまで","date"]],"tasks"],
 money:["お金",[["kind","どちら","pick",[["in","入ってくる"],["out","出ていく"]]],["label","内容（着手金、材料費など）","text"],["yen","金額","yen",1],["due","期日","date"],["billed","請求（入ってくる時だけ）","pick",[["","未請求"],["1","請求済み"]]],["site","現場","site"]],"money"],
 receipt:["領収書",[["photo","写真","photo"],["shop","店名","text"],["date","日付","date"],["yen","金額","yen",1],["who","立て替えた人","text"],["site","現場","site"]],"receipts"],
 deal:["請負金額",[["yen","請負金額（税込）","yen",1]],"deals"]};
function open_(k,id,vals){const c=F[k][2],o=D[c].find(x=>x.id==id);
 const base={date:k=="receipt"?today():"",site:k=="receipt"||k=="money"?st.site||"":"",kind:"in",state:"進行中",who:k=="receipt"?(!owner?me.name:D.receipts.slice().sort((a,b)=>b.at-a.at)[0]?.who||""):""};
 const v={...base,...(o||{}),...(vals||{})};st.form={k,id,v};
 $("frm").innerHTML=`<h2>${F[k][0]}を${o?"直す":"入れる"}</h2>`+F[k][1].map(([n,l,t,x])=>{const i="f-"+n,val=esc(v[n]??"");
  if(t=="area")return `<label for="${i}">${l}<textarea id="${i}">${val}</textarea></label>`;
  if(t=="pick"||t=="site"){const os=t=="site"?S().concat(v.site&&!S().includes(v.site)?[v.site]:[]).map(s=>[s,s?sname(s):"現場なし"]):x.map(y=>Array.isArray(y)?y:[y,y]);return `<label for="${i}">${l}<select id="${i}">${os.map(([a,b])=>`<option value="${esc(a)}" ${String(v[n]??"")==a?"selected":""}>${esc(b)}</option>`).join("")}</select></label>`}
  if(t=="photo")return `<label for="${i}">${l}<input id="${i}" type="file" accept="image/*"></label><p class="sub" id="ph">${v.photo?"":""}</p>${v.photo?`<img class="img" alt="領収書の写真" data-ph="${esc(v.photo)}">`:""}`;
  return `<label for="${i}">${l}<input id="${i}" type="${t=="yen"?"text":t}" ${t=="yen"?'inputmode="numeric"':""} value="${val}"></label>`}).join("")
 +`<p class="red" id="er" role="alert"></p><div class="btns"><button type="button" class="line" data-a="close">やめる</button><button type="submit" class="main" id="sv">保存する</button></div>${o&&k!="deal"&&(owner||k=="task"||(k=="receipt"&&!o.settled))?`<button type="button" class="red" data-a="del">これを消す</button>`:""}`;
 photos();if(!$("dlg").open)$("dlg").showModal()}
const read=()=>{const o={...st.form.v};F[st.form.k][1].forEach(([n,,t])=>{if(t!="photo")o[n]=$("f-"+n).value.trim()});return o};
$("frm").addEventListener("submit",async e=>{e.preventDefault();
 const {k,id}=st.form,o=strip(read());
 for(const [n,l,t,x] of F[k][1]){if(t=="yen"){const q=toNum(o[n]);if(q===null){$("er").textContent=l+"は数字で入れてください";return $("f-"+n).focus()}o[n]=q}else if(x===1&&!o[n]){$("er").textContent=l+"を入れてください";return $("f-"+n).focus()}}
 if(k=="receipt")delete o.check;if(k=="task"&&!o.site)o.site=st.site;if(k=="money"){o.billed=!!o.billed;o.paid=!!o.paid}
 $("sv").disabled=true;const ok=await save(F[k][2]+"/"+(id||uid()),o);if($("sv"))$("sv").disabled=false;if(ok){st.form=null;$("dlg").close();toast("保存しました")}});
const shrink=async f=>{const bm=await createImageBitmap(f),r=Math.min(1,1400/Math.max(bm.width,bm.height)),c=document.createElement("canvas");c.width=Math.round(bm.width*r);c.height=Math.round(bm.height*r);c.getContext("2d").drawImage(bm,0,0,c.width,c.height);bm.close?.();return new Promise((y,n)=>c.toBlob(b=>b?y(b):n(new Error("blob")),"image/jpeg",.75))};
const call=async(op,a)=>{const c=new AbortController,t=setTimeout(()=>c.abort(),45000);try{const r=await fetch("https://script.google.com/macros/s/"+BOOT.u+"/exec",{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({k:BOOT.k,op,a}),signal:c.signal}),o=await r.json();if(!o.ok)throw new Error(o.e);return o.r}finally{clearTimeout(t)}};
const upload=async f=>{const b=await shrink(f),u=await new Promise((y,n)=>{const q=new FileReader;q.onload=()=>y(q.result);q.onerror=n;q.readAsDataURL(b)});return call("upload",{data:u.slice(u.indexOf(",")+1)})};
const scan=async f=>{try{return await YOMI.read(f)}catch{return{yen:null,sure:false,date:null,shop:""}}};
$("frm").addEventListener("change",async e=>{if(e.target.id!="f-photo"||!e.target.files[0])return;const my=st.form,ph=$("ph"),say=m=>{if(st.form===my)ph.textContent=m};
 const f=e.target.files[0];$("sv").disabled=true;say("金額を読んでいます…");
 const g=await scan(f);if(st.form!==my)return;if(g.yen!=null)$("f-yen").value=g.yen;if(g.date)$("f-date").value=g.date;if(g.shop)$("f-shop").value=g.shop;
 const t=g.yen==null?"金額が読めませんでした。手で入れてください。":g.sure?"読みました。計算も合っています。":"読みました。金額が合っているか、確かめてください。";let ph2="";
 if(!navigator.onLine)ph2="電波がないので、写真は付いていません。あとで足せます。";else{say(t+" 写真を保存しています…");try{my.v.photo=await upload(f)}catch{ph2="写真は保存できませんでした。"}}
 say(t+ph2);if($("sv"))$("sv").disabled=false});
document.addEventListener("change",async e=>{if(e.target.id!="many")return;const fs=[...e.target.files];e.target.value="";if(!fs.length||st.run)return;
 const say=m=>{st.ms=m;if($("ms"))$("ms").textContent=m};
 st.run=true;let n=0,sum=0,bad=0,ng=0;
 for(const f of fs){say(`${++n}／${fs.length}枚目を読み取っています（1枚に数秒から十数秒）…`);const g=await scan(f);let p="";if(navigator.onLine)try{p=await upload(f)}catch{}
  if(!p&&g.yen==null){bad++;continue}
  const yen=g.yen??0,same=g.yen!=null&&D.receipts.some(r=>r.yen==yen&&r.date==g.date&&(r.shop||"")==(g.shop||""));
  const check=g.yen==null?"金額が読めませんでした。押して入れてください":same?"同じ領収書が、もう入っているかもしれません":!g.sure?"計算で確かめられませんでした。金額を見てください":!g.date?"日付が読めませんでした。押して確かめてください":!p?"写真が付いていません。電波のある所で足してください":"";if(check)ng++;sum+=yen;
  await save("receipts/"+uid(),{...(p?{photo:p}:{}),shop:g.shop||"",date:g.date||today(),yen,who:me.name,site:"",settled:false,...(check?{check}:{})})}
 st.run=false;say(`${fs.length-bad}枚で、${yen_(sum)}を足しました。${ng?`${ng}枚は確かめてください。`:""}${bad?`${bad}枚は保存できませんでした。`:""}`)});
const yen_=yen;
$("dlg").addEventListener("close",()=>{st.form=null});
document.addEventListener("click",async e=>{const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a,id=b.dataset.id,top=()=>{document.activeElement?.blur();draw();scrollTo(0,0)};
 if(a=="link"){$("lk").textContent=id;try{await navigator.clipboard.writeText(id);toast("リンクをコピーしました")}catch{toast("下に出たリンクを長押しでコピーしてください")}}
 else if(a=="add"){const n=$("np").value.trim();if(!n)return toast("名前を入れてください");b.disabled=true;try{await call("addPerson",{name:n})}catch{toast("足せませんでした")}settings()}
 else if(a=="ok"||a=="stop"){b.disabled=true;try{await call("setPerson",{id,active:a=="ok"})}catch{toast("変えられませんでした")}settings()}
 else if(a=="tab"){st.tab=id;st.site=null;top()}
 else if(a=="open"){st.site=id;top()}else if(a=="back"){st.site=null;top()}
 else if(a=="who"){st.who=id;draw()}
 else if(a=="new")open_(id);else if(a=="edit")open_(b.dataset.k,id);else if(a=="close")$("dlg").close();
 else if(a=="del"){if(!b.dataset.ok){b.dataset.ok=1;b.textContent="本当に消す（もう一度押す）";return}const f=st.form;if(await del(F[f.k][2]+"/"+f.id)){if(f.k=="site")st.site=null;$("dlg").close();draw();toast("消しました")}}
 else{const c={done:"tasks",paid:"money",settle:"receipts"}[a],o=D[c]?.find(x=>x.id==id);if(!o)return;b.disabled=true;const n=strip(o);if(a=="done"){n.done=!o.done;n.doneAt=n.done?today():""}if(a=="paid")n.paid=!o.paid;if(a=="settle")n.settled=!o.settled;await save(c+"/"+id,n);b.disabled=false}});

/* ---- 端末の控えと送信待ち。電波がなくても見られて、入れた物はつながった時に送る ---- */
const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||"null");v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v));return true}catch{return v===undefined?null:false}};
const keep=()=>{const a=ls("gaze:d",{D,me}),b=ls("gaze:q",Q);return a&&b};
let Q=[],busy=false,tmr;const local=(c,id,d)=>{D[c]=D[c].filter(x=>x.id!=id);if(d)D[c].push({...d,id})};
async function put(c,id,d){local(c,id,d);Q=Q.filter(q=>!(q.c==c&&q.id==id));Q.push({c,id,d,k:uid()});
 if(c=="sites"&&!d)for(const k of["tasks","money","deals"])D[k]=D[k].filter(x=>(k=="deals"?x.id:x.site)!=id);
 if(!keep())toast("端末の空きが足りず、控えを残せません。電波のある所で使ってください");draw();flush();return true}
async function flush(){if(busy||!Q.length||!navigator.onLine)return;busy=true;draw();clearTimeout(tmr);
 while(Q.length){const q=Q[0];try{const{at,id,...d}=q.d||{};await call(q.d?"put":"del",{c:q.c,id:q.id,d});Q=Q.filter(x=>x.k!=q.k);keep()}
  catch(e){const m=String(e?.message||e);if(/NO_USER/.test(m)){busy=false;return shut()}if(/DENIED|BAD_/.test(m)){Q=Q.filter(x=>x.k!=q.k);keep();toast("権限がないため、保存できなかった物があります");continue}tmr=setTimeout(flush,15000);break}}
 busy=false;draw()}
async function pull(){if(!navigator.onLine)return;if(Q.length||busy){await flush();if(Q.length||busy)return}
 try{const o=await call("load");if(Q.length||busy)return;me=o.me;owner=me.owner;D={sites:[],tasks:[],receipts:[],money:[],deals:[],...o.D};ready=true;keep();draw()}
 catch(e){if(/NO_USER/.test(String(e?.message)))return shut();if(!ready)$("stt").textContent="読み込めませんでした。電波を確かめて、開き直してください"}}
const PU={};async function photos(){for(const im of document.querySelectorAll("img[data-ph]")){const p=im.dataset.ph;delete im.dataset.ph;try{im.src=PU[p]??=await call("photo",{id:p})}catch{im.alt="写真を出せませんでした"}}}
async function settings(){const f=$("frm");st.form=null;f.innerHTML='<h2>設定</h2><p class="sub">読み込んでいます…</p>';if(!$("dlg").open)$("dlg").showModal();let m=[];if(owner)try{m=await call("people")}catch{}
 f.innerHTML=`<h2>設定</h2><p class="sub">${esc(me.name)}（${owner?"持ち主":"社員"}）</p>${owner?`<h2 style="font-size:17px">使う人</h2><p class="sub">「リンク」は本人だけに渡してください。リンクを持っている人は誰でも入れます。</p>${m.map(p=>`<div class="row"><span class="g"><b>${esc(p.name)}</b><span class="sub">${p.owner?"持ち主":p.active?"使える":"停止中"}</span></span>${p.active?`<button type="button" class="line" data-a="link" data-id="${esc(location.origin+location.pathname+"#"+BOOT.u+"."+p.key)}">リンク</button>`:""}${p.owner?"":`<button type="button" class="line" data-a="${p.active?"stop":"ok"}" data-id="${esc(p.id)}">${p.active?"止める":"使えるようにする"}</button>`}</div>`).join("")}<label for="np">社員を足す<input id="np" type="text" placeholder="名前"></label><button type="button" class="main" data-a="add">この名前で足す</button><p class="sub" id="lk" style="overflow-wrap:anywhere;user-select:all"></p>`:""}
 <button type="button" class="line" data-a="close">閉じる</button>`}
const wipe=()=>{for(const k of["gaze:d","gaze:q","gaze:k"])ls(k,null)};
const shut=()=>{wipe();me=null;document.body.className="";$("nav").innerHTML="";$("ttl").textContent="我是 現場帳";$("stt").textContent="";$("v").innerHTML='<form id="lg"><label for="ln">自分専用のリンクを貼ってください<input id="ln" type="text" autocomplete="off" autocapitalize="off"></label><p class="red" id="le" role="alert"></p><button class="main">入る</button></form><p class="sub">リンクは代表からもらえます。最初の一回だけです。</p>'+ZE;$("lg").addEventListener("submit",e=>{e.preventDefault();const b=parse($("ln").value);if(!b)return $("le").textContent="リンクが違うようです。全部コピーできているか確かめてください";BOOT=b;ls("gaze:k",b);go()})};
$("gear").addEventListener("click",settings);document.addEventListener("visibilitychange",()=>{if(!document.hidden&&me)pull()});setInterval(()=>{if(me&&!document.hidden&&!$("dlg").open)pull()},90000);
addEventListener("online",()=>{draw();pull()});addEventListener("offline",()=>draw());
const parse=s=>{const m=String(s||"").match(/([\w-]{30,120})\.([0-9a-f]{64})(?![0-9a-f])/);return m?{u:m[1],k:m[2]}:null};
const go=()=>{const c=ls("gaze:d");Q=ls("gaze:q")||[];if(c?.me){me=c.me;owner=me.owner;D={...D,...c.D};ready=true;draw()}else{$("v").innerHTML='<p class="empty">読み込んでいます…</p>';$("stt").textContent=navigator.onLine?"Googleから読み込んでいます…":"最初の一回は、電波のある所で開いてください"}pull()};
{const a=parse(location.hash),b=ls("gaze:k");if(a&&b&&a.k!=b.k)wipe();BOOT=a||b;if(a)ls("gaze:k",a)}
if(BOOT)go();else shut();
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
