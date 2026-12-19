(function(){
const CLOUD_URL=''; // Apps Script web app URL (filled in after setup)
const LKEY='sgDiary.v2',OLD='sgGallery.v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let P,IT,EV,DY,G={};
let S={v:2,ts:0,rm:[],add:[],cap:{},days:null};
let hist=[],view='book',list=[],cur=0,showHid=false,MAP=null,sorts=[];
const cfg=()=>{try{return JSON.parse(localStorage.getItem('sgDiary.cfg')||'{}')}catch(e){return{}}};
const url=()=>CLOUD_URL||cfg().url||'';

/* ---------- state ---------- */
function loadLocal(){
  try{const s=localStorage.getItem(LKEY);if(s){S=Object.assign(S,JSON.parse(s));return;}
    const o=localStorage.getItem(OLD);if(o){const v=JSON.parse(o);S.rm=v.rm||[];S.add=v.add||[];S.ts=Date.now();S.mig=1;saveLocal();}}catch(e){}
}
function saveLocal(){try{localStorage.setItem(LKEY,JSON.stringify(S))}catch(e){}}
let cloudT=null,cloudState='';
function touch(){S.ts=Date.now();S.album=ALBUM;saveLocal();setSv('저장 중…');clearTimeout(cloudT);cloudT=setTimeout(pushCloud,1500);}
function snap(){hist.push(JSON.stringify(S));if(hist.length>80)hist.shift();}
function undo(){if(!hist.length){toast('되돌릴 게 없어요');return;}S=JSON.parse(hist.pop());touch();if(!$('#lb').classList.contains('on'))render(true);undoHook();toast('되돌렸어요');}
function hidden(i){const a=IT[i].a!==0;return a?!S.add.includes(i):S.rm.includes(i);}
function setHidden(i,h){S.rm=S.rm.filter(x=>x!==i);S.add=S.add.filter(x=>x!==i);if(IT[i].a===0){if(h)S.rm.push(i);}else if(!h)S.add.push(i);}
function vis(i){return showHid||!hidden(i);}
function defaultDays(){
  const by={};IT.forEach((it,i)=>{(by[it.e]=by[it.e]||[]).push(i)});
  return DY.map(([d,dn,dl])=>({d,title:dn+' · '+dl,secs:EV.map((e,k)=>[e,k]).filter(([e,k])=>e[0]===d&&by[k]).map(([e,k])=>({id:'e'+k,t:e[1],n:e[2],note:'',ids:by[k]}))}));
}
function days(){return S.days||defaultDays();}
function own(){if(!S.days)S.days=defaultDays();return S.days;}

/* ---------- cloud ---------- */
function setSv(t){cloudState=t;const c=url();$('#sv').textContent=(c?'☁︎ ':'📱 ')+t+(c?'':' · 이 기기에만');}
async function pullCloud(){
  const u=url();if(!u){setSv('저장됨');return;}
  try{const r=await fetch(u+'?t='+Date.now());const j=await r.json();const c=j.data;
    if(c&&c.ts){
      if(S.mig&&!S.synced){c.rm=[...new Set([...(c.rm||[]),...S.rm])];c.add=[...new Set([...(c.add||[]),...S.add])];S=Object.assign(S,c,{ts:Date.now(),synced:1});delete S.mig;saveLocal();render(true);pushCloud();return;}
      if(c.ts>S.ts){S=Object.assign({v:2,rm:[],add:[],cap:{},days:null},c);if(await migrate())S.ts=Date.now();saveLocal();render(true);}
      else if(S.ts>c.ts)pushCloud();
      setSv('저장됨');
    }else if(S.ts){pushCloud();}else setSv('저장됨');
  }catch(e){setSv('연결 안 됨');}
}
async function pushCloud(){
  const u=url(),k=cfg().key;if(!u){setSv('저장됨');return;}
  if(!k){setSv('비밀번호 필요');return;}
  try{const r=await fetch(u,{method:'POST',body:JSON.stringify({key:k,data:Object.assign({},S,{mig:undefined})})});const j=await r.json();
    if(j.error){setSv(j.error==='key'?'비밀번호가 틀려요':'저장 실패');return;}S.synced=1;saveLocal();setSv('저장됨');}
  catch(e){setSv('저장 실패 · 다시 시도할게요');clearTimeout(cloudT);cloudT=setTimeout(pushCloud,8000);}
}

const ALBUM='0b2D';
async function migrate(){
  if(S.album===ALBUM)return false;
  const used=S.rm.length||S.add.length||Object.keys(S.cap||{}).length||S.days;
  if(!used){S.album=ALBUM;return false;}
  const r=await (await fetch('gallery/remap.json')).json(),mp=r.map,oa=r.oa;
  const oh=i=>oa[i]!==0?!S.add.includes(i):S.rm.includes(i);
  const rm=[],add=[];
  for(const k in mp){const n=mp[k],h=oh(+k);if(IT[n].a===0){if(h)rm.push(n)}else if(!h)add.push(n);}
  const cap={};for(const k in S.cap||{})if(mp[k]!==undefined)cap[mp[k]]=S.cap[k];
  if(S.days){const seen=new Set();S.days.forEach(d=>d.secs.forEach(s=>{s.ids=s.ids.map(i=>mp[i]).filter(i=>i!==undefined&&!seen.has(i)&&seen.add(i))}));
    IT.forEach((it,i)=>{if(seen.has(i))return;const d=S.days.find(x=>x.d===EV[it.e][0])||S.days[S.days.length-1];
      const s=d.secs.find(x=>x.id==='e'+it.e)||d.secs[d.secs.length-1];
      const at=s.ids.findIndex(j=>IT[j].t>it.t);if(at<0)s.ids.push(i);else s.ids.splice(at,0,i);});}
  S.rm=rm;S.add=add;S.cap=cap;S.album=ALBUM;return true;
}
/* ---------- helpers ---------- */
const T=i=>'gallery/t/'+i+'.jpg';
const M=i=>IT[i].v===undefined?'gallery/m/'+i+'.jpg':T(i);
const hm=it=>it.t.slice(5,10);
const md=d=>(+d.slice(0,2))+'/'+(+d.slice(2,4));
const dur=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
function tile(i,ed){/* ed: show pick controls */
  const it=IT[i],h=hidden(i),c=S.cap[i];
  let x=`<div class="tile${h?' hid':''}${c&&!ed?' cap':''}" data-i="${i}"><img loading="lazy" src="${T(i)}" alt="">`;
  if(it.v!==undefined)x+=`<span class="vid">▶ ${dur(it.v)}</span>`;
  if(ed){x+=`<button class="qx" title="가리기/보이기">${h?'↺':'✕'}</button>`;const g=it.g!==undefined?G[it.g]:null;if(g&&g.length>1&&!showHid)x+=`<button class="alt" data-g="${it.g}">비슷한 ${g.length}장</button>`;if(c)x+=`<span class="badge">✎</span>`;}
  if(c&&!ed)x+=`<figcaption>${esc(c)}</figcaption>`;
  return x+'</div>';
}
function counts(){let p=0,v=0;IT.forEach((it,i)=>{if(!hidden(i)){it.v===undefined?p++:v++}});$('#lead').textContent=`2026년 12월 2일 ~ 6일 · 사진 ${p.toLocaleString()}장 · 동영상 ${v}개`;$('#barTxt').textContent=`보이는 ${(p+v).toLocaleString()}개 · 가린 ${(IT.length-p-v).toLocaleString()}개`;}

/* ---------- render ---------- */
function render(keep){
  const y=scrollY,bk=$('.book'),bx=bk?bk.scrollLeft:0;
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===view));
  const pk=view==='edit'||view==='pick';$('#bar').classList.toggle('on',pk);
  document.body.classList.toggle('editing',view==='edit');
  sorts.forEach(s=>s.destroy());sorts=[];
  counts();
  const v=$('#view');
  if(view==='book')renderBook(v);
  else if(view==='day'||view==='edit'||view==='pick')renderDays(v,view==='edit',view==='pick');
  else if(view==='place')renderPlace(v);
  else renderMap(v);
  if(keep){scrollTo(0,y);const b2=$('.book');if(b2)b2.scrollLeft=bx;}
}
function renderDays(v,ed,pk){
  const D=days();let h='';const tm=ed||pk;
  if(pk)h+=`<div class="pickhelp"><b>사진을 누르면 크게</b> 보여요. 크게 본 상태에서 <b>Delete</b>(맥은 delete)를 누르면 가려지고 다음 사진으로 넘어가요. <b>Ctrl+Z</b>(⌘+Z)로 되돌려요. 목록에서 바로 가리려면 사진 왼쪽 위 <b>✕</b>. <b>"비슷한 N장"</b>을 누르면 다른 컷으로 바꿀 수 있어요. 가린 사진은 위 <b>가린 사진도 보기</b>를 켜면 다시 보여요. 고른 내용은 자동 저장돼요.</div>`;
  if(ed)h+=`<div class="edithelp"><b>노란 글씨는 눌러서 고칠 수 있어요</b> (날짜 제목·시간·장면 제목·이야기). 사진을 <b>꾹 눌러 끌면</b> 순서를 바꾸거나 다른 장면으로 옮겨요. 사진을 누르면 크게 보이고 <b>한마디</b>를 쓸 수 있어요. <b>Delete</b>로 가리고 <b>Ctrl+Z</b>(⌘+Z)로 되돌려요. ↑↓는 장면 순서, ＋는 새 장면, 🗑는 장면 지우기(사진은 위 장면으로 옮겨져요).</div>`;
  h+='<div class="chips">'+D.map((d,k)=>`<a href="#d${d.d}">${esc(d.title.split('·')[0])}</a>`).join('')+'</div>';
  list=[];
  D.forEach((d,di)=>{
    const n=d.secs.reduce((a,s)=>a+s.ids.filter(i=>!hidden(i)).length,0);
    h+=`<section class="sec"><h2 id="d${d.d}"><span ${ed?`contenteditable data-k="day:${di}"`:''}>${esc(d.title)}</span><small>${n}장</small></h2>`;
    d.secs.forEach((s,si)=>{
      const ids=s.ids.filter(vis);if(!ed&&!ids.length&&!s.note)return;
      list.push(...ids);
      const c=s.ids.filter(i=>!hidden(i)).length;
      h+=`<h3 class="ev"><span class="tm t" ${ed?`contenteditable data-k="t:${di}:${si}"`:''}>${esc(s.t)}</span><span class="n" ${ed?`contenteditable data-k="n:${di}:${si}"`:''}>${esc(s.n)}</span><small>${c}</small>${ed?`<span class="ctl"><button data-a="up" data-s="${di}:${si}" title="위로">↑</button><button data-a="dn" data-s="${di}:${si}" title="아래로">↓</button><button data-a="add" data-s="${di}:${si}" title="아래에 새 장면">＋</button><button data-a="del" data-s="${di}:${si}" title="장면 지우기">🗑</button></span>`:''}</h3>`;
      if(ed||s.note)h+=`<p class="note" ${ed?`contenteditable data-k="note:${di}:${si}" data-ph="이 장면 이야기를 써 보세요 (없으면 비워 두기)"`:''}>${esc(s.note)}</p>`;
      h+=`<div class="grid${ed?' sortable':''}${ed&&!ids.length?' empty':''}" data-s="${di}:${si}">${ids.map(i=>tile(i,tm)).join('')}</div>`;
    });
    h+='</section>';
  });
  v.innerHTML=h;
  if(ed&&window.Sortable)document.querySelectorAll('.grid.sortable').forEach(g=>sorts.push(new Sortable(g,{group:'p',animation:150,forceFallback:true,fallbackTolerance:4,scroll:true,bubbleScroll:true,delay:220,delayOnTouchOnly:true,filter:'.qx,.alt',preventOnFilter:false,ghostClass:'sortable-ghost',onStart:snap,onEnd:onDrop})));
}
function onDrop(e){
  const D=own();
  for(const g of new Set([e.from,e.to])){
    const [di,si]=g.dataset.s.split(':').map(Number),s=D[di].secs[si];
    const domIds=[...g.querySelectorAll('.tile')].map(t=>+t.dataset.i);
    const rest=s.ids.filter(i=>!vis(i));
    s.ids=domIds.concat(rest);
  }
  // remove moved ids from source if from!==to handled above; dedupe across all
  const seen=new Set();D.forEach(d=>d.secs.forEach(s=>{s.ids=s.ids.filter(i=>!seen.has(i)&&seen.add(i))}));
  touch();render(true);
}
function secAction(a,di,si){
  snap();const D=own(),secs=D[di].secs,s=secs[si];
  if(a==='up'&&si>0){[secs[si-1],secs[si]]=[secs[si],secs[si-1]];}
  else if(a==='dn'&&si<secs.length-1){[secs[si+1],secs[si]]=[secs[si],secs[si+1]];}
  else if(a==='add'){secs.splice(si+1,0,{id:'n'+Date.now(),t:s.t,n:'새 장면',note:'',ids:[]});}
  else if(a==='del'){const to=secs[si-1]||secs[si+1];if(to){if(si>0)to.ids=to.ids.concat(s.ids);else to.ids=s.ids.concat(to.ids);secs.splice(si,1);}else{toast('하루에 장면이 하나는 있어야 해요');hist.pop();return;}}
  else{hist.pop();return;}
  touch();render(true);
}
function renderPlace(v){
  const by={};IT.forEach((it,i)=>{if(vis(i))(by[it.p]=by[it.p]||[]).push(i)});
  const order=Object.keys(by).map(Number).sort((a,b)=>IT[by[a][0]].t<IT[by[b][0]].t?-1:1);
  let h='<div class="places">'+order.map(p=>`<button class="pc" data-p="${p}"><img loading="lazy" src="${T(cover(by[p]))}" alt=""><div>${P[p][1]}<small>${by[p].length}장 · ${[...new Set(by[p].map(i=>EV[IT[i].e][0]))].map(md).join(', ')}</small></div></button>`).join('')+'</div>';
  list=[];
  for(const p of order){h+=`<section class="sec"><h2 id="p${p}">${P[p][1]}<small>${by[p].length}장</small></h2>`;
    let ld='',open=false;
    for(const i of by[p]){const d=EV[IT[i].e][0];if(d!==ld){if(open)h+='</div>';const dd=DY.find(x=>x[0]===d);h+=`<h3 class="ev"><span class="tm">${dd[1]}</span>${dd[2].split(' ').slice(0,2).join(' ')}<small>${by[p].filter(j=>EV[IT[j].e][0]===d).length}</small></h3><div class="grid">`;open=true;ld=d;}h+=tile(i,false);list.push(i);}
    if(open)h+='</div>';h+='</section>';}
  v.innerHTML=h;
}
function cover(ids){for(const i of ids)if(IT[i].v===undefined&&IT[i].r<1.1&&IT[i].r>0.6)return i;return ids[0];}
function renderMap(v){
  v.innerHTML='<p class="lead">사진 모음을 누르면 그 장소 사진이 열려요.</p><div id="map"></div><div id="mapList"></div>';
  const by={};IT.forEach((it,i)=>{if(vis(i))(by[it.p]=by[it.p]||[]).push(i)});
  if(MAP)MAP.remove();MAP=L.map('map').setView([1.33,103.85],11);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(MAP);
  const pts=[];
  for(const p in by){const all=by[p],ls=all.map(i=>IT[i].l).filter(l=>l&&l[0]<5);if(!ls.length)continue;
    const m=k=>{const a=ls.map(l=>l[k]).sort((x,y)=>x-y);return a[a.length>>1]},ll=[m(0),m(1)];pts.push(ll);
    const ic=L.divIcon({className:'',html:`<div class="pin" style="background-image:url(${T(cover(all))})"><b>${all.length}</b><i></i></div>`,iconSize:[54,54],iconAnchor:[27,66]});
    L.marker(ll,{icon:ic,title:P[p][1]}).addTo(MAP).on('click',()=>{const ml=$('#mapList');ml.innerHTML=`<section class="sec"><h2>${P[p][1]}<small>${all.length}장</small></h2><div class="grid">${all.map(i=>tile(i,false)).join('')}</div></section>`;list=all;ml.scrollIntoView({behavior:'smooth'});});}
  if(pts.length)MAP.fitBounds(pts,{padding:[40,40]});
}
/* book: one scene per page, long scenes split into pages of 6 */
const PER=6;
function renderBook(v){
  const pages=[{cover:1}];list=[];
  days().forEach(d=>{let first=true;d.secs.forEach(s=>{const ids=s.ids.filter(vis);if(!ids.length&&!s.note)return;
    const capd=ids.filter(i=>S.cap[i]);const rest=ids.filter(i=>!S.cap[i]);const ord=capd.concat(rest);
    const n=Math.max(1,Math.ceil(ord.length/PER));
    for(let k=0;k<n;k++)pages.push({d,s,ids:ord.slice(k*PER,k*PER+PER),k,n,first:first&&k===0});first=false;list.push(...ord);});});
  const opts=pages.map((p,k)=>p.cover?'':(p.k===0?`<option value="${k}">${esc(p.d.title.split('·')[0])} ${esc(p.s.t)} ${esc(p.s.n)}</option>`:'')).join('');
  let h=`<div class="bnav"><button id="bp" aria-label="이전 장">‹</button><select id="bsel"><option value="0">표지</option>${opts}</select><span id="bpg"></span><button id="bn" aria-label="다음 장">›</button></div><div class="book" id="book">`;
  pages.forEach((p,k)=>{
    if(p.cover){h+=`<article class="page cover" data-k="0"><div><p>2026. 12. 2 – 12. 6</p><h2>싱가포르 가족여행<br>다이어리</h2><p>현호 · 경희 · 수인 · 혜인</p><p style="margin-top:40px;font-size:14px">옆으로 넘겨 보세요 →</p></div></article>`;return;}
    const big=p.ids.length===1||p.ids.length===3||p.ids.length===5;
    h+=`<article class="page" data-k="${k}"><div class="pd">${esc(p.d.title)}</div><h2>${esc(p.s.t)} ${esc(p.s.n)}${p.n>1?` <small style="font-size:14px;color:#8a7f66">${p.k+1}/${p.n}</small>`:''}</h2>${p.k===0&&p.s.note?`<p class="pn">${esc(p.s.note)}</p>`:''}<div class="ph">${p.ids.map((i,j)=>`<figure class="${big&&j===0?'big':''}${hidden(i)?' hid':''}" data-i="${i}"><img loading="lazy" src="${j===0&&big?M(i):T(i)}" alt="">${S.cap[i]?`<figcaption>${esc(S.cap[i])}</figcaption>`:''}</figure>`).join('')}</div><div class="more"><span>${k} / ${pages.length-1}</span></div></article>`;
  });
  v.innerHTML=h+'</div>';
  const bk=$('#book'),sel=$('#bsel');
  const go=k=>{const el=bk.children[Math.max(0,Math.min(k,bk.children.length-1))];bk.scrollTo({left:el.offsetLeft-bk.offsetLeft,behavior:'smooth'});};
  const curK=()=>Math.round(bk.scrollLeft/(bk.children[1]?bk.children[1].offsetLeft-bk.children[0].offsetLeft:1));
  $('#bp').onclick=()=>go(curK()-1);$('#bn').onclick=()=>go(curK()+1);
  sel.onchange=()=>go(+sel.value);
  bk.onscroll=()=>{const k=curK();$('#bpg').textContent=`${k} / ${pages.length-1}`;let s=0;for(const o of sel.options)if(+o.value<=k)s=o.value;sel.value=s;};
  bk.onscroll();
}
document.addEventListener('keydown',e=>{if(view!=='book'||$('#lb').classList.contains('on')||e.target.closest('input,textarea,select,[contenteditable]'))return;if(e.key==='ArrowRight')$('#bn').click();if(e.key==='ArrowLeft')$('#bp').click();});

