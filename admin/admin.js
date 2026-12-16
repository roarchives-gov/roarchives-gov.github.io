const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const AUTH=window.PLD_ADMIN_CONFIG||{};
const REPO=AUTH.repo||{};
const ACCOUNTS=Array.isArray(AUTH.accounts)?AUTH.accounts:[];
const WHO="pld_who",POS="pld_pos",TOKEN="pld_token";
let TOK=sessionStorage.getItem(TOKEN)||null;
let cfg={owner:REPO.owner||"",repo:REPO.name||"",branch:REPO.branch||"main"};
let lt=null;
const sha256=async t=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,"0")).join("");
const current=()=>sessionStorage.getItem(WHO);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const slg=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");

/* ---------------- login ---------------- */
function ui(){
 const signed=!!current()&&!!TOK;
 $("#aLogin").style.display=!current()?"":"none";
 $("#aToken").style.display=current()&&!TOK?"":"none";
 $("#aOpen").style.display=signed?"":"none";
 $("#aTools").style.display=signed?"":"none";
 if(cfg.owner&&cfg.repo)$("#aRepo").textContent=cfg.owner+"/"+cfg.repo+"@"+cfg.branch;
 $("#aSignedAs").textContent=signed?"Signed in as "+current()+" ("+(sessionStorage.getItem(POS)||"Administrator")+")":"";
}
function lock(){TOK=null;sessionStorage.removeItem(TOKEN);sessionStorage.removeItem(WHO);sessionStorage.removeItem(POS);clearTimeout(lt);$("#aPassword").value="";$("#aTokenInput").value="";ui()}
const bump=()=>{clearTimeout(lt);lt=setTimeout(lock,600000)};
$("#aSignIn").onclick=async()=>{
 const username=$("#aUsername").value.trim().toLowerCase(),password=$("#aPassword").value,msg=$("#aLoginMsg");
 msg.textContent="Checking credentials\u2026";
 try{
  const hash=await sha256(password);
  const account=ACCOUNTS.find(a=>String(a.username||"").toLowerCase()===username&&a.passwordHash===hash&&a.disabled!==true);
  if(!account)throw new Error("Wrong username or password.");
  sessionStorage.setItem(WHO,account.username);sessionStorage.setItem(POS,account.role||"Administrator");
  $("#aPassword").value="";msg.textContent="";ui();
 }catch(e){msg.textContent=e.message}
};
$("#aConnect").onclick=async()=>{
 const token=$("#aTokenInput").value.trim(),msg=$("#aTokenMsg");
 if(!cfg.owner||!cfg.repo){msg.textContent="Set the repository owner and name in admin/accounts.js first.";return}
 if(!token){msg.textContent="Enter your GitHub token.";return}
 msg.textContent="Checking token\u2026";
 try{
  const r=await fetch("https://api.github.com/repos/"+encodeURIComponent(cfg.owner)+"/"+encodeURIComponent(cfg.repo),{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json"}});
  if(r.status===401||r.status===403)throw new Error("That token is invalid or does not have repository access.");
  if(!r.ok)throw new Error("Could not access repository ("+r.status+"). Check admin/accounts.js.");
  const data=await r.json();
  if(data.permissions&&data.permissions.push===false)throw new Error("Token needs repository Contents read and write access.");
  TOK=token;sessionStorage.setItem(TOKEN,token);$("#aTokenInput").value="";msg.textContent="";bump();ui();
  if(!changes)loadDb();
 }catch(e){msg.textContent=e.message}
};
$("#aBack").onclick=()=>{sessionStorage.removeItem(WHO);sessionStorage.removeItem(POS);ui()};
$("#aLock").onclick=lock;
if(current()&&TOK){bump()}else if(!current()||!TOK){if(!current())sessionStorage.removeItem(TOKEN)}
ui();

/* ---------------- GitHub helpers ---------------- */
const gh=p=>`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${p}`;
const hdr=()=>({Authorization:"Bearer "+TOK,Accept:"application/vnd.github+json"});
const ref=()=>"?ref="+encodeURIComponent(cfg.branch);
const enc=s=>btoa(unescape(encodeURIComponent(s)));
const bufB64=b=>{let s="";const u=new Uint8Array(b);for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
async function fileSha(path){const g=await fetch(gh(path)+ref(),{headers:hdr(),cache:"no-store"});if(g.status==404)return null;if(!g.ok)throw new Error(path+": "+g.status);return(await g.json()).sha}
async function putB64(path,b64,msg){const s=await fileSha(path);const r=await fetch(gh(path),{method:"PUT",headers:hdr(),body:JSON.stringify({message:msg,content:b64,branch:cfg.branch,sha:s||undefined})});if(!r.ok)throw new Error(path+": "+r.status)}
const putText=(path,t,msg)=>putB64(path,enc(t),msg);
async function delFile(path,msg){const s=await fileSha(path);if(!s)return false;const r=await fetch(gh(path),{method:"DELETE",headers:hdr(),body:JSON.stringify({message:msg,sha:s,branch:cfg.branch})});if(!r.ok)throw new Error(path+": "+r.status);return true}
async function getB64(path){const r=await fetch(gh(path)+ref(),{headers:{...hdr(),Accept:"application/vnd.github.raw+json"},cache:"no-store"});return r.ok?bufB64(await r.arrayBuffer()):null}

/* ---------------- what each collection looks like ---------------- */
const IMGP="assets/images/";
const COLL={
 presidencies:{tab:"Administrations",one:"administration",
  intro:"Create each presidency here. Add a portrait and a photo gallery. Executive orders and cabinet officials link to it by the president\u2019s name.",
  f:[{k:"name",l:"President\u2019s name",req:1},{k:"party",l:"Party"},{k:"term",l:"Term",req:1,ph:"2026-2030",hint:"The first four digits are the start year."},{k:"congress",l:"Congress",ph:"1st"},{k:"bio",l:"About this administration (optional)",t:"textarea",wide:1}],
  title:r=>r.name,sub:r=>[r.term,r.party,r.congress&&r.congress+" Congress"].filter(Boolean).join(", "),
  img:r=>"presidents/"+slg(r.name+" "+String(r.term).slice(0,4)),imgLabel:"Portrait",gallery:1,
  sort:(a,b)=>String(b.term).localeCompare(String(a.term))},
 eo:{tab:"Executive orders",one:"executive order",docs:1,intro:"Orders signed by a president. Pick the president from the list so the order appears on their administration page.",
  f:[{k:"number",l:"Order number",req:1,ph:"EO 3"},{k:"title",l:"Title",req:1,wide:1},{k:"president",l:"President",t:"pres"},{k:"date",l:"Date signed",t:"date"},{k:"link",l:"Link to the document (optional)",wide:1,ph:"https://",hint:"Use this if the document is hosted somewhere else. You can also attach files below."}],
  title:r=>[r.number,r.title].filter(Boolean).join(": "),sub:r=>[r.president,r.date].filter(Boolean).join(", "),
  img:r=>"eo/"+slg(r.number),imgLabel:"Image",sort:(a,b)=>String(b.date).localeCompare(String(a.date))},
 cabinet:{tab:"Cabinet",one:"cabinet official",intro:"Secretaries and other cabinet officials. Pick the president they served under.",
  f:[{k:"title",l:"Position",req:1,ph:"Secretary of State"},{k:"name",l:"Name",req:1},{k:"president",l:"President",t:"pres"},{k:"term",l:"Term",ph:"2026-2028"}],
  title:r=>r.name,sub:r=>[r.title,r.president,r.term].filter(Boolean).join(", "),
  img:r=>"cabinet/"+slg(r.name),imgLabel:"Photo",sort:(a,b)=>String(a.title).localeCompare(String(b.title))},
 laws:{tab:"Public laws",one:"public law",docs:1,intro:"Acts passed by Congress and signed into law.",
  f:[{k:"pl",l:"P.L. number",req:1,ph:"1-7"},{k:"title",l:"Title",req:1,wide:1},{k:"bill",l:"Bill",ph:"H.R. 1"},{k:"date",l:"Date approved",t:"date"},{k:"stat",l:"Statutes",ph:"1 Stat. 1"},{k:"pages",l:"Pages",t:"number"},{k:"category",l:"Category (board column)",t:"cat"},{k:"depts",l:"Departments",t:"list",ph:"Department of State; Homeland Security",hint:"Separate with semicolons. Each one becomes a coloured label on the laws board."},{k:"link",l:"Link to the document (optional)",wide:1,ph:"https://",hint:"Use this if the document is hosted somewhere else. You can also attach files below."}],
  title:r=>"P.L. "+r.pl+": "+r.title,sub:r=>[r.bill,r.date].filter(Boolean).join(", "),
  img:r=>"laws/"+slg(r.pl),imgLabel:"Image",sort:(a,b)=>String(b.date).localeCompare(String(a.date))},
 categories:{tab:"Law categories",one:"category",noimg:1,order:1,intro:"These are the columns on the Public Laws board, from left to right. Use the arrows to change their order. Each law picks one category.",
  f:[{k:"name",l:"Category name",req:1,wide:1,ph:"Laws pertaining to Foreign Affairs"}],
  title:r=>r.name,sub:r=>DB.laws.filter(l=>l.category==r.name).length+" laws",img:r=>"categories/"+slg(r.name),imgLabel:"Image"},
 bills:{tab:"Bills",one:"bill",docs:1,intro:"Bills introduced in the House or the Senate.",
  f:[{k:"bill",l:"Bill number",req:1,ph:"H.R. 12"},{k:"title",l:"Title",req:1,wide:1},{k:"congress",l:"Congress",ph:"1st"},{k:"chamber",l:"Chamber",t:"select",o:["House","Senate"]},{k:"sponsor",l:"Sponsor"},{k:"status",l:"Status",ph:"In committee"},{k:"date",l:"Date introduced",t:"date"},{k:"link",l:"Link to the document (optional)",wide:1,ph:"https://",hint:"Use this if the document is hosted somewhere else. You can also attach files below."}],
  title:r=>r.bill+": "+r.title,sub:r=>[r.chamber,r.status,r.sponsor].filter(Boolean).join(", "),
  img:r=>"bills/"+slg(r.bill+" "+(r.congress||"")),imgLabel:"Image",sort:(a,b)=>String(b.date).localeCompare(String(a.date))},
 speakers:{tab:"Speakers",one:"Speaker of the House",intro:"Speakers of the House of Representatives.",
  f:[{k:"name",l:"Name",req:1},{k:"party",l:"Party"},{k:"state",l:"State"},{k:"congress",l:"Congress",ph:"1st"},{k:"term",l:"Term",ph:"2026-2028"}],
  title:r=>r.name,sub:r=>[r.party,r.state,r.congress&&r.congress+" Congress",r.term].filter(Boolean).join(", "),
  img:r=>"speakers/"+slg(r.name),imgLabel:"Photo",sort:(a,b)=>String(b.congress).localeCompare(String(a.congress),undefined,{numeric:true})},
 ppt:{tab:"Pro tempore",one:"President pro tempore",intro:"Presidents pro tempore of the Senate.",
  f:[{k:"name",l:"Name",req:1},{k:"party",l:"Party"},{k:"state",l:"State"},{k:"congress",l:"Congress",ph:"1st"},{k:"term",l:"Term",ph:"2026-2028"}],
  title:r=>r.name,sub:r=>[r.party,r.state,r.congress&&r.congress+" Congress",r.term].filter(Boolean).join(", "),
  img:r=>"ppt/"+slg(r.name),imgLabel:"Photo",sort:(a,b)=>String(b.congress).localeCompare(String(a.congress),undefined,{numeric:true})},
 leadership:{tab:"Leadership",one:"leadership role",intro:"Agency leadership shown on the Leadership page. Leave the name empty to show \u201cTo be announced\u201d.",
  f:[{k:"title",l:"Position",req:1,wide:1,ph:"Archivist of the United States"},{k:"name",l:"Name"}],
  title:r=>r.title,sub:r=>r.name||"To be announced",img:r=>"leadership/"+slg(r.title),imgLabel:"Photo"}
};
const KEY={categories:c=>c.name,laws:l=>l.pl,eo:e=>e.number,presidencies:p=>p.name+p.term,leadership:x=>x.title,bills:b=>b.bill+(b.congress||""),speakers:s=>s.name+s.term,ppt:s=>s.name+s.term,cabinet:c=>c.title+"|"+c.president+c.term};
const BASE={categories:[],laws:[],eo:[],presidencies:[],leadership:[],bills:[],speakers:[],ppt:[],cabinet:[]};

/* ---------------- state ---------------- */
let DB=null,cur="presidencies",ED=null,changes=0;
let imgs=[],dels=[],moves=[],pending=[],PREV={};
const imgPath=(c,r)=>IMGP+COLL[c].img(r)+".jpg";
const thumbSrc=p=>PREV[p]||"../"+p;
function bar(msg){
 const n=changes;$("#pbCount").textContent=n?n+(n==1?" unpublished change":" unpublished changes"):"No unpublished changes";
 $("#pubBar").classList.toggle("dirty",!!n);$("#aPub").disabled=!n||!DB;$("#aDiscard").disabled=!n;
 if(msg)$("#pbMsg").textContent=msg;else if(!n)$("#pbMsg").textContent="Everything you save here waits until you publish.";
}
const touch=msg=>{changes++;bar(msg);bump()};
addEventListener("beforeunload",e=>{if(changes){e.preventDefault();e.returnValue=""}});

async function loadDb(){
 let d=null,from="";
 if(TOK&&cfg.owner&&cfg.repo){try{const r=await fetch(gh("data/db.json")+ref(),{headers:{...hdr(),Accept:"application/vnd.github.raw+json"},cache:"no-store"});if(r.ok){d=await r.json();from="GitHub"}}catch(e){}}
 if(!d){try{const r=await fetch("../data/db.json",{cache:"no-store"});if(r.ok){d=await r.json();from="the published site"}}catch(e){}}
 if(d){DB={...BASE,...d};bar("Database loaded from "+from+".")}
 else{DB=null;bar("Could not load data/db.json, so publishing is switched off. Reload the page and try again.")}
 render();
}

/* ---------------- tabs ---------------- */
function render(){
 if(!DB){$("#tabs").innerHTML="";$("#panel").innerHTML='<div class="empty">The database did not load. Reload the page and try again.</div>';return}
 $("#tabs").innerHTML=Object.entries(COLL).map(([k,c])=>`<a href="#" data-t="${k}" class="${cur==k?"on":""}">${c.tab}<span class="cn">${DB[k].length}</span></a>`).join("")+`<a href="#" data-t="import" class="${cur=="import"?"on":""}">Import / export</a>`;
 if(cur=="import")return importPanel();
 ED?renderEd():renderList();
}
$("#tabs").onclick=e=>{const a=e.target.closest("a[data-t]");if(!a)return;e.preventDefault();if(ED&&!confirm("Leave without saving this form?"))return;cur=a.dataset.t;ED=null;render()};

/* ---------------- list ---------------- */
function renderList(){
 const c=COLL[cur];
 $("#panel").innerHTML=`<div class="mh"><div><h2>${c.tab}</h2><p class="note">${c.intro}</p></div><div class="mt"><input type="search" id="rs" placeholder="Search ${c.tab.toLowerCase()}\u2026" aria-label="Search"><button id="add" type="button">+ Add ${c.one}</button></div></div><div id="rl"></div>`;
 fillRows();
}
function badges(r){
 if(cur!="presidencies")return"";
 const n=(r.photos||[]).length,o=DB.eo.filter(e=>e.president==r.name).length,m=DB.cabinet.filter(x=>x.president==r.name).length;
 return `<span class="bd">${n} ${n==1?"photo":"photos"}</span><span class="bd">${o} ${o==1?"order":"orders"}</span><span class="bd">${m} cabinet</span>`;
}
function fillRows(){
 const c=COLL[cur],q=($("#rs")||{value:""}).value.toLowerCase();
 let rows=DB[cur].map((r,i)=>({r,i})).filter(x=>!q||JSON.stringify(x.r).toLowerCase().includes(q));
 if(c.sort)rows.sort((a,b)=>c.sort(a.r,b.r));
 $("#rl").innerHTML=rows.length?rows.map(({r,i})=>{const p=imgPath(cur,r);return `<div class="rw"><div class="th"><img src="${esc(thumbSrc(p))}" alt="" loading="lazy" onerror="this.remove()"></div><div class="rx"><b>${esc(c.title(r)||"(untitled)")}</b><small>${esc(c.sub(r))}</small>${badges(r)}</div><div class="rb">${c.order?`<button class="alt" type="button" data-up="${i}" aria-label="Move earlier">\u25b2</button><button class="alt" type="button" data-dn="${i}" aria-label="Move later">\u25bc</button>`:""}<button class="alt" type="button" data-e="${i}">Edit</button><button class="alt dng" type="button" data-d="${i}">Delete</button></div></div>`}).join(""):
  `<div class="empty">${q?"Nothing matches your search.":`No ${c.tab.toLowerCase()} yet.`}${q?"":` Press \u201cAdd ${c.one}\u201d to create the first one.`}</div>`;
}
$("#panel").addEventListener("input",e=>{if(e.target.id=="rs")fillRows()});

/* ---------------- editor ---------------- */
function openEd(i){
 const rec=i==null?{}:JSON.parse(JSON.stringify(DB[cur][i]));
 ED={i,rec,docs:(rec.files||[]).map(x=>({name:x.name,src:x.src})),photos:(rec.photos||[]).map(x=>({src:x.src,cap:x.cap||""})),img:null,rm:false,msg:""};
 renderEd();window.scrollTo({top:$("#tabs").offsetTop-10,behavior:"smooth"});
}
function readForm(){
 const c=COLL[cur];
 c.f.forEach(f=>{const el=$("#f_"+f.k);if(!el)return;let v=el.value.trim();if(v===""){delete ED.rec[f.k];return}ED.rec[f.k]=f.t=="list"?v.split(/[;|]/).map(s=>s.trim()).filter(Boolean):f.t=="number"&&!isNaN(Number(v))?Number(v):v});
 $$("[data-cap]").forEach(e=>{if(ED.photos[+e.dataset.cap])ED.photos[+e.dataset.cap].cap=e.value});
}
function renderEd(){
 const c=COLL[cur],r=ED.rec,isNew=ED.i==null;
 const fields=c.f.map(f=>{const v=Array.isArray(r[f.k])?r[f.k].join("; "):(r[f.k]??""),id="f_"+f.k;let inp;
  if(f.t=="textarea")inp=`<textarea id="${id}" rows="4">${esc(v)}</textarea>`;
  else if(f.t=="cat")inp=`<select id="${id}"><option value="">Uncategorized</option>${DB.categories.map(x=>`<option${x.name==v?" selected":""}>${esc(x.name)}</option>`).join("")}</select>`;
  else if(f.t=="select")inp=`<select id="${id}"><option value=""></option>${f.o.map(o=>`<option${o==v?" selected":""}>${o}</option>`).join("")}</select>`;
  else inp=`<input id="${id}" type="${f.t=="date"?"date":f.t=="number"?"number":"text"}" value="${esc(v)}" placeholder="${esc(f.ph||"")}"${f.t=="pres"?' list="dlPres" autocomplete="off"':""}>`;
  return `<div class="fl${f.wide?" wide":""}"><label for="${id}">${f.l}${f.req?" *":""}</label>${inp}${f.hint?`<small>${f.hint}</small>`:""}</div>`}).join("");
 const hasKey=c.f.filter(f=>f.req).every(f=>r[f.k]);
 const existing=!isNew&&hasKey&&!ED.rm&&!ED.img?thumbSrc(imgPath(cur,DB[cur][ED.i])):"";
 const prev=ED.img?ED.img.prev:existing;
 const gal=c.gallery?`<div class="gl"><h3>Photo gallery</h3><p class="note" style="margin:0">Photos appear on the administration page, and visitors can click them to view them larger. The order here is the order shown.</p><div class="gal2">${ED.photos.map((p,k)=>`<div class="gp"><img src="${esc(p._prev||thumbSrc(p.src))}" alt=""><input data-cap="${k}" value="${esc(p.cap||"")}" placeholder="Caption" aria-label="Caption for photo ${k+1}"><div class="gb"><button type="button" class="alt" data-mv="${k},-1" aria-label="Move earlier"${k==0?" disabled":""}>\u25c0</button><button type="button" class="alt" data-mv="${k},1" aria-label="Move later"${k==ED.photos.length-1?" disabled":""}>\u25b6</button><button type="button" class="alt dng" data-rm="${k}">Remove</button></div></div>`).join("")}</div><input type="file" id="galIn" accept="image/*" multiple><small>Add as many as you like. Photos are resized to 1600 px wide to keep the site fast.</small></div>`:"";
 const docsHtml=c.docs?`<div class="gl"><h3>Documents</h3><p class="note" style="margin:0">Attach the text of this record as PDFs or images. Visitors read them on the site. You can also paste a link above if the document is hosted elsewhere.</p><div class="dls">${ED.docs.map((d,k)=>`<div class="dr"><span>${esc(d.name)}</span><button type="button" class="alt dng" data-dr="${k}">Remove</button></div>`).join("")||'<p class="note">No documents attached yet.</p>'}</div><input type="file" id="docIn" accept=".pdf,image/*" multiple><small>Up to 10 MB each.</small></div>`:"";
 $("#panel").innerHTML=`<datalist id="dlPres">${DB.presidencies.map(p=>`<option value="${esc(p.name)}">`).join("")}</datalist><div class="ed"><div class="eh"><h2>${isNew?"New "+c.one:"Edit "+esc(c.title(DB[cur][ED.i])||c.one)}</h2><button class="alt" type="button" id="cancel">Back to list</button></div><div class="fg">${fields}</div><div class="ib"><div class="ibp">${prev?`<img src="${esc(prev)}" alt="" onerror="this.remove()">`:""}</div><div><label for="imgIn">${c.imgLabel} (optional)</label><input type="file" id="imgIn" accept="image/*"> <button class="alt" type="button" id="imgRm"${prev?"":" disabled"}>Remove</button><small>Saved automatically under the right name. You never need to rename files.</small></div></div>${gal}${docsHtml}<p class="emsg" id="emsg" role="alert">${esc(ED.msg)}</p><div class="ea"><button type="button" id="save">Save ${c.one}</button><button class="alt" type="button" id="cancel2">Cancel</button><span class="sp"></span>${isNew?"":`<button class="alt dng" type="button" id="del">Delete</button>`}</div></div>`;
 if(c.noimg){const b=$(".ib");if(b)b.remove()}
}
function shrink(f,max=1600){return new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(f);i.onload=()=>{const k=Math.min(1,max/Math.max(i.width,i.height)),cv=document.createElement("canvas");cv.width=Math.round(i.width*k);cv.height=Math.round(i.height*k);cv.getContext("2d").drawImage(i,0,0,cv.width,cv.height);URL.revokeObjectURL(u);const d=cv.toDataURL("image/jpeg",.85);ok({b:d.split(",")[1],prev:d})};i.onerror=()=>no(new Error("That file is not an image: "+f.name));i.src=u})}
const dropAsset=p=>{const k=imgs.findIndex(x=>x.path==p);if(k>=0){imgs.splice(k,1);delete PREV[p]}else if(!dels.includes(p))dels.push(p)};
const dropAll=p=>[".jpg",".png",".webp"].forEach(x=>dropAsset(p.replace(/\.jpg$/,x)));

function save(){
 const c=COLL[cur];readForm();
 for(const f of c.f)if(f.req&&!String(ED.rec[f.k]??"").trim()){ED.msg="Please fill in: "+f.l;renderEd();const el=$("#f_"+f.k);if(el)el.focus();return}
 const old=ED.i==null?null:DB[cur][ED.i],r={...ED.rec};
 if(DB[cur].some((x,j)=>j!=ED.i&&c.img(x)==c.img(r))){ED.msg="Another "+c.one+" already has this name or number. Change it to keep them separate.";renderEd();return}
 if(r.link&&!/^https?:\/\//i.test(r.link)){ED.msg="The document link must start with https://";renderEd();return}
 if(c.docs){const keepD=ED.docs.map(d=>{if(d._b)imgs.push({path:d.src,b:d._b});return{name:d.name,src:d.src}});(old&&old.files||[]).forEach(d=>{if(!keepD.some(k=>k.src==d.src))dropAsset(d.src)});keepD.length?r.files=keepD:delete r.files}
 if(c.gallery){
  const keep=ED.photos.map(p=>{if(p._b){imgs.push({path:p.src,b:p._b});PREV[p.src]=p._prev}return{src:p.src,cap:p.cap||""}});
  (old&&old.photos||[]).forEach(p=>{if(!keep.some(k=>k.src==p.src))dropAsset(p.src)});
  keep.length?r.photos=keep:delete r.photos;
 }
 const np=imgPath(cur,r),op=old?imgPath(cur,old):null;
 if(c.noimg){}else if(ED.img){imgs=imgs.filter(x=>x.path!=np);imgs.push({path:np,b:ED.img.b});PREV[np]=ED.img.prev;if(op&&op!=np)dropAll(op)}
 else if(ED.rm){dropAll(op||np)}
 else if(op&&op!=np){const k=imgs.findIndex(x=>x.path==op);if(k>=0){imgs[k].path=np;PREV[np]=PREV[op];delete PREV[op]}else moves.push({from:op,to:np})}
 if(cur=="categories"&&old&&old.name!=r.name)DB.laws.forEach(l=>{if(l.category==old.name)l.category=r.name});
 if(cur=="presidencies"&&old&&old.name!=r.name){DB.eo.forEach(e=>{if(e.president==old.name)e.president=r.name});DB.cabinet.forEach(x=>{if(x.president==old.name)x.president=r.name})}
 ED.i==null?DB[cur].push(r):DB[cur][ED.i]=r;
 const t=c.title(r);ED=null;touch("Saved \u201c"+t+"\u201d. Press Publish to make it live.");render();
}
function remove(i){
 const c=COLL[cur],r=DB[cur][i];let extra="";
 if(cur=="presidencies"){const o=DB.eo.filter(e=>e.president==r.name).length,m=DB.cabinet.filter(x=>x.president==r.name).length;if(o||m)extra=`\n\n${o} executive order(s) and ${m} cabinet official(s) name this president. They will stay in the archive but will no longer link to an administration page.`}
 if(!confirm(`Delete ${c.one} \u201c${c.title(r)}\u201d?${extra}\n\nIts image${(r.photos||[]).length?" and photos":""} will be removed when you publish.`))return;
 dropAll(imgPath(cur,r));(r.photos||[]).forEach(p=>dropAsset(p.src));(r.files||[]).forEach(f=>dropAsset(f.src));
 DB[cur].splice(i,1);ED=null;touch("Deleted \u201c"+c.title(r)+"\u201d. Press Publish to make it live.");render();
}
$("#panel").addEventListener("click",async e=>{
 const t=e.target.closest("button");if(!t)return;
 if(t.id=="add")return openEd(null);
 if(t.dataset.up!=null||t.dataset.dn!=null){const i=+(t.dataset.up??t.dataset.dn),k=t.dataset.up!=null?i-1:i+1,a=DB[cur];if(k>=0&&k<a.length){[a[i],a[k]]=[a[k],a[i]];touch("Order changed. Press Publish to make it live.");render()}return}
 if(t.dataset.e!=null)return openEd(+t.dataset.e);
 if(t.dataset.d!=null)return remove(+t.dataset.d);
 if(!ED)return;
 if(t.id=="cancel"||t.id=="cancel2"){ED=null;return render()}
 if(t.id=="save")return save();
 if(t.id=="del")return remove(ED.i);
 if(t.id=="imgRm"){readForm();ED.img=null;ED.rm=true;return renderEd()}
 if(t.dataset.dr!=null){readForm();ED.docs.splice(+t.dataset.dr,1);return renderEd()}
 if(t.dataset.rm!=null){readForm();ED.photos.splice(+t.dataset.rm,1);return renderEd()}
 if(t.dataset.mv){readForm();const[k,d]=t.dataset.mv.split(",").map(Number),p=ED.photos;[p[k],p[k+d]]=[p[k+d],p[k]];return renderEd()}
});
$("#panel").addEventListener("change",async e=>{
 if(!ED)return;
 try{
  if(e.target.id=="imgIn"&&e.target.files[0]){readForm();ED.img=await shrink(e.target.files[0]);ED.rm=false;ED.msg="";renderEd()}
  if(e.target.id=="galIn"&&e.target.files.length){readForm();const r=ED.rec;if(!r.name||!r.term){ED.msg="Fill in the name and term first, then add photos.";return renderEd()}
   const id=slg(r.name+" "+String(r.term).slice(0,4));
   for(const f of e.target.files){const s=await shrink(f);ED.photos.push({src:`${IMGP}gallery/${id}/${Date.now().toString(36)}-${slg(f.name.replace(/\.\w+$/,""))}.jpg`,cap:"",_b:s.b,_prev:s.prev})}
   ED.msg="";renderEd()}
  if(e.target.id=="docIn"&&e.target.files.length){readForm();const cc=COLL[cur];if(!cc.f.filter(f=>f.req).every(f=>ED.rec[f.k])){ED.msg="Fill in the required fields first, then attach documents.";return renderEd()}
   const id=cc.img(ED.rec).split("/")[1];
   for(const f of e.target.files){if(f.size>10e6)throw new Error(f.name+" is over 10 MB.");const ext=(f.name.match(/\.\w+$/)||[""])[0].toLowerCase();ED.docs.push({name:f.name,src:`data/documents/${cur}/${id}/${Date.now().toString(36)}-${slg(f.name.replace(/\.\w+$/,""))}${ext}`,_b:bufB64(await f.arrayBuffer())})}
   ED.msg="";renderEd()}
 }catch(err){ED.msg=err.message;renderEd()}
});

/* ---------------- import / export ---------------- */
function csv(t){const rows=[];let r=[],c="",q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){c+='"';i++}else if(ch=='"')q=false;else c+=ch}else if(ch=='"')q=true;else if(ch==","){r.push(c);c=""}else if(ch=="\n"||ch=="\r"){if(ch=="\r"&&t[i+1]=="\n")i++;r.push(c);c="";if(r.some(x=>x))rows.push(r);r=[]}else c+=ch}
if(c||r.length){r.push(c);rows.push(r)}const h=(rows.shift()||[]).map(x=>x.trim().toLowerCase());return rows.map(a=>Object.fromEntries(h.map((k,i)=>[k,a[i]])))}
function importPanel(){
 $("#panel").innerHTML=`<div class="mh"><div><h2>Import / export</h2><p class="note">Add many records at once from a spreadsheet, or download a backup. For single records, use the other tabs.</p></div></div><div class="cards imp"><div class="card"><h3>Import</h3><div class="drop" id="drop"><p class="note" style="margin:0 0 8px">Drop JSON or CSV files here</p><label class="note" for="coll">Import into</label><br><select id="coll">${Object.entries(COLL).map(([k,c])=>`<option value="${k}">${c.tab}</option>`).join("")}</select><br><input type="file" id="file" accept=".json,.csv" multiple style="margin-top:8px"></div><p id="msg" class="note" role="status"></p><pre>${Object.entries(COLL).map(([k,c])=>k+": "+c.f.map(f=>f.k).join(", ")).join("\n")}</pre></div><div class="card"><h3>Export</h3><p class="note" style="margin-top:0">Download a copy of the database.</p><p class="row"><button id="expJ" type="button" class="alt">Full JSON</button><button class="alt" id="expC" type="button">Selected as CSV</button></p></div></div>`;
 $("#file").onchange=e=>ingest(e.target.files);
 const dz=$("#drop");dz.ondragover=e=>{e.preventDefault();dz.classList.add("over")};dz.ondragleave=()=>dz.classList.remove("over");dz.ondrop=e=>{e.preventDefault();dz.classList.remove("over");ingest(e.dataTransfer.files)};
 $("#expJ").onclick=()=>dl("law-database.json",JSON.stringify(DB,null,1),"application/json");
 $("#expC").onclick=()=>{const c=$("#coll").value,r=DB[c];if(!r.length){$("#msg").textContent="Nothing to export in that collection.";return}const h=[...new Set(r.flatMap(Object.keys))];dl(c+".csv",[h.join(",")].concat(r.map(x=>h.map(k=>'"'+String(x[k]??"").replace(/"/g,'""')+'"').join(","))).join("\n"),"text/csv")};
}
async function ingest(files){let n=0;const c=$("#coll").value;
 for(const f of files){try{const t=await f.text();let d=f.name.endsWith(".csv")?csv(t):JSON.parse(t);if(!Array.isArray(d))d=d[c]||[];
  if(c=="laws")d=d.map(x=>({...x,pages:Number(x.pages)||x.pages}));
  d.forEach(x=>{const i=DB[c].findIndex(y=>KEY[c](y)==KEY[c](x));i<0?DB[c].push(x):DB[c][i]={...DB[c][i],...x}});pending.push({name:f.name,text:t});n+=d.length}catch(e){$("#msg").textContent="Could not read "+f.name+": "+e.message;return}}
 touch(`Imported ${n} record(s) into ${COLL[c].tab}. Press Publish to make them live.`);
 const m=`Imported ${n} record(s) into ${COLL[c].tab}.`;render();$("#msg").textContent=m}
function dl(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()}

/* ---------------- publish ---------------- */
const log=t=>{const l=$("#aLog");l.hidden=false;l.textContent+=(l.textContent?"\n":"")+t};
$("#aDiscard").onclick=()=>{if(!changes||!confirm("Throw away all unpublished changes?"))return;imgs=[];dels=[];moves=[];pending=[];PREV={};changes=0;ED=null;$("#aLog").hidden=true;$("#aLog").textContent="";loadDb()};
$("#aPub").onclick=async()=>{
 if(!TOK)return;if(!DB){log("The database did not load, so nothing was published. Reload the page and try again.");return}
 bump();$("#aPub").disabled=true;$("#aLog").textContent="";log("Publishing\u2026");
 try{
  DB.updated=new Date().toISOString().slice(0,10);
  for(const f of imgs){await putB64(f.path,f.b,"Add image "+f.path);log("added "+f.path)}
  for(const m of moves){const b=await getB64(m.from);if(b){await putB64(m.to,b,"Move image to "+m.to);log("moved "+m.from+" to "+m.to)}}
  await putText("data/db.json",JSON.stringify(DB,null,1),"Update database");log("data/db.json committed");
  for(const m of moves){if(await delFile(m.from,"Remove old image "+m.from))log("removed "+m.from)}
  for(const p of dels){if(await delFile(p,"Remove image "+p))log("removed "+p)}
  for(const f of pending){await putText("data/uploads/"+f.name.replace(/[^\w.\-]/g,"_"),f.text,"Add upload "+f.name);log("data/uploads/"+f.name)}
  imgs=[];dels=[];moves=[];pending=[];PREV={};changes=0;
  log("Done. The site updates once GitHub Pages rebuilds (about a minute).");bar("Published. The live site updates in about a minute.");render();
 }catch(e){log("Failed: "+e.message+" (check token scope, repo name and branch). Nothing is lost: your changes are still here, so try Publish again.");bar();}
};

/* ---------------- start ---------------- */
bar();loadDb();

/* styles for the documents list */
























































document.head.insertAdjacentHTML("beforeend","<style>.dls{margin:12px 0}.dr{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 12px;margin:6px 0;background:var(--bg);border:1px solid var(--line);border-radius:12px}.dr span{overflow-wrap:anywhere}.rb button[data-up],.rb button[data-dn]{padding:6px 10px}</style>");
