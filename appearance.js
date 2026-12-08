/* Visual preferences and responsive table annotations. Financial records are never rewritten here. */
if(document.documentElement.dataset.magicPhone==='true')document.getElementById('appearanceMobileStyle').media='all';
window.MagicAppearance = (() => {
  const colors = {
    pink:{name:'Rosa-claro',accent:'#F4B6CF',ink:'#772345',hue:335},
    yellow:{name:'Amarelo-claro',accent:'#F5DEA0',ink:'#725115',hue:44},
    green:{name:'Verde-claro',accent:'#BDE4CE',ink:'#275E42',hue:145},
    purple:{name:'Roxo-claro',accent:'#D8C6F1',ink:'#583A7D',hue:270},
    blue:{name:'Azul-claro',accent:'#BFDCF5',ink:'#285B83',hue:208},
    red:{name:'Vermelho-claro',accent:'#F4BDBA',ink:'#822E2A',hue:4},
    orange:{name:'Laranja-claro',accent:'#F5CDA9',ink:'#784019',hue:27}
  };
  const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
  let owner, popup, trigger;
  const normalize = value => Object.hasOwn(colors,value) ? value : 'pink';
  const dark = () => document.body.classList.contains('dark-theme');
  function apply() {
    const key=normalize(appState.accentTheme),color=colors[key],body=document.body;
    body.dataset.accent=key;
    body.style.setProperty('--accent',color.accent);
    body.style.setProperty('--accent-ink',color.ink);
    body.style.setProperty('--accent-hue',color.hue);
    const night=dark();
    body.style.setProperty('--line',mix(color.accent,night?'#25282D':'#FFFFFF',night?.60:.35));
    body.style.setProperty('--surface',night?mix(color.accent,'#181B20',.96):'#FFFFFF');
    body.style.setProperty('--surface-alt',mix(color.accent,night?'#202329':'#FFFFFF',night?.92:.90));
    body.style.setProperty('--surface-soft',mix(color.accent,night?'#23262C':'#FFFFFF',night?.90:.94));
    body.style.setProperty('--row-highlight-bg',mix(color.accent,night?'#1A1D22':'#FFFFFF',night?.75:.72));
    body.style.setProperty('--page-bg',night?mix(color.accent,'#111318',.98):'#FFFFFF');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',night?mix(color.accent,'#111318',.98):color.accent);
    body.style.setProperty('--decoration-hue',(color.hue-335)+'deg');
    for(const button of popup?.querySelectorAll('[data-color]')||[])button.setAttribute('aria-checked',String(button.dataset.color===key));
    if(trigger)trigger.title='Personalizar cores — '+color.name;
    document.querySelectorAll('.cat-bar-fill').forEach((bar,index)=>bar.style.setProperty('--bar-tone',mix(color.accent,night?'#FFFFFF':color.ink,(index%5)*.12)));
    restyleCharts();
  }
  function close(){popup?.remove();popup=null;trigger?.setAttribute('aria-expanded','false');}
  function open(){
    if(popup){close();return;}
    popup=document.createElement('div');popup.className='appearance-palette';popup.setAttribute('role','dialog');popup.setAttribute('aria-label','Cor principal do Magic');
    const title=document.createElement('strong');title.textContent='Sua cor favorita';popup.append(title);
    const group=document.createElement('div');group.className='appearance-swatches';group.setAttribute('role','radiogroup');group.setAttribute('aria-label','Cores pastel');
    for(const [key,color]of Object.entries(colors)){
      const button=document.createElement('button');button.type='button';button.dataset.color=key;button.setAttribute('role','radio');button.setAttribute('aria-checked',String(key===normalize(appState.accentTheme)));
      const swatch=document.createElement('span');swatch.className='appearance-swatch';swatch.style.backgroundColor=color.accent;swatch.setAttribute('aria-hidden','true');
      const label=document.createElement('span');label.textContent=color.name;button.append(swatch,label);
      button.onclick=()=>{
        if(window.MAGIC_BOOTSTRAP.userId!==owner||!window.MagicCloud.canEdit(owner)){close();return;}
        appState.accentTheme=key;
        try{localStorage.setItem(accountPreferenceKey('accentTheme'),key);}catch{}
        apply();saveToStorage();
      };
      button.onkeydown=event=>{
        if(!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(event.key))return;
        event.preventDefault();const nodes=[...group.children],index=nodes.indexOf(button);
        const next=event.key==='Home'?0:event.key==='End'?nodes.length-1:(index+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+nodes.length)%nodes.length;
        nodes[next].focus();nodes[next].click();
      };
      group.append(button);
    }
    popup.append(group);
    const note=document.createElement('small');note.textContent='A cor fica salva nesta conta e também funciona no modo escuro.';popup.append(note);
    const done=document.createElement('button');done.type='button';done.className='appearance-close';done.textContent='Pronto';done.onclick=()=>{close();trigger.focus();};popup.append(done);
    document.body.append(popup);trigger.setAttribute('aria-expanded','true');position();
    popup.querySelector('[aria-checked="true"]').focus({preventScroll:true});
  }
  function position(){
    if(!popup||!trigger)return;
    const r=trigger.getBoundingClientRect();
    popup.style.left=Math.max(16,Math.min(r.right-popup.offsetWidth,innerWidth-popup.offsetWidth-16))+'px';
    popup.style.top=Math.max(16,Math.min(r.bottom+8,innerHeight-popup.offsetHeight-16))+'px';
  }
  function tableCards(tbody,titleIndex){
    if(!tbody)return;
    const table=tbody.closest('table');table.classList.add('mobile-records');
    const headers=[...table.tHead?.rows[0]?.cells||[]].map(cell=>cell.textContent.trim());
    table.setAttribute('role','table');
    for(const row of [...tbody.rows,...(table.tFoot?.rows||[])]){
      row.setAttribute('role','row');
      let column=0;
      for(const cell of row.cells){
        cell.setAttribute('role','cell');
        cell.dataset.label=headers[column]||'';
        cell.classList.toggle('mobile-record-title',column===titleIndex);
        cell.classList.toggle('mobile-record-select',column===0&&Boolean(table.tHead?.querySelector('.launch-checkbox')));
        cell.classList.toggle('mobile-record-actions',cell.classList.contains('col-actions'));
        column+=cell.colSpan||1;
      }
    }
  }
  function annotate(){
    for(const [id,title]of [['tbodyDailyInvestments',1],['tbodyInvestimentos',1],['tbodySaidas',2],['tbodyYieldHistory',2],['tbodyReplenishTimeline',0]])tableCards(document.getElementById(id),title);
    document.querySelectorAll('[data-card-id] tbody').forEach(t=>tableCards(t,2));
    const pivot=document.getElementById('tbodyDinamica')?.closest('table');pivot?.classList.add('compact-summary');
    document.querySelectorAll('.investment-history-table table').forEach(table=>tableCards(table.tBodies[0],0));
  }
  function restyleCharts(){
    if(!window.Chart)return;
    const accent=colors[normalize(appState.accentTheme)].accent;
    const isDark=dark(),text=isDark?'#F5F3F7':'#342C38',grid=isDark?'#45404D':'#E9E5EB';
    for(const chart of Object.values(Chart.instances)){
      const key=accent+':'+isDark;

      chart.$appearanceKey=key;
      if(chart.options.plugins?.legend?.labels)chart.options.plugins.legend.labels.color=text;
      if(chart.options.plugins?.datalabels){chart.options.plugins.datalabels.color=text;chart.options.plugins.datalabels.backgroundColor=isDark?'#2A2530':'#FFFFFF';}
      for(const scale of Object.values(chart.options.scales||{})){if(scale.ticks)scale.ticks.color=text;if(scale.grid)scale.grid.color=grid;}
      if(['line','bar'].includes(chart.config.type))chart.data.datasets.forEach((dataset,index)=>{
        const tone=chart.data.datasets.length===1?(chart.config.type==='line'&&!isDark?mix(accent,colors[normalize(appState.accentTheme)].ink,.45):accent):mix(accent,isDark?'#FFFFFF':colors[normalize(appState.accentTheme)].ink,Math.min(.65,index*.18));
        dataset.borderColor=tone;
        if(chart.config.type==='line'){dataset.pointBackgroundColor=tone;dataset.pointBorderColor=tone;}
        dataset.backgroundColor=chart.config.type==='bar'?dataset.data.map((_,i)=>mix(accent,isDark?'#FFFFFF':colors[normalize(appState.accentTheme)].ink,Math.min(.55,i*.12))):tone+'30';
      });
      chart.update('none');
    }
  }
  function render(){
    const current=window.MAGIC_BOOTSTRAP.userId;
    if(current!==owner){owner=current;close();}
    if(!document.getElementById('btnAppearance')){
      trigger=document.createElement('button');trigger.type='button';trigger.id='btnAppearance';trigger.className='theme-toggle-btn';trigger.setAttribute('aria-label','Personalizar cores');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-haspopup','dialog');
      trigger.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-4c-1-1 0-2 1-2h2a4 4 0 0 0 4-4 9 9 0 0 0-9-8Z"/><circle cx="7" cy="10" r=".8"/><circle cx="10" cy="7" r=".8"/><circle cx="15" cy="7" r=".8"/><circle cx="17" cy="11" r=".8"/></svg>';
      trigger.onclick=open;document.getElementById('btnThemeToggle')?.before(trigger);
    }else trigger=document.getElementById('btnAppearance');
    apply();annotate();
  }
  document.addEventListener('click',event=>{if(popup&&!popup.contains(event.target)&&!trigger.contains(event.target))close();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&popup){close();trigger.focus();}});
  addEventListener('resize',position);
  return {render,apply,normalize,colors,annotate,close,refreshCharts:restyleCharts};
})();