/* ---------- events ---------- */
$('#tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;view=b.dataset.v;location.hash=view;render();scrollTo(0,0);};
$('#hidChk').onchange=e=>{showHid=e.target.checked;render(true);};
$('#view').addEventListener('click',e=>{
  const pc=e.target.closest('.pc');if(pc){document.getElementById('p'+pc.dataset.p).scrollIntoView({behavior:'smooth'});return;}
  const b=e.target.closest('.ctl button');if(b){const [di,si]=b.dataset.s.split(':').map(Number);secAction(b.dataset.a,di,si);return;}
  const alt=e.target.closest('.alt');if(alt){openGroup(+alt.dataset.g);return;}
  const qx=e.target.closest('.qx');if(qx){const i=+qx.closest('.tile').dataset.i;snap();setHidden(i,!hidden(i));touch();render(true);return;}
  if(e.target.closest('[contenteditable]'))return;
  const t=e.target.closest('.tile,figure');if(!t)return;const i=+t.dataset.i;
  if(view==='map')list=[...t.parentNode.querySelectorAll('.tile')].map(x=>+x.dataset.i);
  openLB(list.indexOf(i));
});
let edSnap=false;
$('#view').addEventListener('focusin',e=>{if(e.target.matches('[contenteditable]'))edSnap=false;});
$('#view').addEventListener('input',e=>{const el=e.target.closest('[contenteditable]');if(!el)return;
  if(!edSnap){snap();edSnap=true;}
  const D=own(),k=el.dataset.k.split(':'),val=el.innerText.replace(/\n+$/,'');
  if(k[0]==='day')D[+k[1]].title=val;else{const s=D[+k[1]].secs[+k[2]];s[{t:'t',n:'n',note:'note'}[k[0]]]=val;}
  touch();
});
$('#view').addEventListener('keydown',e=>{const el=e.target.closest('[contenteditable]');if(el&&e.key==='Enter'&&!el.classList.contains('note')){e.preventDefault();el.blur();}});
$('#view').addEventListener('paste',e=>{if(!e.target.closest('[contenteditable]'))return;e.preventDefault();document.execCommand('insertText',false,(e.clipboardData||window.clipboardData).getData('text/plain'));});
$('#undo').onclick=undo;

function openGroup(g){$('#gsGrid').innerHTML=G[g].map(i=>`<div class="tile${hidden(i)?'':' sel'}" data-i="${i}"><img loading="lazy" src="${T(i)}" alt=""></div>`).join('');$('#gs').classList.add('on');}
$('#gs').onclick=e=>{if(e.target.id==='gs'){$('#gs').classList.remove('on');return;}const t=e.target.closest('.tile');if(!t)return;const i=+t.dataset.i;snap();
  for(const j of G[IT[i].g]){setHidden(j,j!==i);}
  // keep chosen one in the scene where the group sits
  const D=own();let host=null;D.forEach(d=>d.secs.forEach(s=>{if(G[IT[i].g].some(j=>s.ids.includes(j)))host=host||s;}));
  if(host&&!host.ids.includes(i)){D.forEach(d=>d.secs.forEach(s=>{s.ids=s.ids.filter(x=>x!==i)}));host.ids.push(i);}
  touch();$('#gs').classList.remove('on');render(true);};

/* ---------- lightbox (iPhone Photos style) ---------- */
const ST=$('#strip'),FS=$('#fs');let lock=0,fsT=null,stT=null;
const canHide=()=>view==='edit'||view==='pick';
function openLB(k){if(k<0)return;cur=k;$('#lb').classList.add('on');$('#lb').classList.toggle('ed',view==='edit');$('#lb').classList.toggle('pk',canHide());
  ST.innerHTML=list.map((i,j)=>`<div class="sl" data-j="${j}"><img alt=""></div>`).join('');
  FS.innerHTML=list.map((i,j)=>`<img data-j="${j}" loading="lazy" src="${T(i)}" alt="">`).join('');
  document.body.style.overflow='hidden';
  requestAnimationFrame(()=>{lock++;ST.scrollLeft=cur*ST.clientWidth;setTimeout(()=>lock--,80);showLB(true);});}
function loadNear(){for(let j=cur-2;j<=cur+2;j++){const sl=ST.children[j];if(!sl)continue;const im=sl.firstChild,i=list[j];if(im.dataset.i==i)continue;im.dataset.i=i;im.src=T(i);const big=new Image();big.onload=()=>{if(im.dataset.i==i)im.src=big.src};big.src=M(i);}}
function markSlides(){for(let j=cur-2;j<=cur+2;j++){const sl=ST.children[j];if(sl)sl.classList.toggle('isout',hidden(list[j]));const f=FS.children[j];if(f)f.classList.toggle('isout',hidden(list[j]));}}
function showLB(centerFs){const i=list[cur],it=IT[i];loadNear();markSlides();
  [...FS.querySelectorAll('.cur')].forEach(x=>x.classList.remove('cur'));const f=FS.children[cur];if(f){f.classList.add('cur');if(centerFs!==false){lock++;FS.scrollLeft=f.offsetLeft-FS.clientWidth/2+f.offsetWidth/2;setTimeout(()=>lock--,80);}}
  $('#lbDel').style.display=$('#lbUndo').style.display=canHide()?'':'none';$('#lbDel').textContent=hidden(i)?'다시 보이기':'가리기 (Delete)';
  $('#lbN').textContent=`${cur+1} / ${list.length}`;
  $('#lbSay').textContent=view==='edit'?'':(S.cap[i]||'');$('#lbTxt').value=S.cap[i]||'';
  $('#lbCap').textContent=`${md(it.t)} ${hm(it)} · ${EV[it.e][2]}`+(it.v!==undefined?` · 동영상 ${dur(it.v)} (재생은 나중에 넣을게요)`:'')+(canHide()?' · 위로 밀면 가려져요':'');}
function goTo(k,smooth){k=Math.max(0,Math.min(list.length-1,k));cur=k;ST.scrollTo({left:k*ST.clientWidth,behavior:smooth?'smooth':'auto'});showLB();}
ST.addEventListener('scroll',()=>{if(lock)return;clearTimeout(stT);stT=setTimeout(()=>{const k=Math.round(ST.scrollLeft/ST.clientWidth);if(k!==cur){cur=k;showLB();}},60);},{passive:true});
FS.addEventListener('scroll',()=>{if(lock)return;clearTimeout(fsT);fsT=setTimeout(()=>{const c=FS.scrollLeft+FS.clientWidth/2;let best=cur,bd=1e9;for(let j=Math.max(0,cur-200);j<Math.min(list.length,cur+200);j++){const f=FS.children[j],d=Math.abs(f.offsetLeft+f.offsetWidth/2-c);if(d<bd){bd=d;best=j}}
  if(best!==cur){cur=best;lock++;ST.scrollLeft=cur*ST.clientWidth;setTimeout(()=>lock--,80);showLB(false);}},90);},{passive:true});
FS.addEventListener('click',e=>{const f=e.target.closest('img');if(f)goTo(+f.dataset.j);});
let capSnap=false;
$('#lbTxt').addEventListener('focus',()=>{capSnap=false;});
$('#lbTxt').addEventListener('input',e=>{if(!capSnap){snap();capSnap=true;}const i=list[cur],v=e.target.value;if(v.trim())S.cap[i]=v;else delete S.cap[i];touch();});
function closeLB(){$('#lb').classList.remove('on');document.body.style.overflow='';ST.innerHTML='';FS.innerHTML='';render(true);}
$('#lbX').onclick=closeLB;
$('#lbP').onclick=()=>goTo(cur-1,true);
$('#lbNx').onclick=()=>goTo(cur+1,true);
function lbDel(){const i=list[cur];snap();setHidden(i,!hidden(i));touch();counts();markSlides();if(hidden(i)&&cur<list.length-1)goTo(cur+1,true);else showLB();}
$('#lbDel').onclick=lbDel;$('#lbUndo').onclick=undo;
document.addEventListener('keydown',e=>{
  const typing=e.target.closest&&e.target.closest('input,textarea,[contenteditable]');
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&(e.key==='z'||e.key==='Z')){if(typing)return;e.preventDefault();undo();return;}
  if(!$('#lb').classList.contains('on')||typing)return;
  if((e.key==='Delete'||e.key==='Backspace')&&canHide()){e.preventDefault();lbDel();return;}
  if(e.key==='ArrowLeft')$('#lbP').click();if(e.key==='ArrowRight')$('#lbNx').click();if(e.key==='Escape')closeLB();});
