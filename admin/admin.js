const $=s=>document.querySelector(s);
const V="pld-vault";let TOK=null,lt,cfg=null;
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),ub=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function dk(p,salt){const m=await crypto.subtle.importKey("raw",new TextEncoder().encode(p),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},m,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
const vault=()=>{try{return JSON.parse(localStorage.getItem(V))}catch(e){return null}};
function ui(){const v=vault();$("#aSetup").style.display=!v&&!TOK?"":"none";$("#aLogin").style.display=v&&!TOK?"":"none";$("#aOpen").style.display=TOK?"":"none";$("#aTools").style.display=TOK?"":"none";if(cfg)$("#aRepo").textContent=cfg.owner+"/"+cfg.repo+"@"+cfg.branch}
const log=t=>$("#aLog").textContent+="\n"+t;
function lock(){TOK=null;clearTimeout(lt);$("#uP").value="";ui()}
const bump=()=>{clearTimeout(lt);lt=setTimeout(lock,600000)};
$("#aSave").onclick=async()=>{const o=$("#gO").value.trim(),r=$("#gR").value.trim(),b=$("#gB").value.trim()||"main",t=$("#gT").value.trim(),p=$("#gP").value;
if(!o||!r||!t||p.length<12){alert("Fill in every field. Passphrase must be 12+ characters.");return}
const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await dk(p,salt);
const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,new TextEncoder().encode(t));
try{localStorage.setItem(V,JSON.stringify({salt:b64(salt),iv:b64(iv),ct:b64(ct),cfg:{owner:o,repo:r,branch:b}}))}catch(e){alert("Storage unavailable.");return}
$("#gT").value=$("#gP").value="";ui()};
$("#aUnlock").onclick=async()=>{const v=vault();if(!v)return;try{const k=await dk($("#uP").value,ub(v.salt));const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:ub(v.iv)},k,ub(v.ct));TOK=new TextDecoder().decode(pt);cfg=v.cfg;$("#uP").value="";bump();ui()}catch(e){alert("Wrong passphrase.")}};
$("#aLock").onclick=lock;
$("#aReset").onclick=()=>{if(confirm("Delete the encrypted token from this browser?")){try{localStorage.removeItem(V)}catch(e){}lock()}};
const enc=s=>btoa(unescape(encodeURIComponent(s)));
async function put(path,text,msg){const u=`https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${path}`,h={Authorization:"Bearer "+TOK,Accept:"application/vnd.github+json"};
const g=await fetch(u+"?ref="+encodeURIComponent(cfg.branch),{headers:h});const sha=g.ok?(await g.json()).sha:undefined;
if(!g.ok&&g.status!=404)throw new Error(path+": "+g.status);
const r=await fetch(u,{method:"PUT",headers:h,body:JSON.stringify({message:msg,content:enc(text),branch:cfg.branch,sha})});if(!r.ok)throw new Error(path+": "+r.status);}
function csv(t){const rows=[];let r=[],c="",q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){c+='"';i++}else if(ch=='"')q=false;else c+=ch}else if(ch=='"')q=true;else if(ch==","){r.push(c);c=""}else if(ch=="\n"||ch=="\r"){if(ch=="\r"&&t[i+1]=="\n")i++;r.push(c);c="";if(r.some(x=>x))rows.push(r);r=[]}else c+=ch}
if(c||r.length){r.push(c);rows.push(r)}const h=(rows.shift()||[]).map(x=>x.trim().toLowerCase());return rows.map(a=>Object.fromEntries(h.map((k,i)=>[k,a[i]])))}
let DB=null,pending=[];
const KEY={laws:l=>l.pl,eo:e=>e.number,presidencies:p=>p.name+p.term};
function stats(){if(!DB)return;$("#dL").textContent=DB.laws.length;$("#dE").textContent=DB.eo.length;$("#dP").textContent=DB.presidencies.length;$("#dU").textContent=pending.length}
PL.load().then(d=>{DB=d;stats()});
async function ingest(files){let n=0;const c=$("#coll").value;
for(const f of files){try{const t=await f.text();let d=f.name.endsWith(".csv")?csv(t):JSON.parse(t);if(!Array.isArray(d))d=d[c]||[];
if(c=="laws")d=d.map(x=>({...x,pages:Number(x.pages)||x.pages}));
d.forEach(x=>{const i=DB[c].findIndex(y=>KEY[c](y)==KEY[c](x));i<0?DB[c].push(x):DB[c][i]=x});pending.push({name:f.name,text:t});n+=d.length}catch(e){$("#msg").textContent="Could not read "+f.name+": "+e.message;return}}
stats();$("#msg").textContent=`Imported ${n} record(s) into ${c}. Press Commit to publish.`;bump()}
$("#file").onchange=e=>ingest(e.target.files);
const dz=$("#drop");dz.ondragover=e=>{e.preventDefault();dz.classList.add("over")};dz.ondragleave=()=>dz.classList.remove("over");dz.ondrop=e=>{e.preventDefault();dz.classList.remove("over");ingest(e.dataTransfer.files)};
function dl(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()}
$("#expJ").onclick=()=>dl("law-database.json",JSON.stringify(DB,null,1),"application/json");
$("#expC").onclick=()=>{const c=$("#coll").value,r=DB[c];if(!r.length)return;const h=[...new Set(r.flatMap(Object.keys))];dl(c+".csv",[h.join(",")].concat(r.map(x=>h.map(k=>'"'+String(x[k]??"").replace(/"/g,'""')+'"').join(","))).join("\n"),"text/csv")};
$("#aPub").onclick=async()=>{if(!TOK||!DB)return;bump();$("#aLog").textContent="Publishing\u2026";
try{DB.updated=new Date().toISOString();await put("data/db.json",JSON.stringify(DB,null,1),"Update law database");log("data/db.json committed");
for(const f of pending){await put("data/uploads/"+f.name.replace(/[^\w.\-]/g,"_"),f.text,"Add upload "+f.name);log("data/uploads/"+f.name)}
pending=[];stats();log("Done. Changes are live once GitHub Pages rebuilds.")}catch(e){log("Failed: "+e.message+" (check token scope, repo name and branch)")}};
ui();
