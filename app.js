'use strict';
(()=>{
const BASE='https://ikurblnjusgjptempxbl.supabase.co';
const KEY='sb_publishable_ByBhCos3EKikGOD_QIu6Vg_0JD0d9XV'; // Public API key; conveys no Hub access.
const $=id=>document.getElementById(id),frame=$('hub');
let session=null,refreshing=null,legacy={},legacyRevision=0,saveQueue=Promise.resolve(),legacyFailed=false,bridgeKey='';
let masterSync=null;
const AUTH_SLOT='abk-hub-auth-v1';
let remember=false,authEpoch=0;
let idea=window.ABKEntry.parse(location.hash);
function persistSession(){
 try{const value=JSON.stringify({session,until:Date.now()+7*86400000});sessionStorage.setItem(AUTH_SLOT,value);if(remember)localStorage.setItem(AUTH_SLOT,value);else localStorage.removeItem(AUTH_SLOT);}catch{}
}
function restoreSession(){
 try{const local=localStorage.getItem(AUTH_SLOT),raw=local||sessionStorage.getItem(AUTH_SLOT);if(!raw)return;const saved=JSON.parse(raw);if(saved.until<Date.now()||!saved.session?.refresh_token)return;session=saved.session;remember=!!local;$('remember').checked=remember;}catch{}
}
function showIdea(){
 $('ideaNotice').textContent=idea?'Đăng nhập để kiểm tra: '+idea.q+(idea.title?' — '+idea.title:''):new URLSearchParams(location.hash.slice(1)).get('view')==='sync'?'Đăng nhập để xem trước và xác nhận cập nhật Master Content.':'';
}
showIdea();
addEventListener('hashchange',()=>{idea=window.ABKEntry.parse(location.hash);showIdea();if(session)boot().catch(e=>{$('message').textContent=e.message;});});
async function auth(path,body,method='POST',token){
 const r=await fetch(BASE+'/auth/v1/'+path,{method,headers:{apikey:KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 const value=await r.json().catch(()=>({}));if(!r.ok)throw Error('Không thực hiện được. Kiểm tra email, mật khẩu hoặc thử lại sau.');return value;
}
async function access(){
 if(!session)throw Error('Cần đăng nhập lại.');
 if(session.expires_at*1000<Date.now()+60000){if(!refreshing){const epoch=authEpoch;const refresh=async()=>{if(remember)restoreSession();if(!session)throw Error('Cần đăng nhập lại.');if(session.expires_at*1000>=Date.now()+60000)return;const s=await auth('token?grant_type=refresh_token',{refresh_token:session.refresh_token});if(epoch!==authEpoch)throw Error('Đã đăng xuất.');session=s;persistSession();};refreshing=(navigator.locks?navigator.locks.request('abk-hub-refresh',refresh):refresh()).finally(()=>refreshing=null);}await refreshing;}
 return session.access_token;
}
async function api(path,init={}){
 const token=await access();const r=await fetch(BASE+'/functions/v1/hub-api'+path,{...init,headers:{apikey:KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'}});
 if(r.status===401){clear();throw Error('Phiên đăng nhập đã hết. Hãy đăng nhập lại.');}return r;
}
function clear(){document.body.classList.remove('abk-shell-active');document.title='ABK Content Hub · Đăng nhập';authEpoch++;session=null;try{sessionStorage.removeItem(AUTH_SLOT);localStorage.removeItem(AUTH_SLOT)}catch{}bridgeKey='';frame.srcdoc='';frame.hidden=true;$('bar').hidden=true;$('login').hidden=false;$('account').close();legacy={};legacyFailed=false;}
const inline=x=>JSON.stringify(x).replace(/</g,'\\u003c');
function bridgeScript(initial,key){
 return `(()=>{const channel=${inline(key)},memory=${inline(initial)},pending=new Map();let seq=0;
 window.ABK_HUB_ACTION=action=>{if(['account','sync','logout'].includes(action))parent.postMessage({channel,type:'ui',action},'*')};
 window.ABK_STORAGE={getItem:k=>Object.hasOwn(memory,k)?memory[k]:null,setItem:(k,v)=>{memory[k]=String(v);parent.postMessage({channel,type:'legacy',data:{...memory}},'*')},removeItem:k=>{delete memory[k];parent.postMessage({channel,type:'legacy',data:{...memory}},'*')}};
 window.fetch=(input,init={})=>new Promise((resolve,reject)=>{const path=typeof input==='string'?input:input.url;if(!/^\\/api\\/(state|brand)(\\/|$)/.test(path)){reject(Error('API không được hỗ trợ'));return}const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error('Hết thời gian chờ. Hãy tải lại để kiểm tra trạng thái trước khi sửa tiếp.'))},45000);pending.set(id,{resolve,reject,timer});parent.postMessage({channel,type:'api',id,path,method:init.method||'GET',body:init.body},'*')});
 addEventListener('message',e=>{if(e.source!==parent||e.data?.channel!==channel)return;const p=pending.get(e.data.id);if(!p)return;clearTimeout(p.timer);pending.delete(e.data.id);if(e.data.error)p.reject(Error(e.data.error));else p.resolve(new Response(e.data.body,{status:e.data.status,headers:{'Content-Type':'application/json'}}))});
 document.addEventListener('click',e=>{const a=e.target.closest('a');if(a?.getAttribute('href')==='/account'){e.preventDefault();parent.postMessage({channel,type:'account'},'*')}});
 })();`;
}
async function boot(showSync=true){
 const r=await api('/boot');const b=await r.json();if(!r.ok)throw Error(b.error||'Không tải được Hub.');
 legacy=b.legacy;legacyRevision=b.legacyRevision;bridgeKey=crypto.randomUUID();legacyFailed=false;
 let html=b.html.replace('__SERVER_STATE__',inline(b.data)).replace('__SERVER_SESSION__',inline(b.session)).replace('__SERVER_BRAND__',inline(b.brand)).replace('__SERVER_ROLE__',inline(b.role));
 html=html.replaceAll('localStorage','ABK_STORAGE').replace('Kho dùng chung trên máy','Kho trực tuyến');
 // Relocate the existing private price block without duplicating its content or handlers.
 const priceStart=html.indexOf('      <!-- OFFICIAL ABK PRICE TABLE (3 PACKAGES + ROUGH BUILD) & QUICK QUOTATION TOOL -->');
 const priceEnd=html.indexOf('      <!-- LIVE CONTENT-TO-TIMELINE MATCHER & DUPLICATE GUARD -->',priceStart);
 const brainTag='<section id="view-brain" class="hidden space-y-6">';
 if(priceStart>=0&&priceEnd>priceStart&&priceStart<html.indexOf(brainTag)){
  const priceBlock=html.slice(priceStart,priceEnd);html=html.slice(0,priceStart)+html.slice(priceEnd);
  html=html.replace(brainTag,brainTag+'\n'+priceBlock);
 }
 html=html.replaceAll('Độ gần:', 'Khớp từ khóa:').replaceAll('✅ Chưa trùng lặp — Khuyến nghị triển khai ngay','Chưa thấy trùng theo từ khóa — cần đối chiếu nội dung').replaceAll('Bạn có thể khai thác đầu tiên','Cần kiểm tra thêm trong kho trước khi khai thác');
 if(idea)html=html.replace('</body>','<script>('+window.ABKEntry.open.toString()+')('+inline(idea)+');</script></body>');
 if(window.MasterSync)html=html.replace('</body>','<script>('+window.MasterSync.decorate.toString()+')();</script></body>');
 const route=new URLSearchParams(location.hash.slice(1)),recordId=route.get('id');
 if(route.get('view')==='record'&&recordId&&/^[a-zA-Z0-9_-]{1,150}$/.test(recordId))html=html.replace('</body>','<script>window.addEventListener("DOMContentLoaded",()=>{switchMainTab("flow");Gov.view("library");const id='+inline(recordId)+';if(Gov.recordsSnapshot().some(r=>r.id===id))Gov.open(id);else alert("Không tìm thấy nội dung này trong Hub.")},{once:true});</script></body>');
 html=html.replace(/<div style="position:fixed;bottom:12px;right:12px;[^"]*">Kho trực tuyến[^<]*<a[^>]*>Tài khoản \/ Đăng xuất<\/a><\/div>/,'');
 // Sandbox has an opaque origin. Only a narrowly-scoped message bridge reaches the authenticated API.
 html=html.replace('<head>','<head><script>'+bridgeScript(legacy,bridgeKey)+'</script>');
 const loadMarker='        const savedDriveLinks = ABK_STORAGE.getItem("abk_hub_drive_links_v1");';
 html=html.replace(loadMarker,'const savedMappings=ABK_STORAGE.getItem("abk_hub_tl_mappings_v1");if(savedMappings){const m=JSON.parse(savedMappings);if(Array.isArray(m))appState.timelineMappings=m;}\n'+loadMarker);
 document.body.classList.add('abk-shell-active');document.title='ABK Content Hub';
 frame.srcdoc=html;frame.hidden=false;$('bar').hidden=false;$('login').hidden=true;$('identity').textContent=b.session.username;$('accountEmail').textContent=b.session.username+' · '+(b.role==='admin'?'Quản trị':'Biên tập');$('saveStatus').textContent='Đã tải kho trực tuyến';
 if(showSync)masterSync?.ready();
}
addEventListener('message',async e=>{
 const m=e.data;if(e.source!==frame.contentWindow||!bridgeKey||m?.channel!==bridgeKey)return;
 if(m.type==='ui'){if(m.action==='account')$('account').showModal();else if(m.action==='sync')$('masterSyncButton').click();else if(m.action==='logout')$('logout').click();return}
 if(m.type==='account'){$('account').showModal();return}
 if(m.type==='api'){
  if(!/^\/api\/(state|brand)(\/|$)/.test(m.path)||!['GET','PUT'].includes(m.method))return;
  const channel=bridgeKey;
  try{const r=await api(m.path,{method:m.method,...(m.method==='PUT'?{body:m.body}:{})});const body=await r.text();if(channel===bridgeKey)frame.contentWindow.postMessage({channel,id:m.id,status:r.status,body},'*');}
  catch(err){if(channel===bridgeKey)frame.contentWindow.postMessage({channel,id:m.id,error:err.message},'*');}return;
 }
 if(m.type==='legacy'){
  if(legacyFailed)return;const data=m.data,channel=bridgeKey;
  $('saveStatus').textContent='Đang lưu tài nguyên / Timeline…';
  saveQueue=saveQueue.then(async()=>{if(channel!==bridgeKey||legacyFailed)return;if(JSON.stringify(data)===JSON.stringify(legacy))return;
   const r=await api('/api/legacy',{method:'PUT',body:JSON.stringify({version:legacyRevision,data})});const result=await r.json();if(!r.ok)throw Error(result.error||'Chưa lưu được');legacy=data;legacyRevision=result.version;$('saveStatus').textContent='Đã lưu tài nguyên / Timeline';
  }).catch(err=>{legacyFailed=true;$('saveStatus').textContent='CHƯA LƯU: '+err.message+' Đăng nhập lại trước khi sửa tiếp.';$('saveStatus').style.color='#a82c32';});
 }
});
$('loginForm').onsubmit=async e=>{e.preventDefault();$('loginButton').disabled=true;$('message').textContent='Đang đăng nhập…';try{session=await auth('token?grant_type=password',{email:$('email').value.trim(),password:$('password').value});remember=$('remember').checked;$('password').value='';await boot();persistSession();$('message').textContent='';}catch(err){clear();$('message').textContent=err.message;}finally{$('loginButton').disabled=false;}};
$('logout').onclick=async()=>{const token=session?.access_token;masterSync?.clear();clear();if(token)await auth('logout',{},'POST',token).catch(()=>{});};
$('accountButton').onclick=()=>$('account').showModal();$('closeAccount').onclick=()=>$('account').close();
$('passwordForm').onsubmit=async e=>{e.preventDefault();if($('newPassword').value!==$('confirmPassword').value){$('accountMessage').textContent='Hai mật khẩu chưa khớp.';return}try{await auth('user',{password:$('newPassword').value},'PUT',await access());$('passwordForm').reset();$('accountMessage').textContent='Đã đổi mật khẩu.';}catch(err){$('accountMessage').textContent=err.message;}};
addEventListener('pagehide',()=>{frame.srcdoc='';});
addEventListener('pageshow',e=>{if(e.persisted){restoreSession();if(session)boot().catch(()=>{clear();showIdea()});}});
addEventListener('storage',e=>{if(e.key===AUTH_SLOT&&e.newValue===null&&remember)clear();});
addEventListener('beforeunload',e=>{if($('saveStatus').textContent.startsWith('Đang lưu')){e.preventDefault();e.returnValue='';}});
if(window.MasterSync)masterSync=window.MasterSync.init({api,isLoggedIn:()=>!!session,reload:()=>boot(false)});
restoreSession();if(session){$('message').textContent='Đang mở Hub…';boot().then(()=>{$('message').textContent='';}).catch(e=>{clear();$('message').textContent=e.message;showIdea();});}
})();
