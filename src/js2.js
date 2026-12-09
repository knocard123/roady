/* ===== Screens ===== */
let stack=[{s:'home',p:{}}],tab='home',editMode=false,LAYER='',convo=[],ctx={place:null},TOAST=null,LISTEN=null;
const cur=()=>stack[stack.length-1];
const ROOT={home:'home',favs:'favs',search:'chat',trips:'trips',me:'me'};
let ASK=null,ASKOPEN=false;
function go(s,p={}){LAYER='';ASKOPEN=false;stack.push({s,p});render();$('#scroll').scrollTop=0}
function back(){LAYER='';ASKOPEN=false;if(stack.length>1)stack.pop();render()}
/* home is the only root now; every other "tab" opens on top of it so Back always returns home */
function setTab(t){LAYER='';ASKOPEN=false;tab='home';editMode=false;stack=t==='home'?[{s:'home',p:{}}]:[{s:'home',p:{}},{s:ROOT[t],p:{}}];render();$('#scroll').scrollTop=0}
function sheet(html,cls=''){ASKOPEN=false;LAYER=`<div class="scrim" data-act="closesheet"></div><div class="sheet ${cls}" role="dialog"><div class="grab"></div>${html}</div>`;paintLayer()}
function closeSheet(){LAYER='';ASKOPEN=false;paintLayer()}
function paintLayer(){$('#layer').innerHTML=(ASKOPEN?askHtml():LAYER)+(LISTEN||'')+(TOAST||'');$('#app').classList.toggle('listening',!!LISTEN)}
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
  return `<button class="bbtn" data-act="markplace"><img src="${UI.mark}" alt="">Mark This Place</button>
  <button class="bigmic xl" data-act="listen" aria-label="Talk to Roady">${ic('mic')}</button><button class="kbbtn" data-act="typeask" aria-label="Type to Roady instead"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M8 14h8"/></svg></button>
  <button class="bbtn" data-act="tab" data-t="trips"><img src="${UI.hist}" alt="">History</button>`;
}
/* the little sound-wave under "Ask Roady anything": blue at rest, yellow and moving while you talk */
const WAVE=[3,5,4,7,5,9,13,18,24,28,24,18,13,9,6,8,5,4,3];
const waveHtml=(cls='')=>`<span class="wave ${cls}" aria-hidden="true"><b></b><b></b>${WAVE.map((h,i)=>`<i style="--h:${h}px;--i:${i}"></i>`).join('')}<b></b><b></b></span>`;
const truckRoadHtml=()=>`<div class="truck-road" aria-hidden="true"><svg viewBox="0 0 260 52" xmlns="http://www.w3.org/2000/svg"><rect class="tr-road" x="0" y="34" width="260" height="18" rx="9" fill="var(--div)"/><line x1="20" y1="43" x2="50" y2="43" stroke="var(--cap)" stroke-width="2" stroke-dasharray="6 8" opacity=".5"/><line x1="70" y1="43" x2="100" y2="43" stroke="var(--cap)" stroke-width="2" stroke-dasharray="6 8" opacity=".5"/><line x1="120" y1="43" x2="150" y2="43" stroke="var(--cap)" stroke-width="2" stroke-dasharray="6 8" opacity=".5"/><line x1="170" y1="43" x2="200" y2="43" stroke="var(--cap)" stroke-width="2" stroke-dasharray="6 8" opacity=".5"/><line x1="220" y1="43" x2="250" y2="43" stroke="var(--cap)" stroke-width="2" stroke-dasharray="6 8" opacity=".5"/><g class="tr-truck"><rect x="0" y="6" width="52" height="22" rx="4" fill="#3BA1D2"/><rect x="36" y="2" width="20" height="20" rx="3" fill="#2B8DB8"/><rect x="40" y="5" width="12" height="10" rx="2" fill="#A8E0F8" opacity=".8"/><rect x="4" y="12" width="28" height="12" rx="2" fill="#2B8DB8"/><circle cx="14" cy="30" r="5" fill="#334155"/><circle cx="14" cy="30" r="2.5" fill="#94A3B8"/><circle cx="42" cy="30" r="5" fill="#334155"/><circle cx="42" cy="30" r="2.5" fill="#94A3B8"/><rect x="52" y="16" width="4" height="3" rx="1" fill="#EF4444" opacity=".7"/></g></svg></div>`;

