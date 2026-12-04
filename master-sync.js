/* Private spreadsheet data arrives from its bound Apps Script, never from a public Sheet URL. */
window.MasterSync=(()=>{
 const SHEET='1ci-PS0GVMG3m44B_R-U0DMxIw5tTYxKokANIgV7t_xc',SLOT='abk-master-preview-v1';
 const el=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(parent)parent.append(e);return e};
 function init({api,isLoggedIn,reload}){
  const query=new URLSearchParams(location.hash.slice(1));const syncRoute=query.get('view')==='sync'&&query.get('source')===SHEET;
  const nonce=query.get('nonce')||'';let peer=null,peerOrigin='',snapshot=null,preview=null,busy=false,pending=new Map();
  const dialog=el('dialog');dialog.id='masterSyncDialog';dialog.style='max-width:1100px;width:94vw;max-height:90vh';document.body.append(dialog);
  el('h2','Cập nhật Master Content vào Hub',dialog);
  el('p','Xem trước → kiểm tra các thay đổi → xác nhận cập nhật. Nội dung được đối chiếu bằng Mã ý tưởng; không tự xóa nội dung hoặc nhập quyền duyệt.',dialog);
  const status=el('p','',dialog);status.setAttribute('role','status');
  const actions=el('div','',dialog);actions.style='display:flex;gap:10px;flex-wrap:wrap';
  const readBtn=el('button','Đọc lại dữ liệu Sheet',actions),fileLabel=el('label','Hoặc chọn bản xuất từ Sheet ',actions),file=el('input','',fileLabel);file.type='file';file.accept='.json';file.style='font-size:13px';
  const close=el('button','Đóng',actions);close.onclick=()=>dialog.close();
  const body=el('div','',dialog),confirmLabel=el('label','',dialog),confirm=el('input','',confirmLabel);confirm.type='checkbox';confirm.style='display:inline;width:auto;margin:0 8px 0 0';confirmLabel.append(document.createTextNode('Tôi đã kiểm tra danh sách và xác nhận dữ liệu cập nhật là đúng.'));
  const commit=el('button','Xác nhận cập nhật lên Hub',dialog);commit.disabled=true;
  const open=()=>{if(!isLoggedIn()){document.getElementById('ideaNotice').textContent='Đăng nhập để xem trước và xác nhận cập nhật Master Content.';return}if(!dialog.open)dialog.showModal();if(!peer&&!snapshot)status.textContent='Mở Sheet → menu ABK Hub → Cập nhật lên Hub. Giữ cửa sổ Sheet mở. Nếu trình duyệt chặn liên kết, dùng bản xuất JSON từ cùng menu.';};
  function readyRequest(){if(syncRoute&&/^[a-zA-Z0-9_-]{16,100}$/.test(nonce)&&window.opener)window.opener.postMessage({type:'abk-master-ready',nonce},'*')}
  function remember(){try{sessionStorage.setItem(SLOT,JSON.stringify({nonce,snapshot,at:Date.now()}))}catch{}}
  function render(p){body.replaceChildren();preview=p;confirm.checked=false;commit.disabled=true;
   el('h3',`Tạo mới: ${p.counts.create} · Cập nhật: ${p.counts.update} · Không đổi: ${p.counts.unchanged}`,body);
   for(const e of p.errors)el('p',`Dòng ${e.row} · ${e.ideaId}: ${e.message}`,body).style.color='#a82c32';
   for(const e of p.skipped)el('p',`Dòng ${e.row}: ${e.reason}`,body);
   for(const a of p.actions){const box=el('details','',body);box.style='border-top:1px solid #c9d9d1;padding:12px 0';box.open=a.status!=='unchanged';
    el('summary',`Dòng ${a.row} · ${a.ideaId} → ${a.recordId} · ${{create:'TẠO MỚI',update:'CẬP NHẬT',unchanged:'Không đổi'}[a.status]} · ${a.title}`,box);
    if(a.linking)el('p','Sẽ liên kết dòng Sheet với nội dung đã có theo Mã hồ sơ Hub.',box);
    for(const w of a.warnings)el('p',w,box).style.color='#9a5b00';
    for(const c of a.changes)el('p',`${c.field}: ${c.before||'(trống)'} → ${c.after||'(trống)'}`,box).style='white-space:pre-wrap;overflow-wrap:anywhere';
    if(a.extraChanges.length){el('strong','Thông tin Sheet được ghi nhận:',box);for(const c of a.fieldChanges||[])el('p',`${c.field}: ${c.before||'(trống)'} → ${c.after||'(trống)'}`,box).style='white-space:pre-wrap;overflow-wrap:anywhere';}
   }
   status.textContent=p.errors.length?'Có lỗi: chưa được cập nhật. Sửa Sheet rồi đọc lại.':'Chưa ghi dữ liệu. Kiểm tra danh sách bên dưới trước khi xác nhận.';
  }
  async function showPreview(){if(!snapshot||!isLoggedIn()){open();return}busy=true;commit.disabled=true;readBtn.disabled=true;status.textContent='Đang đối chiếu với dữ liệu mới nhất trên Hub…';try{const r=await api('/api/master/preview',{method:'PUT',body:JSON.stringify({snapshot})});const p=await r.json();if(!r.ok)throw Error(p.error);render(p)}catch(e){preview=null;status.textContent=e.message}finally{busy=false;readBtn.disabled=false}}
  function readFresh(){return new Promise((resolve,reject)=>{if(!peer||peer.closed){reject(Error('Cửa sổ Sheet đã đóng. Mở lại menu Cập nhật lên Hub trên Sheet.'));return}const requestId=crypto.randomUUID();const timer=setTimeout(()=>{pending.delete(requestId);reject(Error('Sheet chưa phản hồi. Quay lại Sheet để kiểm tra quyền rồi thử lại.'))},30000);pending.set(requestId,{resolve,reject,timer});peer.postMessage({type:'abk-master-read',nonce,requestId},peerOrigin)})}
  window.addEventListener('message',async e=>{
   if(!syncRoute||e.source!==window.opener||!/^https:\/\/(?:[a-zA-Z0-9-]+-script\.googleusercontent\.com|[a-zA-Z0-9-]+\.script\.googleusercontent\.com|script\.google\.com)$/.test(e.origin)||e.data?.nonce!==nonce)return;
   if(e.data.type!=='abk-master-snapshot'&&e.data.type!=='abk-master-error')return;
   peer=e.source;peerOrigin=e.origin;const p=pending.get(e.data.requestId);if(p){clearTimeout(p.timer);pending.delete(e.data.requestId);if(e.data.type.endsWith('error'))p.reject(Error(e.data.error));else p.resolve(e.data.snapshot);return}
   if(e.data.type.endsWith('error')){status.textContent=e.data.error;return}
   if(e.data.snapshot?.sheetId!==SHEET)return;snapshot=e.data.snapshot;remember();open();await showPreview();
  });
  readBtn.onclick=async()=>{if(busy)return;try{snapshot=await readFresh();remember();await showPreview()}catch(e){status.textContent=e.message;readyRequest()}};
  file.onchange=async()=>{const f=file.files[0];if(!f)return;try{if(f.size>4000000)throw Error('Bản xuất vượt 4 MB.');const x=JSON.parse(await f.text());if(x.sheetId!==SHEET)throw Error('Bản xuất không thuộc Master Content đã kết nối.');snapshot=x;peer=null;remember();await showPreview();el('p','Đang dùng bản xuất tại thời điểm tải file. Thay đổi Sheet sau đó chưa nằm trong bản này.',body)}catch(e){status.textContent=e.message}};
  confirm.onchange=()=>commit.disabled=busy||!confirm.checked||!preview||preview.errors.length>0||!preview.actions.length;
  commit.onclick=async()=>{if(commit.disabled||busy)return;busy=true;commit.disabled=true;readBtn.disabled=true;file.disabled=true;
   try{if(peer){status.textContent='Kiểm tra Sheet lần cuối…';const fresh=await readFresh();if(JSON.stringify({headers:fresh.headers,rows:fresh.rows})!==JSON.stringify({headers:snapshot.headers,rows:snapshot.rows})){snapshot=fresh;remember();busy=false;await showPreview();throw Error('Sheet đã đổi sau khi xem trước. Hãy kiểm tra và xác nhận lại danh sách mới.')}}
    status.textContent='Đang ghi dữ liệu…';const r=await api('/api/master/commit',{method:'PUT',body:JSON.stringify({snapshot,version:preview.version,hash:preview.hash,confirmed:true})});const result=await r.json();if(!r.ok)throw Error(result.error);
    status.textContent=`Đã cập nhật thành công: ${result.counts.create} nội dung mới, ${result.counts.update} nội dung cập nhật. ${result.counts.unchanged} nội dung không đổi. ${new Date(result.at).toLocaleString('vi-VN')}`;
    preview=null;confirm.checked=false;try{sessionStorage.removeItem(SLOT)}catch{}
    if(peer&&!peer.closed)peer.postMessage({type:'abk-master-done',nonce,receipts:result.receipts,counts:result.counts},peerOrigin);
    try{await reload()}catch{status.textContent+=' Nội dung đã lưu, nhưng chưa tải lại giao diện. Hãy tải lại Hub.'}
   }catch(e){status.textContent='Chưa xác nhận cập nhật: '+e.message+' Nếu kết nối bị ngắt, đọc lại Sheet để đối soát; không tạo thêm mã ý tưởng.';confirm.checked=false;preview=null;}
   finally{busy=false;readBtn.disabled=false;file.disabled=false;commit.disabled=true}
  };
  document.getElementById('masterSyncButton').onclick=open;
  try{const saved=JSON.parse(sessionStorage.getItem(SLOT)||'null');if(saved&&saved.nonce===nonce&&Date.now()-saved.at<3600000)snapshot=saved.snapshot}catch{}
  readyRequest();
  return {ready(){if(syncRoute){open();if(snapshot)showPreview();else readyRequest()}},clear(){snapshot=null;preview=null;dialog.close();try{sessionStorage.removeItem(SLOT)}catch{}},open};
 }
 function decorate(){
  const draw=()=>{const detail=document.getElementById('govDetail');if(!detail||detail.querySelector('#masterContentFields'))return;const id=document.getElementById('govIdentity')?.textContent?.split(' · ')[0];const r=window.Gov?.recordsSnapshot?.().find(x=>x.id===id);if(!r?.masterContent)return;
   const box=document.createElement('details');box.id='masterContentFields';const title=document.createElement('summary');title.textContent='Thông tin từ Master Content · '+r.masterContent.ideaId;box.append(title);
   for(const [k,v]of Object.entries(r.masterContent.fields)){if(!v)continue;const p=document.createElement('p');p.textContent=k+': '+v;p.style='white-space:pre-wrap;overflow-wrap:anywhere';box.append(p)}
   const p=document.createElement('p');p.textContent='Cập nhật: '+new Date(r.masterContent.syncedAt).toLocaleString('vi-VN')+' · '+r.masterContent.syncedBy;box.append(p);detail.append(box);
  };
  window.addEventListener('DOMContentLoaded',()=>{const d=document.getElementById('govDetail');if(d)new MutationObserver(draw).observe(d,{childList:true});draw()},{once:true});
 }
 return {init,decorate};
})();
