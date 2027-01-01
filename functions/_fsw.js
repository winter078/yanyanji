// 三个新小组件：双头像气泡 / 资料卡（封面+Following）/ 花体字+四格相片
const FCSS = '<style id="__fs_fsw_css">' + [
  '.photo-widget.fs-skin-duo,.photo-widget.fs-skin-profile,.photo-widget.fs-skin-quotegrid{background:none!important;box-shadow:none!important;border:none!important;padding:0!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}',
  '.fsd{position:absolute;left:0;top:0;width:100%;height:100%;display:flex;align-items:center;justify-content:space-around;background:transparent;box-sizing:border-box;padding:0 6px}',
  '.fsd-col{display:flex;flex-direction:column;align-items:center;gap:2px}',
  '.fsd-bubble{position:relative;background:#ffffff;color:#17181c;font:700 10px/1 -apple-system,sans-serif;padding:4px 8px;border-radius:9px;box-shadow:0 1px 4px rgba(20,24,35,.16);max-width:88px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.fsd-bubble::after{content:"";position:absolute;left:50%;bottom:-4px;margin-left:-5px;width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:5px solid #ffffff}',
  '.fsd-av{width:36px;height:36px;border-radius:50%;background:#d8dadd;overflow:hidden;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(20,24,35,.10)}',
  '.fsd-av img{width:100%;height:100%;object-fit:cover;display:block}',
  '.fsd-lb{font:600 9.5px/1.2 -apple-system,sans-serif;color:rgba(255,255,255,.82);text-shadow:0 1px 2px rgba(0,0,0,.38)}',
  '.photo-widget .fsd-av.pw-photo{position:relative!important;inset:auto!important;width:32px!important;height:32px!important;border-radius:50%!important;background:#d8dadd!important;overflow:hidden!important;flex:0 0 auto!important}',
  '.fsp{position:absolute;left:0;top:0;width:100%;height:100%;background:#ffffff;border-radius:22px;overflow:hidden;box-shadow:0 6px 18px rgba(20,24,35,.10);box-sizing:border-box}',
  '.fsp-cover{position:absolute;left:0;top:0;right:0;height:62px;background:linear-gradient(150deg,#e9ecf2,#d2d8e2);overflow:hidden}',
  '.photo-widget .fsp-cover.trip-photo{position:absolute!important;inset:0 0 auto 0!important;height:62px!important;border-radius:0!important;background:linear-gradient(150deg,#e9ecf2,#d2d8e2)!important;box-shadow:none!important;overflow:hidden!important}',
  '.fsp-cover img{width:100%;height:100%;object-fit:cover;display:block}',
  '.fsp-av{position:absolute;left:14px;top:38px;width:48px;height:48px;border-radius:50%;background:#e2e5ea;overflow:hidden;box-shadow:0 0 0 3px #ffffff}',
  '.fsp-av img{width:100%;height:100%;object-fit:cover;display:block}',
  '.fsp-fo{position:absolute;right:12px;top:42px;background:#17181c;color:#ffffff;font:700 11px/1 -apple-system,sans-serif;padding:7px 14px;border-radius:999px}',
  '.fsp-nm{position:absolute;left:14px;top:95px;right:14px;font:700 15px/1.2 -apple-system,sans-serif;color:#17181c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.fsp-bd{display:inline-block;width:12px;height:12px;line-height:12px;text-align:center;border-radius:50%;background:#17181c;color:#ffffff;font:700 8px/12px -apple-system,sans-serif;vertical-align:1px;margin-left:4px}',
  '.fsp-at{font:500 11px/1 -apple-system,sans-serif;color:#8b93a1;margin-left:5px;vertical-align:1px}',
  '.fsp-bio{position:absolute;left:14px;top:120px;right:14px;font:500 11.5px/1.35 -apple-system,sans-serif;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.fsp-st{position:absolute;left:14px;bottom:13px;right:14px;font:500 10.5px/1 -apple-system,sans-serif;color:#8b93a1}',
  '.fsp-st b{font:700 12px/1 -apple-system,sans-serif;color:#17181c}',
  '.fsq{position:absolute;left:0;top:0;width:100%;height:100%;background:#ffffff;border-radius:22px;overflow:hidden;box-shadow:0 6px 18px rgba(20,24,35,.10);box-sizing:border-box;padding:12px;display:flex;flex-direction:column;gap:10px}',
  '.fsq-top{display:flex;align-items:center;gap:10px;flex:0 0 auto}',
  '.fsq-av{width:44px;height:44px;border-radius:50%;background:#e2e5ea;overflow:hidden;flex:0 0 auto;box-shadow:0 1px 4px rgba(20,24,35,.10)}',
  '.fsq-av img{width:100%;height:100%;object-fit:cover;display:block}',
  '.fsq-tx{flex:1 1 auto;min-width:0;font:italic 400 15px/1.2 Georgia,"Songti SC",serif;color:#17181c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.fsq-row{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:repeat(4,1fr);gap:6px}',
  '.fsq-ph{position:relative;border-radius:12px;background:#f0f0f2;overflow:hidden;display:flex;align-items:center;justify-content:center}',
  '.photo-widget .fsq-ph.trip-photo{position:relative!important;border-radius:12px!important;background:#f0f0f2!important;box-shadow:none!important;overflow:hidden!important}',
  '#phone-screen-root.desk-theme-light #page-home .photo-widget .fsq-ph.trip-photo{background:#f0f0f2!important;box-shadow:none!important}',
  '#phone-screen-root.desk-theme-light #page-home .photo-widget .fsp-cover.trip-photo{background:linear-gradient(150deg,#e9ecf2,#d2d8e2)!important}',
  '.fsq-ph img{width:100%;height:100%;object-fit:cover;display:block}',
  '.fsq-plus{font:400 18px/1 -apple-system,sans-serif;color:#c3c6cc}',
  '.widget-select-icon[data-fspv]{padding:0!important;overflow:hidden!important;position:relative}',
  '.fspv{position:relative;display:block;width:100%;height:100%;overflow:hidden}',
  '.fspv-in{position:absolute!important;left:0!important;top:0!important;width:354px!important;transform-origin:top left;border-radius:0}',
  '.fspv .fsd-lb{color:#9aa1ad!important;text-shadow:none!important}',
  '.fspv .fsd-av{width:32px!important;height:32px!important}',
  '.hvp{position:absolute;inset:0;border-radius:24px;background:#1b1a20;overflow:hidden}',
  '.hvp-plate{position:absolute;left:1px;top:74px;right:1px;height:185px;border-radius:20px;background:linear-gradient(180deg,#2c2c33,#232329)}',
  '.hvp-av{position:absolute;left:132px;top:37px;width:90px;height:90px;border-radius:50%;background:#3a3a42;box-shadow:0 0 0 3px rgba(255,255,255,.07)}',
  '.hvp-nm{position:absolute;left:0;right:0;top:120px;text-align:center;font:800 19px/26px -apple-system,sans-serif;color:#ffffff;white-space:nowrap;overflow:hidden}',
  '.hvp-at{position:absolute;left:0;right:0;top:153px;text-align:center;font:600 13px/20px -apple-system,sans-serif;color:rgba(255,255,255,.62);white-space:nowrap;overflow:hidden}',
  '.hvp-tg{position:absolute;left:0;right:0;top:179px;text-align:center;font:700 14px/24px -apple-system,sans-serif;color:#ffffff}',
  '.hvp-lb{position:absolute;left:50%;top:215px;transform:translateX(-50%);height:27px;padding:0 12px;border-radius:999px;background:rgba(255,255,255,.10);font:600 12px/27px -apple-system,sans-serif;color:rgba(255,255,255,.86);white-space:nowrap}',
  '.fsp-cover.trip-photo,.fsq-ph.trip-photo{box-shadow:none}',
  '.fsd-av.pw-photo{box-shadow:0 1px 4px rgba(20,24,35,.10)}',
  '#__fs_tx{position:fixed;left:0;top:0;width:100%;height:100%;z-index:9999;background:rgba(12,14,20,.42);display:none;align-items:flex-end;justify-content:center}',
  '#__fs_tx.is-on{display:flex}',
  '#__fs_tx .tx-card{width:100%;max-width:440px;background:#ffffff;border-radius:24px 24px 0 0;padding:18px 16px calc(16px + env(safe-area-inset-bottom));box-sizing:border-box}',
  '#__fs_tx .tx-hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}',
  '#__fs_tx .tx-ti{font:700 16px/1 -apple-system,sans-serif;color:#17181c}',
  '#__fs_tx .tx-x{border:none;background:#f1f2f5;color:#6b7280;width:28px;height:28px;border-radius:50%;font:600 13px/1 -apple-system,sans-serif}',
  '#__fs_tx .tx-lb{font:600 11.5px/1 -apple-system,sans-serif;color:#8b93a1;margin:0 0 6px 2px;display:block}',
  '#__fs_tx .tx-in{width:100%;box-sizing:border-box;border:none;background:#f2f3f6;border-radius:12px;padding:11px 12px;font:500 14px/1.3 -apple-system,sans-serif;color:#17181c;margin-bottom:12px;outline:none}',
  '#__fs_tx .tx-save{width:100%;border:none;background:#17181c;color:#ffffff;border-radius:14px;padding:14px;font:700 14.5px/1 -apple-system,sans-serif;margin-top:4px}'
].join('') + '</style>';

