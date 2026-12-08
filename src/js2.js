/* ===== Screens ===== */
let stack=[{s:'home',p:{}}],tab='home',editMode=false,LAYER='',convo=[],ctx={place:null},TOAST=null,LISTEN=null;
const cur=()=>stack[stack.length-1];
const ROOT={home:'home',favs:'favs',search:'chat',trips:'trips',me:'me'};
function go(s,p={}){LAYER='';stack.push({s,p});render();$('#scroll').scrollTop=0}
function back(){LAYER='';if(stack.length>1)stack.pop();render()}
function setTab(t){LAYER='';tab=t;editMode=false;stack=[{s:ROOT[t],p:{}}];render();$('#scroll').scrollTop=0}
function sheet(html,cls=''){LAYER=`<div class="scrim" data-act="closesheet"></div><div class="sheet ${cls}" role="dialog"><div class="grab"></div>${html}</div>`;paintLayer()}
function closeSheet(){LAYER='';paintLayer()}
function paintLayer(){$('#layer').innerHTML=LAYER+(LISTEN||'')+(TOAST||'')}
let toastT;function toast(msg){TOAST=`<div class="toast" role="status">${esc(msg)}</div>`;paintLayer();clearTimeout(toastT);toastT=setTimeout(()=>{TOAST=null;paintLayer()},3200)}

const greeting=()=>{const h=new Date().getHours();return h<5?'Hi':h<12?'Good morning':h<17?'Good afternoon':'Good evening'};
const lastTrip=()=>S.recents[0]||null;

/* ---- header builders ---- */
function homeHdr(){
  const lt=lastTrip();
  const go=lt?goLink({name:lt.name,addr:lt.addr,area:lt.area},'pill gopill','GO '+ic('arrow'),{id:lt.id}):`<button class="pill gopill" data-act="listen" aria-label="Start by voice">GO ${ic('arrow')}</button>`;
  return `<header class="hdr">${headerArt()}<div class="top"><button class="hbtn" data-act="drawer" aria-label="Menu">${ic('menu')}</button>${go}</div>
  <div class="brand">${logoImg('logo')}<div><div class="display">Roady</div><div class="tag">Your companion for the road.</div></div></div><div class="fade"></div></header>`;
}
function subHdr(title,right=''){
  return `<header class="hdr compact">${headerArt()}<div class="top">${stack.length>1?`<button class="hbtn" data-act="back" aria-label="Back">${ic('back')}</button>`:`<button class="hbtn" data-act="drawer" aria-label="Menu">${ic('menu')}</button>`}${right}</div><div class="ttl"><div class="h1">${esc(title)}</div></div><div class="fade"></div></header>`;
}
function tabbar(){
  const T=[['home','Home','#22A55B',ic('home')],['favs','Favorites','#14B8A6',ic('heart')],['search','Search','var(--tilenavy)',ic('search')],['trips','Trips','#F28C28',ic('car')]];
  return T.map(([k,l,c,i])=>`<button class="tab ${tab===k?'on':''}" data-act="tab" data-t="${k}" aria-label="${l}"><span class="sq" style="background:${c}">${i}</span>${l}</button>`).join('')+
  `<button class="tab ${tab==='me'?'on':''}" data-act="tab" data-t="me" aria-label="Me"><span class="sq av emoji">🧔</span>Me</button>`;
}

/* ---- home ---- */
function voiceCard(ph){
  return `<section class="gcard voice"><div class="vrow"><button class="mic" data-act="listen" aria-label="Tap to talk">${ic('mic')}</button><div class="grow"><div class="h2">Where are we going?</div><div class="sub">Say it or type it.</div></div></div>
  <form class="vsearch" data-form="ask">${ic('search')}<input id="q" name="q" type="text" autocomplete="off" enterkeyhint="go" placeholder="${esc(ph||'Try “Carrie Cerino’s” or “Costco”…')}" aria-label="Where are we going?"><button class="send" aria-label="Go">${ic('arrow')}</button></form></section>`;
}
const navInd=()=>`<button class="navind" data-act="navsheet" aria-label="Preferred navigation app">${glyph(S.nav,28)}Using ${NAVS[S.nav].name}${ic('chev','chev')}</button>`;
function hotRow(){
  const hs=hotN();
  return `<div class="hot ${hs.length===4?'n4':''}" style="--n:${hs.length}">`+hs.map(h=>{
    const inner=`${emo(h.emoji)}${esc(h.name)}<small>${h.addr?(h.mins?esc(h.mins)+' min typical':'Tap to go'):'Set address'}</small>`;
    return h.addr?goLink({name:h.name,addr:h.addr},'hotbtn',inner,{})+'' :`<button class="hotbtn" data-act="edithot" data-id="${h.id}">${inner}</button>`;
  }).join('').replace(/<a class="hotbtn"/g,m=>m)+`</div>`;
}
function hotRowWithLP(){return hotRow().replace(/<a class="hotbtn" /g,'<a class="hotbtn" data-lp="1" ').replace(/<button class="hotbtn" /g,'<button class="hotbtn" data-lp="1" ')}
function parkedCard(){
  const p=S.parked;if(!p)return'';
  const t=fmtTime(p.t);
  const act=p.lat!=null?goLink({name:'My parked car',lat:p.lat,lng:p.lng},'btn primary sm','Take me back',{walk:true}):`<button class="btn secondary sm" data-act="parkinfo">Details</button>`;
  return `<section class="parked"><span class="circle emoji">🚗</span><div class="grow"><div class="h3">Parked ${esc(t)}${p.note?' · '+esc(p.note):''}</div><div class="cap">${p.lat!=null?'Exact spot saved':'Time and note saved, GPS not captured'}</div></div>${act}<button class="iconbtn sm" data-act="clearpark" aria-label="Clear parked car">${ic('close')}</button></section>`;
}
function resumeCard(){
  const r=S.resume;if(!r)return'';
  return `<section class="card sec stack" style="margin:16px 24px 0"><div class="row"><span class="circle emoji">🔁</span><div class="grow"><div class="h3">Heading to ${esc(r.stop)}</div><div class="cap">Then back on your original trip</div></div><button class="iconbtn sm" data-act="clearresume" aria-label="Dismiss">${ic('close')}</button></div>
  ${goLink({name:r.name,addr:r.addr,area:r.area},'btn primary block','Resume to '+esc(r.name),{id:r.id})}</section>`;
}
function appTile(kind,x){
  if(kind==='folder'){
    const items=x.items.map(fav).filter(Boolean).slice(0,4);
    const inner=`<span class="ico fold emoji">${items.map(i=>`<span>${esc(i.emoji)}</span>`).join('')||esc(x.emoji)}</span><span class="nm">${esc(x.name)}</span><span class="x" data-act="delfolder" data-id="${x.id}">×</span>`;
    return `<button class="app" data-act="${editMode?'customize':'openfolder'}" data-id="${x.id}">${inner}</button>`;
  }
  if(editMode)return `<button class="app" data-act="profile" data-id="${x.id}"><span class="ico emoji">${esc(x.emoji)}</span><span class="nm">${esc(x.name)}</span><span class="x" data-act="unshortcut" data-id="${x.id}">×</span></button>`;
  return goLink(destOf(x),'app',`<span class="ico emoji">${esc(x.emoji)}</span><span class="nm">${esc(x.name)}</span>`,{id:x.id});
}
function placesSec(){
  const folders=S.folders.map(f=>appTile('folder',f)).join('');
  const sc=S.shortcuts.map(fav).filter(Boolean).map(f=>appTile('place',f)).join('');
  return `<div class="shead places-sec"><h2 class="h2">My Places</h2><span class="row" style="gap:16px"><button class="link edit-only" data-act="toggleedit">${editMode?'Done':'Edit'}</button><button class="link" data-act="customize">Add ${ic('plus')}</button></span></div>
  <div class="places ${editMode?'editing':''}">${folders}${sc}<button class="app add" data-act="customize"><span class="ico">${ic('plus')}</span><span class="nm">Add</span></button></div>`;
}
function recentSec(n){
  const rs=S.recents.slice(0,n);
  const body=rs.length?rs.map(r=>{const f=r.id?fav(r.id):null;
    return `<div class="lrow"><span class="circle emoji">${esc(r.emoji||'📍')}</span><div class="grow"><div class="t ell">${esc(r.name)}</div><div class="s ell">${esc(f?.cat||r.area||'Destination')} · ${esc(fmtTime(r.t))}</div></div>${goLink({name:r.name,addr:r.addr,area:r.area},'pill go','GO',{id:r.id})}</div>`}).join('')
    :`<button class="lrow" data-act="try" data-q="Take me to Carrie Cerino's"><span class="circle emoji">🕑</span><div class="grow"><div class="t">No trips yet</div><div class="s">Tap to try “Take me to Carrie Cerino’s”</div></div>${ic('chev')}</button>`;
  return `<div class="shead recent-sec"><h2 class="h2">Recent</h2><button class="link" data-act="tab" data-t="trips">See all ${ic('arrow')}</button></div><div class="rows recent-sec">${body}</div>`;
}
function pasteBanner(){return `<button class="navind" data-act="pastesheet">📋 Paste an address from a text</button>`}
function homeScreen(){
  const parts=[voiceCard(),`<div class="chiprow">${navInd()}${S.parked?'':`<button class="navind" data-act="park">🅿️ I parked here</button>`}${S.template==='minimal'?'':pasteBanner()}</div>`];
  const hot=hotRowWithLP(),par=parkedCard()+resumeCard(),pl=placesSec();
  if(S.template==='appgrid')parts.push(par,pl,hot,recentSec(3));
  else if(S.template==='minimal')parts.push(par,hot,recentSec(3));
  else parts.push(hot,par,pl,recentSec(3));
  return homeHdr()+parts.join('');
}

