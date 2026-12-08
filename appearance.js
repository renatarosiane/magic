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
  let owner, popup, trigger, pointThemeRegistered=false;
  const normalize=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toUpperCase():Object.hasOwn(colors,value)?value:'pink';
  const luminance=hex=>{const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
  const resolve=value=>{const key=normalize(value);return colors[key]||{name:'Sua cor',accent:key,ink:mix(key,'#202020',.72),hue:0};};
  const dark = () => document.body.classList.contains('dark-theme');
  function apply() {
    const key=normalize(appState.accentTheme),color=resolve(key),body=document.body;
    body.dataset.accent=key;
    body.style.setProperty('--accent',color.accent);
    body.style.setProperty('--accent-ink',color.ink);
    body.style.setProperty('--accent-hue',color.hue);
    const night=dark(),readableAccent=night&&luminance(color.accent)<.20?mix(color.accent,'#FFFFFF',.65):color.accent;
    const text=night?'#FFFFFF':'#707070',icon=night?readableAccent:color.ink;
    body.style.setProperty('--text-main',text);body.style.setProperty('--text-muted',text);body.style.setProperty('--text-light',text);
    body.style.setProperty('--accent-text',icon);
    body.style.setProperty('--control-fill',mix(color.accent,night?'#181818':'#FFFFFF',night?.75:.94));
    body.style.setProperty('--calendar-icon','url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="'+icon+'" stroke-width="2"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 2v6m8-6v6M4 11h16"/></svg>')+'")');
    body.style.setProperty('--on-accent',(luminance(color.accent)+.05)/(luminance('#302633')+.05)>=1.05/(luminance(color.accent)+.05)?'#302633':'#FFFFFF');
    for(const name of ['pink','mint','lavender','peach','sky','yellow'])body.style.setProperty('--pastel-'+name+'-deep',night?readableAccent:color.ink);
    body.style.setProperty('--line',mix(mix(night?readableAccent:color.accent,color.ink,night?0:.15),night?'#282828':'#FFFFFF',night?.60:.35));
    body.style.setProperty('--surface',night?mix(color.accent,'#181818',.94):mix(color.accent,'#FFFFFF',.98));
    body.style.setProperty('--surface-alt',mix(color.accent,night?'#242424':'#FFFFFF',night?.88:.94));
    body.style.setProperty('--surface-soft',mix(color.accent,night?'#282828':'#FFFFFF',night?.87:.96));
    body.style.setProperty('--row-highlight-bg',mix(color.accent,night?'#181818':'#FFFFFF',night?.75:.72));
    body.style.setProperty('--page-bg',night?mix(color.accent,'#101010',.97):mix(color.accent,'#FFFFFF',luminance(color.accent)<.25?.96:.91));
    document.documentElement.style.setProperty('--scroll-thumb',night?readableAccent:color.accent);
    document.documentElement.style.setProperty('--scroll-track',getComputedStyle(body).getPropertyValue('--surface-alt').trim());
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',night?mix(color.accent,'#101010',.97):color.accent);
    body.style.setProperty('--decoration-hue',(color.hue-335)+'deg');
    for(const button of popup?.querySelectorAll('[data-color]')||[])button.setAttribute('aria-checked',String(button.dataset.color===key));
    if(trigger)trigger.title='Personalizar cores do Magic';
    const custom=popup?.querySelector('.theme-custom-color'),hex=popup?.querySelector('.custom-color-hex input');
    if(custom)custom.value=color.accent;if(hex&&document.activeElement!==hex)hex.value=color.accent;
    document.querySelectorAll('.cat-bar-fill').forEach((bar,index)=>bar.style.setProperty('--bar-tone',mix(color.accent,night?'#FFFFFF':color.ink,(index%5)*.12)));
    // Text and pictograms have independent roles: neutral writing, themed symbols.
    for(const el of body.querySelectorAll('h1,h2,h3,h4,label,p,small,strong,span,td,th,button,output,input,select,textarea,summary,legend,a')){
      const ownText=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
      if(!ownText&&!el.matches('input,select,textarea,h1,h2,h3,h4'))continue;
      const glyph=el.matches('button,span')&&el.textContent.trim().length<=3&&!/[\p{L}\p{N}]/u.test(el.textContent.trim());
      el.style.setProperty('color',glyph?icon:text,'important');
    }
    for(const svg of body.querySelectorAll('svg'))svg.style.setProperty('color',icon,'important');
    restyleCharts();
  }
  function close(){popup?.remove();popup=null;trigger?.setAttribute('aria-expanded','false');}
  function chooseColor(value,persist,paletteOwner){
    if(window.MAGIC_BOOTSTRAP.userId!==paletteOwner||!window.MagicCloud.canEdit(paletteOwner)){close();return;}
    appState.accentTheme=normalize(value);apply();
    if(persist){try{localStorage.setItem(accountPreferenceKey('accentTheme'),appState.accentTheme);}catch{}saveToStorage();}
  }
  function open(){
    if(popup){close();return;}
    const paletteOwner=owner,current=resolve(appState.accentTheme);
    popup=document.createElement('div');popup.className='appearance-palette custom-color-palette';popup.setAttribute('role','dialog');popup.setAttribute('aria-label','Personalizar cores do Magic');
    const title=document.createElement('strong');title.textContent='Personalize seu Magic';popup.append(title);
    const hint=document.createElement('p');hint.textContent='Escolha uma cor e veja o site acompanhar.';popup.append(hint);
    const preview=document.createElement('div');preview.className='theme-color-preview';preview.innerHTML='<span>Magic</span><span class="theme-preview-lines" aria-hidden="true"><i></i><i></i><i></i></span>';popup.append(preview);
    const pickerLabel=document.createElement('label');pickerLabel.className='custom-color-picker';const pickerText=document.createElement('span');pickerText.textContent='Toque para escolher sua cor';
    const picker=document.createElement('input');picker.type='color';picker.value=current.accent;picker.className='theme-custom-color';picker.setAttribute('aria-label','Escolher qualquer cor');pickerLabel.append(picker,pickerText);popup.append(pickerLabel);
    const hexLabel=document.createElement('label');hexLabel.className='custom-color-hex';const hexText=document.createElement('span');hexText.textContent='Código da cor';
    const hex=document.createElement('input');hex.type='text';hex.value=current.accent;hex.maxLength=7;hex.spellcheck=false;hex.autocomplete='off';hex.setAttribute('aria-label','Código hexadecimal da cor');hexLabel.append(hexText,hex);popup.append(hexLabel);
    const valid=value=>/^#[0-9a-f]{6}$/i.test(value);
    picker.oninput=()=>chooseColor(picker.value,false,paletteOwner);picker.onchange=()=>chooseColor(picker.value,true,paletteOwner);
    hex.oninput=()=>{hex.removeAttribute('aria-invalid');if(valid(hex.value))chooseColor(hex.value,false,paletteOwner);};
    hex.onchange=()=>{if(valid(hex.value))chooseColor(hex.value,true,paletteOwner);};
    hex.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();if(valid(hex.value))chooseColor(hex.value,true,paletteOwner);else hex.setAttribute('aria-invalid','true');}};
    const group=document.createElement('div');group.className='appearance-swatches';group.setAttribute('role','radiogroup');group.setAttribute('aria-label','Amostras de cores');
    for(const [index,[key,color]] of Object.entries(colors).entries()){
      const button=document.createElement('button');button.type='button';button.dataset.color=key;button.setAttribute('role','radio');button.setAttribute('aria-label','Aplicar amostra '+(index+1));button.setAttribute('aria-checked',String(normalize(appState.accentTheme)===key));button.title=color.accent;
      const swatch=document.createElement('span');swatch.className='appearance-swatch';swatch.style.backgroundColor=color.accent;swatch.setAttribute('aria-hidden','true');button.append(swatch);
      button.onclick=()=>chooseColor(key,true,paletteOwner);
      button.onkeydown=event=>{if(!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(event.key))return;event.preventDefault();const nodes=[...group.children],i=nodes.indexOf(button),n=event.key==='Home'?0:event.key==='End'?nodes.length-1:(i+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+nodes.length)%nodes.length;nodes[n].focus();nodes[n].click();};group.append(button);
    }
    popup.append(group);
    const note=document.createElement('small');note.textContent='Sua escolha fica salva nesta conta, nos modos claro e escuro.';popup.append(note);
    const done=document.createElement('button');done.type='button';done.className='appearance-close';done.textContent='Pronto';done.onclick=()=>{if(!valid(hex.value)){hex.setAttribute('aria-invalid','true');hex.focus();return;}chooseColor(appState.accentTheme,true,paletteOwner);close();trigger.focus();};popup.append(done);
    document.body.append(popup);trigger.setAttribute('aria-expanded','true');apply();position();picker.focus({preventScroll:true});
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
    if(!pointThemeRegistered){
      Chart.register({id:'magicPointPalette',beforeDatasetDraw(chart,args){
        if(chart.config.type!=='line')return;
        const color=resolve(appState.accentTheme),tone=mix(color.accent,color.ink,Math.min(.70,.55+args.index*.05));
        for(const point of chart.getDatasetMeta(args.index).data)point.options={...point.options,backgroundColor:tone,borderColor:tone};
      }});pointThemeRegistered=true;
    }
    Chart.defaults.font.family="\'Quicksand Magic\', Quicksand, Arial, sans-serif";
    const isDark=dark(),base=resolve(appState.accentTheme).accent,accent=isDark&&luminance(base)<.20?mix(base,'#FFFFFF',.65):base;
    const text=getComputedStyle(document.body).getPropertyValue('--text-main').trim(),grid=getComputedStyle(document.body).getPropertyValue('--line').trim();
    for(const chart of Object.values(Chart.instances)){
      chart.stop();
      const key=accent+':'+isDark;

      chart.$appearanceKey=key;
      if(chart.options.plugins?.tooltip){const tooltip=chart.options.plugins.tooltip;tooltip.backgroundColor=getComputedStyle(document.body).getPropertyValue('--surface').trim();tooltip.titleColor=text;tooltip.bodyColor=text;tooltip.borderColor=grid;tooltip.borderWidth=1;}
      if(chart.options.plugins?.legend?.labels)chart.options.plugins.legend.labels.color=text;
      if(chart.options.plugins?.datalabels){chart.options.plugins.datalabels.color=text;chart.options.plugins.datalabels.backgroundColor=getComputedStyle(document.body).getPropertyValue('--surface').trim();}
      for(const scale of Object.values(chart.options.scales||{})){if(scale.ticks){scale.ticks.color=text;scale.ticks.font={...scale.ticks.font,family:'Quicksand Magic'};}if(scale.grid)scale.grid.color=grid;}
      if(['line','bar'].includes(chart.config.type))chart.data.datasets.forEach((dataset,index)=>{
        const tone=chart.data.datasets.length===1?(chart.config.type==='line'&&!isDark?mix(accent,resolve(appState.accentTheme).ink,.45):accent):mix(accent,isDark?'#FFFFFF':resolve(appState.accentTheme).ink,Math.min(.65,index*.18));
        dataset.borderColor=tone;
        if(chart.config.type==='line'){const pointTone=mix(resolve(appState.accentTheme).accent,resolve(appState.accentTheme).ink,Math.min(.70,.55+index*.05));dataset.pointBackgroundColor=pointTone;dataset.pointBorderColor=pointTone;dataset.pointHoverBackgroundColor=pointTone;dataset.pointHoverBorderColor=pointTone;}
        dataset.backgroundColor=chart.config.type==='bar'?dataset.data.map((_,i)=>mix(accent,isDark?'#FFFFFF':resolve(appState.accentTheme).ink,Math.min(.55,i*.12))):tone+'30';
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
  return {render,apply,normalize,resolve,colors,annotate,close,refreshCharts:restyleCharts};
})();