const FJS = `
(function(){
if(window.__fsFsw)return; window.__fsFsw=true;
var Q1=String.fromCharCode(39);
var KEY='momo_desktop_layout_v5';
var ART={}, artBusy=false, didInit=false;

function LS(){ try{ var s=localStorage.getItem(KEY); return s?JSON.parse(s):null; }catch(e){ return null; } }
function SAVE(d){ try{ localStorage.setItem(KEY, JSON.stringify(d)); }catch(e){} }
var RKEY='momo_fs_widgets_v1';
var REG={}, regMeta={};
function regLoad(){
  try{ var s=localStorage.getItem(RKEY); REG = s?JSON.parse(s):{}; }catch(e){ REG={}; }
  if(!REG || typeof REG!=='object' || REG.length) REG={};
}
function regSave(){ try{ localStorage.setItem(RKEY, JSON.stringify(REG)); }catch(e){} }
function view(w){
  if(!w) return w;
  var r=REG[w.id]; if(!r) return w;
  var o={}, k;
  for(k in w){ o[k]=w[k]; }
  for(k in r){ o[k]=r[k]; }
  return o;
}
function syncStore(){
  var d=LS(); if(!d||!Array.isArray(d.pages)) return;
  var ch=false;
  for(var p=0;p<d.pages.length;p++){
    var ws=(d.pages[p].widgets||[]);
    for(var i=0;i<ws.length;i++){
      var w=ws[i]; if(!w||!w.id) continue;
      var r=REG[w.id]; if(!r) continue;
      for(var k in r){ if(w[k]!==r[k]){ w[k]=r[k]; ch=true; } }
    }
  }
  if(ch) SAVE(d);
}
function esc(v){ var s=String(v==null?'':v); s=s.split('&').join('&amp;'); s=s.split('<').join('&lt;'); s=s.split('>').join('&gt;'); s=s.split('"').join('&quot;'); return s; }
function prof(){ try{ if(typeof window.getWidgetProfile==='function'){ return window.getWidgetProfile()||{}; } }catch(e){} return {}; }
function myAvatar(){ try{ if(typeof window.getWidgetAvatarUrl==='function'){ return window.getWidgetAvatarUrl()||''; } }catch(e){} return ''; }
function src(k){ if(!k) return ''; return ART[k]||''; }

function loadArt(){
  if(artBusy) return; artBusy=true;
  try{
    var rq=indexedDB.open('momo_widget_art_db_v1',1);
    rq.onupgradeneeded=function(){ try{ var db=rq.result; if(!db.objectStoreNames.contains('art')) db.createObjectStore('art'); }catch(e){} };
    rq.onerror=function(){ artBusy=false; };
    rq.onsuccess=function(){
      var db=rq.result;
      var shut=function(){ try{ db.close(); }catch(e){} };
      try{ db.onversionchange=function(){ shut(); }; }catch(e){}
      try{
        var st=db.transaction('art','readonly').objectStore('art');
        var cur=st.openCursor(); var got=false;
        cur.onsuccess=function(){ var c=cur.result; if(c){ if(ART[c.key]!==c.value){ ART[c.key]=c.value; got=true; } c.continue(); } else { artBusy=false; shut(); if(got) paintAll(true); } };
        cur.onerror=function(){ artBusy=false; shut(); };
      }catch(e){ artBusy=false; shut(); }
    };
  }catch(e){ artBusy=false; }
}

function keys(w){
  var ids=(w&&Array.isArray(w.photoIds))?w.photoIds:[];
  if(w.fsKind==='duo') return [ids[0]||'',ids[1]||''];
  if(w.fsKind==='profile') return [ids[0]||''];
  return [ids[0]||'',ids[1]||'',ids[2]||'',ids[3]||''];
}

function needArt(w){
  var ks=keys(w), miss=false;
  for(var i=0;i<ks.length;i++){ if(ks[i]&&!ART[ks[i]]) miss=true; }
  return miss;
}

function duoHtml(w){
  var ids=(w.photoIds||[]);
  return '<div class="fsd">' + duoCol(w,0,'TA',w.fsLeftName,src(ids[0])) + duoCol(w,1,'我',w.fsRightName,src(ids[1])) + '</div>';
}
function duoCol(w,idx,label,txt,img){
  var t=String(txt||'').trim();
  var a=Q1 + w.id + Q1;
  return '<div class="fsd-col">' +
    '<div class="fsd-bubble" onclick="event.stopPropagation(); __fsTxEdit(' + Q1 + 'duo' + Q1 + ',' + a + ')">' + (t?esc(t):'·') + '</div>' +
    '<div class="fsd-av pw-photo" onclick="event.stopPropagation(); __fsPick(' + a + ',' + idx + ')">' + (img?'<img src="' + esc(img) + '" alt="">':'') + '</div>' +
    '<div class="fsd-lb">' + label + '</div>' +
  '</div>';
}

function profHtml(w){
  var p=prof();
  var name=String(w.fsName||p.userName||'名字');
  var handle=String(w.fsHandle||p.userHandle||'@name');
  var bio=String((w.fsBio!=null&&w.fsBio!=='')?w.fsBio:(p.userTag||'写一句简介'));
  var f1=String(w.fsFollowing||'0'), f2=String(w.fsFollowers||'0');
  var cov=src((w.photoIds||[])[0]);
  var av=myAvatar();
  var a=Q1 + w.id + Q1;
  return '<div class="fsp">' +
    '<div class="fsp-cover trip-photo" onclick="event.stopPropagation(); __fsPick(' + a + ',0)">' + (cov?'<img src="' + esc(cov) + '" alt="">':'') + '</div>' +
    '<div class="fsp-av">' + (av?'<img src="' + esc(av) + '" alt="">':'') + '</div>' +
    '<div class="fsp-fo">Following</div>' +
    '<div class="fsp-nm" onclick="event.stopPropagation(); __fsTxEdit(' + Q1 + 'profile' + Q1 + ',' + a + ')">' + esc(name) + '<span class="fsp-bd">✓</span><span class="fsp-at">' + esc(handle) + '</span></div>' +
    '<div class="fsp-bio">' + esc(bio) + '</div>' +
    '<div class="fsp-st"><b>' + esc(f1) + '</b> Following <b>' + esc(f2) + '</b> Followers</div>' +
  '</div>';
}

function quoteHtml(w){
  var q=String(w.caption||'My youth is yours ✧ ♡').trim();
  var ids=(w.photoIds||[]);
  var tiles='';
  var a=Q1 + w.id + Q1;
  for(var i=0;i<4;i++){
    var s=src(ids[i]);
    tiles+='<div class="fsq-ph trip-photo" onclick="event.stopPropagation(); __fsPick(' + a + ',' + i + ')">' + (s?'<img src="' + esc(s) + '" alt="">':'<span class="fsq-plus">＋</span>') + '</div>';
  }
  var av=myAvatar();
  return '<div class="fsq">' +
    '<div class="fsq-top"><div class="fsq-av">' + (av?'<img src="' + esc(av) + '" alt="">':'') + '</div>' +
    '<div class="fsq-tx" onclick="event.stopPropagation(); openTripCaptionModal(' + a + ')">' + esc(q) + '</div></div>' +
    '<div class="fsq-row">' + tiles + '</div>' +
  '</div>';
}

function sig(w){
  var ks=keys(w), a='';
  for(var i=0;i<ks.length;i++){ a += (ART[ks[i]]?'1':'0'); }
  return [w.fsKind,w.fsLeftName||'',w.fsRightName||'',w.fsName||'',w.fsHandle||'',w.fsBio||'',w.fsFollowing||'',w.fsFollowers||'',w.caption||'',ks.join(','),a,myAvatar()?1:0].join('|');
}

function paintCard(card,w,force){
  // fsKind 丢了也不能退回"另一种小组件"：优先沿用卡片上已经记录的类型
  var kind=w.fsKind||card.getAttribute('data-fsk')||'quote';
  if(!w.fsKind){ var w2={},kk; for(kk in w){ if(kk!=='fsKind') w2[kk]=w[kk]; } w2.fsKind=kind; w=w2; }
  var s=sig(w);
  if(!force && card.getAttribute('data-fssig')===s && card.getAttribute('data-fsk')===kind) return;
  var badge=card.querySelector('.ios-delete-badge');
  var html=(kind==='duo')?duoHtml(w):((kind==='profile')?profHtml(w):quoteHtml(w));
  card.classList.remove('fs-skin-duo');
  card.classList.remove('fs-skin-profile');
  card.classList.remove('fs-skin-quotegrid');
  card.classList.add('fs-skin-'+kind);
  card.setAttribute('data-fsk',kind);
  card.innerHTML=(badge?badge.outerHTML:'')+html;
  card.setAttribute('data-fssig',s);
}

// 重渲染会先把卡片换成"普通相片格"的默认内容（写一句文案＋相格），
// 再由这里补画回资料卡/双头像/花体字。补画慢一帧，看到的就"变成了另一个小组件"。
// 所以补画必须发生在同一个微任务里、赶在浏览器绘制之前。
var guardBusy=false;
function skinSel(kind){
  if(kind==='duo') return '.fsd';
  if(kind==='profile') return '.fsp';
  return '.fsq';
}
function guard(){
  if(guardBusy) return; guardBusy=true;
  try{
    var cards=document.querySelectorAll('#page-home .photo-widget[data-photo-widget-id]');
    if(!cards.length){ guardBusy=false; return; }
    var d=null;
    for(var i=0;i<cards.length;i++){
      var c=cards[i];
      var id=c.getAttribute('data-photo-widget-id'); if(!id) continue;
      if(!d){ d=LS(); if(!d||!Array.isArray(d.pages)) { guardBusy=false; return; } }
      var rec=null;
      for(var p=0;p<d.pages.length&&!rec;p++){
        var ws=(d.pages[p].widgets||[]);
        for(var j=0;j<ws.length;j++){ if(ws[j]&&ws[j].id===id){ rec=ws[j]; break; } }
      }
      if(!rec) continue;
      var w=view(rec); if(!w||!w.fsKind) continue;
      if(c.querySelector(skinSel(w.fsKind))) continue;
      paintCard(c,w,true);
    }
  }catch(e){}
  guardBusy=false;
}

function paintAll(force){
  regLoad();
  var d=LS(); if(!d||!Array.isArray(d.pages)) return;
  var want=false, dirty=false;
  for(var p=0;p<d.pages.length;p++){
    var ws=(d.pages[p].widgets||[]);
    for(var i=0;i<ws.length;i++){
      var raw=ws[i]; if(!raw||!raw.id) continue;
      var r=REG[raw.id];
      if(r && raw.fsKind!==r.fsKind) dirty=true;
      var w=view(raw);
      if(!w||!w.fsKind) continue;
      var card=document.querySelector('[data-photo-widget-id="' + w.id + '"]');
      if(!card) continue;
      if(needArt(w)) want=true;
      paintCard(card,w,force);
    }
  }
  if(dirty) syncStore();
  if(want) loadArt();
  if(modalOpen()){ addLib(); polishOld(); }
}

function modalOpen(){
  var m=document.getElementById('widget-add-center-modal');
  if(!m) return false;
  if(m.offsetParent) return true;
  var r=m.getBoundingClientRect();
  return r.height>10;
}

function hookModal(){
  try{
    if(window.__fsHookedM) return;
    if(typeof window.openAddWidgetModal==='function'){
      var o=window.openAddWidgetModal;
      window.openAddWidgetModal=function(){ var r=o.apply(this,arguments);
        setTimeout(function(){ addLib(); polishOld(); fitPv(); },40);
        setTimeout(function(){ fitPv(); },260);
        return r; };
      window.__fsHookedM=true;
    }
  }catch(e){}
}

function updateCounts(){
  var tabs=document.querySelectorAll('#widget-add-center-modal .widget-lib-tab');
  for(var i=0;i<tabs.length;i++){
    var cat=tabs[i].getAttribute('data-wcat');
    var pn=document.querySelector('#widget-add-center-modal [data-wpanel="' + cat + '"]');
    var c=pn?pn.querySelectorAll('.widget-select-item').length:0;
    var sp=tabs[i].querySelector('.count'); if(sp) sp.textContent=String(c);
  }
}

function pvWrap(w,h,inner){
  return '<div class="fspv"><div class="fspv-in" data-fsw="354" data-fsh="' + h + '" style="height:' + h + 'px !important">' + inner + '</div></div>';
}
function prevDuo(){
  var one=function(txt,lb){
    return '<div class="fsd-col">' +
      '<div class="fsd-bubble">' + txt + '</div>' +
      '<div class="fsd-av"></div>' +
      '<div class="fsd-lb">' + lb + '</div>' +
    '</div>';
  };
  return pvWrap(354,84,'<div class="fsd">' + one('QwQ','TA') + one('TvT','我') + '</div>');
}
function prevProf(){
  return pvWrap(354,168,'<div class="fsp">' +
    '<div class="fsp-cover"></div>' +
    '<div class="fsp-av"></div>' +
    '<div class="fsp-fo">Following</div>' +
    '<div class="fsp-nm">rain<span class="fsp-bd">✓</span><span class="fsp-at">@rainphone</span></div>' +
    '<div class="fsp-bio">soft days, slow mornings · 只在雨天发呆</div>' +
    '<div class="fsp-st"><b>214</b> Following <b>1.2K</b> Followers</div>' +
  '</div>');
}
function prevQuote(){
  var ph='';
  for(var i=0;i<4;i++){ ph+='<div class="fsq-ph"><span class="fsq-plus">＋</span></div>'; }
  return pvWrap(354,168,'<div class="fsq">' +
    '<div class="fsq-top"><div class="fsq-av"></div>' +
    '<div class="fsq-tx">My youth is yours ✧ ♡ ·°⁺</div></div>' +
    '<div class="fsq-row">' + ph + '</div>' +
  '</div>');
}

function heroPv(){
  return pvWrap(354,260,'<div class="hvp">' +
    '<div class="hvp-plate"></div>' +
    '<div class="hvp-av"></div>' +
    '<div class="hvp-nm">名字</div>' +
    '<div class="hvp-at">@name</div>' +
    '<div class="hvp-tg">用户</div>' +
    '<div class="hvp-lb">📍 生活在真实世界中</div>' +
  '</div>');
}

function polishOld(){
  var items=document.querySelectorAll('#widget-add-center-modal .widget-lib-list .widget-select-item');
  for(var i=0;i<items.length;i++){
    var it=items[i];
    if(it.getAttribute('data-fsreal')==='1') continue;
    var oc=it.getAttribute('onclick')||'';
    var icon=it.querySelector('.widget-select-icon');
    if(!icon) continue;
    var iw=icon.clientWidth; if(!iw) continue;
    var kk=iw/354;
    if(oc.indexOf('hero')>=0){
      icon.innerHTML=heroPv();
      icon.setAttribute('data-fspv','1');
      it.setAttribute('data-fsreal','1');
      it.setAttribute('data-wide','1');
      var inner=icon.querySelector('.fspv-in');
      if(inner){ inner.style.setProperty('height','260px','important'); inner.style.transform='scale('+kk+')'; }
      icon.style.setProperty('aspect-ratio','auto','important');
      icon.style.setProperty('height',Math.round(260*kk)+'px','important');
      icon.setAttribute('data-fvk',String(kk));
    } else if(oc.indexOf('photo-wide')>=0){
      it.setAttribute('data-fsreal','1');
      it.setAttribute('data-wide','1');
      icon.style.setProperty('aspect-ratio','auto','important');
      icon.style.setProperty('height',Math.round(84*kk)+'px','important');
      icon.setAttribute('data-fvk',String(kk));
    }
  }
}

function fitPv(){
  var boxes=document.querySelectorAll('[data-fspv]');
  for(var i=0;i<boxes.length;i++){
    var box=boxes[i], inner=box.querySelector('.fspv-in');
    if(!inner) continue;
    var w=box.clientWidth; if(!w) continue;
    var base=parseFloat(inner.getAttribute('data-fsw')||'354');
    var h=parseFloat(inner.getAttribute('data-fsh')||'84');
    if(!base) continue;
    var k=w/base, hh=Math.round(h*k);
    if(box.getAttribute('data-fvk')===String(k)) continue;
    inner.style.transform='scale('+k+')';
    box.style.setProperty('aspect-ratio','auto','important');
    box.style.setProperty('height',hh+'px','important');
    box.setAttribute('data-fvk',String(k));
  }
}

function addLib(){
  var list=document.querySelector('#widget-add-center-modal [data-wpanel="large"] .widget-lib-list');
  if(!list) return;
  var olds=list.querySelectorAll('[data-fsitem]'), ok=(olds.length===3);
  for(var i=0;i<olds.length;i++){ if(!olds[i].querySelector('.fspv-in')) ok=false; }
  if(ok) return;
  for(var j=0;j<olds.length;j++){ olds[j].parentNode.removeChild(olds[j]); }
  var items=[
    ['duo','双头像 · 说话气泡','整行',prevDuo()],
    ['profile','资料卡 · 封面与关注','整行·高',prevProf()],
    ['quotegrid','花体字 · 四格相片','整行·高',prevQuote()]
  ];
  var html='';
  for(var i=0;i<items.length;i++){
    var it=items[i];
    html+='<div class="widget-select-item" data-fsitem="1" data-wide="1" onclick="__fsAdd(' + Q1 + it[0] + Q1 + ')">' +
      '<div class="widget-select-icon" data-fspv="1">' + it[3] + '</div>' +
      '<div class="widget-select-info"><div class="widget-select-name">' + it[1] + '</div><div class="widget-select-desc">' + it[2] + '</div></div>' +
      '<div class="widget-select-span">' + it[2] + '</div>' +
    '</div>';
  }
  list.insertAdjacentHTML('beforeend',html);
  updateCounts();
  fitPv();
  setTimeout(fitPv,60);
  setTimeout(fitPv,300);
}

function findW(id){
  var d=LS(); if(!d||!Array.isArray(d.pages)) return null;
  for(var p=0;p<d.pages.length;p++){
    var ws=(d.pages[p].widgets||[]);
    for(var i=0;i<ws.length;i++){ if(ws[i]&&ws[i].id===id) return {w:ws[i],d:d}; }
  }
  return null;
}

window.__fsPick=function(id,idx){
  try{
    var c=document.querySelector('[data-photo-widget-id="' + id + '"]');
    if(c&&c.__photoDragMoved) return;
    window.triggerPickWidgetPhoto(id, idx);
  }catch(e){}
};

window.__fsAdd=function(kind){
  var before={};
  var d0=LS();
  if(d0&&Array.isArray(d0.pages)){ d0.pages.forEach(function(pg){ (pg.widgets||[]).forEach(function(w){ if(w&&w.id) before[w.id]=1; }); }); }
  var carrier=(kind==='duo')?'photo-wide':'triptych';
  try{ window.insertWidgetToCurrentPage(carrier); }catch(e){ return; }
  var d=LS(); if(!d||!Array.isArray(d.pages)) return;
  var pi=(typeof window.getDesktopPageIndex==='function')?window.getDesktopPageIndex():0;
  var page=d.pages[pi]; if(!page) return;
  var ws=page.widgets||[]; var target=null;
  for(var i=ws.length-1;i>=0;i--){ if(ws[i]&&ws[i].id&&!before[ws[i].id]){ target=ws[i]; break; } }
  if(!target) return;
  if(!Array.isArray(target.photoIds)) target.photoIds=[];
  regLoad();
  var reg={fsKind:kind};
  if(kind==='duo'){
    while(target.photoIds.length<2) target.photoIds.push('');
    reg.fsLeftName='QwQ'; reg.fsRightName='TvT';
  } else if(kind==='profile'){
    while(target.photoIds.length<1) target.photoIds.push('');
    reg.fsName=''; reg.fsHandle=''; reg.fsBio=''; reg.fsFollowing='214'; reg.fsFollowers='1.2K';
  } else {
    while(target.photoIds.length<4) target.photoIds.push('');
    reg.caption = target.caption || 'My youth is yours ✧ ♡ ·°⁺';
  }
  REG[target.id]=reg; regSave();
  for(var k in reg){ target[k]=reg[k]; }
  SAVE(d);
  paintAll(true);
  setTimeout(function(){ paintAll(true); syncStore(); },300);
  setTimeout(function(){ paintAll(true); syncStore(); },900);
  setTimeout(function(){ paintAll(true); syncStore(); },1800);
};

var FIELDS={
  duo:[['fsLeftName','左边气泡的文字'],['fsRightName','右边气泡的文字']],
  profile:[['fsName','名字'],['fsHandle','@账号'],['fsBio','一句简介'],['fsFollowing','Following 数字'],['fsFollowers','Followers 数字']]
};
var editKind='', editId='';

function buildSheet(){
  var mask=document.getElementById('__fs_tx');
  if(!mask){
    mask=document.createElement('div');
    mask.id='__fs_tx';
    mask.innerHTML='<div class="tx-card"><div class="tx-hd"><div class="tx-ti">编辑</div><button type="button" class="tx-x" onclick="__fsTxClose()">✕</button></div><div class="tx-bd"></div><button type="button" class="tx-save" onclick="__fsTxSave()">保存</button></div>';
    mask.addEventListener('click',function(e){ if(e.target===mask) window.__fsTxClose(); });
    document.body.appendChild(mask);
  }
}

window.__fsTxEdit=function(kind,id){
  var f=findW(id); if(!f) return;
  editKind=kind; editId=id;
  buildSheet();
  var mask=document.getElementById('__fs_tx');
  var ti=mask.querySelector('.tx-ti');
  var bd=mask.querySelector('.tx-bd');
  ti.textContent=(kind==='duo')?'编辑气泡文字':'编辑资料卡';
  var fs=FIELDS[kind]||[]; var html=''; var vv=view(f.w);
  for(var i=0;i<fs.length;i++){
    var key=fs[i][0], label=fs[i][1];
    html+='<label class="tx-lb">' + label + '</label><input class="tx-in" data-fsk="' + key + '" value="' + esc(vv[key]||'') + '">';
  }
  bd.innerHTML=html;
  mask.classList.add('is-on');
  var first=bd.querySelector('.tx-in'); if(first) setTimeout(function(){ try{ first.focus(); }catch(e){} },60);
};

window.__fsTxClose=function(){
  var mask=document.getElementById('__fs_tx'); if(mask) mask.classList.remove('is-on');
  editKind=''; editId='';
};

window.__fsTxSave=function(){
  var mask=document.getElementById('__fs_tx'); if(!mask) return;
  var ins=mask.querySelectorAll('.tx-in');
  var f=findW(editId); if(!f){ window.__fsTxClose(); return; }
  regLoad();
  var r=REG[editId]; if(!r){ r={fsKind:editKind||f.w.fsKind}; }
  for(var i=0;i<ins.length;i++){
    var k=ins[i].getAttribute('data-fsk');
    r[k]=String(ins[i].value||'').trim();
  }
  REG[editId]=r; regSave();
  for(var k2 in r){ f.w[k2]=r[k2]; }
  SAVE(f.d);
  window.__fsTxClose();
  paintAll(true);
};

function init(){
  if(didInit) return; didInit=true;
  try{
    if(typeof window.renderDynamicPages==='function'){
      var orig=window.renderDynamicPages;
      window.renderDynamicPages=function(){
        var r=orig.apply(this,arguments);
        try{ paintAll(false); }catch(e){}   // 同步补画，不留"换脸"的那一帧
        return r;
      };
    }
  }catch(e){}
  try{
    var host=document.getElementById('page-home');
    if(host && !window.__fsMo){
      window.__fsMo=new MutationObserver(function(){ guard(); });  // 微任务里当场补画，赶在绘制前
      window.__fsMo.observe(host,{childList:true,subtree:true});
    }
  }catch(e){}
  hookModal();
  paintAll(false);
  loadArt();
  setInterval(function(){ if(document.visibilityState!=='visible') return; paintAll(false); },1500);
  window.addEventListener('resize',function(){ setTimeout(fitPv,80); });
  window.addEventListener('orientationchange',function(){ setTimeout(fitPv,120); });
  document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'){ setTimeout(function(){ paintAll(false); loadArt(); },120); } });
  window.addEventListener('pageshow',function(){ setTimeout(function(){ paintAll(false); },120); });
}

if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',function(){ setTimeout(init,300); }); } else { setTimeout(init,300); }
setTimeout(init,1200); setTimeout(init,2600);
})();
`;

export const FSW = FCSS + '<script id="__fs_fsw">' + FJS + '</scr' + 'ipt>';
