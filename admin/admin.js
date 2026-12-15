const $=s=>document.querySelector(s);
const AUTH=window.PLD_ADMIN_CONFIG||{};
const REPO=AUTH.repo||{};
const ACCOUNTS=Array.isArray(AUTH.accounts)?AUTH.accounts:[];
const WHO="pld_who", POS="pld_pos", TOKEN="pld_token";
let TOK=sessionStorage.getItem(TOKEN)||null;
let cfg={owner:REPO.owner||"",repo:REPO.name||"",branch:REPO.branch||"main"};
let lt=null;
const sha=async text=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,"0")).join("");
const current=()=>sessionStorage.getItem(WHO);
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
 msg.textContent="Checking credentials…";
 try{
  const hash=await sha(password);
  const account=ACCOUNTS.find(a=>String(a.username||"").toLowerCase()===username&&a.passwordHash===hash&&a.disabled!==true);
  if(!account)throw new Error("Wrong username or password.");
  sessionStorage.setItem(WHO,account.username);sessionStorage.setItem(POS,account.role||"Administrator");
  $("#aPassword").value="";msg.textContent="";ui();
 }catch(e){msg.textContent=e.message;}
};
$("#aConnect").onclick=async()=>{
 const token=$("#aTokenInput").value.trim(),msg=$("#aTokenMsg");
 if(!cfg.owner||!cfg.repo){msg.textContent="Set the repository owner and name in admin/accounts.js first.";return;}
 if(!token){msg.textContent="Enter your GitHub token.";return;}
 msg.textContent="Checking token…";
 try{
  const r=await fetch("https://api.github.com/repos/"+encodeURIComponent(cfg.owner)+"/"+encodeURIComponent(cfg.repo),{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json"}});
  if(r.status===401||r.status===403)throw new Error("That token is invalid or does not have repository access.");
  if(!r.ok)throw new Error("Could not access repository ("+r.status+"). Check admin/accounts.js.");
  const data=await r.json();
  if(data.permissions&&data.permissions.push===false)throw new Error("Token needs repository Contents read and write access.");
  TOK=token;sessionStorage.setItem(TOKEN,token);$("#aTokenInput").value="";msg.textContent="";bump();ui();loadDb();
 }catch(e){msg.textContent=e.message;}
};
$("#aBack").onclick=()=>{sessionStorage.removeItem(WHO);sessionStorage.removeItem(POS);ui()};
$("#aLock").onclick=lock;
if(current()&&TOK){bump();}else if(current()&&!TOK){}else{sessionStorage.removeItem(TOKEN)}
ui();
const log=t=>$("#aLog").textContent+="\n"+t;
const enc=s=>btoa(unescape(encodeURIComponent(s)));
async function put(path,text,msg){const u=`https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${path}`,h={Authorization:"Bearer "+TOK,Accept:"application/vnd.github+json"};
const g=await fetch(u+"?ref="+encodeURIComponent(cfg.branch),{headers:h});const sha=g.ok?(await g.json()).sha:undefined;
if(!g.ok&&g.status!=404)throw new Error(path+": "+g.status);
const r=await fetch(u,{method:"PUT",headers:h,body:JSON.stringify({message:msg,content:enc(text),branch:cfg.branch,sha})});if(!r.ok)throw new Error(path+": "+r.status);}
function csv(t){const rows=[];let r=[],c="",q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){c+='"';i++}else if(ch=='"')q=false;else c+=ch}else if(ch=='"')q=true;else if(ch==","){r.push(c);c=""}else if(ch=="\n"||ch=="\r"){if(ch=="\r"&&t[i+1]=="\n")i++;r.push(c);c="";if(r.some(x=>x))rows.push(r);r=[]}else c+=ch}
if(c||r.length){r.push(c);rows.push(r)}const h=(rows.shift()||[]).map(x=>x.trim().toLowerCase());return rows.map(a=>Object.fromEntries(h.map((k,i)=>[k,a[i]])))}
let DB=null,pending=[];
const KEY={laws:l=>l.pl,eo:e=>e.number,presidencies:p=>p.name+p.term,leadership:x=>x.title,bills:b=>b.bill+(b.congress||""),speakers:s=>s.name+s.term,ppt:s=>s.name+s.term,cabinet:c=>c.title+"|"+c.president+c.term};
function stats(){if(!DB){$("#dU").textContent=pending.length+imgs.length;return}fillAdm();$("#dL").textContent=DB.laws.length;$("#dE").textContent=DB.eo.length;$("#dP").textContent=DB.presidencies.length;$("#dU").textContent=pending.length+imgs.length}
const BASE={laws:[],eo:[],presidencies:[],leadership:[],bills:[],speakers:[],ppt:[],cabinet:[]};
async function loadDb(){let d=null,from="";
 if(TOK&&cfg.owner&&cfg.repo){try{const r=await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/data/db.json?ref=${encodeURIComponent(cfg.branch)}`,{headers:{Authorization:"Bearer "+TOK,Accept:"application/vnd.github.raw+json"},cache:"no-store"});if(r.ok){d=await r.json();from="GitHub"}}catch(e){}}
 if(!d){try{const r=await fetch("../data/db.json",{cache:"no-store"});if(r.ok){d=await r.json();from="the published site"}}catch(e){}}
 if(d){DB={...BASE,...d};$("#msg").textContent="Database loaded from "+from+".";}
 else{DB=null;$("#msg").textContent="Could not load data/db.json, so publishing is switched off. Reload the page and try again."}
 stats()}
loadDb();
async function ingest(files){let n=0;const c=$("#coll").value;
for(const f of files){try{const t=await f.text();let d=f.name.endsWith(".csv")?csv(t):JSON.parse(t);if(!Array.isArray(d))d=d[c]||[];
if(c=="laws")d=d.map(x=>({...x,pages:Number(x.pages)||x.pages}));
d.forEach(x=>{const i=DB[c].findIndex(y=>KEY[c](y)==KEY[c](x));i<0?DB[c].push(x):DB[c][i]={...DB[c][i],...x}});pending.push({name:f.name,text:t});n+=d.length}catch(e){$("#msg").textContent="Could not read "+f.name+": "+e.message;return}}
stats();$("#msg").textContent=`Imported ${n} record(s) into ${c}. Press Commit to publish.`;bump()}
$("#file").onchange=e=>ingest(e.target.files);
const dz=$("#drop");dz.ondragover=e=>{e.preventDefault();dz.classList.add("over")};dz.ondragleave=()=>dz.classList.remove("over");dz.ondrop=e=>{e.preventDefault();dz.classList.remove("over");ingest(e.dataTransfer.files)};
function dl(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()}
$("#expJ").onclick=()=>dl("law-database.json",JSON.stringify(DB,null,1),"application/json");
$("#expC").onclick=()=>{const c=$("#coll").value,r=DB[c];if(!r.length)return;const h=[...new Set(r.flatMap(Object.keys))];dl(c+".csv",[h.join(",")].concat(r.map(x=>h.map(k=>'"'+String(x[k]??"").replace(/"/g,'""')+'"').join(","))).join("\n"),"text/csv")};
let imgs=[];const slg=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
function shrink(f,max=1600){return new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(f);i.onload=()=>{const k=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext("2d").drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL("image/jpeg",.85).split(",")[1])};i.onerror=()=>no(new Error("Not an image: "+f.name));i.src=u})}
async function putRaw(path,b64,msg){const u=`https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${path}`,h={Authorization:"Bearer "+TOK,Accept:"application/vnd.github+json"};
const g=await fetch(u+"?ref="+encodeURIComponent(cfg.branch),{headers:h});const sha=g.ok?(await g.json()).sha:undefined;if(!g.ok&&g.status!=404)throw new Error(path+": "+g.status);
const r=await fetch(u,{method:"PUT",headers:h,body:JSON.stringify({message:msg,content:b64,branch:cfg.branch,sha})});if(!r.ok)throw new Error(path+": "+r.status)}
function fillAdm(){const s=$("#phAdm");if(!s||!DB)return;const v=s.value;s.innerHTML=DB.presidencies.map((p,i)=>`<option value="${i}">${PL.esc(p.name)} (${PL.esc(p.term)})</option>`).join("")||'<option value="">No administrations yet. Import presidencies first.</option>';if(v)s.value=v;listPh()}
function listPh(){const p=DB&&DB.presidencies[+$("#phAdm").value],a=p&&p.photos||[];$("#phList").innerHTML=a.length?a.map((x,i)=>`<span class="tag">${PL.esc(x.cap)} <a href="#" data-r="${i}">remove</a></span> `).join(""):""}
$("#phAdm").onchange=listPh;
$("#phList").onclick=e=>{const r=e.target.dataset.r;if(r==null)return;e.preventDefault();const p=DB.presidencies[+$("#phAdm").value],[x]=p.photos.splice(+r,1);imgs=imgs.filter(m=>m.path!=x.src);listPh();stats();$("#msg").textContent="Photo removed from the gallery. Commit to publish."};
$("#phAdd").onclick=async()=>{const p=DB&&DB.presidencies[+$("#phAdm").value],fs=[...$("#phFile").files];if(!p||!fs.length){$("#msg").textContent="Choose an administration and at least one photo.";return}
try{const id=slg(p.name+" "+String(p.term).slice(0,4));p.photos=p.photos||[];
for(const f of fs){const b=await shrink(f),nm=Date.now().toString(36)+"-"+slg(f.name.replace(/\.\w+$/,""))+".jpg",path=`assets/images/gallery/${id}/${nm}`;imgs.push({path,b});p.photos.push({src:path,cap:$("#phCap").value.trim()||f.name.replace(/\.\w+$/,"")})}
$("#phFile").value="";$("#phCap").value="";listPh();stats();$("#msg").textContent=`Added ${fs.length} photo(s) to ${p.name}. Press Commit to publish.`;bump()}catch(e){$("#msg").textContent=e.message}};
$("#riAdd").onclick=async()=>{const k=$("#riKind").value,key=$("#riKey").value.trim(),f=$("#riFile").files[0];if(!key||!f){$("#msg").textContent="Enter the record name or number and choose an image.";return}
try{imgs.push({path:`assets/images/${k}/${slg(key)}.jpg`,b:await shrink(f)});$("#riFile").value="";$("#riKey").value="";stats();$("#msg").textContent="Image queued. Press Commit to publish.";bump()}catch(e){$("#msg").textContent=e.message}};
$("#aPub").onclick=async()=>{if(!TOK)return;if(!DB){$("#aLog").textContent="The database did not load, so nothing was published. Reload the page and try again.";return}bump();$("#aLog").textContent="Publishing\u2026";
try{DB.updated=new Date().toISOString().slice(0,10);
for(const f of imgs){await putRaw(f.path,f.b,"Add image "+f.path);log(f.path)}
await put("data/db.json",JSON.stringify(DB,null,1),"Update database");log("data/db.json committed");
for(const f of pending){await put("data/uploads/"+f.name.replace(/[^\w.\-]/g,"_"),f.text,"Add upload "+f.name);log("data/uploads/"+f.name)}
pending=[];imgs=[];stats();log("Done. Live once GitHub Pages rebuilds.")}catch(e){log("Failed: "+e.message+" (check token scope, repo name and branch)")}};
ui();