/* ---- home ---- */
function voiceCard(ph){
  return `<section class="gcard voice"><div class="vrow"><button class="mic" data-act="listen" aria-label="Tap to talk">${ic('mic')}</button><div class="grow"><div class="h2">Where are we going?</div><div class="sub">Say it or type it.</div></div></div>
  <form class="vsearch" data-form="ask">${ic('search')}<input id="q" name="q" type="text" autocomplete="off" enterkeyhint="go" placeholder="${esc(ph||'Try “Carrie Cerino’s” or “Costco”…')}" aria-label="Where are we going?"><button class="send" aria-label="Go">${ic('arrow')}</button></form></section>`;
}
const navInd=()=>`<button class="navind" data-act="navsheet" aria-label="Preferred navigation app">${glyph(S.nav,28)}Using ${NAVS[S.nav].name}${ic('chev','chev')}</button>`;
function hotRow(){
  const hs=hotN();
  return `<div class="hot ${hs.length===4?'n4':''}" style="--n:${hs.length}">`+hs.map(h=>{
    const rvMode=h.id==='rv';
    const inner=`${emo(h.emoji)}${esc(h.name)}<small>${rvMode?'Quick menu':h.addr?(h.mins?esc(h.mins)+' min typical':'Tap to go'):'Set address'}</small>`;
    return rvMode?`<button class="hotbtn" data-act="rvmenu">${inner}</button>`:h.addr?goLink({name:h.name,addr:h.addr},'hotbtn',inner,{})+'' :`<button class="hotbtn" data-act="edithot" data-id="${h.id}">${inner}</button>`;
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
/* Recent Places tiles: visit counts come from your own trip history */
const RECENT_CATS=[
  {k:'gas',label:'Gas',q:'gas station',re:/gas|fuel|shell|speedway|marathon|sunoco|\bbp\b|mobil|exxon|citgo/i},
  {k:'food',label:'Restaurants',q:'restaurants',re:/restaurant|italian|lebanese|grill|diner|kitchen|bistro|cafe|food|shawarma|steak|sushi|taco|burger/i},
  {k:'pizza',label:'Pizza',q:'pizza',re:/pizza/i},
  {k:'shop',label:'Shopping',q:'shopping',re:/shop|store|warehouse|costco|target|walmart|mall|market|five below|outlet/i},
  {k:'park',label:'Parking',q:'parking',re:/parking|garage|parked/i}
];
function visitCount(c){
  const trips=S.recents.filter(r=>{const f=r.id?fav(r.id):null;return c.re.test([r.name,f&&f.cat].join(' '))}).length;
  const visits=S.favs.filter(f=>c.re.test([f.name,f.cat].join(' '))).reduce((n,f)=>n+(f.visits||[]).length,0);
  return trips+visits;
}
function tile(img,label,sub,attrs){return `<button class="tile" ${attrs}><img src="${img}" alt=""><span class="tl">${esc(label)}</span>${sub?`<span class="ts">${esc(sub)}</span>`:''}</button>`}
/* Home · Work · Favorites, three equal buttons under the Ask bar */
function trioRow(){
  const art={'🏠':UI.home,'💼':UI.work};
  const hot=S.hot.slice(0,2).map(h=>{
    const inner=`${art[h.emoji]?`<img src="${art[h.emoji]}" alt="">`:`<span class="emoji dem">${esc(h.emoji)}</span>`}<span class="dl">${esc(h.name)}</span><small>${h.addr?'Tap to go':'Set address'}</small>`;
    return h.addr?goLink({name:h.name,addr:h.addr},'tribtn',inner,{}).replace('<a ','<a data-lp="1" '):`<button class="tribtn" data-lp="1" data-act="edithot" data-id="${h.id}">${inner}</button>`;
  }).join('');
  const rv=S.hot.find(h=>h.id==='rv');
  const third=rv
    ?`<button class="tribtn" data-act="rvmenu"><img src="${UI.rv}" alt=""><span class="dl">RV</span><small>Quick menu</small></button>`
    :`<button class="tribtn" data-act="tab" data-t="favs"><img src="${UI.fav}" alt=""><span class="dl">Favorites</span><small>${S.favs.length} saved</small></button>`;
  return `<div class="trio">${hot}${third}</div>`;
}
let WX=null;
const WMO=(c,day=1)=>c===0?(day?'Sunny':'Clear'):c<=2?'Partly Cloudy':c===3?'Cloudy':c<=48?'Foggy':c<=57?'Drizzle':c<=67?'Rain':c<=77?'Snow':c<=82?'Showers':'Storms';
let WX_ERR=false;
const commuteHot=()=>{const w=S.hot.find(h=>h.id==='w'&&h.addr),h=S.hot.find(h=>h.id==='h'&&h.addr);return (new Date().getHours()<12?w||h:h||w)||S.hot.find(x=>x.addr)||null};
/* weather lives in a small pill on the header; the middle bar is just traffic */
function wxPill(){
  return `<button class="wxbar" data-act="wx" aria-label="Weather, tap for forecast"><img src="${UI.sun}" alt="">${WX?`<b>${WX.t}°</b><span>${esc(WX.desc)}</span><i>·</i><span class="wxcity">${esc(WX.city)}</span>`:`<span>${WX_ERR?'Weather unavailable · tap to retry':'Getting local weather…'}</span>`}</button>`;
}
function trafficBar(){
  const ch=commuteHot();
  return `<button class="wx tbar" data-act="traffichome"><img class="wxc" src="${UI.cars}" alt=""><span class="wxt"><b>Traffic delays &amp; closures</b><span>${ch?'Your drive to '+esc(ch.name):'Around you'}</span></span><span class="tcheck">Check</span></button>`;
}
const trafficMapUrl=(ll,app)=>app==='waze'?`https://waze.com/ul?ll=${ll}&zoom=12`:app==='apple'?`https://maps.apple.com/?ll=${ll}&z=12`:`https://www.google.com/maps/@?api=1&map_action=map&center=${ll}&zoom=12&layer=traffic`;
const trafficBtn=(dest,cls='btn secondary grow sm',label='🚦 Check traffic')=>`<button class="${cls}" data-act="traffic" data-dest='${esc(JSON.stringify(dest))}'>${label}</button>`;
/* live traffic: Google Routes API gives drive time, delay and slow/jammed stretches; Leaflet draws them on an OpenStreetMap map */
function trafficSheet(dest){
  const app=sessionNav||S.nav;
  sheet(`<div class="row" style="align-items:flex-start;margin-bottom:10px"><div class="grow"><h2 class="h2">Traffic to ${esc(dest.name)}</h2><div class="cap" id="tr-sub" style="font-size:14px;margin-top:2px">Checking live traffic…</div></div><button class="iconbtn sm" data-act="closesheet" aria-label="Close">${ic('close')}</button></div>
  <div id="tmap" class="tmap"><div class="tmsg">${waveHtml('busy')}</div></div>
  <div class="tlegend"><span><i class="ok"></i>Clear</span><span><i class="slow"></i>Slow</span><span><i class="jam"></i>Jammed</span></div>
  <div class="pfacts" style="margin-top:10px"><div id="tr-min"><b>—</b><span>Drive time</span></div><div id="tr-mi"><b>—</b><span>Distance</span></div><div id="tr-z"><b>—</b><span>Slow zones</span></div></div>
  <div style="margin-top:12px">${goLink(dest,'btn primary block gobig',`${glyphInline(app)} Go now in ${NAVS[app].name}`,{app})}</div>
  <p class="cap" style="margin:8px 4px 0">${S.avoid?'This route avoids highways, matching your setting.':'Fastest route right now, including highways.'}</p>`);
  const fail=msg=>{const sub=$('#tr-sub'),map=$('#tmap');if(sub)sub.textContent=msg;if(map)map.innerHTML=`<div class="tmsg"><a class="btn secondary" href="${esc(searchUrl(app,dest.addr||dest.name))}" target="_blank" rel="noopener">Open ${esc(dest.name)} in ${NAVS[app].name}</a></div>`};
  if(!GAPI_KEY){fail('Live traffic needs the Google key, which is added on the live site.');return}
  computeRoute(dest).then(async r=>{
    if(!$('#tmap'))return;
    if(r.error){fail(r.error==='nogps'?'Allow location so Roady can check your route.':r.error==='disabled'?'Turn on the Routes API for your Google key to see live traffic.':r.error==='noroute'?'Couldn’t find a driving route there.':'Traffic isn’t available right now.');return}
    const lv=trafficLevel(r),delay=Math.max(0,Math.round((r.dur-r.base)/60)),zones=r.zones.filter(z=>z.speed&&z.speed!=='NORMAL').length;
    $('#tr-sub').innerHTML=`<span class="tlvl ${lv.k}">${lv.label} traffic</span> ${delay?`· about ${delay} min slower than usual`:'· moving normally'}`;
    const set=(id,v)=>{const el=$('#'+id);if(el)el.querySelector('b').textContent=v};
    set('tr-min',fmtDur(r.dur));set('tr-mi',(r.meters/1609.34).toFixed(1)+' mi');set('tr-z',String(zones));
    try{await loadLeaflet()}catch(e){$('#tmap').innerHTML='<div class="tmsg cap">The map couldn’t load. The numbers above are live.</div>';return}
    const el=$('#tmap');if(!el)return;el.innerHTML='';
    const m=L.map(el,{zoomControl:false,attributionControl:true});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
    L.polyline(r.pts,{color:'#fff',weight:10,opacity:.95}).addTo(m);
    L.polyline(r.pts,{color:'#22C55E',weight:6}).addTo(m);
    r.zones.forEach(z=>{if(!z.speed||z.speed==='NORMAL')return;const a=z.startPolylinePointIndex||0,b=z.endPolylinePointIndex==null?r.pts.length-1:z.endPolylinePointIndex;L.polyline(r.pts.slice(a,b+1),{color:z.speed==='TRAFFIC_JAM'?'#DC2626':'#F59E0B',weight:7}).addTo(m)});
    L.circleMarker(r.pts[0],{radius:7,color:'#fff',weight:3,fillColor:'#2563EB',fillOpacity:1}).addTo(m).bindTooltip('You');
    L.circleMarker(r.pts[r.pts.length-1],{radius:8,color:'#fff',weight:3,fillColor:'#EF4444',fillOpacity:1}).addTo(m).bindTooltip(dest.name);
    m.fitBounds(L.latLngBounds(r.pts),{padding:[24,24]});setTimeout(()=>m.invalidateSize(),300);
  });
}
const fmtDur=s=>{const m=Math.round(s/60);return m<60?m+' min':Math.floor(m/60)+' h '+(m%60)+' min'};
function homeScreen(){
  const recent=RECENT_CATS.map(c=>{const n=visitCount(c);return c.k==='gas'?tile(UI.gas,'Gas','Lowest','data-act="cheapgas"'):c.k==='food'||c.k==='shop'?tile(UI[c.k],c.label,c.k==='food'?'Pick a kind':'Pick a kind',`data-act="catpick" data-k="${c.k}"`):tile(UI[c.k],c.label,n?`${n} visit${n>1?'s':''}`:'Nearby',`data-act="nearby" data-q="${esc(c.q)}" data-label="${esc(c.label)}"`)}).join('');
  const mine=[[UI.fav,'Favorites','data-act="tab" data-t="favs"'],[UI.saved,'Saved Places','data-act="customize"'],[UI.routes,'My Routes','data-act="tab" data-t="trips"'],[UI.park,'Leisure Drive','data-act="leisuredrive"'],[UI.park,'Dog Stops','data-act="catpick" data-k="dog"'],[UI.hotel,'Hotels','data-act="nearby" data-q="hotel" data-label="Hotels"'],[UI.car,'Rest Stops','data-act="nearby" data-q="rest area truck stop" data-label="Rest Stops"'],[UI.travel,'Travel','data-act="planner"']].map(([i,l,a])=>tile(i,l,'',a)).join('');
  return `${wxPill()}<header class="hero"><img src="${UI.hero}" alt="Roady, your driving co-pilot"><button class="burger" data-act="drawer" aria-label="Menu">${ic('menu')}</button><div class="hfade"></div></header>
  <form class="askbar" data-form="ask"><div class="askl"><div class="askrow">${ic('search','asks')}<span class="vdiv"></span><input id="askq" name="q" autocomplete="off" enterkeyhint="go" placeholder="Ask Roady anything" aria-label="Ask Roady anything"></div>${waveHtml()}</div><button type="button" class="bigmic" data-act="listen" aria-label="Talk to Roady">${ic('mic')}</button></form>
  <button class="pastebtn" data-act="pasteclip">📋 Paste an address from a text</button>
  ${trioRow()}${parkedCard()}${resumeCard()}
  <section class="panel rp"><div class="phead"><h2>Recent Places</h2><button class="see" data-act="tab" data-t="trips">See All ${ic('chev')}</button></div><div class="tiles">${recent}</div></section>
  ${trafficBar()}
  <section class="panel mp"><div class="phead"><h2>My Places</h2><button class="see" data-act="tab" data-t="favs">See All ${ic('chev')}</button></div><div class="tiles">${mine}</div></section>`;
}

/* ---- burger menu (03) ---- */
/* open the menu exactly over the burger button, wherever the header puts it */
const menuPos=()=>{const b=document.querySelector('.hero .burger,.hdr .hbtn'),a=document.querySelector('#app');if(!b||!a)return'';const r=b.getBoundingClientRect(),o=a.getBoundingClientRect();return `top:${Math.round(r.top-o.top)}px;left:${Math.round(r.left-o.left)}px`};
function drawerHtml(){
  const it=(img,label,act,sub)=>`<button class="mitem" role="menuitem" data-act="${act}"><img src="${img}" alt=""><span class="grow">${label}${sub?`<small>${sub}</small>`:''}</span>${ic('chev')}</button>`;
  return `<div class="scrim soft" data-act="closesheet"></div><div class="menu" role="menu" aria-label="Menu" style="${menuPos()}"><button class="burger on" data-act="closesheet" aria-label="Close menu">${ic('menu')}</button><div class="mcard">${it(UI.gear,'Settings','gome')}${it(UI.car,'Drive Mode','menudrive',S.drive?'On · tap to turn off':'Bigger buttons for the road')}${it(UI.cal,'Plans','menuplans')}</div></div>`;
}
const TMPL={classic:'Classic',appgrid:'App Grid',minimal:'Minimal'};
function openDrawer(){ASKOPEN=false;LAYER=drawerHtml();paintLayer()}
function refreshDrawer(){if(LAYER.includes('class="menu"')){LAYER=drawerHtml();paintLayer()}}

/* ---- Ask Roady pop-up: your question and Roady's answer appear here instead of on a separate screen ---- */
function askHtml(){
  const ms=convo.slice(ASK?ASK.start:0);
  const body=ms.map(m=>m.r==='u'?`<div class="askq">“${esc(m.t)}”</div>`:`${m.busy?`<div class="bubble a thinking">${truckRoadHtml()}<span class="cap">Roady is looking…</span></div>`:`<div class="bubble a">${esc(m.t)}</div>`}${(m.cards||[]).map(cardHtml).join('')}`).join('');
  return `<div class="scrim" data-act="closeask"></div><div class="askmodal" role="dialog" aria-label="Roady's answer"><div class="row between askhead"><div class="row" style="gap:10px">${logoImg('dlogo')}<div class="h3">Roady</div></div><button class="iconbtn sm" data-act="closeask" aria-label="Close">${ic('close')}</button></div>
  <div class="askbody">${body}</div>
  <form class="askfoot" data-form="ask"><input class="input grow" name="q" autocomplete="off" enterkeyhint="go" placeholder="${ms.length?'Ask a follow-up':'Type anything to Roady'}" aria-label="Type to Roady"><button type="button" class="bigmic sm" data-act="listen" aria-label="Talk to Roady">${ic('mic')}</button></form></div>`;
}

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
  return `<div class="lrow" style="align-items:flex-start;padding:12px 16px"><button class="row grow" style="text-align:left;align-items:flex-start;min-width:0" data-act="profile" data-id="${x.id}">${x.thumb||x.photoUrl?`<img src="${x.thumb||x.photoUrl}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex-shrink:0">`:`<span class="circle emoji">${esc(x.emoji)}</span>`}<div class="grow"><div class="t ell">${esc(x.name)}</div><div class="s">${esc(why||[x.cat,x.area,'saved '+fmtDate(x.saved)].filter(Boolean).join(' · '))}</div>${x.note?`<div class="s" style="font-style:italic;margin-top:2px">“${esc(x.note)}”</div>`:''}</div></button>${goLink(destOf(x),'pill go','GO',{id:x.id})}</div>`;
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
  const vis=x.visits||[];ctx.place=x;
  if(!x.phone&&GAPI_KEY)setTimeout(()=>enrichFav(x),0);
  return subHdr('Destination')+`<form data-form="saveprofile" data-id="${x.id}"><div class="card stack" style="margin:16px 24px 0">
  <div class="row"><span class="circle lg emoji">${esc(x.emoji)}</span><div class="grow"><div class="h2 ell">${esc(x.name)}</div><div class="s cap">${esc([x.cat,x.area].filter(Boolean).join(' · '))}</div></div></div>
  <div class="row" style="gap:10px"><a class="btn primary grow sm" id="pf-call" href="${esc(x.phone?telHref(x.phone):hoursUrl(x))}"${x.phone?'':' target="_blank" rel="noopener"'}>${ic('phone')} Call</a>${trafficBtn(destOf(x),'btn secondary grow sm','🚦 Traffic')}<button type="button" class="btn secondary grow sm" data-act="resultid" data-id="${x.id}">Live info</button></div>
  ${x.phone?`<div class="cap" id="pf-phone">📞 ${esc(x.phone)}</div>`:`<div class="cap" id="pf-phone">${GAPI_KEY?'Looking up phone number…':''}</div>`}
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
  if(c.k==='catpick'){
    if(c.done)return '';
    const FOOD_RE=/restaurant|pizza|cafe|coffee|food|grill|diner|steak|sushi|bbq|kitchen|bistro|eatery|taco|burger|bakery|breakfast|italian|mexican|asian|american|seafood/i;
    const savedRests=c.cat==='food'?S.favs.filter(x=>FOOD_RE.test((x.cat||'')+(x.name||''))).sort((a,b)=>(b.visits||[]).length-(a.visits||[]).length).slice(0,5):[];
    return `<div class="catpick">${savedRests.length?`<div class="shead" style="margin-bottom:8px">My saved restaurants</div><div class="favlist" style="margin-bottom:12px">${savedRests.map(x=>`<div class="lrow" style="padding:8px 0"><button class="row grow" style="text-align:left;min-width:0" data-act="profile" data-id="${x.id}"><span class="circle emoji">${esc(x.emoji)}</span><div class="grow"><div class="t ell">${esc(x.name)}</div><div class="s ell">${esc([x.cat,x.area].filter(Boolean).join(' · '))}</div></div></button>${goLink(destOf(x),'pill go','GO',{id:x.id})}</div>`).join('')}</div>`:''}${c.cat==='food'?`<div class="seg catmode">${[['near','Closest'],['best','Top rated']].map(([v,l])=>`<button class="${CATMODE===v?'on':''}" data-act="catmode" data-v="${v}">${l}</button>`).join('')}</div>`:''}
    <div class="fuelbig catbig">${CATS[c.cat].map(([l],i)=>`<button data-act="catgo" data-cat="${c.cat}" data-i="${i}">${esc(l)}</button>`).join('')}</div>
    <form class="row" data-form="catsearch" data-cat="${c.cat}" style="gap:8px"><input class="input grow" name="q" autocomplete="off" enterkeyhint="search" placeholder="${c.cat==='food'?'Or type a kind of food':c.cat==='dog'?'Or type a park name or city':'Or type what you\'re shopping for'}" aria-label="Search"><button class="btn primary sm">Find</button></form></div>`;
  }
  if(c.k==='estate'){
    return `<div class="card stack" style="padding:14px">${c.w?`<a class="btn primary block estbtn" href="${esc(c.w.url)}" target="_blank" rel="noopener">🏷️ Estate sales near ${esc(c.w.label)}</a><div class="cap" style="text-align:center">Opens EstateSales.NET${c.w.zip?' (about 30 miles around that ZIP)':''}</div>`:''}
    <form class="row" data-form="estatecity" style="gap:8px"><input class="input grow" name="q" autocomplete="off" enterkeyhint="search" placeholder="Another city or ZIP" aria-label="City or ZIP"><button class="btn secondary sm">Go</button></form></div>`;
  }
  if(c.k==='confirm'){
    const app=c.app||S.nav,nm=NAVS[app].name;
    if(c.done)return `<div class="cap" style="padding:0 4px">${c.done==='yes'?'Sent to '+esc(nm)+'.':'Cancelled.'}</div>`;
    return `<div class="card stack cfcard"><div class="row"><span class="circle emoji">${esc(c.emoji||'📍')}</span><div class="grow"><div class="h3 ell">${esc(c.dest.name)}</div><div class="cap ell">${esc(c.dest.addr||c.dest.area||c.note||'')}</div></div></div>${goLink(c.dest,'btn primary block cfyes',`Yes, open ${nm}`,{id:c.id,app}).replace('<a ','<a data-cf="1" ')}<div class="row"><button class="btn secondary grow cfno" data-act="cfno">No</button><button class="btn secondary grow cfno" data-act="chooser" data-dest='${esc(JSON.stringify(c.dest))}' data-id="${c.id||''}">Other app</button></div><div class="cap" style="text-align:center">Or say “yes” or “no”.</div></div>`;
  }
  if(c.k==='fuelpick'){
    if(c.done)return '';
    return `<div class="fuelbig">${FUELS.map(([k,l])=>`<button class="${S.fuel===k?'last':''}" data-act="fuelgo" data-k="${k}">${l}${S.fuel===k?'<small>Last time</small>':''}</button>`).join('')}</div>`;
  }
  if(c.k==='ldpick'){
    if(c.done)return '';
    return `<div class="ldpick"><p class="cap" style="margin:0 0 10px">How long do you want to drive?</p><div class="ldtimebts">${[30,60,90].map(m=>`<button class="btn primary" data-act="ldgo" data-mins="${m}">${m} min</button>`).join('')}</div></div>`;
  }
  if(c.k==='ldroute'){
    const app=sessionNav||S.nav;
    return `<div class="card ldroute stack">${c.spots.map((s,i)=>`<div class="ldstop"><div class="ldsthead"><span class="ldnum">${i+1}</span><span class="ldname">${esc(s.name)}</span></div>${s.type?`<div class="cap" style="padding-left:32px;margin-bottom:4px">${esc(s.type)}${s.rating?` · ★ ${s.rating.toFixed(1)} (${s.reviews.toLocaleString()})`:''}</div>`:''}<div class="pacts" style="padding:4px 0 0 32px">${s.lat&&s.lng?goLink({name:s.name,addr:s.addr,lat:s.lat,lng:s.lng},'btn secondary sm',`${glyphInline(app)} Directions`,{app}):''}</div></div>`).join('')}</div>`;
  }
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
  if(c.k==='gaslist'){
    const app=sessionNav||S.nav,fuel=S.fuel||'REGULAR_UNLEADED',label=(FUELS.find(f=>f[0]===fuel)||FUELS[0])[1];
    const sv=c.saved||[],have=k=>c.rows.some(x=>x.prices[k])||sv.some(x=>x.prices[k]);
    const tabs=`<div class="fueltabs">${FUELS.map(([k,l])=>`<button class="${k===fuel?'on':''}" data-act="gasfuel" data-k="${k}" ${have(k)?'':'disabled'}>${l}</button>`).join('')}</div>`;
    const savedHtml=sv.length?`<div class="gashead">⭐ Your saved stations</div><div class="card flush gaslist">`+sv.map(x=>{const d=placeData(x.p,c.from),pr=x.prices[fuel],pj=esc(JSON.stringify(d));
      return `<div class="gasrow"><button class="gasmain" data-act="showplace" data-place='${pj}'><span class="gasprice">${pr?'$'+pr.price.toFixed(2):'—'}<small>${pr?esc(label):'not posted'}</small></span><span class="pinfo"><span class="pname">${esc(x.favName)}</span><span class="pmeta">${d.mi!=null?d.mi+' mi away':''}${pr&&pr.upd?' · updated '+agoStr(pr.upd):''}${pr?'':' · price not posted'}</span><span class="paddr">${esc(d.addr||d.area)}</span></span></button></div>
      <div class="gasacts">${addStopLink(destOf(d),app)}${goLink(destOf(d),'btn primary sm grow','Go',{app})}</div>`}).join('')+`</div>`:'';
    const list=gasRank(c.rows,fuel,c.from);
    if(!list.length)return tabs+savedHtml+`<div class="card empty">No stations nearby posted a ${label.toLowerCase()} price today.</div>`;
    return tabs+savedHtml+`<div class="gashead">Lowest ${label.toLowerCase()} near you: <b>$${list[0].price.toFixed(2)}</b> at ${esc(list[0].name)}</div><div class="card flush gaslist">`+list.map((g,i)=>{const pj=esc(JSON.stringify((({raw,price,upd,...d})=>d)(g)));
      return `<div class="gasrow"><button class="gasmain" data-act="showplace" data-place='${pj}'><span class="gasprice ${i===0?'best':''}">$${g.price.toFixed(2)}<small>${esc(label)}</small></span><span class="pinfo"><span class="pname">${esc(g.name)}</span><span class="pmeta">${g.mi!=null?g.mi+' mi away':''}${g.upd?' · updated '+agoStr(g.upd):''}</span><span class="paddr">${esc(g.area)}</span></span></button></div>
      <div class="gasacts">${addStopLink(destOf(g),app)}${goLink(destOf(g),'btn primary sm grow','Go',{app})}</div>`}).join('')+`</div><p class="cap" style="margin:6px 4px 0">Prices are posted by stations through Google and can lag the pump.</p>`;
  }
  if(c.k==='placelist'){
    const app=sessionNav||S.nav;
    return `<div class="pcards">`+c.places.map((raw,i)=>{
      const p=placeData(raw,c.from),pj=esc(JSON.stringify(p));
      const meta=[p.mi!=null?`${p.mi} mi away`:'',p.rating?`★ ${p.rating.toFixed(1)}${p.count?` (${p.count.toLocaleString()})`:''}`:''].filter(Boolean).join(' · ');
      const st=p.open===true?'<span class="pst ok">Open now</span>':p.open===false?'<span class="pst no">Closed now</span>':'';
      return `<div class="pcard"><button class="pmain" data-act="showplace" data-place='${pj}'>${p.thumb?`<img class="pimg" src="${esc(p.thumb)}" alt="" loading="lazy">`:`<span class="pimg none emoji">${catEmoji(p.cat)}</span>`}<span class="pinfo">${c.best?(i===0?'<span class="pbadge">Top rated</span>':''):i===0&&p.mi!=null?'<span class="pbadge">Closest</span>':''}<span class="pname">${esc(p.name)}</span>${meta?`<span class="pmeta">${esc(meta)}</span>`:''}<span class="paddr">${esc(p.area)}</span>${st}</span></button>
      <div class="pacts">${p.phone?`<a class="btn secondary sm grow" href="tel:${esc(p.phone.replace(/[^0-9+]/g,''))}">📞 Call</a>`:''}${S.favs.some(f=>f.name===p.name&&f.addr&&f.addr===p.addr)?'<span class="btn secondary sm grow" style="pointer-events:none;opacity:.6">Saved ✓</span>':`<button class="btn secondary sm grow" data-act="savefound" data-place='${pj}'>⭐ Save</button>`}${trafficBtn(destOf(p),'btn secondary sm grow','🚦 Traffic')}</div>
      <div class="pacts" style="padding-top:0">${goLink(destOf(p),'btn primary sm grow',`${glyphInline(app)} Directions`,{app})}</div></div>`;
    }).join('')+`</div>`;
  }
  return'';
}
const glyphInline=k=>`<svg viewBox="0 0 24 24" style="width:22px;height:22px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${GLY[k]}</svg>`;
function chatScreen(){
  const empty=!convo.length;
  return subHdr('Ask Roady')+`<div class="msgs" id="msgs">${empty?`<div class="bubble a">${greeting()}, ${esc(S.name)}. Where to? You can say a place, ask a question, or paste a text message with an address.</div><div class="row" style="flex-wrap:wrap;gap:8px">${SUGG.map(s=>`<button class="chip" style="min-height:40px;font-size:14px" data-act="try" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>`:
  convo.map(m=>`<div class="bubble ${m.r}">${m.busy?truckRoadHtml()+'<span class="cap">Roady is looking…</span>':esc(m.t)}</div>${(m.cards||[]).map(cardHtml).join('')}`).join('')}</div>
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
/* paste an address from a text: confirm it on a map, send it to any nav app, save it as a customer */
const normAddr=a=>String(a||'').toLowerCase().split(',')[0].replace(/[.#]/g,' ').replace(/\b(street)\b/g,'st').replace(/\b(avenue)\b/g,'ave').replace(/\b(road)\b/g,'rd').replace(/\b(drive)\b/g,'dr').replace(/\b(lane)\b/g,'ln').replace(/\b(court)\b/g,'ct').replace(/\b(boulevard)\b/g,'blvd').replace(/\b(north)\b/g,'n').replace(/\b(south)\b/g,'s').replace(/\b(east)\b/g,'e').replace(/\b(west)\b/g,'w').replace(/\s+/g,' ').trim();
const savedAt=addr=>{const n=normAddr(addr);return n?S.favs.find(f=>f.addr&&normAddr(f.addr)===n):null};
function pasteSheet(text,keepSel){
  const addrs=text?findAddresses(text):[];
  const sel=keepSel&&PASTE.text===text?PASTE.sel:0;
  PASTE={text:text||'',addrs,sel,geo:keepSel&&PASTE.text===text?PASTE.geo:null,edit:keepSel&&PASTE.text===text?PASTE.edit:''};
  if(!addrs.length){
    sheet(`<h2 class="h2">📋 Paste an address</h2><p class="cap" style="margin:4px 0 12px;font-size:14px">Copy the text message, then tap Paste. Roady finds the address in it.</p>
    <button class="btn primary block" data-act="pasteclip">📋 Paste from clipboard</button>
    <textarea class="input" id="pastebox" style="margin-top:12px" placeholder="…or paste or type the message here" aria-label="Pasted text">${esc(text||'')}</textarea>
    ${text?`<div class="found" style="margin-top:12px">🤔 I didn’t find a street address in that. Check the message has a house number and street.</div>`:''}
    <button class="btn secondary block" style="margin-top:12px" data-act="findaddr">Find the address</button>`);
    return;
  }
  const addr=PASTE.edit||addrs[sel],g=PASTE.geo,app=sessionNav||S.nav;
  const dest=g?{name:g.name||addr,addr:g.addr||addr,lat:g.lat,lng:g.lng}:{name:addr,addr};
  const match=savedAt(addr)||(g&&savedAt(g.addr));
  const navBtn=k=>goLink(match?destOf(match):dest,`navbtn ${k===app?'def':''}`,`${glyph(k,30)}<span>${NAVS[k].name}</span>`,{app:k,id:match?match.id:''});
  sheet(`<div class="row between"><h2 class="h2">📍 Address found</h2><button class="iconbtn sm" data-act="closesheet" aria-label="Close">${ic('close')}</button></div>
  ${match?`<div class="custmatch">👤 This is <b>${esc(match.name)}</b><span>Saved ${esc(fmtDate(match.saved))}${match.phone?' · '+esc(match.phone):''}</span>${match.note?`<em>“${esc(match.note)}”</em>`:''}</div>`:''}
  ${addrs.length>1?`<div class="cap" style="margin:8px 2px 6px">I found ${addrs.length} addresses. Pick one:</div><div class="stack">${addrs.map((a2,i)=>`<button type="button" class="found" style="width:100%;text-align:left;${i===sel?'box-shadow:0 0 0 2px var(--b500)':''}" data-act="pickaddr" data-i="${i}"><span>📍</span><span class="grow">${esc(a2)}</span></button>`).join('')}</div>`:''}
  <div class="row" style="margin-top:10px;gap:8px"><input class="input grow" id="paddr" value="${esc(addr)}" aria-label="Address"><button class="btn secondary sm" data-act="checkaddr">Check</button></div>
  <div id="pmap" class="pmap">${g?'':`<div class="tmsg">${GAPI_KEY?waveHtml('busy'):'<span class="cap">Map preview appears on the live site.</span>'}</div>`}</div>
  ${g?`<div class="cap" style="margin:6px 2px 0">✅ Google found: ${esc(g.addr)}</div>`:''}
  <div class="cap" style="margin:14px 2px 6px;font-weight:800;color:var(--ink)">Send to</div>
  <div class="navbtns">${['waze','google','apple'].map(navBtn).join('')}</div>
  ${match?`<button class="btn secondary block" style="margin-top:12px" data-act="profile" data-id="${match.id}">Open ${esc(match.name)}</button>`:`<button class="btn secondary block" style="margin-top:12px" data-act="custform">👤 Save as customer</button><div id="custform"></div>`}`);
  if(GAPI_KEY&&!g)geocodePaste(addr);
  else if(g)drawPin(g);
}
function custFormHtml(){
  return `<form class="stack custform" data-form="savecustomer"><input class="input" name="name" placeholder="Customer or place name" aria-label="Name" required><input class="input" name="phone" type="tel" placeholder="Phone (optional)" aria-label="Phone"><input class="input" name="note" placeholder="Note, like gate code (optional)" aria-label="Note"><button class="btn primary block">Save to Customers</button></form>`;
}
async function drawPin(g){
  try{await loadLeaflet()}catch(e){return}
  const el=$('#pmap');if(!el||el.dataset.drawn)return;el.innerHTML='';el.dataset.drawn='1';
  const m=L.map(el,{zoomControl:false,attributionControl:true,dragging:false,scrollWheelZoom:false}).setView([g.lat,g.lng],15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
  L.circleMarker([g.lat,g.lng],{radius:9,color:'#fff',weight:3,fillColor:'#EF4444',fillOpacity:1}).addTo(m);
  setTimeout(()=>m.invalidateSize(),250);
}
let PASTE={text:'',addrs:[],sel:0};

/* ---- result card (12): live details from Google Places when available ---- */
function placeData(p,from){
  const loc=p.location||{};
  return {name:(p.displayName&&p.displayName.text)||'Place',cat:(p.primaryTypeDisplayName&&p.primaryTypeDisplayName.text)||'',
    area:p.shortFormattedAddress||(p.formattedAddress||'').split(',').slice(0,2).join(','),addr:p.formattedAddress||'',emoji:'📍',placeId:p.id,
    lat:loc.latitude,lng:loc.longitude,rating:p.rating||0,count:p.userRatingCount||0,phone:p.nationalPhoneNumber||'',
    open:p.regularOpeningHours?p.regularOpeningHours.openNow:null,photo:photoUrl(p,720),thumb:photoUrl(p,240),
    mi:from&&loc.latitude!=null?Math.round(miles(from,{lat:loc.latitude,lng:loc.longitude})*10)/10:null};
}
const telHref=ph=>'tel:'+String(ph).replace(/[^\d+]/g,'');
function resultSheet(p){
  ctx.place=p;
  const isFav=!!p.id&&!!fav(p.id);
  const rest=/restaurant|pizza|cafe|coffee|food|grill|bar|kitchen|ice cream|bakery|diner/i.test(p.cat||'')||/🍝|🍕|🥙|☕|🍦|🍽/.test(p.emoji||'');
  const app=sessionNav||S.nav,canLive=!!GAPI_KEY;
  const fact=(id,big,small)=>`<div id="${id}"><b>${big}</b><span>${small}</span></div>`;
  sheet(`<div id="ph-hero">${p.photo?`<div class="phero"><img src="${esc(p.photo)}" alt=""></div>`:''}</div>
  <div class="row" style="align-items:flex-start;margin:12px 0 12px"><div class="grow"><h2 class="h2">${esc(p.name)}</h2><div class="cap" id="ph-sub" style="margin-top:2px;font-size:14px">${esc([p.cat,p.area||p.addr].filter(Boolean).join(' · '))}</div></div><button class="iconbtn sm" data-act="closesheet" aria-label="Close">${ic('close')}</button></div>
  <div class="pfacts">${fact('ph-dist',p.mi!=null?`${p.mi} mi`:'—','Away')}${fact('ph-rat',p.rating?'★ '+p.rating.toFixed(1):'—',p.count?p.count.toLocaleString()+' reviews':'Rating')}${fact('ph-open',p.open===true?'Open':p.open===false?'Closed':(canLive?'…':'—'),'Right now')}</div>
  <div id="ph-hours"></div>
  ${p.note?`<div class="ans" style="margin-top:12px">“${esc(p.note)}”<div class="cap" style="margin-top:4px">Your note</div></div>`:''}
  ${SAMPLE?'<div class="ans" id="aians" style="margin-top:12px"><span class="cap">Asking Claude…</span></div>':''}
  <div style="margin-top:14px">${goLink(destOf(p),'btn primary block gobig',`${glyphInline(app)} Go now in ${NAVS[app].name}`,{id:p.id})}</div>
  <div class="row" style="margin-top:10px"><a class="btn secondary grow" id="ph-call" href="${esc(p.phone?telHref(p.phone):hoursUrl(p))}"${p.phone?'':' target="_blank" rel="noopener"'}>${ic('phone')} Call</a><a class="btn secondary grow" id="ph-web" href="#" target="_blank" rel="noopener" style="display:none">🌐 Website</a><button class="btn secondary grow" data-act="${isFav?'profile':'savepl'}" data-id="${p.id||''}">${isFav?'Saved ✓':'♡ Save'}</button></div>
  <div class="row" style="margin-top:10px">${rest?`<button class="btn secondary grow sm" data-act="book" data-id="${p.id||''}" data-name="${esc(p.name)}">${ic('mark')} Book</button><button class="btn secondary grow sm" data-act="order" data-id="${p.id||''}" data-name="${esc(p.name)}">🥡 Order</button>`:''}${trafficBtn(destOf(p))}<button class="btn secondary grow sm" data-act="chooser" data-dest='${esc(JSON.stringify(destOf(p)))}' data-id="${p.id||''}">Other nav app</button></div>`);
  if(canLive){
    (p.placeId?fetchPlaceDetails(p.placeId):lookupPlace(p)).then(d=>{
      if(!d||d.error||ctx.place!==p)return;
      p.placeId=d.id;
      const oh=d.regularOpeningHours,open=oh?oh.openNow:null,set=(id,big,small)=>{const el=$('#'+id);if(el)el.innerHTML=`<b>${esc(big)}</b><span>${esc(small)}</span>`};
      set('ph-open',open===true?'Open':open===false?'Closed':'—','Right now');
      if(d.rating)set('ph-rat','★ '+d.rating.toFixed(1),d.userRatingCount?d.userRatingCount.toLocaleString()+' reviews':'Rating');
      if(d.location&&p.mi==null){p.lat=d.location.latitude;p.lng=d.location.longitude;getPos().then(pos=>{if(pos&&ctx.place===p)set('ph-dist',(Math.round(miles(pos,{lat:p.lat,lng:p.lng})*10)/10)+' mi','Away')})}
      if(oh&&oh.weekdayDescriptions){const h=$('#ph-hours');if(h)h.innerHTML=`<details class="phours"><summary>Hours</summary>${oh.weekdayDescriptions.map(x=>`<div>${esc(x)}</div>`).join('')}</details>`}
      if(d.nationalPhoneNumber){p.phone=d.nationalPhoneNumber;if(p.id&&fav(p.id))save();const c=$('#ph-call');if(c){c.href=telHref(d.nationalPhoneNumber);c.removeAttribute('target')}}
      if(d.websiteUri){const w=$('#ph-web');if(w){w.href=d.websiteUri;w.style.display=''}}
      if(!p.photo&&d.photos&&d.photos[0]){p.photo=photoUrl(d,720);const hh=$('#ph-hero');if(hh)hh.innerHTML=`<div class="phero"><img src="${esc(p.photo)}" alt=""></div>`}
      if(d.formattedAddress&&!p.addr){p.addr=d.formattedAddress;const sb=$('#ph-sub');if(sb)sb.textContent=[p.cat||(d.primaryTypeDisplayName&&d.primaryTypeDisplayName.text),d.formattedAddress].filter(Boolean).join(' · ')}
    });
  }
  if(SAMPLE){
    const sig=p.name;
    SAMPLE.json(`In one or two short sentences, tell a driver what ${p.name}${p.area?' ('+p.area+')':''} is known for, using only general knowledge. Never state hours, prices, ratings or phone numbers. Reply as JSON: {"answer":"..."}`,{modelTier:'quick',cache:true}).then(r=>{const el=$('#aians');if(el&&ctx.place&&ctx.place.name===sig)el.innerHTML=`${esc(r.answer||'')}<div class="cap" style="margin-top:4px">Claude’s general knowledge, not live data.</div>`}).catch(()=>{const el=$('#aians');if(el)el.remove()});
  }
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
const whenStr=iso=>{try{const d=new Date(iso);return d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})+' · '+fmtTime(iso)}catch(e){return''}};
/* a list row you can swipe left to reveal Delete */
const swipeRow=(inner,delAct,delAttr)=>`<div class="swipe"><button class="swdel" data-act="${delAct}" ${delAttr} aria-label="Delete">Delete</button><div class="swc">${inner}</div></div>`;
function tripsScreen(){
  const r=S.resume,rs=S.recents,ss=S.searches;
  const searches=ss.length?ss.slice(0,40).map(x=>swipeRow(`<button class="lrow" data-act="try" data-q="${esc(x.q)}"><span class="circle">${ic('search')}</span><div class="grow"><div class="t ell">${esc(x.label||x.q)}</div><div class="s ell">${esc(whenStr(x.t))}${x.city?' · '+esc(x.city):''}</div></div>${ic('chev')}</button>`,'delsearch',`data-id="${x.id}"`)).join(''):'<div class="empty">What you ask Roady shows up here with the date, time and where you were.</div>';
  const trips=rs.length?rs.map((x,i)=>swipeRow(`<div class="lrow"><span class="circle emoji">${esc(x.emoji||'📍')}</span><div class="grow"><div class="t ell">${esc(x.name)}</div><div class="s ell">${esc(whenStr(x.t))} · ${esc(NAVS[x.app||'google'].name)}</div></div>${goLink({name:x.name,addr:x.addr,area:x.area},'pill go','Again',{id:x.id})}</div>`,'deltrip',`data-i="${i}"`)).join(''):'<div class="empty">Trips you start show up here.</div>';
  return subHdr('History')+`
  ${r?`<div class="pad" style="margin-top:16px"><div class="gcard stack"><div class="h3">Current</div><div class="sub">Heading to ${esc(r.stop)}, then back to ${esc(r.name)}</div>${goLink({name:r.name,addr:r.addr,area:r.area},'btn secondary block','Resume to '+esc(r.name),{id:r.id})}</div></div>`:''}
  <div class="shead"><h2 class="h2">Recent searches</h2>${ss.length?'<button class="link" data-act="clearsearches">Clear all</button>':''}</div>
  ${ss.length?'<p class="cap pad" style="margin:-4px 0 8px">Tap to search again. Swipe left to delete.</p>':''}
  <div class="rows">${searches}</div>
  <div class="shead"><h2 class="h2">Trips</h2>${rs.length?'<button class="link" data-act="clearrecents">Clear all</button>':''}</div>
  <div class="rows">${trips}</div>
  <div class="shead"><h2 class="h2">Planned</h2><button class="link" data-act="planner">New trip ${ic('plus')}</button></div>
  <div class="rows">${S.planned.length?S.planned.map(t=>`<div class="lrow"><span class="circle emoji">🗓️</span><div class="grow"><div class="t ell">${esc(t.name)}</div><div class="s">${t.stops.length} stops</div></div><button class="pill go" data-act="planner" data-id="${t.id}">Open</button><button class="iconbtn sm" data-act="delplan" data-id="${t.id}" aria-label="Delete trip">${ic('trash')}</button></div>`).join(''):'<div class="empty">No planned trips. Tap New trip to chain stops.</div>'}</div>`;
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
/* Add stop: Google Maps takes a real stop on your current trip; Waze and Apple Maps links can't, so Roady
   sends you to the stop and keeps a one-tap "Resume to …" for afterwards */
function addStopLink(stop,app){
  const lt=activeTrip();
  if(app==='google'&&lt){
    const dest=lt.addr&&lt.addr.trim()?lt.addr:[lt.name,lt.area].filter(Boolean).join(' ');
    const wp=stop.lat!=null?`${stop.lat},${stop.lng}`:(stop.addr||stop.name);
    const u=`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&waypoints=${encodeURIComponent(wp)}&travelmode=driving&dir_action=navigate${S.avoid?'&avoid=highways':''}`;
    return `<a class="btn secondary sm grow" href="${esc(u)}" target="_blank" rel="noopener">＋ Add stop</a>`;
  }
  return `<a class="btn secondary sm grow" href="${esc(navUrl(app,stop))}" target="_blank" rel="noopener" data-stop="${esc(stop.name)}">＋ Add stop</a>`;
}
function goLinkStop(q,lt){
  return `<a class="pill go" href="${esc(searchUrl(S.nav,q))}" target="_blank" rel="noopener" data-stop="${esc(q)}">Stop here</a>`;
}
function resumeSheet(){
  const r=S.resume;if(!r)return;
  sheet(`<div class="row" style="margin-bottom:12px"><span class="circle lg emoji">⛽</span><div class="grow"><h2 class="h2">Stop: ${esc(r.stop)}</h2><div class="cap">When you’re done, tap below to continue to ${esc(r.name)}.</div></div></div>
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
  ${securityCard()}<div class="card stack"><h3 class="h3">Memory and privacy</h3><div class="cap">${S.favs.length} favorites · ${S.recents.length} recent trips · ${S.favs.reduce((n,f)=>n+(f.visits||[]).length,0)} confirmed visits. Synced to your Roady account and saved on this phone${persistOK?'':' (saving is blocked here, so changes last until you close the page)'}.</div>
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
  const showBar=S.onboarded&&!['calllive','callconfirm','callresult'].includes(c.s);
  $('#scroll').innerHTML=(SCREENS[c.s]||homeScreen)();
  $('#tabs').innerHTML=tabbar();
  $('#tabs').style.display=showBar?'flex':'none';
  if(!S.onboarded)$('#scroll').insertAdjacentHTML('beforeend',onboardScreen());
  paintLayer();
  if(c.s==='chat'){const m=$('#msgs');const sc=$('#scroll');sc.scrollTop=sc.scrollHeight}
}
