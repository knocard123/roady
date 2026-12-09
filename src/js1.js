/* ===== Roady core: state, helpers, icons, header art, nav deep links ===== */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const KEY='roady.v1';
const NAVS={waze:{name:'Waze',partial:true},google:{name:'Google Maps',partial:false},apple:{name:'Apple Maps',partial:true}};
const GAPI_KEY=''; // Google Places API (New) key — paste yours here
let sessionNav=null; // per-session nav override (resets on reload); null = use S.nav

const today=()=>new Date().toISOString();
const fmtDate=iso=>{try{return new Date(iso).toLocaleDateString('en-US',{month:'short',year:'numeric'})}catch(e){return''}};
const fmtTime=iso=>{try{return new Date(iso).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}catch(e){return''}};

/* ---- state (sample places are labeled and editable) ---- */
function seed(){
  const f=(name,cat,emoji,area,note,aliases,extra={})=>({id:uid(),name,cat,emoji,area,addr:'',note,aliases,saved:today(),visited:null,sample:true,visits:[],usual:'',...extra});
  const favs=[
    f("Carrie Cerino's",'Italian restaurant','🍝','Michigan','Ask for the booth by the window.',['carrie','cerinos','family dinner']),
    f('Brooklyn Pizza','Pizza','🍕','Birmingham, MI','Thin crust is the move.',['pizza place in birmingham','brooklyn']),
    f('La Marsa','Lebanese restaurant','🥙','Michigan','Kathy liked the chicken shawarma plate.',['marsa','lebanese','the italian spot kathy liked'],{usual:''}),
    f('Costco Northville','Warehouse club','🛒','Northville, MI','Gas is cheaper on weekdays.',['costco']),
    f('Costco Commerce Township','Warehouse club','🛒','Commerce Township, MI','',['costco']),
    f('Tim Hortons','Coffee shop','☕','Michigan','',['timmies','tim hortons','coffee']),
    f("Handel's Homemade Ice Cream",'Ice cream','🍦','Ohio','The kids picked this on the Ohio trip.',['ice cream place in ohio','handels'])
  ];
  const id=n=>favs.find(x=>x.name.startsWith(n)).id;
  return {
    v:1,onboarded:true,name:'Rob',theme:'light',drive:false,template:'classic',
    nav:'waze',avoid:false,voiceOn:true,
    hot:[{id:'h',name:'Home',emoji:'🏠',addr:'',mins:''},{id:'w',name:'Work',emoji:'💼',addr:'',mins:''},{id:'rv',name:'RV',emoji:'🚐',addr:'',mins:''}],
    favs,
    folders:[
      {id:uid(),name:'Restaurants',emoji:'🍽️',items:[id("Carrie"),id('Brooklyn'),id('La Marsa')]},
      {id:uid(),name:'Errands',emoji:'🛒',items:[id('Costco Northville'),id('Costco Commerce')]},
      {id:uid(),name:'Coffee',emoji:'☕',items:[id('Tim')]}
    ],
    shortcuts:[id("Handel")],
    recents:[],searches:[],parked:null,resume:null,planned:[],
    budget:12,spent:0,memory:true
  };
}
let S;
try{S=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){S=null}
if(!S||S.v!==1)S=seed();
if(!Array.isArray(S.searches))S.searches=[];
/* one-time migrate: replace any non-rv slot 2 with RV */
if(Array.isArray(S.hot)&&!S.hot.find(h=>h.id==='rv')){const kIdx=S.hot.findIndex(h=>h.id==='k');const tgt=kIdx>=0?kIdx:2;if(tgt<S.hot.length)S.hot[tgt]={id:'rv',name:'RV',emoji:'🚐',addr:'',mins:''}}
let persistOK=true;

const SB_URL='https://mpwayljulacysqktaafc.supabase.co';
const SB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1wd2F5bGp1bGFjeXNxa3RhYWZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxMDU1MTQsImV4cCI6MjEwNTY4MTUxNH0.BwUQ7jDllfVVZCEB6sjvewIouGzInWEkL_YCXqYdNfg';
let sbClient=null;
/* a password-reset email link lands here with #...type=recovery; note it before Supabase clears the URL */
const RECOVERY_LINK=/type=recovery/.test(location.hash);
try{if(typeof supabase!=='undefined')sbClient=supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'roady.auth'}})}catch(e){}
/* signed-in user; view = which lock screen is showing (null = unlocked) */
const AUTH={user:null,token:'',pinHash:'',view:'loading',entry:'',msg:'',fails:0,first:'',changing:false,email:'',recovering:RECOVERY_LINK};