/* swipe up = hide (pick/edit), swipe down = close */
let t0=null;
ST.addEventListener('touchstart',e=>{const t=e.touches[0];t0={x:t.clientX,y:t.clientY,v:null};},{passive:true});
ST.addEventListener('touchmove',e=>{if(!t0)return;const t=e.touches[0],dx=t.clientX-t0.x,dy=t.clientY-t0.y;
  if(t0.v===null&&(Math.abs(dx)>10||Math.abs(dy)>10))t0.v=Math.abs(dy)>Math.abs(dx)*1.3;
  if(t0.v){e.preventDefault();const sl=ST.children[cur];if(sl)sl.firstChild.style.transform=`translateY(${dy}px)`;}},{passive:false});
ST.addEventListener('touchend',e=>{if(!t0)return;const v=t0.v,dy=e.changedTouches[0].clientY-t0.y;t0=null;const sl=ST.children[cur];if(!v||!sl)return;const im=sl.firstChild;
  if(dy<-90&&canHide()&&!hidden(list[cur])){im.style.transition='transform .2s,opacity .2s';im.style.transform='translateY(-100vh)';im.style.opacity='0';
    setTimeout(()=>{im.style.transition='';im.style.transform='';im.style.opacity='';lbDel();toast('가렸어요 · 위 ↶로 되돌려요');},200);}
  else if(dy>120){im.style.transform='';closeLB();}
  else{im.style.transition='transform .2s';im.style.transform='';setTimeout(()=>im.style.transition='',220);}});
