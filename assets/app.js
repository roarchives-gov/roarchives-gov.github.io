(()=>{
const SITE="National Archives",TAG="Records \u00b7 Laws \u00b7 Research";
const S=document.currentScript,R=S.dataset.root||"",P=document.body.dataset.page,$=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fd=d=>{const x=new Date(d+"T12:00:00");return isNaN(x)?esc(d):x.toLocaleDateString("en-US",{year:"numeric",month:"short",day:"numeric"})};
const sec=P.startsWith("db")?"laws":P;
const NAV=[["index.html","home","Home"],["research.html","research","Research"],["laws/index.html","laws","Laws & Records"],["education.html","education","Education"],["about.html","about","About"]];
const SUB=[["laws/index.html","db-home","Overview"],["laws/public-laws.html","db-laws","Public Laws"],["laws/presidencies.html","db-pres","Presidencies"],["laws/executive-orders.html","db-eo","Executive Orders"]];
$("#hdr").innerHTML=`<div class="util"><div class="wrap">Community project &middot; not affiliated with the U.S. government</div></div><header><div class="wrap brand"><span class="seal">\u2605</span><div><h1><a href="${R}index.html" style="color:inherit;text-decoration:none">${SITE}</a></h1><p>${TAG}</p></div></div><div class="wrap"><nav>${NAV.map(n=>`<a href="${R}${n[0]}" class="${n[1]==sec?"on":""}">${n[2].replace("&","&amp;")}</a>`).join("")}</nav></div></header>`+(P.startsWith("db")?`<div class="sub"><div class="wrap"><b>Public Law Database</b>${SUB.map(n=>`<a href="${R}${n[0]}" class="${n[1]==P?"on":""}">${n[2]}</a>`).join("")}</div></div>`:"");
$("#ftr").innerHTML=`<footer><div class="wrap cols"><div><b>${SITE}</b><p>A community archive of records, laws and research resources.</p></div><div><b>Explore</b>${NAV.map(n=>`<a href="${R}${n[0]}">${n[2].replace("&","&amp;")}</a>`).join("")}</div><div><b>Database</b>${SUB.map(n=>`<a href="${R}${n[0]}">${n[2]}</a>`).join("")}</div><div><b>Sources</b><a href="https://www.congress.gov/public-laws/119th-congress">congress.gov</a><a href="https://www.archives.gov/federal-register/laws/current.html">Office of the Federal Register</a><a href="${R}admin/index.html">Admin</a></div></div><div class="wrap fine">Roblox community project. Not affiliated with, endorsed by, or part of the U.S. government.</div></footer>`;
const load=()=>fetch(R+"data/db.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(()=>{$("main").insertAdjacentHTML("afterbegin",'<p class="note">Could not load data/db.json. Host the site (GitHub Pages) or run a local web server.</p>');return{laws:[],eo:[],presidencies:[]}});
window.PL={$,esc,fd,load};
if(P=="admin")return;
const srt=(a,k,d)=>a.slice().sort((x,y)=>{const u=x[k],v=y[k];return(typeof u=="number"&&typeof v=="number"?u-v:String(u??"").localeCompare(String(v??""),undefined,{numeric:true}))*d});
const T={
front(db){const x=db.laws.slice().sort((p,q)=>String(q.date).localeCompare(String(p.date))||String(q.pl).localeCompare(String(p.pl),undefined,{numeric:true}));
$("#hL").textContent=db.laws.length;$("#hP").textContent=db.presidencies.length;$("#hE").textContent=db.eo.length;
$("#hRecent").innerHTML=x.slice(0,4).map(l=>`<li><b>P.L. ${esc(l.pl)}</b> ${esc(l.title)}<br><span>${fd(l.date)}</span></li>`).join("")},
"db-home"(db){const a=srt(db.laws,"date",-1).sort((x,y)=>String(y.date).localeCompare(String(x.date))||String(y.pl).localeCompare(String(x.pl),undefined,{numeric:true}));
$("#hL").textContent=db.laws.length;$("#hP").textContent=db.presidencies.length;$("#hE").textContent=db.eo.length;$("#hN").textContent=a[0]?"P.L. "+a[0].pl:"-";
$("#hRecent").innerHTML=a.slice(0,8).map(l=>`<tr><td class="pl">P.L. ${esc(l.pl)}</td><td>${esc(l.title)}</td><td>${fd(l.date)}</td></tr>`).join("")},
"db-laws"(db){let s={k:"date",d:-1};$("#q").value=new URLSearchParams(location.search).get("q")||"";
const ms=[...new Set(db.laws.map(l=>String(l.date).slice(0,7)))].sort().reverse();$("#fm").innerHTML='<option value="">All months</option>'+ms.map(m=>`<option>${m}</option>`).join("");
const r=()=>{const q=$("#q").value.toLowerCase(),m=$("#fm").value;const x=srt(db.laws.filter(l=>(!q||[l.pl,l.bill,l.title].join(" ").toLowerCase().includes(q))&&(!m||String(l.date).slice(0,7)==m)),s.k,s.d);
$("#cnt").textContent=x.length+" of "+db.laws.length+" laws";$("#tb").innerHTML=x.map(l=>`<tr><td class="pl">P.L. ${esc(l.pl)}</td><td>${esc(l.bill)}</td><td>${esc(l.title)}</td><td>${fd(l.date)}</td><td>${esc(l.stat)}</td><td>${esc(l.pages)}</td></tr>`).join("")||'<tr><td colspan="6">No matching laws.</td></tr>'};
$("#q").oninput=$("#fm").onchange=r;document.querySelectorAll("th[data-k]").forEach(t=>t.onclick=()=>{s={k:t.dataset.k,d:s.k==t.dataset.k?-s.d:1};r()});r()},
"db-pres"(db){$("#pg").innerHTML=db.presidencies.map(p=>`<div class="pres"><h3>${esc(p.name)}</h3><p>${esc(p.term)} &middot; ${esc(p.party)}</p><p>${esc(p.congress)} Congress</p></div>`).join("")},
"db-eo"(db){if(!db.eo.length){$("#eoE").style.display="";$("#eoW").style.display="none";return}
const r=()=>{const q=$("#q").value.toLowerCase();$("#tb").innerHTML=srt(db.eo,"date",-1).filter(e=>!q||[e.number,e.title,e.president].join(" ").toLowerCase().includes(q)).map(e=>`<tr><td class="pl">${esc(e.number)}</td><td>${esc(e.title)}</td><td>${fd(e.date)}</td><td>${esc(e.president)}</td></tr>`).join("")};$("#q").oninput=r;r()}};
load().then(db=>T[P]&&T[P](db))})();
