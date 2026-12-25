/* Master Content links contain an idea snapshot in the fragment, never credentials. */
(function(root){
  function parse(hash){
    if(typeof hash!=='string'||hash.length>18000)return null;
    const p=new URLSearchParams(hash.replace(/^#/,''));
    if(p.get('view')!=='timeline')return null;
    const limits={id:100,q:500,title:1000,group:200,pillar:200,angle:1500,channel:100,source:300};
    const idea={};for(const [key,max]of Object.entries(limits))idea[key]=(p.get(key)||'').trim().slice(0,max);
    if(!idea.q)return null;
    if(!/^[a-zA-Z0-9_-]{1,100}$/.test(idea.id))idea.id='';
    if(!/^[a-zA-Z0-9_-]+$/.test(idea.source))idea.source='';
    return idea;
  }
  function open(idea){
    if(!idea)return;
    const start=()=>{
      if(typeof switchMainTab!=='function'||typeof runTimelineMatcher!=='function')return;
      switchMainTab('timeline');
      const input=document.getElementById('tlMatcherInput');if(!input)return;
      input.value=idea.q;
      const channel=document.getElementById('tlMatcherChannel');
      const option=channel&&Array.from(channel.options).find(o=>o.value.toLowerCase().includes(idea.channel.toLowerCase()));
      if(idea.channel&&option)channel.value=option.value;
      runTimelineMatcher();const matcher=document.getElementById('abkMatcher');if(matcher)matcher.open=true;
      let panel=document.getElementById('masterContentContext');
      if(!panel){panel=document.createElement('section');panel.id='masterContentContext';input.closest('.grid').before(panel);}
      panel.style='background:#f0fdf7;color:#163e32;border:1px solid #66bd99;border-radius:14px;padding:18px;margin:14px 0';panel.replaceChildren();
      const heading=document.createElement('h3');heading.textContent='Ý tưởng từ Master Content'+(idea.id?' · '+idea.id:'');heading.style='font-weight:800;font-size:18px';panel.append(heading);
      for(const [label,value] of [['Keyword chính',idea.q],['Ý tưởng',idea.title],['Nhóm nội dung',idea.group],['Trụ cột',idea.pillar],['Góc khai thác',idea.angle],['Kênh',idea.channel]]){
        if(!value)continue;const line=document.createElement('p');line.textContent=label+': '+value;panel.append(line);
      }
      if(idea.source){const back=document.createElement('a');back.href='https://docs.google.com/spreadsheets/d/'+idea.source+'/edit';back.target='_blank';back.rel='noopener noreferrer';back.textContent='Quay lại Master Content ↗';back.style='display:inline-block;margin-top:10px;text-decoration:underline';panel.append(back);}
      const hint=document.createElement('p');hint.textContent='Đang đối chiếu ý tưởng. Chưa tạo nội dung hoặc duyệt sản xuất. Các cột riêng của team vẫn giữ trong Sheet.';hint.style='font-size:13px;margin-top:8px';panel.append(hint);
      let results=document.getElementById('masterContentLibraryResults');
      if(!results){results=document.createElement('section');results.id='masterContentLibraryResults';panel.after(results);}
      results.style='background:#fff;color:#183d32;padding:18px;border-radius:14px;margin:12px 0';
      const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
      function search(){
        results.replaceChildren();const q=normalize(input.value),words=[...new Set(q.split(' ').filter(w=>w.length>1))];
        const records=window.Gov?.recordsSnapshot?.()||[];
        const allMatches=records.map(r=>{const title=normalize(r.title),body=normalize(r.body),topic=normalize(r.topic);const hits=words.filter(w=>(title+' '+body+' '+topic).includes(w));return {r,hits,score:(title.includes(q)?20:0)+(body.includes(q)?8:0)+words.filter(w=>title.includes(w)).length*3+hits.length};}).filter(x=>q&&words.length&&x.hits.length>=Math.min(words.length,Math.max(2,Math.ceil(words.length*.6)))).sort((a,b)=>b.score-a.score);
        const matches=allMatches.filter(x=>x.r.collection!=='review'),held=allMatches.filter(x=>x.r.collection==='review');
        const title=document.createElement('h3');title.style='font-weight:800';title.textContent='Đối chiếu kho nội dung: '+matches.length+' nội dung liên quan / '+records.filter(r=>r.collection!=='review').length+' nội dung đang sử dụng';results.append(title);
        const note=document.createElement('p');note.style='font-size:13px;margin:6px 0 12px';note.textContent='Tìm theo từ khóa trong tiêu đề, chủ đề và phần nội dung đã lưu. Đây là mức liên quan, không phải tỷ lệ trùng ý. Tài liệu chỉ có link chưa được đọc tự động.';results.append(note);
        if(!matches.length){const p=document.createElement('p');p.textContent='Chưa tìm thấy kết quả theo từ khóa này. Thử từ đồng nghĩa và xem thêm các mục Timeline bên dưới trước khi quyết định viết mới.';results.append(p);}
        const archive=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Kho chờ rà soát: '+held.length+' nội dung liên quan';archive.append(summary);
        for(const {r,hits}of [...matches.slice(0,12),...held.slice(0,12)]){
          const card=document.createElement('div');card.style='border-top:1px solid #dce5df;padding:12px 0';
          const name=document.createElement('strong');name.textContent=r.title||r.id;card.append(name);
          const info=document.createElement('p');info.textContent=r.id+' · '+(r.channel||'Chưa rõ kênh')+' · Từ khớp: '+hits.join(', ');info.style='font-size:13px';card.append(info);
          const btn=document.createElement('button');btn.textContent='Xem nội dung';btn.style='padding:7px 12px;background:#126b50;color:white;border-radius:8px;margin-top:8px';btn.onclick=()=>{switchMainTab('flow');window.Gov.view(r.collection==='review'?'review':'library');window.Gov.open(r.id)};card.append(btn);
          const tree=document.createElement('button');tree.textContent='Xem trên cây nội dung';tree.style=btn.style.cssText+';margin-left:8px';tree.onclick=()=>window.ContentTree?.locateRecord(r.id);if(r.collection!=='review')card.append(tree);
          (r.collection==='review'?archive:results).append(card);
        }
        if(held.length)results.append(archive);
      }
      search();input.addEventListener('input',search);
      panel.scrollIntoView({block:'start',behavior:'smooth'});
    };
    if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',start,{once:true});else start();
  }
  const api={parse,open};if(typeof module!=='undefined')module.exports=api;else root.ABKEntry=api;
})(typeof window!=='undefined'?window:globalThis);
