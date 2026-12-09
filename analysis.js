/* Selection and period queries: UI-only state, scoped to the authenticated owner. */
window.MagicAnalysis = (() => {
  let owner, selection = new Map(), ranges = new Map(), menu;
  const cents = value => Math.round(Number(value || 0) * 100);
  const money = value => formatBRL(value / 100);
  function scope() {
    const current = clipboardOwner();
    if (owner !== current) { owner = current; selection.clear(); ranges.clear(); closeMenu(); }
  }
  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
    const d = new Date(value + 'T12:00:00');
    return !Number.isNaN(+d) && d.getFullYear() === Number(value.slice(0,4)) && d.getMonth()+1 === Number(value.slice(5,7)) && d.getDate() === Number(value.slice(8,10)) ? value : null;
  }
  function recordDate(item, section, month) {
    if (section === 'entradas') return validDate(item.receivedAt);
    if (section === 'history') return validDate(item.date);
    if (validDate(item.data)) return item.data;
    const raw = String(item.data || '').trim();
    const m = raw.match(/^(\d{1,2})(?:[-/](\d{1,2})(?:[-/](\d{4}))?)?$/);
    if (!m) return null;
    const year = m[3] || getYearFromMonthKey(month);
    const monthNumber = m[2] || String(cardMonthNumber(month) % 12 + 1);
    return validDate(`${year}-${monthNumber.padStart(2,'0')}-${m[1].padStart(2,'0')}`);
  }
  function allRecords(section, cardKey) {
    if (section === 'history' || section === 'investimentos') return appState.yieldHistory.map(item => ({item,month:null}));
    return Object.entries(appState.data).flatMap(([month,data]) =>
      (section === 'card' ? data.cartoes?.[cardKey]?.items || [] : data[section] || []).map(item => ({item,month})));
  }
  function periodSummary(section, cardKey, start, end) {
    const records = allRecords(section, cardKey);
    let total=0, contributions=0, withdrawals=0, missing=0, count=0;
    for (const {item,month} of records) {
      const date = recordDate(item, section === 'investimentos' ? 'history' : section, month);
      if (!date) { missing++; continue; }
      if (date < start || date > end) continue;
      count++;
      if (section === 'history' || section === 'investimentos') {
        total += cents(item.yieldVal);
        const movement=cents(item.aporteVal);
        contributions += Math.max(0,movement); withdrawals += Math.max(0,-movement);
      } else total += cents(item.valor);
    }
    return {total,contributions,withdrawals,missing,count};
  }
  function closeMenu() { menu?.remove(); menu=null; }
  function openPasteMenu(anchor, section) {
    scope(); closeMenu();
    menu=document.createElement('div');menu.className='launch-paste-menu';menu.setAttribute('role','menu');
    for (const [label,following] of [['Colar neste mês',false],['Colar em todos os meses seguintes',true]]) {
      const button=document.createElement('button');button.type='button';button.textContent=label;button.setAttribute('role','menuitem');
      button.onclick=()=>{closeMenu();window.pasteLaunch(section,null,following);};menu.append(button);
    }
    document.body.append(menu);
    const rect=anchor.getBoundingClientRect();
    menu.style.left=Math.max(8,Math.min(rect.left,innerWidth-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(8,Math.min(rect.bottom+5,innerHeight-menu.offsetHeight-8))+'px';
    menu.firstElementChild.focus({preventScroll:true});
  }
  document.addEventListener('click',e=>{if(menu && !menu.contains(e.target) && !e.target.closest('.btn-launch-clipboard')) closeMenu();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});

  function setClipboard(section,cardKey,items) {
    scope(); if(!window.MagicCloud.canEdit(owner))return;
    launchClipboard.set(clipboardKey(section,cardKey),structuredClone(items));renderAll();
  }
  async function pasteInvestments(items) {
    scope();if(!window.MagicCloud.canEdit(owner))return;
    if(!await window.MagicDialog.confirm(`Criar ${items.length} investimento(s) independente(s) com os saldos copiados? O histórico de rendimentos não será duplicado.`))return;
    const names=new Set(appState.dailyInvestments.map(i=>i.nome.toLowerCase()));
    for(const item of items){
      let name=item.nome, index=1;
      while(names.has(name.toLowerCase())) name=item.nome+' (cópia '+(index++)+')';
      names.add(name.toLowerCase());
      const copy=structuredClone(item);copy.id='copy_'+crypto.randomUUID();copy.nome=name;
      copy.valorAnterior=Number(copy.valor);copy.ultimoAporte=0;
      appState.dailyInvestments.push(copy);
      appState.yieldHistory.push({id:'yh_'+crypto.randomUUID(),investmentId:copy.id,openingBalance:true,date:getTodayLocalISO(),nome:name,oldVal:copy.valor,newVal:copy.valor,yieldVal:0});
    }
    saveToStorage();renderAll();
  }
  function selectedSummary(items,section) {
    if(section==='history')return 'Rendimento: '+money(items.reduce((n,i)=>n+cents(i.yieldVal),0))+' · Aportes: '+money(items.reduce((n,i)=>n+Math.max(0,cents(i.aporteVal)),0))+' · Retiradas: '+money(items.reduce((n,i)=>n+Math.max(0,-cents(i.aporteVal)),0));
    if(section==='investimentos')return 'Saldo selecionado: '+money(items.reduce((n,i)=>n+cents(i.valor),0))+' (saldo, não rendimento)';
    return 'Total selecionado: '+money(items.reduce((n,i)=>n+cents(i.valor),0));
  }
  function periodControls(wrapper,key,section,cardKey) {
    if(key==='daily-investments'){
      let output=document.getElementById('investment-period-flows');
      if(!output){output=document.createElement('output');output.id='investment-period-flows';output.className='launch-period-summary';wrapper.before(output);}
      const update=()=>{const start=document.getElementById('yieldRangeStart').value,end=document.getElementById('yieldRangeEnd').value;
        if(!validDate(start)||!validDate(end)||start>end){output.textContent='';return;}
        const s=periodSummary('investimentos',null,start,end);output.textContent=`No intervalo acima · Rendimento: ${money(s.total)} · Aportes: ${money(s.contributions)} · Retiradas: ${money(s.withdrawals)}`;
      };
      for(const id of ['yieldRangeStart','yieldRangeEnd']){const input=document.getElementById(id);if(!input.dataset.analysisBound){input.addEventListener('change',update);input.dataset.analysisBound='true';}}
      update();return;
    }
    let box=wrapper.parentElement.querySelector(':scope > [data-period-key="'+key+'"]');
    if(!box){
      box=document.createElement('div');box.className='launch-period-controls';box.dataset.periodKey=key;
      for(const [label,name] of [['De','start'],['Até','end']]){
        const lbl=document.createElement('label');lbl.textContent=label+' ';
        const input=document.createElement('input');input.type='date';input.className='pastel-date-input';input.name=name;input.setAttribute('aria-label',label+' — consulta '+section);lbl.append(input);box.append(lbl);
        input.onchange=()=>{const r={...ranges.get(key),[name]:input.value};ranges.set(key,r);update();};
      }
      const clear=document.createElement('button');clear.type='button';clear.className='btn-edit-row';clear.textContent='Limpar período';clear.onclick=()=>{ranges.delete(key);box.querySelectorAll('input').forEach(i=>i.value='');update();};box.append(clear);
      const summary=document.createElement('output');summary.className='launch-period-summary';summary.setAttribute('aria-live','polite');box.append(summary);
      wrapper.before(box);
    }
    const inputs=box.querySelectorAll('input');const range=ranges.get(key)||{};inputs[0].value=range.start||'';inputs[1].value=range.end||'';
    function update(){
      const r=ranges.get(key)||{},output=box.querySelector('output');
      if(!r.start||!r.end){output.textContent='Consulta em todos os meses por data real; a seleção abaixo é independente.';return;}
      if(!validDate(r.start)||!validDate(r.end)||r.start>r.end){output.textContent='Informe um intervalo de datas válido.';return;}
      const s=periodSummary(section,cardKey,r.start,r.end);
      output.textContent=`${s.count} registro(s) no período · `+(section==='investimentos'||section==='history' ? `Rendimento: ${money(s.total)} · Aportes: ${money(s.contributions)} · Retiradas: ${money(s.withdrawals)}` : `Total: ${money(s.total)}`)+(s.missing?` · ${s.missing} sem data explícita (fora do total)`:'');
    }
    update();
  }
  function decorate(tbody,section,items,key,cardKey){
    if(!tbody)return;
    const table=tbody.closest('table'),wrapper=table.closest('.table-wrapper')||table;
    const stateKey=appState.currentMonth+':'+key;
    let state=selection.get(stateKey);if(!state){state={ids:new Set(),anchor:null};selection.set(stateKey,state);}
    const rows=Array.from(tbody.rows).filter(row=>row.cells.length>1);
    const byId=new Map(items.map(item=>[String(item.id),item]));
    const pairs=rows.map((row,index)=>({row,item:row.dataset.rowId?(byId.get(row.dataset.rowId)||(section==='investimentos'&&row.dataset.rowId.startsWith('daily_')?byId.get(row.dataset.rowId.slice(6)):undefined)):items[index]})).filter(p=>p.item);
    const order=pairs.map(p=>String(p.item.id)).join('\u0000');if(state.order!==order){state.anchor=null;state.order=order;}
    const visible=new Set(pairs.map(p=>p.item.id));state.ids=new Set([...state.ids].filter(id=>visible.has(id)));
    const header=table.tHead?.rows[0];
    if(header&&!header.querySelector('.launch-select-cell')){
      const th=document.createElement('th');th.className='launch-select-cell';const all=document.createElement('input');all.type='checkbox';all.className='launch-checkbox';all.setAttribute('aria-label','Selecionar todos os lançamentos visíveis');th.append(all);header.prepend(th);
      if(table.tFoot)for(const row of table.tFoot.rows){const cell=document.createElement('td');cell.className='launch-select-cell';row.prepend(cell);}
    }
    let bar=wrapper.parentElement.querySelector(':scope > [data-selection-key="'+key+'"]');
    if(!bar){bar=document.createElement('div');bar.dataset.selectionKey=key;bar.className='launch-selection-bar';bar.setAttribute('aria-live','polite');wrapper.after(bar);}
    function update(){
      const chosen=pairs.filter(p=>state.ids.has(p.item.id)).map(p=>p.item);
      for(const {row,item} of pairs){const checked=state.ids.has(item.id);row.classList.toggle('launch-selected',checked);row.querySelector('.launch-checkbox').checked=checked;}
      const all=header?.querySelector('.launch-checkbox');if(all){all.checked=pairs.length>0&&chosen.length===pairs.length;all.indeterminate=chosen.length>0&&chosen.length<pairs.length;all.disabled=!pairs.length;}
      bar.hidden=!chosen.length;bar.replaceChildren();if(!chosen.length)return;
      const total=document.createElement('strong');total.textContent=chosen.length+' selecionado(s) · '+selectedSummary(chosen,section);bar.append(total);
      const copy=document.createElement('button');copy.type='button';copy.className='btn-edit-row';copy.textContent='Copiar selecionados';copy.onclick=()=>{
        if(section==='history'){
          // Investment history is a read-only source: copying it must not create synthetic earnings.
          navigator.clipboard?.writeText(chosen.map(i=>[i.date,i.nome,formatBRL(i.yieldVal),'aporte '+formatBRL(i.aporteVal||0)].join(' | ')).join('\n')).catch(()=>{});
          copy.textContent='Resumo copiado';return;
        }
        setClipboard(section,cardKey,chosen);
      };bar.append(copy);
      const clear=document.createElement('button');clear.type='button';clear.className='btn-edit-row';clear.textContent='Limpar seleção';clear.onclick=()=>{state.ids.clear();state.anchor=null;update();};bar.append(clear);
    }
    pairs.forEach(({row,item},index)=>{
      row.querySelector('.launch-select-cell')?.remove();row.querySelector('.launch-received-date')?.remove();
      const cell=document.createElement('td');cell.className='launch-select-cell';const input=document.createElement('input');input.type='checkbox';input.className='launch-checkbox';input.setAttribute('aria-label','Selecionar '+(item.referencia||item.nome||'lançamento'));
      input.onclick=event=>{
        const checked=input.checked;
        if(event.shiftKey&&state.anchor!==null){for(let n=Math.min(state.anchor,index);n<=Math.max(state.anchor,index);n++){const id=pairs[n].item.id;if(checked)state.ids.add(id);else state.ids.delete(id);}}
        else if(checked)state.ids.add(item.id);else state.ids.delete(item.id);
        state.anchor=index;update();
      };cell.append(input);row.prepend(cell);
      if(section==='entradas'){
        const date=document.createElement('button');date.type='button';date.className='launch-received-date';const value=validDate(item.receivedAt);date.textContent=value?'Recebido em '+value.split('-').reverse().join('/'):'Informar recebimento';date.title='Data real de recebimento; mês do orçamento preservado';date.onclick=event=>{event.stopPropagation();openEditItemModal('entradas',item.id);};cell.nextElementSibling.append(date);
      }
    });
    const all=header?.querySelector('.launch-checkbox');if(all)all.onclick=()=>{for(const {item} of pairs){if(all.checked)state.ids.add(item.id);else state.ids.delete(item.id);}state.anchor=null;update();};
    update();periodControls(wrapper,key,section,cardKey);
    if(section==='investimentos'){
      const host=wrapper.parentElement;
      host.querySelector('.launch-investment-paste')?.remove();
      const paste=clipboardButton('investimentos',null,true);paste.classList.add('launch-investment-paste');paste.title='Colar investimentos como novos cadastros';
      const anchor=host.querySelector('.card-header .btn-icon-add');
      if(anchor)anchor.after(paste);else (host.querySelector('.card-header')||host).append(paste);
    }
  }
  function configureIncomeDate(){
    const type=document.getElementById('modalType')?.value,group=document.getElementById('groupReceivedAt');if(!group)return;
    group.hidden=type!=='entrada';
    if(type!=='entrada')return;
    const edit=document.getElementById('modalEditId').value;
    const id=edit.split(':').slice(1).join(':')||edit;
    const item=getMonthData().entradas.find(i=>i.id===id);
    document.getElementById('inputReceivedAt').value=item?item.receivedAt||'':getTodayLocalISO();
  }
  const backdrop=document.getElementById('modalBackdrop');
  if(backdrop)new MutationObserver(()=>{if(!backdrop.classList.contains('hidden'))configureIncomeDate();}).observe(backdrop,{attributes:true,attributeFilter:['class']});
  function render(){
    scope();closeMenu();
    const month=getMonthData();
    decorate(document.getElementById('tbodyEntradas'),'entradas',month.entradas,'entradas');
    decorate(document.getElementById('tbodyInvestimentos'),'investimentos',month.investimentos,'monthly-investments');
    decorate(document.getElementById('tbodyDailyInvestments'),'investimentos',appState.dailyInvestments,'daily-investments');
    const expenses=[...month.saidas].sort((a,b)=>sortOrderDay(a.data)-sortOrderDay(b.data)).filter(i=>appState.filterCategoria==='all'||i.titulo.toLowerCase()===appState.filterCategoria.toLowerCase());
    decorate(document.getElementById('tbodySaidas'),'saidas',expenses,'saidas');
    decorate(document.getElementById('tbodyYieldHistory'),'history',[...appState.yieldHistory].reverse(),'history');
    for(const panel of document.querySelectorAll('[data-card-id]')){
      const key=panel.dataset.cardId;
      // Use row identities rather than reproducing the existing person/category filter semantics.
      const visible=Array.from(panel.querySelectorAll('tbody tr[data-row-id]')).map(row=>(month.cartoes[key]?.items||[]).find(i=>i.id===row.dataset.rowId)).filter(Boolean);
      decorate(panel.querySelector('tbody'),'card',visible,'card-'+key,key);
    }
  }
  return {render,openPasteMenu,pasteInvestments,periodSummary,recordDate,validDate,selectedSummary,configureIncomeDate};
})();


