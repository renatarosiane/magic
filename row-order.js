/* Only visual row order is persisted. Financial arrays and amounts are never reordered. */
window.MagicReorder=(()=>{
  let drag=null,live;
  const icon='<svg viewBox="0 0 18 18" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 5h12M3 9h12M3 13h12"/></svg>';
  function orderIds(ids,saved=[],chronological=false){const current=[...new Set(ids.map(String))],valid=new Set(current),known=[...new Set((Array.isArray(saved)?saved:[]).filter(id=>typeof id==='string'&&valid.has(id)))];const seen=new Set(known);if(!chronological)return [...known,...current.filter(id=>!seen.has(id))];const result=[...known];for(const id of current.filter(id=>!seen.has(id))){const index=current.indexOf(id),next=current.slice(index+1).find(candidate=>result.includes(candidate));if(next)result.splice(result.indexOf(next),0,id);else result.push(id);}return result;}
  function mergeVisibleOrder(base,visible){const eligible=new Set(visible),queue=[...visible];return base.map(id=>eligible.has(id)?queue.shift():id);}
  function groups(){
    const month=getMonthData(),key=appState.currentMonth;
    const result=[{body:document.getElementById('tbodyEntradas'),scope:'entradas:'+key,ids:[...month.entradas].sort((a,b)=>sortOrderDay(a.receivedAt)-sortOrderDay(b.receivedAt)).map(i=>String(i.id))},
      {body:document.getElementById('tbodySaidas'),scope:'saidas:'+key,ids:[...month.saidas].sort((a,b)=>sortOrderDay(a.data)-sortOrderDay(b.data)).map(i=>String(i.id))},
      {body:document.getElementById('tbodyDailyInvestments'),scope:'investimentos',ids:appState.dailyInvestments.map(i=>'daily_'+i.id)},
      {body:document.getElementById('tbodyInvestimentos'),scope:'monthly-investments:'+key,ids:month.investimentos.map(i=>String(i.id))}];
    for(const panel of document.querySelectorAll('[data-card-id]'))result.push({body:panel.querySelector('tbody'),scope:'card:'+key+':'+panel.dataset.cardId,ids:[...(month.cartoes[panel.dataset.cardId]?.items||[])].sort((a,b)=>sortOrderDay(a.data)-sortOrderDay(b.data)).map(i=>String(i.id))});
    return result.filter(g=>g.body);
  }
  function rows(group){return [...group.body.querySelectorAll(':scope > tr[data-row-id]')];}
  function announce(text){if(!live){live=document.createElement('div');live.className='row-reorder-live';live.setAttribute('role','status');live.setAttribute('aria-live','polite');document.body.append(live);}live.textContent=text;}
  function permitted(owner,month){return window.MAGIC_BOOTSTRAP.userId===owner&&appState.currentMonth===month&&window.MagicCloud.canEdit(owner);}
  function render(){
    if(drag)cancel();
    const saved=appState.rowOrder||{};
    for(const group of groups()){
      const list=rows(group),rank=new Map(orderIds(group.ids,saved[group.scope],true).map((id,index)=>[id,index]));
      list.sort((a,b)=>(rank.get(a.dataset.rowId)??Infinity)-(rank.get(b.dataset.rowId)??Infinity));
      for(const row of list)group.body.append(row);
    }
  }
  function decorate(){
    for(const group of groups())for(const row of rows(group)){
      row.dataset.reorderScope=group.scope;
      const cell=row.querySelector('.launch-select-cell')||row.querySelector('.col-actions')||row.cells[0];if(!cell)continue;
      let handle=row.querySelector('.row-reorder-handle');
      if(!handle){handle=document.createElement('button');handle.type='button';handle.className='row-reorder-handle';handle.innerHTML=icon;handle.title='Arraste para mudar a ordem. No teclado, use as setas para cima e para baixo.';handle.setAttribute('aria-label','Mover lançamento para cima ou para baixo');handle.onclick=e=>{e.preventDefault();e.stopPropagation();};cell.append(handle);}
    }
  }
  function finish(group,owner,month,before){
    if(!permitted(owner,month)){restore(group,before);return false;}
    const after=rows(group).map(row=>row.dataset.rowId);if(after.join('\u0000')===before.join('\u0000'))return false;
    const canonical=orderIds(group.ids,appState.rowOrder?.[group.scope],true);
    appState.rowOrder||={};appState.rowOrder[group.scope]=mergeVisibleOrder(canonical,after);
    // Rebind selection against identities and the new visible range. Keep unsaved inputs intact.
    window.MagicAnalysis?.render();decorate();window.MagicAppearance?.annotate();
    saveToStorage();announce('Ordem dos lançamentos salva.');return true;
  }
  function restore(group,ids){const map=new Map(rows(group).map(row=>[row.dataset.rowId,row]));for(const id of ids)if(map.has(id))group.body.append(map.get(id));}
  function cleanup(){if(!drag)return;drag.row.style.transform='';drag.row.style.willChange='';drag.row.classList.remove('row-reordering');drag.handle.setAttribute('aria-pressed','false');document.body.classList.remove('row-reorder-active');if(drag.raf)cancelAnimationFrame(drag.raf);try{drag.capture.releasePointerCapture(drag.pointerId);}catch{}}
  function cancel(){if(!drag)return;restore(drag.group,drag.before);cleanup();drag=null;}
  function reposition(x,y){
    if(!drag||!drag.moved)return;const {group,row}=drag;
    const bounds=group.body.getBoundingClientRect();if(x<bounds.left-50||x>bounds.right+50)return;
    const candidates=rows(group).filter(r=>r!==row);
    // Compare layout positions, independent of in-progress slide animations.
    const before=candidates.find(r=>y<r.getBoundingClientRect().top-new DOMMatrixReadOnly(getComputedStyle(r).transform).m42+r.getBoundingClientRect().height/2);
    const next=row.nextElementSibling;
    if((before&&next!==before)||(!before&&next)){
      const old=new Map(candidates.map(r=>[r,r.getBoundingClientRect().top]));
      for(const r of candidates)r.getAnimations().forEach(a=>a.cancel());
      if(before)group.body.insertBefore(row,before);else group.body.append(row);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(const r of candidates){const delta=old.get(r)-r.getBoundingClientRect().top;if(Math.abs(delta)>1)r.animate([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],{duration:180,easing:'ease-out'});}
    }
    row.style.transform='none';
    row.style.transform='translateY('+(y-drag.offsetY-row.getBoundingClientRect().top)+'px)';
  }
  function autoscroll(){
    if(!drag||!drag.moved)return;
    let container=drag.group.body.parentElement,scrolled=false;
    while(container&&container!==document.body){
      const style=getComputedStyle(container);
      if(/auto|scroll/.test(style.overflowY)&&container.scrollHeight>container.clientHeight){
        const rect=container.getBoundingClientRect(),delta=drag.y<rect.top+45?-12:drag.y>rect.bottom-45?12:0;
        if(delta){const old=container.scrollTop;container.scrollTop+=delta;scrolled=container.scrollTop!==old;if(scrolled)break;}
      }
      container=container.parentElement;
    }
    if(!scrolled){const delta=drag.y<65?-12:drag.y>innerHeight-65?12:0;if(delta)window.scrollBy(0,delta);}
    reposition(drag.x,drag.y);if(drag)drag.raf=requestAnimationFrame(autoscroll);
  }
  document.addEventListener('pointerdown',event=>{
    const handle=event.target.closest?.('.row-reorder-handle');if(!handle||(event.pointerType==='mouse'&&event.button!==0)||event.isPrimary===false||drag)return;
    const row=handle.closest('tr'),group=groups().find(g=>g.body===row.parentElement),owner=window.MAGIC_BOOTSTRAP.userId,month=appState.currentMonth;
    if(!group||!permitted(owner,month))return;event.preventDefault();event.stopPropagation();
    drag={row,group,handle,owner,month,pointerId:event.pointerId,before:rows(group).map(r=>r.dataset.rowId),x:event.clientX,y:event.clientY,startY:event.clientY,offsetY:event.clientY-row.getBoundingClientRect().top,moved:false};
    drag.capture=document.documentElement;try{drag.capture.setPointerCapture(event.pointerId);}catch{};handle.setAttribute('aria-pressed','true');
  });
  document.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.pointerId)return;
    if(!permitted(drag.owner,drag.month)){cancel();return;}
    drag.x=event.clientX;drag.y=event.clientY;
    if(!drag.moved&&Math.abs(drag.y-drag.startY)<5)return;
    if(!drag.moved){drag.moved=true;drag.row.classList.add('row-reordering');drag.row.style.willChange='transform';document.body.classList.add('row-reorder-active');drag.raf=requestAnimationFrame(autoscroll);}
    event.preventDefault();reposition(drag.x,drag.y);
  },{passive:false});
  document.addEventListener('pointerup',event=>{if(!drag||event.pointerId!==drag.pointerId)return;const current=drag;cleanup();drag=null;if(current.moved)finish(current.group,current.owner,current.month,current.before);});
  document.addEventListener('contextmenu',event=>{if(event.target.closest?.('.row-reorder-handle'))event.preventDefault();});
  document.addEventListener('touchmove',event=>{if(drag)event.preventDefault();},{passive:false});
  document.addEventListener('pointercancel',cancel);document.addEventListener('lostpointercapture',event=>{if(drag&&event.target===drag.capture&&event.pointerId===drag.pointerId)cancel();});
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&drag){event.preventDefault();cancel();return;}
    const handle=event.target.closest?.('.row-reorder-handle');if(!handle||!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
    event.preventDefault();event.stopPropagation();const row=handle.closest('tr'),group=groups().find(g=>g.body===row.parentElement),owner=window.MAGIC_BOOTSTRAP.userId,month=appState.currentMonth;if(!group||!permitted(owner,month))return;
    const list=rows(group),index=list.indexOf(row),destination=event.key==='Home'?0:event.key==='End'?list.length-1:index+(event.key==='ArrowUp'?-1:1);if(destination<0||destination>=list.length||destination===index)return;
    const before=list.map(r=>r.dataset.rowId),target=list[destination];group.body.insertBefore(row,destination<index?target:target.nextSibling);finish(group,owner,month,before);row.querySelector('.row-reorder-handle')?.focus();
  });
  return {render,decorate,orderIds,mergeVisibleOrder,cancel};
})();