/* ---- drawer (03) ---- */
function drawerHtml(){
  const opt=k=>`<button class="navopt ${S.nav===k?'sel':''}" style="min-height:60px;padding:8px 12px;border-radius:18px" data-act="setnav" data-k="${k}">${glyph(k,40)}<div class="grow"><div class="h3">${NAVS[k].name}</div>${S.avoid?`<span class="chip ${NAVS[k].partial?'gray':'warn'}" style="min-height:22px;font-size:11px">${NAVS[k].partial?'Partial':'Avoids highways'}</span>`:''}</div>${S.nav===k?`<span class="chip">Default</span>`:''}</button>`;
  const tg=(label,on,act,sub)=>`<button class="row between" style="width:100%;min-height:56px;text-align:left" data-act="${act}" role="switch" aria-checked="${on}"><div><div class="h3">${label}</div>${sub?`<div class="cap">${sub}</div>`:''}</div><span class="toggle ${on?'on':''}"></span></button>`;
  return `<div class="scrim" data-act="closesheet"></div><aside class="drawer" role="dialog" aria-label="Quick settings"><div class="row" style="margin-bottom:18px">${logoImg('dlogo')}<div class="grow"><div class="h2">Roady</div><div class="cap">Quick settings</div></div><button class="iconbtn sm" data-act="closesheet" aria-label="Close">${ic('close')}</button></div>
  <div class="cap" style="margin:0 0 8px 4px;font-weight:600">PREFERRED NAVIGATION</div><div class="stack">${['waze','google','apple'].map(opt).join('')}</div>
  <div class="card stack" style="margin-top:16px;padding:8px 16px">${tg('Drive Mode',S.drive,'toggledrive','Big mic, fewer controls')}<div class="divider"></div>${tg('Dark Mode',S.theme==='dark','toggledark','')}</div>
  <div class="cap" style="margin:18px 0 8px 4px;font-weight:600">TEMPLATE</div><div class="seg">${['classic','appgrid','minimal'].map(t=>`<button class="${S.template===t?'on':''}" data-act="settemplate" data-t="${t}">${TMPL[t]}</button>`).join('')}</div>
  <button class="btn secondary block" style="margin-top:12px" data-act="tmplsheet">Preview templates</button>
  <button class="btn primary block" style="margin-top:12px" data-act="gome">Advanced settings</button></aside>`;
}
const TMPL={classic:'Classic',appgrid:'App Grid',minimal:'Minimal'};
function openDrawer(){LAYER=drawerHtml();paintLayer()}
function refreshDrawer(){if(LAYER.includes('class="drawer"')){LAYER=drawerHtml();paintLayer()}}

/* ---- template selector (06) ---- */
function tmplSheet(){
  const pv={classic:'<i style="height:14px"></i><b style="height:12px"></b><b style="height:26px"></b><b style="height:14px"></b>',appgrid:'<i style="height:14px"></i><b style="height:34px"></b><b style="height:10px"></b><b style="height:12px"></b>',minimal:'<i style="height:18px"></i><b style="height:16px"></b><b style="height:24px"></b>'};
  sheet(`<h2 class="h2">Choose a layout</h2><p class="cap" style="margin:4px 0 14px">Same features and data. Only the layout changes.</p><div class="tmpl">${Object.keys(TMPL).map(t=>`<button class="${S.template===t?'on':''}" data-act="settemplate" data-t="${t}" data-keep="1"><div class="pv">${pv[t]}</div>${TMPL[t]}</button>`).join('')}</div>
  <p class="cap" style="margin:12px 0 0">Classic: hot buttons, My Places folders, recent list. App Grid: My Places lead. Minimal: voice, hot buttons and recent trips only.</p>
  <button class="btn primary block" style="margin-top:16px" data-act="closesheet">Done</button>`);
}

/* ---- folder (07) ---- */
function folderSheet(id){
  const f=S.folders.find(x=>x.id===id);if(!f)return;
  const items=f.items.map(fav).filter(Boolean);
  sheet(`<div class="row between" style="margin-bottom:14px"><div class="row"><span class="circle lg emoji">${esc(f.emoji)}</span><h2 class="h2">${esc(f.name)}</h2></div><button class="iconbtn sm" data-act="closesheet" aria-label="Close folder">${ic('close')}</button></div>
  <div class="card"><div class="places" style="margin:0;grid-template-columns:repeat(3,1fr)">${items.map(x=>goLink(destOf(x),'app',`<span class="ico emoji" style="background:var(--tint)">${esc(x.emoji)}</span><span class="nm">${esc(x.name)}</span>`,{id:x.id})).join('')||'<div class="empty" style="grid-column:1/-1">Nothing here yet.</div>'}</div></div>
  <p class="cap" style="margin:10px 4px">Tap an icon to start navigation in ${NAVS[S.nav].name}. Use Customize to move or remove places.</p>
  <div class="row" style="margin-top:10px"><button class="btn secondary grow" data-act="customize">Customize</button><button class="btn primary grow" data-act="closesheet">Close</button></div>`);
}

/* ---- customize My Places (08) ---- */
function folderOpts(sel){return `<option value="">Top level</option>`+S.folders.map(f=>`<option value="${f.id}" ${sel===f.id?'selected':''}>${esc(f.name)}</option>`).join('')}
function customizeScreen(){
  const rowFor=(x,where)=>`<div class="lrow" style="flex-wrap:wrap;padding:10px 16px"><span class="circle emoji">${esc(x.emoji)}</span><div class="grow"><div class="t ell">${esc(x.name)}</div></div>
    <div class="reorder"><button data-act="mvup" data-id="${x.id}" data-w="${where}" aria-label="Move up">${ic('up')}</button><button data-act="mvdn" data-id="${x.id}" data-w="${where}" aria-label="Move down">${ic('down')}</button></div>
    <div class="row" style="width:100%;gap:8px"><select class="input" style="min-height:44px" data-chg="move" data-id="${x.id}" aria-label="Move ${esc(x.name)} to">${folderOpts(where==='top'?'':where)}</select><button class="iconbtn sm" data-act="rmplace" data-id="${x.id}" data-w="${where}" aria-label="Remove ${esc(x.name)} from My Places">${ic('close')}</button></div></div>`;
  const fol=S.folders.map(f=>`<div class="shead" style="margin:20px 24px 8px"><div class="row grow"><span class="emoji" style="font-size:24px">${esc(f.emoji)}</span><input class="input" style="min-height:44px" value="${esc(f.name)}" data-chg="renamefolder" data-id="${f.id}" aria-label="Folder name"></div>
    <span class="reorder" style="margin-left:8px"><button data-act="mvup" data-id="${f.id}" data-w="folder" aria-label="Move folder up">${ic('up')}</button><button data-act="mvdn" data-id="${f.id}" data-w="folder" aria-label="Move folder down">${ic('down')}</button><button data-act="delfolder" data-id="${f.id}" aria-label="Delete folder">${ic('trash')}</button></span></div>
    <div class="rows">${f.items.map(fav).filter(Boolean).map(x=>rowFor(x,f.id)).join('')||'<div class="empty">Empty folder</div>'}</div>`).join('');
  const top=S.shortcuts.map(fav).filter(Boolean).map(x=>rowFor(x,'top')).join('');
  const inFolder=new Set(S.folders.flatMap(f=>f.items).concat(S.shortcuts));
  const hidden=S.favs.filter(x=>!inFolder.has(x.id));
  return subHdr('Customize')+`<p class="cap pad" style="margin-top:6px">Folders are views of your one favorites list. Moving or removing an icon never deletes the place.</p>
  ${fol}
  <div class="shead"><h3 class="h3">Top-level shortcuts</h3></div><div class="rows">${top||'<div class="empty">None</div>'}</div>
  ${hidden.length?`<div class="shead"><h3 class="h3">Not on the home screen</h3></div><div class="rows">${hidden.map(x=>`<div class="lrow"><span class="circle emoji">${esc(x.emoji)}</span><div class="grow t ell">${esc(x.name)}</div><button class="chip" data-act="addshort" data-id="${x.id}">Add</button></div>`).join('')}</div>`:''}
  <form class="card stack pad-card" style="margin:24px 24px 0" data-form="addfolder"><h3 class="h3">New folder</h3><div class="row"><input class="input" style="width:72px;text-align:center" name="emoji" value="📁" maxlength="4" aria-label="Folder emoji"><input class="input" name="name" placeholder="Folder name" required aria-label="Folder name"></div><button class="btn primary block">Add folder</button></form>
  <form class="card stack" style="margin:12px 24px 0" data-form="addplace"><h3 class="h3">New place</h3>${placeFields({})}<div class="field"><label class="lbl" for="np-folder">Put it in</label><select class="input" id="np-folder" name="folder">${folderOpts('')}</select></div><button class="btn primary block">Save place</button></form>`;
}
function placeFields(x){
  return `<div class="row"><div style="width:72px"><label class="lbl" for="pf-e">Icon</label><input class="input" id="pf-e" name="emoji" style="text-align:center" value="${esc(x.emoji||'📍')}" maxlength="4"></div><div class="grow"><label class="lbl" for="pf-n">Name</label><input class="input" id="pf-n" name="name" value="${esc(x.name||'')}" required></div></div>
  <div class="field"><label class="lbl" for="pf-a">Address</label><input class="input" id="pf-a" name="addr" value="${esc(x.addr||'')}" placeholder="Street, city, state"></div>
  <div class="row field"><div class="grow"><label class="lbl" for="pf-c">Category</label><input class="input" id="pf-c" name="cat" value="${esc(x.cat||'')}" placeholder="Pizza"></div><div class="grow"><label class="lbl" for="pf-ar">Area</label><input class="input" id="pf-ar" name="area" value="${esc(x.area||'')}" placeholder="Birmingham, MI"></div></div>
  <div class="field"><label class="lbl" for="pf-no">Personal note</label><input class="input" id="pf-no" name="note" value="${esc(x.note||'')}" placeholder="Ask for the booth by the window"></div>`;
}