function undoHook(){counts();if($('#lb').classList.contains('on')){markSlides();showLB();}}

/* ---------- settings ---------- */
$('#sv').onclick=()=>{const c=cfg();$('#cfgUrl').value=c.url||CLOUD_URL;$('#cfgKey').value=c.key||'';$('#cfgMsg').textContent='';$('#cfg').classList.add('on');};
$('#cfgX').onclick=()=>$('#cfg').classList.remove('on');
$('#cfgOk').onclick=()=>{const u=$('#cfgUrl').value.trim(),k=$('#cfgKey').value.trim();if(u&&!/^https:\/\/script\.google\.com\//.test(u)){$('#cfgMsg').textContent='주소는 https://script.google.com/ 으로 시작해야 해요';return;}
  try{localStorage.setItem('sgDiary.cfg',JSON.stringify({url:u,key:k}))}catch(e){}$('#cfg').classList.remove('on');pullCloud();};
$('#cfgCopy').onclick=async()=>{const t=JSON.stringify(S);try{await navigator.clipboard.writeText(t);$('#cfgMsg').textContent='복사했어요. 채팅에 붙여 넣어 주세요.';}catch(e){$('#cfgMsg').textContent='복사가 안 돼요.';}};
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',2000);}

/* ---------- boot ---------- */
loadLocal();
const hv=location.hash.slice(1);if(['book','day','place','map','pick','edit'].includes(hv))view=hv;
fetch('gallery/data.json').then(r=>r.json()).then(async d=>{P=d.places;IT=d.items;EV=d.events;DY=d.days;
  IT.forEach((it,i)=>{if(it.g!==undefined)(G[it.g]=G[it.g]||[]).push(i)});
  if(!S.ts&&!url()){try{const r=await fetch('gallery/diary.json?t='+Date.now());if(r.ok){const j=await r.json();if(j&&j.ts)S=Object.assign(S,j);}}catch(e){}}
  if(await migrate().catch(()=>false)){S.ts=Date.now();saveLocal();}
  render();setSv('저장됨');pullCloud();});
})();