let _saveTimer=null;
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){persistOK=false}
  if(sbClient&&AUTH.user){clearTimeout(_saveTimer);_saveTimer=setTimeout(cloudSave,2000)}
}
async function cloudSave(){
  if(!sbClient||!AUTH.user)return;
  try{S._cloudT=Date.now();localStorage.setItem(KEY,JSON.stringify(S));
    await sbClient.from('roady_user_state').upsert({user_id:AUTH.user.id,state:S,updated_at:new Date().toISOString()},{onConflict:'user_id'})}catch(e){}
}
/* pulls this user's places; on first sign-in, uploads what this phone already has. Returns the saved PIN hash. */
async function cloudLoad(){
  const{data,error}=await sbClient.from('roady_user_state').select('state,pin_hash,updated_at').eq('user_id',AUTH.user.id).maybeSingle();
  if(error)throw error;
  if(!data){S._cloudT=Date.now();const r=await sbClient.from('roady_user_state').insert({user_id:AUTH.user.id,state:S});if(r.error)throw r.error;return ''}
  const cloudT=new Date(data.updated_at).getTime();
  if(data.state&&data.state.v===1&&cloudT>(S._cloudT||0)){S=data.state;S._cloudT=cloudT;if(!Array.isArray(S.searches))S.searches=[];
    /* migrate: ensure RV slot exists (replace slot 2 if neither 'rv' nor 'k' found) */
    if(Array.isArray(S.hot)&&!S.hot.find(h=>h.id==='rv')){const kIdx=S.hot.findIndex(h=>h.id==='k');const tgt=kIdx>=0?kIdx:2;if(tgt<S.hot.length){S.hot[tgt]={id:'rv',name:'RV',emoji:'🚐',addr:'',mins:''};cloudSave();}}
    try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
  return data.pin_hash||'';
}

const fav=id=>S.favs.find(x=>x.id===id);
const hotN=()=>S.hot.slice(0,4);

/* ---- icons (2px rounded line icons) ---- */
const P={
  mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  chev:'<path d="M9 5l7 7-7 7"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  pencil:'<path d="M4 20l4-1 11-11-3-3L5 16z"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mark:'<path d="M6 3h12v18l-6-4-6 4z"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  send:'<path d="M4 12l16-8-6 16-3-7z"/>',
  car:'<path d="M5 16V11l2-5h10l2 5v5M3 16h18M7 16v3M17 16v3"/><circle cx="8" cy="13" r=".8"/><circle cx="16" cy="13" r=".8"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  moon:'<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>',
  up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',
  home:'<path d="M4 11l8-7 8 7v9H4z"/>',heart:'<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>',
  route:'<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
  check:'<path d="M5 12l5 5 9-10"/>'
};
const ic=(n,cls='')=>`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]||''}</svg>`;
const GLY={
  waze:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/><path d="M12 9.4V3M9.7 13.3L4 16.5M14.3 13.3l5.7 3.2"/>',
  google:'<circle cx="12" cy="12" r="9"/><path d="M12 5l2.6 7L12 19l-2.6-7z"/><path d="M5 12h14" opacity=".55"/>',
  apple:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'
};
const glyph=(k,sz)=>`<span class="glyph" ${sz?`style="width:${sz}px;height:${sz}px;border-radius:${sz*.3}px"`:''}><svg viewBox="0 0 24 24" aria-hidden="true">${GLY[k]}</svg></span>`;

/* ---- the Roady mark: same SVG as the favicon ---- */
const LOGO=`<svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg" aria-label="Roady"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B82F6"/><stop offset="1" stop-color="#4DA3FF"/></linearGradient></defs><rect width="1024" height="1024" rx="230" fill="url(#lg)"/><path d="M214 810C440 810 380 585 540 520S650 440 690 410" fill="none" stroke="#fff" stroke-width="120" stroke-linecap="round"/><path d="M214 810C440 810 380 585 540 520S650 440 690 410" fill="none" stroke="#3B82F6" stroke-width="16" stroke-dasharray="46 42"/><path d="M702 440C702 440 600 340 600 262A102 102 0 0 1 804 262C804 340 702 440 702 440Z" fill="#EF4444"/><circle cx="702" cy="262" r="38" fill="#fff"/></svg>`;
const logoImg=cls=>`<img class="${cls} appicon" src="${UI.appicon}" alt="Roady">`;

/* ---- artwork cut from the approved Screen 01 (header scene + 3D Home/Work/Kids icons) ---- */
const HDR='%%HDR%%',IMG3D={'🏠':'%%home%%','💼':'%%work%%','🎒':'%%kids%%'};
const UI={};
UI.hero='%%ui:hero%%';UI.appicon='%%ui:appicon%%';UI.avatar='%%ui:avatar%%';UI.home='%%ui:home%%';UI.work='%%ui:work%%';UI.rv='%%ui:rv%%';UI.gas='%%ui:gas%%';UI.food='%%ui:food%%';UI.pizza='%%ui:pizza%%';UI.shop='%%ui:shop%%';UI.park='%%ui:park%%';UI.sun='%%ui:sun%%';UI.cars='%%ui:cars%%';UI.fav='%%ui:fav%%';UI.saved='%%ui:saved%%';UI.routes='%%ui:routes%%';UI.hotel='%%ui:hotel%%';UI.travel='%%ui:travel%%';UI.mark='%%ui:mark%%';UI.hist='%%ui:hist%%';UI.gear='%%ui:gear%%';UI.car='%%ui:car%%';UI.cal='%%ui:cal%%';
const miles=(a,b)=>{const r=x=>x*Math.PI/180,R=3958.8,dl=r(b.lat-a.lat),dn=r(b.lng-a.lng),h=Math.sin(dl/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const headerArt=()=>`<div class="sky"></div><img class="photo" alt="" src="${HDR}">`;
const emo=(e,cls='em')=>IMG3D[e]?`<img class="${cls} em3d" alt="" src="${IMG3D[e]}">`:`<span class="${cls} emoji">${esc(e)}</span>`;
/* ---- (older drawn city, unused) isometric city header (generated, daylight palette) ---- */
let CITY='';
function cityArt(){
  if(CITY)return CITY;
  const W=390,H=240,tw=62,th=31,ox=195,oy=52;
  let seedv=11;const rnd=()=>{seedv=(seedv*16807)%2147483647;return seedv/2147483647};
  const Pt=(gx,gy,z=0)=>[ox+(gx-gy)*tw/2,oy+(gx+gy)*th/2-z];
  const pts=a=>a.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const dia=(gx,gy,fill)=>`<polygon points="${pts([Pt(gx,gy),Pt(gx+1,gy),Pt(gx+1,gy+1),Pt(gx,gy+1)])}" fill="${fill}"/>`;
  const box=(gx,gy,w,h,top,l,r)=>{const x0=gx+.5-w/2,x1=gx+.5+w/2,y0=gy+.5-w/2,y1=gy+.5+w/2;
    let s=`<polygon points="${pts([Pt(x0,y1),Pt(x1,y1),Pt(x1,y1,h),Pt(x0,y1,h)])}" fill="${l}"/><polygon points="${pts([Pt(x1,y0),Pt(x1,y1),Pt(x1,y1,h),Pt(x1,y0,h)])}" fill="${r}"/><polygon points="${pts([Pt(x0,y0,h),Pt(x1,y0,h),Pt(x1,y1,h),Pt(x0,y1,h)])}" fill="${top}"/>`;
    const rows=Math.floor(h/9);for(let i=1;i<rows;i++){const z=i*9;s+=`<line x1="${Pt(x0+.08,y1,z)[0]}" y1="${Pt(x0+.08,y1,z)[1]}" x2="${Pt(x1-.08,y1,z)[0]}" y2="${Pt(x1-.08,y1,z)[1]}" stroke="#fff" stroke-opacity=".55" stroke-width="1.6"/>`}
    return s};
  const tree=(gx,gy)=>{const [x,y]=Pt(gx,gy);return `<ellipse cx="${x}" cy="${y+3}" rx="9" ry="4" fill="#2f7d3a" opacity=".25"/><rect x="${x-1.5}" y="${y-6}" width="3" height="8" fill="#8a6a43"/><circle cx="${x}" cy="${y-13}" r="9" fill="#3E9B4F"/><circle cx="${x-3}" cy="${y-16}" r="5" fill="#59B467"/>`};
  const cells=[];
  for(let gx=0;gx<13;gx++)for(let gy=0;gy<10;gy++){
    const water=(gx-gy)>=5&&gx>=8, road=(gy===5||gx===4||gx===9&&!water), br=(gx===9&&gy===3);
    cells.push({gx,gy,water,road,br});
  }
  cells.sort((a,b)=>(a.gx+a.gy)-(b.gx+b.gy));
  let g='';
  for(const c of cells){
    const {gx,gy}=c;
    if(c.water){g+=dia(gx,gy,'#8FD3F4');continue}
    if(c.road){g+=dia(gx,gy,'#D8E2F0');continue}
    g+=dia(gx,gy,'#BFE5B0');
    const r=rnd();
    if(r<.52){const h=16+rnd()*40;const pal=rnd()<.5?['#F7FAFD','#DDE6F3','#C6D4E9']:['#F3F6FB','#D5E0F0','#BCCCE4'];g+=box(gx,gy,.74,h,...pal)}
    else if(r<.85){g+=tree(gx+.3,gy+.3)+tree(gx+.72,gy+.62)}
  }
  const ribbon='M62 168C120 190 150 112 206 140S282 128 306 96';
  const [ax,ay]=[62,168];
  CITY=`<svg class="art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3B82F6"/><stop offset=".42" stop-color="#8DBBFA"/><stop offset="1" stop-color="#EAF1FB"/></linearGradient>
  <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>${g}
  <path d="${ribbon}" fill="none" stroke="#4DA3FF" stroke-width="18" stroke-linecap="round" opacity=".55" filter="url(#glow)"/>
  <path d="${ribbon}" fill="none" stroke="#3B82F6" stroke-width="9" stroke-linecap="round"/>
  <path d="${ribbon}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>
  <g transform="translate(${ax} ${ay})"><ellipse cx="0" cy="12" rx="20" ry="6" fill="#0F1B3D" opacity=".18"/><rect x="-19" y="-17" width="38" height="30" rx="15" fill="#fff"/><path d="M-7 5L8 -10 4 7 0 2z" fill="#3B82F6" stroke="#3B82F6" stroke-width="3" stroke-linejoin="round"/></g>
  <g transform="translate(306 96)"><ellipse cx="0" cy="2" rx="10" ry="3.5" fill="#0F1B3D" opacity=".25"/><path d="M0 0C0 0-15-16-15-26a15 15 0 0 1 30 0C15-16 0 0 0 0z" fill="#EF4444"/><circle cx="0" cy="-26" r="5.5" fill="#fff"/></g></svg>`;
  return CITY;
}

/* ---- navigation deep links (plain <a href>, opened by the viewer's tap) ---- */
function navUrl(app,dest,o={}){
  const q=encodeURIComponent(dest.addr&&dest.addr.trim()?dest.addr:(dest.name+(dest.area?' '+dest.area:'')));
  const ll=dest.lat!=null&&dest.lng!=null?`${dest.lat},${dest.lng}`:null;
  if(app==='waze')return ll?`https://waze.com/ul?ll=${ll}&navigate=yes`:`https://waze.com/ul?q=${q}&navigate=yes`;
  if(app==='google'){let u=`https://www.google.com/maps/dir/?api=1&destination=${ll?ll:q}&travelmode=${o.walk?'walking':'driving'}&dir_action=navigate`;if(o.origin)u+=`&origin=${encodeURIComponent(o.origin)}`;if(S.avoid&&!o.walk)u+='&avoid=highways';return u}
  return `https://maps.apple.com/?daddr=${ll?ll:q}&dirflg=${o.walk?'w':'d'}`;
}
const searchUrl=(app,text)=>{const q=encodeURIComponent(text);return app==='waze'?`https://waze.com/ul?q=${q}`:app==='apple'?`https://maps.apple.com/?q=${q}`:`https://www.google.com/maps/search/?api=1&query=${q}`};
const hoursUrl=p=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name+(p.area?' '+p.area:'')+' hours')}`;
const destOf=x=>({name:x.name,addr:x.addr||'',area:x.area||'',lat:x.lat,lng:x.lng,cat:x.cat||''});
/* A tappable "Go" anchor. data-trip records the trip when tapped (we never claim the app opened). */
function goLink(dest,cls,label,o={}){
  const app=o.app||sessionNav||S.nav;
  return `<a class="${cls}" href="${esc(navUrl(app,dest,o))}" target="_blank" rel="noopener" data-trip="${esc(JSON.stringify({name:dest.name,addr:dest.addr||'',area:dest.area||'',app,id:o.id||'',cat:dest.cat||''}))}" ${o.extra||''}>${label}</a>`;
}
function recordTrip(t){
  S.recents=S.recents.filter(r=>r.name!==t.name);
  S.recents.unshift({name:t.name,addr:t.addr,area:t.area,app:t.app,t:today(),id:t.id,emoji:(t.id&&fav(t.id)?.emoji)||'',cat:(t.id&&fav(t.id)?.cat)||t.cat||''});
  S.recents=S.recents.slice(0,12);
  if(t.id){const f=fav(t.id);if(f){f.lastGo=today()}}
  save();
}