/* ---- favorites (17) + profile (18) ---- */
function favRow(x,why){
  return `<div class="lrow" style="align-items:flex-start;padding:12px 16px"><button class="row grow" style="text-align:left;align-items:flex-start;min-width:0" data-act="profile" data-id="${x.id}"><span class="circle emoji">${esc(x.emoji)}</span><div class="grow"><div class="t ell">${esc(x.name)}</div><div class="s">${esc(why||[x.cat,x.area,'saved '+fmtDate(x.saved)].filter(Boolean).join(' · '))}</div>${x.note?`<div class="s" style="font-style:italic;margin-top:2px">“${esc(x.note)}”</div>`:''}</div></button>${goLink(destOf(x),'pill go','GO',{id:x.id})}</div>`;
}
function favsScreen(){
  const q=cur().p.q||'',res=cur().p.res;
  let list;
  if(res)list=res.map(r=>({x:fav(r.id),why:r.why})).filter(r=>r.x);
  else list=S.favs.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(x=>({x}));
  return subHdr('Favorites')+`<form class="gcard" style="margin:16px 24px 0;padding:16px" data-form="recall"><div class="h3" style="margin-bottom:8px">Find by meaning</div><div class="vsearch" style="margin-top:0">${ic('search')}<input id="rq" name="q" value="${esc(q)}" placeholder="“that ice cream place in Ohio”" autocomplete="off"><button class="send" aria-label="Search">${ic('arrow')}</button></div>
  <div class="row" style="margin-top:10px"><button type="button" class="chip" style="background:rgba(255,255,255,.22);color:#fff" data-act="listen" data-target="recall">${ic('mic')} Speak it</button></div></form>
  ${cur().p.note?`<p class="cap pad" style="margin-top:10px">${esc(cur().p.note)}</p>`:''}
  <div class="shead"><h2 class="h2">${res?'Matches':'All favorites'}</h2>${res?`<button class="link" data-act="clearrecall">Show all</button>`:`<span class="cap">${S.favs.length} saved</span>`}</div>
  <div class="rows">${list.map(r=>favRow(r.x,r.why)).join('')||'<div class="empty">No matches. Try different words.</div>'}</div>
  <div class="pad" style="margin-top:16px"><button class="btn secondary block" data-act="customize">${ic('plus')} Add a favorite</button></div>`;
}
function profileScreen(){
  const x=fav(cur().p.id);if(!x){return subHdr('Place')+'<div class="empty">This place was removed.</div>'}
  const vis=x.visits||[];
  return subHdr('Destination')+`<form data-form="saveprofile" data-id="${x.id}"><div class="card stack" style="margin:16px 24px 0">
  <div class="row"><span class="circle lg emoji">${esc(x.emoji)}</span><div class="grow"><div class="h2 ell">${esc(x.name)}</div><div class="s cap">${esc([x.cat,x.area].filter(Boolean).join(' · '))}</div></div></div>
  ${x.sample?`<span class="badge-demo" style="align-self:flex-start">Sample place, edit or delete</span>`:''}
  ${placeFields(x)}
  <div class="field"><label class="lbl" for="pf-al">Also known as (comma separated)</label><input class="input" id="pf-al" name="aliases" value="${esc((x.aliases||[]).join(', '))}"></div>
  <div class="field"><label class="lbl" for="pf-u">Usual order (you write it, Roady never invents one)</label><textarea class="input" id="pf-u" name="usual" placeholder="Leave empty if none">${esc(x.usual||'')}</textarea></div></div>
  <div class="card" style="margin:12px 24px 0"><div class="row between"><h3 class="h3">Visit history</h3><button type="button" class="chip" data-act="visited" data-id="${x.id}">${ic('check')} I went here</button></div>
  <div class="cap" style="margin-top:6px">Saved ${esc(fmtDate(x.saved))}${x.lastGo?` · last opened in a nav app ${esc(fmtTime(x.lastGo))} (not counted as a visit)`:''}</div>
  ${vis.length?vis.slice().reverse().map(v=>`<div class="lrow" style="min-height:44px;padding:4px 0"><span>✅</span><div class="grow s">${esc(new Date(v).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'}))}</div></div>`).join(''):`<div class="cap" style="margin-top:8px">No confirmed visits yet. Launching directions doesn’t count as a visit.</div>`}</div>
  <div class="pad stack" style="margin-top:16px">${goLink(destOf(x),'btn primary block',`Go in ${NAVS[S.nav].name}`,{id:x.id})}<button class="btn secondary block">Save changes</button><button type="button" class="btn danger block" data-act="delplace" data-id="${x.id}">${ic('trash')} Delete from favorites</button></div></form>`;
}

/* ---- chat / search (09, 10, 11, 16, 23) ---- */
const SUGG=["Take me to work","Costco","I parked here","The pizza place in Birmingham","Find a Tim Hortons near me","Make Waze my default","Switch to dark mode"];
function cardHtml(c){
  if(c.k==='go')return `<div class="card stack" style="padding:14px"><div class="row"><span class="circle emoji">${esc(c.emoji||'📍')}</span><div class="grow"><div class="h3 ell">${esc(c.dest.name)}</div><div class="cap">${esc(c.note||'')}</div></div></div>${goLink(c.dest,'btn primary block',`${glyphInline(c.app||S.nav)} Open ${NAVS[c.app||S.nav].name}`,{id:c.id,app:c.app})}<div class="row"><button class="btn secondary grow sm" data-act="resultid" data-id="${c.id||''}">Details</button><button class="btn secondary grow sm" data-act="chooser" data-dest='${esc(JSON.stringify(c.dest))}' data-id="${c.id||''}">Other app</button></div></div>`;
  if(c.k==='pick')return `<div class="card flush">${c.ids.map(id=>{const x=fav(id);return x?`<button class="lrow" data-act="pickgo" data-id="${x.id}"><span class="circle emoji">${esc(x.emoji)}</span><div class="grow"><div class="t">${esc(x.name)}</div><div class="s">${esc(x.area||x.cat)}</div></div><span class="pill go">Select</span></button>`:''}).join('')}</div>`;
  if(c.k==='link')return `<a class="btn secondary block" href="${esc(c.href)}" target="_blank" rel="noopener">${esc(c.label)}</a>`;
  if(c.k==='actions'){const x=fav(c.id);if(!x)return'';return `<div class="card stack" style="padding:14px"><div class="h3">${esc(x.name)}</div><div class="places" style="margin:0;grid-template-columns:repeat(4,1fr)">
    ${goLink(destOf(x),'app',`<span class="ico emoji" style="background:var(--tint)">🧭</span><span class="nm">Directions</span>`,{id:x.id})}
    <button class="app" data-act="book" data-id="${x.id}"><span class="ico emoji" style="background:var(--tint)">📅</span><span class="nm">Reserve</span></button>
    <button class="app" data-act="order" data-id="${x.id}"><span class="ico emoji" style="background:var(--tint)">🥡</span><span class="nm">Order online</span></button>
    <a class="app" href="${esc(hoursUrl(x))}" target="_blank" rel="noopener"><span class="ico emoji" style="background:var(--tint)">📞</span><span class="nm">Call</span></a></div></div>`}
  if(c.k==='stops')return `<button class="btn primary block" data-act="stops" data-q="${esc(c.q)}">${ic('search')} Find ${esc(c.q)} along your route</button>`;
  if(c.k==='brief')return `<button class="btn primary block" data-act="brief" data-name="${esc(c.name)}" data-id="${c.id||''}">${ic('route')} Open the trip briefing</button>`;
  if(c.k==='paste')return `<button class="btn primary block" data-act="pastesheet">📋 Review pasted address</button>`;
  if(c.k==='placelist'){
    const items=c.places.map(p=>{
      const name=(p.displayName&&p.displayName.text)||'Unknown';
      const addr=(p.formattedAddress||'').split(',').slice(0,2).join(',');
      const rating=p.rating?` · ★ ${p.rating.toFixed(1)}`:'';
      const openNow=p.regularOpeningHours&&p.regularOpeningHours.openNow;
      const badge=openNow===true?`<span class="chip" style="flex-shrink:0;background:rgba(5,150,105,.15);color:#059669">Open</span>`:openNow===false?`<span class="chip gray" style="flex-shrink:0">Closed</span>`:'';
      const dest={name,addr:p.formattedAddress||'',area:'',lat:p.location&&p.location.latitude,lng:p.location&&p.location.longitude};
      const pdata=JSON.stringify({name,cat:'',area:addr,addr:p.formattedAddress||'',emoji:'📍',placeId:p.id,lat:p.location&&p.location.latitude,lng:p.location&&p.location.longitude,rating:p.rating||0,phone:p.nationalPhoneNumber||''});
      return `<button class="lrow" data-act="showplace" data-place='${esc(pdata)}'><span class="circle emoji">📍</span><div class="grow"><div class="t">${esc(name)}</div><div class="s ell">${esc(addr)}${rating}</div></div>${badge}<span class="pill go">${c.navVerb?'Go':'View'}</span></button>`;
    });
    return `<div class="card flush">${items.join('')}</div>`;
  }
  return'';
}
const glyphInline=k=>`<svg viewBox="0 0 24 24" style="width:22px;height:22px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${GLY[k]}</svg>`;
function chatScreen(){
  const empty=!convo.length;
  return subHdr('Ask Roady')+`<div class="msgs" id="msgs">${empty?`<div class="bubble a">${greeting()}, ${esc(S.name)}. Where to? You can say a place, ask a question, or paste a text message with an address.</div><div class="row" style="flex-wrap:wrap;gap:8px">${SUGG.map(s=>`<button class="chip" style="min-height:40px;font-size:14px" data-act="try" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>`:
  convo.map(m=>`<div class="bubble ${m.r}">${m.busy?'<span class="cap">Thinking…</span>':esc(m.t)}</div>${(m.cards||[]).map(cardHtml).join('')}`).join('')}</div>
  <form class="row" style="position:sticky;bottom:0;padding:10px 16px calc(10px);background:linear-gradient(to top,var(--bg) 70%,transparent)" data-form="ask"><button type="button" class="mic" style="width:52px;height:52px;background:var(--grad);box-shadow:var(--gshadow)" data-act="listen" aria-label="Talk">${ic('mic')}</button><input class="input grow" id="q" name="q" autocomplete="off" placeholder="Ask or paste an address" aria-label="Ask Roady"><button class="iconbtn" style="background:var(--surface)" aria-label="Send">${ic('send')}</button></form>`;
}

/* ---- paste detection (16) ---- */
const SUF='Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Way|Place|Pl|Parkway|Pkwy|Highway|Hwy|Circle|Cir|Trail|Trl|Terrace|Ter|Square|Sq';
function findAddresses(text){
  const re=new RegExp(`\\b\\d{1,6}\\s+(?:[NSEW]\\.?\\s+)?(?:[A-Za-z0-9.'\\-]+\\s+){0,4}?(?:${SUF})\\b\\.?(?:\\s*(?:#|Apt\\.?|Suite|Ste\\.?|Unit)\\s*\\w+)?`,'gi');
  const out=[];let m;
  while((m=re.exec(text))){
    let addr=m[0].replace(/\s+/g,' ').trim(),end=re.lastIndex;
    const rest=text.slice(end);
    const t=rest.match(/^,?\s*([A-Z][A-Za-z.'\- ]{1,28}?),?\s+([A-Z]{2})\b(?:\s+(\d{5})(?:-\d{4})?)?/);
    if(t){addr+=`, ${t[1].trim()}, ${t[2]}${t[3]?' '+t[3]:''}`;re.lastIndex=end+t[0].length}
    out.push(addr.replace(/\.$/,''));
  }
  return [...new Set(out)];
}
function pasteSheet(text){
  const addrs=text?findAddresses(text):[];
  const sel=cur().__sel||0;
  let body=`<h2 class="h2">Paste an address</h2><p class="cap" style="margin:4px 0 12px">Roady pulls the address out of a text, email or web page.</p>
  <textarea class="input" id="pastebox" placeholder="Paste text here…" aria-label="Pasted text">${esc(text||'')}</textarea>`;
  if(text&&!addrs.length)body+=`<div class="found" style="margin-top:12px">🤔 I didn’t find a street address in that. Try pasting just the part with the number and street.</div>`;
  if(!addrs.length)body+=`<button class="btn primary block" style="margin-top:12px" data-act="findaddr">Find the address</button>`;
  if(addrs.length){
    body+=`<div class="pastebox" style="margin-top:12px"><div class="faded">${esc(text.length>180?text.slice(0,180)+'…':text)}</div>${addrs.length>1?`<div class="cap" style="margin-bottom:8px">I found ${addrs.length} addresses. Pick one.</div>`:''}
    <div class="stack">${addrs.map((a,i)=>`<button type="button" class="found" style="width:100%;text-align:left;${i===sel?'box-shadow:0 0 0 2px var(--b500)':''}" data-act="pickaddr" data-i="${i}"><span>📍</span><span class="grow">${esc(a)}${addrs.length===1?'<span class="cap" style="display:block;font-weight:400">Use this address?</span>':''}</span></button>`).join('')}</div>
    <label class="lbl" style="margin-top:12px" for="paddr">Edit before using</label><input class="input" id="paddr" value="${esc(addrs[sel]||'')}">
    <div class="row" style="margin-top:12px">${goLink({name:'Pasted address',addr:addrs[sel]||''},'btn primary grow','Go',{})}<button class="btn secondary grow" data-act="saveaddr">Save</button></div></div>`;
  }
  PASTE={text:text||'',addrs,sel};
  sheet(body);
}
let PASTE={text:'',addrs:[],sel:0};

/* ---- result card (12) ---- */
function resultSheet(p){
  ctx.place=p;
  const isFav=!!p.id&&!!fav(p.id);
  const rest=/restaurant|pizza|cafe|coffee|food|grill|bar|kitchen|ice cream/i.test(p.cat||’’)||/🍝|🍕|🥙|☕|🍦|🍽/.test(p.emoji||’’);
  const hasLive=!!p.placeId;
  const callHref=p.phone?`tel:${p.phone}`:hoursUrl(p);
  sheet(`<div class="row" style="align-items:flex-start;margin-bottom:12px"><span class="circle lg emoji">${esc(p.emoji||’📍’)}</span><div class="grow"><h2 class="h2">${esc(p.name)}</h2><div class="cap" style="margin-top:2px">${esc([p.cat,p.area||p.addr].filter(Boolean).join(‘ · ‘))}</div></div><button class="iconbtn sm" data-act="closesheet" aria-label="Close">${ic(‘close’)}</button></div>
  <div class="row" style="flex-wrap:wrap;gap:8px" id="plinfo"><span class="chip gray" id="ph-hrs">${hasLive?’Loading hours…’:’Hours not verified’}</span><span class="chip ${p.rating?’’:’gray’}" id="ph-rat">${p.rating?`★ ${p.rating.toFixed(1)}`:(hasLive?’Loading rating…’:’★ Rating not loaded’)}</span>${p.sample?`<span class="chip warn">Sample place</span>`:’’}</div>
  <div class="stats" style="margin-top:12px"><div><div class="stat">—</div><div class="cap">Drive time</div></div><div><div class="stat">—</div><div class="cap">Distance</div></div><div><div class="stat">—</div><div class="cap">Traffic</div></div></div>
  <p class="cap" style="margin:6px 4px 0">Live drive time and traffic need your GPS. They show here once connected.</p>
  <div class="ans" id="aians" style="margin-top:12px"><span class="cap">Asking Claude…</span></div>
  <div class="row" style="margin-top:14px">${goLink(destOf(p),’btn primary grow’,’Directions’,{id:p.id,lat:p.lat,lng:p.lng})}<a class="btn secondary grow" id="ph-call" href="${esc(callHref)}" target="_blank" rel="noopener">${ic(‘phone’)} Call</a></div>
  <div class="row" style="margin-top:10px"><button class="btn secondary grow" data-act="book" data-id="${p.id||’’}" data-name="${esc(p.name)}">${ic(‘mark’)} Book</button>${rest?`<button class="btn secondary grow" data-act="order" data-id="${p.id||’’}" data-name="${esc(p.name)}">🥡 Order</button>`:’’}<button class="btn secondary grow" data-act="${isFav?’profile’:’savepl’}" data-id="${p.id||’’}">${isFav?’Saved ✓’:’Save’}</button></div>
  <div class="row" style="margin-top:10px"><button class="btn secondary grow sm" data-act="chooser" data-dest=’${esc(JSON.stringify(destOf(p)))}’ data-id="${p.id||’’}">Choose nav app</button><button class="btn secondary grow sm" data-act="brief" data-name="${esc(p.name)}" data-id="${p.id||’’}">Trip briefing</button></div>`);
  if(hasLive&&typeof fetchPlaceDetails===’function’){
    const sig=p.name;
    fetchPlaceDetails(p.placeId).then(d=>{
      if(!d||d.error||ctx.place.name!==sig)return;
      const hrsEl=$(‘#ph-hrs’),ratEl=$(‘#ph-rat’),callEl=$(‘#ph-call’);
      if(hrsEl){const open=d.regularOpeningHours&&d.regularOpeningHours.openNow;hrsEl.textContent=open===true?’Open now’:open===false?’Closed now’:’Hours unknown’;hrsEl.className=`chip${open===true?’ ‘:’gray’}`}
      if(ratEl&&d.rating){ratEl.textContent=`★ ${d.rating.toFixed(1)}${d.userRatingCount?` (${d.userRatingCount.toLocaleString()})`:’’}`; ratEl.className=’chip’}
      if(callEl&&d.nationalPhoneNumber){callEl.href=`tel:${d.nationalPhoneNumber}`;p.phone=d.nationalPhoneNumber}
    });
  }
  if(SAMPLE){
    const sig=p.name;
    SAMPLE.json(`In one or two short sentences, tell a driver what ${p.name}${p.area?’ (‘+p.area+’)’:’’} is known for, using only general knowledge. Never state hours, prices, ratings or phone numbers. Reply as JSON: {"answer":"..."}`,{modelTier:’quick’,cache:true}).then(r=>{const el=$(‘#aians’);if(el&&ctx.place&&ctx.place.name===sig)el.innerHTML=`${esc(r.answer||’’)}<div class="cap" style="margin-top:4px">Claude’s general knowledge, not live data.</div>`}).catch(()=>{const el=$(‘#aians’);if(el)el.innerHTML=’<span class="cap">Claude’s summary isn’t available right now.</span>’});
  }else setTimeout(()=>{const el=$(‘#aians’);if(el)el.innerHTML=’<span class="cap">Claude summaries appear when this page runs inside Claude.</span>’},0);
}

/* ---- navigation chooser (13) + handoff (14) ---- */
let CH={dest:null,app:null,make:false,id:''};
function chooserSheet(dest,id){
  if(dest){CH={dest,app:S.nav,make:false,id:id||''}}else CH={dest:null,app:S.nav,make:true,id:''};
  paintChooser();
}
function paintChooser(){
  const opt=k=>`<button class="navopt ${CH.app===k?'sel':''}" data-act="chpick" data-k="${k}">${glyph(k)}<div class="grow"><div class="h3">${NAVS[k].name}</div><div class="cap">${S.nav===k?'Your default':'Use for this trip'}</div></div>${S.avoid?`<span class="chip ${NAVS[k].partial?'gray':'warn'}">${NAVS[k].partial?'Partial':'Avoids highways'}</span>`:''}</button>`;
  sheet(`<h2 class="h2">${CH.dest?'Navigate with':'Preferred navigation'}</h2><p class="cap" style="margin:4px 0 14px">${CH.dest?`To ${esc(CH.dest.name)}`:'Used when you tap GO or a place.'}</p><div class="stack">${['waze','google','apple'].map(opt).join('')}</div>
  ${S.avoid?`<p class="cap" style="margin:10px 4px 0">Avoid highways is on. Google Maps honors it fully. Waze and Apple Maps only partly, so you may need to set it in the app.</p>`:''}
  ${CH.dest?`<button class="row" style="margin:14px 4px 0;min-height:48px;width:100%;text-align:left" data-act="chmake" role="switch" aria-checked="${CH.make}"><span class="toggle ${CH.make?'on':''}"></span><span>Make ${NAVS[CH.app].name} my default</span></button>
  ${goLink(CH.dest,'btn primary block','Start trip',{app:CH.app,id:CH.id}).replace('<a ','<a data-ch="1" ').replace('style=','style=')}`.replace('class="btn primary block"','class="btn primary block" style="margin-top:14px"'):`<div class="row" style="margin-top:14px;gap:10px"><button class="btn secondary grow" data-act="navtrip" data-k="${CH.app}">Just this trip</button><button class="btn primary grow" data-act="navdefault" data-k="${CH.app}">Make default</button></div>`}`);
}
function handoffScreen(){
  const {dest,app,id,note}=cur().p;const nm=NAVS[app].name;
  return subHdr('Opening '+nm)+`<div class="pad stack" style="margin-top:20px;text-align:center">
  <div class="card stack" style="align-items:center"><div style="display:flex;justify-content:center">${glyph(app,72)}</div><h2 class="h2">Opening ${nm}…</h2><div class="h3">${esc(dest.name)}</div><div class="cap">${esc(dest.addr||dest.area||'')}</div>${note?`<div class="chip">${esc(note)}</div>`:''}</div>
  <p class="cap">Browsers often need a tap to open another app. If ${nm} didn’t open, use the button below.</p>
  ${goLink(dest,'btn primary block',`Open ${nm}`,{app,id})}
  ${S.avoid&&NAVS[app].partial?`<span class="chip warn" style="align-self:center">Avoid highways may need setting in ${nm}</span>`:''}
  <button class="btn secondary block" data-act="chooser" data-dest='${esc(JSON.stringify(dest))}' data-id="${id||''}">Use a different app</button><button class="btn secondary block" data-act="back">Cancel</button></div>`;
}
function matchScreen(){
  const {ids,q}=cur().p;
  return subHdr('Which one?')+`<div class="pad" style="margin-top:16px"><div class="gcard row" style="gap:14px"><span class="mic" style="width:56px;height:56px;box-shadow:none"><span class="emoji" style="font-size:28px">📍</span></span><div><div class="h3">${ids.length} places match “${esc(q)}”</div><div class="sub" style="font-size:14px">Pick one and I’ll start navigation.</div></div></div></div>
  <div class="rows" style="margin-top:14px">${ids.map(id=>{const x=fav(id);return `<div class="lrow" style="min-height:80px"><span class="circle emoji">${esc(x.emoji)}</span><div class="grow"><div class="t">${esc(x.name)}</div><div class="s">${esc(x.area||x.cat)}</div></div><button class="pill go" data-act="pickgo" data-id="${x.id}">Select</button></div>`}).join('')}</div>`;
}

/* ---- briefing (15) ---- */
function timeAdd(hhmm,mins){const [h,m]=hhmm.split(':').map(Number);const d=new Date();d.setHours(h,m+mins,0,0);return d}
const t12=d=>d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
function briefScreen(){
  const {name,id,arrive,mins}=cur().p;
  const x=id?fav(id):null;
  const hot=S.hot.find(h=>h.name===name);
  const typ=mins??(hot&&hot.mins)??'';
  let dep='',summary='';
  if(arrive&&typ){const d=timeAdd(arrive,-Number(typ));dep=`Leave by ${t12(d)} to arrive at ${t12(timeAdd(arrive,0))}`;}
  summary=`Trip briefing for ${name}. ${dep?dep+', based on your typical '+typ+' minute drive. ':'Tell me when you need to arrive and your typical drive time, and I’ll work out when to leave. '}Live weather along the route and traffic aren’t connected in this preview, so I can’t report them yet.`;
  BRIEF=summary;
  const dest=x?destOf(x):{name,addr:hot?hot.addr:''};
  return subHdr('Trip briefing')+`<div class="pad stack" style="margin-top:16px"><div class="gcard row"><span class="mic" style="width:56px;height:56px;box-shadow:none"><span class="emoji" style="font-size:28px">🧭</span></span><div class="grow"><div class="h2 ell">${esc(name)}</div><div class="sub">${dep?esc(dep):'Set your arrival time below'}</div></div></div>
  <form class="card stack" data-form="brief" data-name="${esc(name)}" data-id="${esc(id||'')}"><div class="row"><div class="grow"><label class="lbl" for="b-ar">Arrive by</label><input class="input" id="b-ar" name="arrive" type="time" value="${esc(arrive||'')}"></div><div class="grow"><label class="lbl" for="b-mi">Typical drive (min)</label><input class="input" id="b-mi" name="mins" type="number" min="1" inputmode="numeric" value="${esc(typ)}"></div></div><button class="btn secondary block">Work out departure</button></form>
  <div class="card stack" style="padding:0"><div class="lrow"><span class="circle emoji">🌦️</span><div class="grow"><div class="t">Weather along the route</div><div class="s">Not connected yet</div></div></div><div class="lrow"><span class="circle emoji">🚦</span><div class="grow"><div class="t">Traffic</div><div class="s">Not connected yet</div></div></div><div class="lrow ${dep?'':''}"><span class="circle emoji">🕑</span><div class="grow"><div class="t">Departure</div><div class="s">${dep?esc(dep):'Needs arrival time and drive time'}</div></div></div></div>
  <p class="cap">Warnings from live weather or traffic will get an orange highlight here. Nothing is guessed in the meantime.</p>
  <div class="row"><button class="btn secondary grow" data-act="hear">🔊 Hear it</button>${goLink(dest,'btn primary grow','Start trip',{id})}</div></div>`;
}
let BRIEF='';

/* ---- trips (19) + planner (20) ---- */
function tripsScreen(){
  const r=S.resume,rs=S.recents;
  return subHdr('Trips')+`<div class="pad stack" style="margin-top:16px">
  ${r?`<div class="gcard stack"><div class="h3">Current</div><div class="sub">Heading to ${esc(r.stop)}, then back to ${esc(r.name)}</div>${goLink({name:r.name,addr:r.addr,area:r.area},'btn secondary block','Resume to '+esc(r.name),{id:r.id})}</div>`:`<div class="gcard"><div class="h3">Current</div><div class="sub">No trip in progress. Start one from Home or ask Roady.</div></div>`}
  </div>
  <div class="shead"><h2 class="h2">Planned</h2><button class="link" data-act="planner">New trip ${ic('plus')}</button></div>
  <div class="rows">${S.planned.length?S.planned.map(t=>`<div class="lrow"><span class="circle emoji">🗓️</span><div class="grow"><div class="t ell">${esc(t.name)}</div><div class="s">${t.stops.length} stops</div></div><button class="pill go" data-act="planner" data-id="${t.id}">Open</button><button class="iconbtn sm" data-act="delplan" data-id="${t.id}" aria-label="Delete trip">${ic('trash')}</button></div>`).join(''):'<div class="empty">No planned trips. Tap New trip to chain stops.</div>'}</div>
  <div class="shead"><h2 class="h2">Previous</h2></div>
  <div class="rows">${rs.length?rs.map(x=>`<div class="lrow"><span class="circle emoji">${esc(x.emoji||'📍')}</span><div class="grow"><div class="t ell">${esc(x.name)}</div><div class="s">${esc(new Date(x.t).toLocaleDateString('en-US',{month:'short',day:'numeric'}))} · ${esc(fmtTime(x.t))} · ${esc(NAVS[x.app||'google'].name)}</div></div>${goLink({name:x.name,addr:x.addr,area:x.area},'pill go','Again',{id:x.id})}</div>`).join(''):'<div class="empty">Trips you start show up here.</div>'}</div>`;
}
let PLAN=null;
function plannerScreen(){
  const pl=PLAN;
  const legs=pl.stops.map((s,i)=>{const from=i?pl.stops[i-1].name:'Where you are';
    return `<div class="lrow" style="flex-wrap:wrap"><span class="dot">${i+1}</span><div class="grow"><div class="t ell">${esc(s.name)}</div><div class="s ell">Leg ${i+1}: ${esc(from)} → ${esc(s.name)}</div></div>
    <div class="reorder"><button data-act="pmv" data-i="${i}" data-d="-1" aria-label="Move up">${ic('up')}</button><button data-act="pmv" data-i="${i}" data-d="1" aria-label="Move down">${ic('down')}</button><button data-act="prm" data-i="${i}" aria-label="Remove stop">${ic('close')}</button></div>
    <div style="width:100%">${goLink({name:s.name,addr:s.addr,area:''},'btn primary sm block',`Start leg ${i+1}`,{origin:i?(pl.stops[i-1].addr||pl.stops[i-1].name):''})}</div></div>`}).join('');
  const favOpts=S.favs.map(f=>`<option value="${f.id}">${esc(f.name)}</option>`).join('');
  return subHdr('Multi-stop')+`<div class="pad stack" style="margin-top:16px"><input class="input" id="pl-name" value="${esc(pl.name)}" placeholder="Trip name" aria-label="Trip name">
  <div class="rows" style="margin:0">${legs||'<div class="empty">Add your first stop below.</div>'}</div>
  <p class="cap">Nav apps run one destination at a time, so each leg starts on its own. ${S.nav==='waze'?'Waze takes the destination only.':''}</p>
  <form class="card stack" data-form="addstop"><div class="row"><select class="input grow" name="fav" aria-label="Add a saved place"><option value="">Add a saved place…</option>${favOpts}</select></div><div class="row"><input class="input grow" name="addr" placeholder="Or type an address or place"><button class="btn primary sm">Add</button></div></form>
  <button class="btn secondary block" data-act="saveplan">Save trip</button></div>`;
}

/* ---- mid-route stops (21) + resume (22) ---- */
function stopsScreen(){
  const q=cur().p.q||'Tim Hortons';
  const lt=lastTrip();
  const rows=[0,1,2].map(i=>`<div class="lrow"><span class="circle emoji">☕</span><div class="grow"><div class="t">${esc(q)} · stop ${i+1}</div><div class="s">Exit · distance off highway · added minutes</div></div>${goLinkStop(q,lt)}</div>`).join('');
  return subHdr('Find a stop')+`<div class="pad stack" style="margin-top:16px"><div class="gcard"><div class="h2">${esc(q)}</div><div class="sub">Ahead on your route, nearest first</div></div>
  <div class="card warnrow stack" style="padding:14px 16px"><div class="h3">Needs live GPS</div><div class="s">Roady can’t read your location or highway in this preview, so it can’t rank stops ahead of you. Layout below is a sample. The button opens a live “${esc(q)}” search in ${NAVS[S.nav].name}.</div></div>
  <span class="badge-demo" style="align-self:flex-start">Sample layout</span></div>
  <div class="rows" style="margin-top:10px">${rows}</div>
  <p class="cap pad" style="margin-top:10px">Nav apps can’t add a stop to a running route. Tapping Stop here starts a fresh trip, and Roady keeps a Resume button for ${esc(lt?lt.name:'your original destination')}.</p>`;
}
function goLinkStop(q,lt){
  return `<a class="pill go" href="${esc(searchUrl(S.nav,q))}" target="_blank" rel="noopener" data-stop="${esc(q)}">Stop here</a>`;
}
function resumeSheet(){
  const r=S.resume;if(!r)return;
  sheet(`<div class="row" style="margin-bottom:12px"><span class="circle lg emoji">☕</span><div class="grow"><h2 class="h2">Heading to ${esc(r.stop)}</h2><div class="cap">Started as a fresh trip in ${NAVS[S.nav].name}</div></div></div>
  ${goLink({name:r.name,addr:r.addr,area:r.area},'btn primary block','Resume to '+esc(r.name),{id:r.id})}<button class="btn secondary block" style="margin-top:10px" data-act="clearresume">Not now</button>`);
}

/* ---- booking (24), order (25), call (26–28) ---- */
let BK=null,OR=null,CALL=null;
const WORDS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,a:1,an:1};
function parseBooking(t){
  t=t.toLowerCase();const out={};
  let m=t.match(/(?:for|party of)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/);if(m)out.party=WORDS[m[1]]||+m[1];
  const d=new Date();
  if(/\btomorrow\b/.test(t)){d.setDate(d.getDate()+1);out.date=d.toISOString().slice(0,10)}
  else if(/\b(today|tonight)\b/.test(t))out.date=d.toISOString().slice(0,10);
  else{const days=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];const w=days.findIndex(x=>t.includes(x));if(w>=0){let diff=(w-d.getDay()+7)%7||7;d.setDate(d.getDate()+diff);out.date=d.toISOString().slice(0,10)}}
  m=t.match(/\b(?:at|around)?\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?!\d)/g);
  const tm=t.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/);
  if(tm){let h=+tm[1];const mi=tm[2]||'00';const ap=(tm[3]||'').replace(/\./g,'');if(ap==='pm'&&h<12)h+=12;if(ap==='am'&&h===12)h=0;if(!ap&&h<=10)h+=12;out.time=String(h).padStart(2,'0')+':'+mi}
  return out;
}
function bookScreen(){
  const b=BK;const x=b.id?fav(b.id):null;
  const t12s=b.time?t12(timeAdd(b.time,0)):'—';
  const ds=b.date?new Date(b.date+'T12:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}):'—';
  return subHdr('Reserve')+`<div class="pad stack" style="margin-top:16px"><div class="gcard row"><span class="mic" style="width:56px;height:56px;box-shadow:none"><span class="emoji" style="font-size:28px">${esc(x?x.emoji:'🍽️')}</span></span><div class="grow"><div class="h2 ell">${esc(b.name)}</div><div class="sub">Table for ${b.party} · ${esc(ds)} · ${esc(t12s)}</div></div></div>
  <form class="card stack" data-form="bkvoice"><label class="lbl" for="bk-say">Say or type it</label><div class="row"><input class="input grow" id="bk-say" name="say" placeholder="Table for 4 tomorrow at 7"><button type="button" class="iconbtn sm" style="background:var(--grad);color:#fff" data-act="listen" data-target="book" aria-label="Speak">${ic('mic')}</button></div><button class="btn secondary block">Fill from that</button></form>
  <form class="card stack" data-form="bkform"><div class="row"><div class="grow"><label class="lbl" for="bk-p">Party size</label><div class="row"><button type="button" class="iconbtn sm" data-act="party" data-d="-1" aria-label="Fewer">−</button><div class="h2 grow" style="text-align:center">${b.party}</div><button type="button" class="iconbtn sm" data-act="party" data-d="1" aria-label="More">+</button></div></div></div>
  <div class="row"><div class="grow"><label class="lbl" for="bk-d">Date</label><input class="input" id="bk-d" name="date" type="date" value="${esc(b.date)}"></div><div class="grow"><label class="lbl" for="bk-t">Time</label><input class="input" id="bk-t" name="time" type="time" value="${esc(b.time)}"></div></div></form>
  <div class="card stack"><div class="h3">How to book</div>
  <a class="btn secondary block" href="https://www.opentable.com/s?term=${encodeURIComponent(b.name)}&covers=${b.party}${b.date&&b.time?`&dateTime=${b.date}T${b.time}`:''}" target="_blank" rel="noopener">Check OpenTable</a>
  <p class="cap">Live open times appear here when a booking provider is connected. Until then this opens OpenTable’s own page.</p>
  <button class="btn primary block" data-act="callconfirm" data-kind="book">📞 No online booking? Have Roady call</button></div></div>`;
}
function orderScreen(){
  const o=OR;const x=o.id?fav(o.id):null;
  return subHdr('Order')+`<div class="pad stack" style="margin-top:16px"><div class="gcard"><div class="h2 ell">${esc(o.name)}</div><div class="sub">Pickup order by phone</div></div>
  ${x&&x.usual?`<div class="card stack"><div class="h3">Your saved usual</div><div class="body" style="white-space:pre-wrap">${esc(x.usual)}</div><button class="btn secondary block" data-act="useusual">Use this as my order</button></div>`:`<div class="card"><div class="h3">No usual order saved</div><div class="cap">Roady won’t guess one. Add items below, then save them as your usual if you like.</div></div>`}
  <div class="card stack"><div class="h3">Items</div>${o.items.map((it,i)=>`<div class="row"><span class="dot">${it.qty}</span><div class="grow"><div class="t" style="font-weight:600;color:var(--head)">${esc(it.name)}</div>${it.mods?`<div class="cap">${esc(it.mods)}</div>`:''}</div><button class="iconbtn sm" data-act="rmitem" data-i="${i}" aria-label="Remove">${ic('close')}</button></div>`).join('')||'<div class="cap">Nothing added.</div>'}
  <form class="stack" data-form="additem"><div class="row"><input class="input grow" name="name" placeholder="Item" required aria-label="Item"><input class="input" style="width:72px" name="qty" type="number" min="1" value="1" aria-label="Quantity"></div><input class="input" name="mods" placeholder="Changes, no onions, sauce on the side" aria-label="Modifiers"><button class="btn secondary block">Add item</button></form></div>
  <form class="card stack" data-form="orderpick"><div class="h3">Pickup</div><div class="row"><div class="grow"><label class="lbl" for="o-n">Name</label><input class="input" id="o-n" name="pn" value="${esc(o.pn)}"></div><div class="grow"><label class="lbl" for="o-t">Time</label><input class="input" id="o-t" name="pt" type="time" value="${esc(o.pt)}"></div></div>
  <div class="cap">Price: unknown until the restaurant confirms. Substitutions will be asked about before anything is accepted.</div>
  <button class="btn primary block" ${o.items.length?'':'disabled'}>Review order</button></form></div>`;
}
function orderReview(){
  const o=OR;
  sheet(`<h2 class="h2">Review your order</h2><div class="card stack" style="margin-top:12px">${o.items.map(it=>`<div class="row between"><div>${it.qty} × ${esc(it.name)}${it.mods?`<div class="cap">${esc(it.mods)}</div>`:''}</div></div>`).join('')}<div class="divider"></div><div class="cap">Pickup under “${esc(o.pn)}”${o.pt?' at '+esc(t12(timeAdd(o.pt,0))):''} · Price confirmed by the restaurant</div></div>
  <button class="btn primary block" style="margin-top:14px" data-act="callconfirm" data-kind="order">Approve, then confirm the call</button><button class="btn secondary block" style="margin-top:10px" data-act="saveusual">Save as my usual order</button><button class="btn secondary block" style="margin-top:10px" data-act="closesheet">Edit order</button>`);
}
function callConfirmScreen(){
  const {kind,name,summary}=CALL;
  return subHdr('Confirm call')+`<div class="pad stack" style="margin-top:16px"><div class="card stack"><div class="row"><span class="circle lg emoji">🤖</span><div class="grow"><div class="h3">An AI will make this call</div><div class="cap">It says so at the start: “I’m an AI assistant calling on behalf of ${esc(S.name)}.”</div></div></div></div>
  <div class="card stack"><div class="row between"><span class="cap">Restaurant</span><b class="h3">${esc(name)}</b></div><div class="divider"></div><div class="cap">Request</div><div class="h3" style="font-weight:500">${esc(summary)}</div><div class="divider"></div>
  <label class="lbl" for="c-ph">Restaurant phone number (needed to dial)</label><input class="input" id="c-ph" type="tel" inputmode="tel" placeholder="(248) 555-0100" value="${esc(CALL.phone||'')}">
  <div class="cap">Estimated cost: not available in this preview. Monthly call budget $${esc(S.budget)}, $${S.spent.toFixed(2)} used.</div></div>
  <div class="card warnrow stack" style="padding:14px 16px"><span class="badge-demo" style="align-self:flex-start">Preview only</span><div class="s">Tapping Start call runs a simulation. No call is placed here. In the full app, Twilio dials and Grok’s voice agent talks only after this tap.</div></div>
  <button class="btn primary block" data-act="startcall">📞 Start call</button><button class="btn secondary block" data-act="back">Cancel</button></div>`;
}
const STEPS=['Dialing','Talking to host','Result'];
function callLiveScreen(){
  const st=CALL.step;
  const caps=CALL.caps.map(c=>`<div class="bubble ${c.r==='ai'?'a':'u'}" style="max-width:92%;${c.r==='ai'?'':'background:var(--tint);color:var(--head);margin-left:auto'}">${esc(c.t)}</div>`).join('');
  return subHdr('Live call')+`<div class="pad stack" style="margin-top:16px"><span class="badge-demo" style="align-self:flex-start">Simulation, no call placed</span>
  <div class="card">${STEPS.map((s,i)=>`<div class="step"><span class="dot ${i<st?'done':i===st?'cur':''}">${i<st?'✓':i+1}</span><div class="h3" style="font-weight:${i===st?700:500}">${s}${i===st&&i<2?'…':''}</div></div>`).join('')}</div>
  <div class="card stack"><div class="h3">Live captions</div>${caps||'<div class="cap">Waiting for the line…</div>'}</div>
  <button class="btn danger block" data-act="hangup">End call</button></div>`;
}
function callResultScreen(){
  const r=CALL.result;
  return subHdr('Call result')+`<div class="pad stack" style="margin-top:16px"><span class="badge-demo" style="align-self:flex-start">Simulated result</span>
  <div class="gcard stack"><div class="h2">${esc(r.title)}</div><div class="sub">${esc(r.sub)}</div></div>
  ${r.alt?`<div class="row"><button class="btn primary grow" data-act="acceptalt">Accept ${esc(r.alt)}</button><button class="btn secondary grow" data-act="declinealt">Decline</button></div>`:`<a class="btn secondary block" href="${esc(r.cal)}" target="_blank" rel="noopener">📅 Add to Google Calendar</a>${CALL.id&&fav(CALL.id)?goLink(destOf(fav(CALL.id)),'btn primary block','Directions',{id:CALL.id}):''}`}
  <button class="btn secondary block" data-act="tab" data-t="home">Done</button></div>`;
}

/* ---- Me / advanced settings (29) ---- */
function meScreen(){
  const tg=(label,on,act,sub)=>`<button class="row between" style="width:100%;min-height:56px;text-align:left" data-act="${act}" role="switch" aria-checked="${on}"><div><div class="h3">${label}</div>${sub?`<div class="cap">${sub}</div>`:''}</div><span class="toggle ${on?'on':''}"></span></button>`;
  const hot=S.hot.map((h,i)=>`<div class="card stack" style="padding:14px"><div class="row"><input class="input" style="width:64px;text-align:center" value="${esc(h.emoji)}" maxlength="4" data-chg="hot" data-i="${i}" data-f="emoji" aria-label="Emoji"><input class="input grow" value="${esc(h.name)}" data-chg="hot" data-i="${i}" data-f="name" aria-label="Name">${S.hot.length>3?`<button class="iconbtn sm" data-act="rmhot" data-i="${i}" aria-label="Remove">${ic('close')}</button>`:''}</div>
  <input class="input" value="${esc(h.addr)}" placeholder="Address" data-chg="hot" data-i="${i}" data-f="addr" aria-label="Address"><input class="input" type="number" min="1" inputmode="numeric" value="${esc(h.mins)}" placeholder="Typical drive minutes (optional)" data-chg="hot" data-i="${i}" data-f="mins" aria-label="Typical drive minutes"></div>`).join('');
  return subHdr('Me')+`<div class="pad stack" style="margin-top:16px">
  <div class="card row"><div class="avatar emoji" style="width:56px;height:56px;font-size:30px">🧔</div><div class="grow"><label class="lbl" for="me-n">Your name</label><input class="input" id="me-n" value="${esc(S.name)}" data-chg="name"></div></div>
  <div class="card stack"><h3 class="h3">Default navigation</h3><div class="seg">${['waze','google','apple'].map(k=>`<button class="${S.nav===k?'on':''}" data-act="setnav" data-k="${k}">${NAVS[k].name}</button>`).join('')}</div>${tg('Avoid highways',S.avoid,'toggleavoid','Google Maps honors it fully. Waze and Apple Maps only partly.')}</div>
  <div class="card stack"><h3 class="h3">Appearance</h3>${tg('Dark Mode',S.theme==='dark','toggledark','')}${tg('Drive Mode',S.drive,'toggledrive','Larger targets, fewer controls. Turn it on yourself, browsers can’t tell when you’re driving.')}<div class="seg">${Object.keys(TMPL).map(t=>`<button class="${S.template===t?'on':''}" data-act="settemplate" data-t="${t}">${TMPL[t]}</button>`).join('')}</div></div>
  <div><h3 class="h3" style="margin:4px 4px 10px">Hot buttons (3 or 4)</h3><div class="stack">${hot}${S.hot.length<4?`<button class="btn secondary block" data-act="addhot">${ic('plus')} Add a fourth</button>`:''}</div></div>
  <div class="card stack"><h3 class="h3">Voice</h3>${tg('Speak answers aloud',S.voiceOn,'togglevoice',DICT?'Microphone is available here.':'Voice input isn’t available in this browser. Typing works everywhere.')}</div>
  <div class="card stack"><h3 class="h3">AI phone calls</h3><label class="lbl" for="me-b">Monthly call budget (USD)</label><input class="input" id="me-b" type="number" min="0" step="1" value="${esc(S.budget)}" data-chg="budget"><div class="cap">Suggested $10–15. Used this month: $${S.spent.toFixed(2)}. Calls never start without your tap.</div></div>
  <div class="card stack"><h3 class="h3">Memory and privacy</h3><div class="cap">${S.favs.length} favorites · ${S.recents.length} recent trips · ${S.favs.reduce((n,f)=>n+(f.visits||[]).length,0)} confirmed visits. Stored in this browser only${persistOK?'':' (saving is blocked here, so changes last until you close the page)'}.</div>
  <button class="btn secondary block" data-act="tab" data-t="favs">View and edit favorites</button><button class="btn secondary block" data-act="clearrecents">Clear recent trips</button><button class="btn danger block" data-act="wipe">Delete all my Roady data</button></div>
  <div class="card stack"><h3 class="h3">About this preview</h3><div class="row">${logoImg('dlogo')}<div class="cap grow">Same road-and-pin icon is used for the app icon, the favicon and the home-screen icon.</div></div><div class="cap">Needs live services before they show real numbers: GPS and route time, open hours and ratings, weather and traffic, booking providers, and the Grok + Twilio phone agent. Anything unavailable shows “—” or “Not connected”.</div><button class="btn secondary block" data-act="redo">Run first-time setup again</button></div></div>`;
}

/* ---- onboarding (30) ---- */
let OB={step:0};
function onboardScreen(){
  const s=OB.step,dots=`<div class="row" style="justify-content:center;gap:8px;margin:14px 0">${[0,1,2].map(i=>`<span style="width:${i===s?28:8}px;height:8px;border-radius:99px;background:${i<=s?'var(--b500)':'var(--div)'}"></span>`).join('')}</div>`;
  let body='';
  if(s===0)body=`<div class="stack" style="text-align:center"><div class="h1">Welcome, ${esc(S.name)}.</div><p>Roady remembers your places, finds what you need, and opens the nav app you like. Three quick steps.</p><div class="gcard row" style="text-align:left"><span class="mic" style="box-shadow:none;width:56px;height:56px"><span class="emoji" style="font-size:28px">🎙️</span></span><div><div class="h3">Talk or type</div><div class="sub" style="font-size:14px">“Take me to work”, “Costco”, “I parked here”.</div></div></div></div>`;
  if(s===1)body=`<div class="h2" style="margin-bottom:4px">Set your hot buttons</div><p class="cap" style="margin-bottom:12px">One tap starts navigation. You can change these any time.</p><div class="stack">${S.hot.slice(0,3).map((h,i)=>`<div class="card row" style="padding:14px"><span class="circle lg emoji">${esc(h.emoji)}</span><div class="grow"><label class="lbl" for="ob${i}">${esc(h.name)}</label><input class="input" id="ob${i}" value="${esc(h.addr)}" placeholder="Street, city, state" data-chg="hot" data-i="${i}" data-f="addr"></div></div>`).join('')}</div>`;
  if(s===2)body=`<div class="h2" style="margin-bottom:4px">Pick your nav app</div><p class="cap" style="margin-bottom:12px">Roady opens it for you. Say “using Waze” to override once.</p><div class="stack">${['waze','google','apple'].map(k=>`<button class="navopt ${S.nav===k?'sel':''}" data-act="setnav" data-k="${k}">${glyph(k)}<div class="grow"><div class="h3">${NAVS[k].name}</div></div>${S.nav===k?`<span class="chip">Default</span>`:''}</button>`).join('')}</div>`;
  return `<div class="full" style="padding:max(28px,env(safe-area-inset-top)) 24px 28px;display:flex;flex-direction:column">${logoImg('oblogo')}${dots}<div class="grow">${body}</div><div class="stack"><button class="btn primary block" data-act="obnext">${s===2?'Start using Roady':'Continue'}</button><button class="btn secondary block" data-act="obskip">Skip for now</button></div></div>`;
}

/* ---- router ---- */
const SCREENS={home:homeScreen,favs:favsScreen,chat:chatScreen,trips:tripsScreen,me:meScreen,customize:customizeScreen,profile:profileScreen,handoff:handoffScreen,match:matchScreen,brief:briefScreen,planner:plannerScreen,stops:stopsScreen,book:bookScreen,order:orderScreen,callconfirm:callConfirmScreen,calllive:callLiveScreen,callresult:callResultScreen};
function render(){
  const app=$('#app'),c=cur();
  document.documentElement.setAttribute('data-theme',S.theme);
  app.className='t-'+S.template+(S.drive?' drive':'');
  const isRoot=stack.length===1&&ROOT[tab]===c.s;
  $('#scroll').innerHTML=(SCREENS[c.s]||homeScreen)();
  $('#tabs').innerHTML=tabbar();
  $('#tabs').style.display=isRoot||['customize'].includes(c.s)?'flex':'none';
  if(!S.onboarded)$('#scroll').insertAdjacentHTML('beforeend',onboardScreen());
  paintLayer();
  if(c.s==='chat'){const m=$('#msgs');const sc=$('#scroll');sc.scrollTop=sc.scrollHeight}
}
