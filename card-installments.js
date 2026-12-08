/* Card-only statement and manual-origin reconciliation. No write occurs when opening it. */
window.openCardInstallmentStatement = function(cardKey,monthName = appState.currentMonth) {
  if (!accountCardKeys().includes(cardKey) || !appState.data[monthName]?.cartoes?.[cardKey]) return;
  const owner=window.MAGIC_BOOTSTRAP.userId;
  document.getElementById('cardInstallmentStatement')?.close();
  const card=appState.data[monthName].cartoes[cardKey],ledger=cardPurchaseLedger(cardKey),statement=cardInstallmentStatement(monthName,cardKey,ledger);
  const dialog=document.createElement('dialog');dialog.id='cardInstallmentStatement';dialog.className='card-installments-dialog';
  dialog.setAttribute('aria-labelledby','cardInstallmentTitle');
  const node=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
  const button=(label,action)=>{const b=node('button',label);b.type='button';b.onclick=action;return b;};
  const header=node('header',undefined,'card-installments-header');header.append(node('h2','Parcelas Anteriores — '+cardDisplayName(cardKey)));header.firstChild.id='cardInstallmentTitle';header.append(button('Fechar',()=>dialog.close()));dialog.append(header);
  dialog.append(node('p','Parcelas na aba de '+cardPeriodLabel(statement.competenceNumber)));
  dialog.append(node('p','Nas compras automáticas, a aba da compra representa 1/N; nos meses seguintes a contagem avança para 2/N, 3/N e assim por diante. O pagamento ocorre no mês seguinte à aba. Os históricos manuais mantêm a parcela e o calendário informados no cadastro.','card-installments-note'));
  const list=node('div',undefined,'card-installments-list');
  for (const entry of statement.entries) {
    const article=node('article',undefined,'card-installment-line');article.dataset.purchaseId=entry.purchaseId||'';
    const main=node('div',undefined,'card-installment-main');main.append(node('strong',entry.name),node('strong',formatBRL(entry.cents/100)));article.append(main);
    const fields=node('dl',undefined,'card-installment-fields');
    for(const [label,value]of [['Parcela',entry.number==null?'Não informada':entry.number+'/'+entry.count],['Origem da compra',entry.originNumber==null?'Não registrada':cardPeriodLabel(entry.originNumber)],['Competência da parcela',cardPeriodLabel(entry.competenceNumber)],['Fatura / pagamento',cardPeriodLabel(entry.paymentNumber)]]){
      const wrap=node('div');wrap.append(node('dt',label),node('dd',value));fields.append(wrap);
    }
    article.append(fields);
    if(entry.coveredCents)article.append(node('small',formatBRL(entry.coveredCents/100)+' do saldo manual antigo foi conciliado com esta compra; somente o valor atual da parcela é cobrado.'));
    if(entry.kind==='unresolved')article.append(node('p','Este valor foi registrado como total, sem lista de compras. Identifique sua origem abaixo; o sistema não presume nomes ou remove valores sem confirmação.','card-installments-note'));
    if(entry.kind==='identified')article.append(node('small','Identificação do saldo antigo. Não gera novas cobranças automáticas.'));
    if(entry.sourceMonth)article.append(button('Abrir compra de origem',()=>{dialog.close();window.setMonth(entry.sourceMonth);window.switchView('cartoes');window.openEditCardModal(cardKey,entry.purchaseId);}));
    list.append(article);
  }
  if(!statement.entries.length)list.append(node('p','Nenhuma parcela ou saldo manual nesta fatura.'));
  dialog.append(list);
  const total=node('div',undefined,'card-installment-total');total.append(node('strong','Total de Parcelas Anteriores'),node('strong',formatBRL(statement.totalCents/100)));dialog.append(total);
  if(statement.coveredCents)dialog.append(node('p','Conciliação: '+formatBRL(statement.coveredCents/100)+' do saldo manual já corresponde às parcelas listadas. O valor original foi preservado, e a sobreposição não é cobrada novamente.'));
  if(statement.warnings.length){const warnings=node('details');warnings.append(node('summary',statement.warnings.length+' aviso(s) na origem dos valores'));const ul=node('ul');for(const w of statement.warnings)ul.append(node('li',(w.name?w.name+': ':'')+w.message));warnings.append(ul);dialog.append(warnings);}
  const status=node('p','', 'card-installment-status');status.setAttribute('role','status');
  const authorized=()=>{if(owner!==window.MAGIC_BOOTSTRAP.userId||!window.MagicCloud.canEdit(owner))return false;if(appState.data[monthName]?.cartoes?.[cardKey]!==card){status.textContent='Os dados mudaram. Feche e reabra o extrato antes de editar.';return false;}return true;};
  const save=()=>{
    if(!authorized())return;
    syncCreditCardsToNextMonth(monthName);saveToStorage();renderAll();dialog.close();window.openCardInstallmentStatement(cardKey,monthName);
  };
  const actions=node('div',undefined,'card-installment-actions');actions.append(button('Editar saldo manual original',()=>{if(!authorized())return;dialog.close();appState.currentMonth=monthName;window.editParcelasAnteriores(cardKey);}));
  dialog.append(actions);
  const historicalBlock=node('details',undefined,'card-installment-reconcile historical-plan-editor');
  historicalBlock.append(node('summary','Adicionar, editar ou excluir parcelas anteriores'));
  historicalBlock.append(node('p','Cadastre uma compra anterior ao início do acompanhamento. A parcela informada pertence ao mês inicial escolhido; somente as restantes serão cobradas depois. O mês de compra fica preservado, mesmo quando o histórico de pagamentos está incompleto.','card-installments-note'));
  const historicalList=node('div');historicalBlock.append(historicalList);
  const historicalForm=node('form');historicalForm.dataset.historicalForm='true';
  const field=(text,name,type='text')=>{const label=node('label',text),input=node(type==='select'?'select':'input');input.name=name;if(type!=='select')input.type=type;input.required=true;label.append(input);historicalForm.append(label);return input;};
  const title=field('Nome da compra','historyName');title.maxLength=120;
  const price=field('Valor de cada parcela (R$)','historyAmount','number');price.min='.01';price.step='.01';
  const current=field('Parcela no mês inicial','historyNumber','number');current.min='1';current.max='120';current.value='1';
  const quantity=field('Quantidade total de parcelas','historyCount','number');quantity.min='1';quantity.max='120';quantity.value='2';
  const origin=field('Mês e ano da compra','historyOrigin','month');
  const start=field('Iniciar acompanhamento em','historyStart','select');
  for(const month of Object.keys(appState.data).sort((a,b)=>cardMonthNumber(a)-cardMonthNumber(b))){const o=node('option',getMonthLabel(month));o.value=month;start.append(o);}start.value=monthName;
  const target=field('Cartão de crédito','historyCard','select');for(const key of accountCardKeys()){const o=node('option',cardDisplayName(key));o.value=key;target.append(o);}target.value=cardKey;
  const coverage=field('Este valor já está no saldo manual?','historyCoverage','select');
  for(const [value,text]of [['extra','Não: adicionar ao saldo'],['current','Sim, somente no mês inicial'],['all','Sim, em cada mês restante com saldo manual'],['keep','Manter os vínculos atuais (ao editar)']]){const o=node('option',text);o.value=value;coverage.append(o);}
  const coverageNote=node('output','A confirmação de inclusão desconta até o valor da parcela dos saldos manuais disponíveis. Não apaga o saldo original. Confira os meses antes de salvar.');historicalForm.append(coverageNote);
  const preview=node('output','');historicalForm.append(preview);
  const submitHistory=node('button','Cadastrar parcelas');submitHistory.type='submit';historicalForm.append(submitHistory);
  let editing=null;
  const monthValue=n=>Math.floor(n/12)+'-'+String(n%12+1).padStart(2,'0');
  const resetHistory=()=>{editing=null;historicalForm.reset();start.value=monthName;target.value=cardKey;current.value='1';quantity.value='2';coverage.value='extra';submitHistory.textContent='Cadastrar parcelas';updateHistory();};
  historicalForm.append(button('Cancelar edição',resetHistory));
  function updateHistory(){
    const startNumber=cardMonthNumber(start.value),n=Number(current.value),count=Number(quantity.value),cents=cardMoneyCents(price.value);
    preview.textContent=Number.isInteger(n)&&Number.isInteger(count)&&n>=1&&count>=n&&count<=120?'De '+cardPeriodLabel(startNumber)+' ('+n+'/'+count+') até '+cardPeriodLabel(startNumber+count-n)+' · '+(count-n+1)+' cobrança(s) de '+formatBRL(cents/100)+'.':'';
    if(coverage.value==='current'||coverage.value==='all'){
      const affected=Object.keys(appState.data).filter(m=>{const v=cardMonthNumber(m);return v>=startNumber&&v<=startNumber+count-n&&(coverage.value==='all'||v===startNumber);});
      coverageNote.textContent='Confirmo que a parcela já está incluída nestes saldos: '+affected.map(m=>getMonthLabel(m)+' ('+formatBRL(Math.min(cents,Math.max(0,cardInstallmentStatement(m,target.value).unresolvedCents+(editing&&target.value===cardKey?(editing.coverage?.[cardMonthNumber(m)]||0):0)))/100)+')').join('; ')+'. Apenas esses valores serão conciliados.';
    }else coverageNote.textContent=coverage.value==='keep'?'Serão preservados os valores já conciliados, mesmo se a parcela mudar.':'As parcelas serão adicionadas. Se já estiverem em algum saldo manual, escolha uma das opções de inclusão para evitar duplicação.';
  }
  for(const input of [start,current,quantity,price,target,coverage])input.addEventListener('input',updateHistory);
  for(const plan of cardHistoricalPlans(cardKey).filter(p=>!p.deleted)){
    const row=node('p');row.append(node('strong',plan.name+' · '+formatBRL(plan.cents/100)+' · '+plan.number+'/'+plan.count+' em '+cardPeriodLabel(plan.startMonth)+' '));
    row.append(button('Editar',()=>{editing=plan;title.value=plan.name;price.value=(plan.cents/100).toFixed(2);current.value=plan.number;quantity.value=plan.count;origin.value=monthValue(plan.originNumber);start.value=Object.keys(appState.data).find(m=>cardMonthNumber(m)===plan.startMonth);target.value=cardKey;coverage.value='keep';submitHistory.textContent='Salvar alterações';updateHistory();historicalForm.scrollIntoView({block:'nearest'});}));
    row.append(button('Excluir',()=>{
      if(!authorized()||!confirm('Excluir as cobranças deste parcelamento, inclusive as projeções futuras? O cadastro ficará preservado para auditoria. Valores antigos conciliados não voltarão a ser cobrados.'))return;
      const original=appState.data[plan.storageMonth].cartoes[cardKey].historicalPlans.find(p=>p.id===plan.id);original.deleted=true;
      syncHistoricalCardInvoices(cardKey);saveToStorage();renderAll();dialog.close();window.openCardInstallmentStatement(cardKey,monthName);
    }));historicalList.append(row);
  }
  historicalForm.onsubmit=event=>{
    event.preventDefault();if(!authorized())return;
    const cents=cardMoneyCents(price.value),n=Number(current.value),count=Number(quantity.value),name=title.value.trim(),startNumber=cardMonthNumber(start.value),match=/^(\d{4})-(\d{2})$/.exec(origin.value),originNumber=match?Number(match[1])*12+Number(match[2])-1:NaN,key=target.value;
    if(!name||!Number.isSafeInteger(cents)||cents<=0||!Number.isInteger(n)||!Number.isInteger(count)||n<1||count<n||count>120||!Number.isInteger(originNumber)||originNumber>=startNumber||!accountCardKeys().includes(key)||!Object.hasOwn(appState.data,start.value)){status.textContent='Confira nome, valor, parcelas e mês de compra anterior ao mês inicial.';return;}
    if(coverage.value==='keep'&&(!editing||key!==cardKey)){status.textContent='Escolha como tratar o saldo manual do cartão de destino.';return;}
    const normalized=name.toLocaleLowerCase();
    const duplicateAuto=cardPurchaseLedger(key).purchases.some(p=>p.plan?.count>1&&p.sourceNumber===originNumber&&p.name.toLocaleLowerCase()===normalized&&p.plan.count===count&&cardInstallmentCents(p.plan,0)===cents);
    const duplicateManual=cardHistoricalPlans(key).some(p=>!p.deleted&&!(key===cardKey&&p.id===editing?.id)&&p.originNumber===originNumber&&p.name.toLocaleLowerCase()===normalized&&p.count===count&&p.cents===cents);
    if(duplicateAuto||duplicateManual){status.textContent='Esta compra já possui parcelamento neste cartão. Edite o cadastro existente para evitar duplicação.';return;}
    const plan={id:editing&&key===cardKey?editing.id:'history_'+crypto.randomUUID(),name,cents,number:n,count,originNumber,startMonth:startNumber,coverage:coverage.value==='keep'?structuredClone(editing.coverage||{}):{},previousMonths:editing?[...(editing.previousMonths||[]),...Array.from({length:editing.count-editing.number+1},(_,i)=>editing.startMonth+i)]:[]};
    if(coverage.value==='current'||coverage.value==='all'){
      for(const month of Object.keys(appState.data)){
        const number=cardMonthNumber(month);if(number<startNumber||number>startNumber+count-n||(coverage.value==='current'&&number!==startNumber))continue;
        const oldCoverage=editing&&key===cardKey?(editing.coverage?.[number]||0):0;
        const available=Math.max(0,cardInstallmentStatement(month,key).unresolvedCents+oldCoverage);
        if(available)plan.coverage[number]=Math.min(cents,available);
      }
      if(!confirm('Confirmar que estas parcelas já estão incluídas nos saldos manuais indicados? Essa confirmação evita contar o mesmo valor duas vezes.'))return;
    }
    const lastYear=Math.floor((startNumber+count-n)/12);
    for(let year=Number(getYearFromMonthKey(start.value))+1;year<=lastYear;year++)if(!AVAILABLE_YEARS.includes(String(year)))registerYearInSystem(String(year));
    plan.previousMonths=[...new Set(plan.previousMonths)];
    ensureAccountCard(key);
    if(editing){
      const old=appState.data[editing.storageMonth].cartoes[cardKey].historicalPlans.find(p=>p.id===editing.id);
      if(key===cardKey)Object.assign(old,plan);else old.deleted=true;
    }
    if(!editing||key!==cardKey){const destination=appState.data[start.value].cartoes[key];destination.historicalPlans||=[];destination.historicalPlans.push(plan);}
    syncHistoricalCardInvoices(cardKey);if(key!==cardKey)syncHistoricalCardInvoices(key);
    saveToStorage();renderAll();dialog.close();window.openCardInstallmentStatement(key,monthName);
  };
  historicalBlock.append(historicalForm);dialog.append(historicalBlock);updateHistory();

  const available=Math.max(0,statement.unresolvedCents);
  if(available>0){
    const block=node('details',undefined,'card-installment-reconcile');block.append(node('summary','Identificar ou conciliar saldo antigo ('+formatBRL(available/100)+')'));
    block.append(node('p','Escolha a origem. A identificação mantém o total. A conciliação só deve ser usada quando uma parcela automática já estiver incluída no saldo manual.','card-installments-note'));
    const form=node('form');const label=(text,input)=>{const l=node('label',text);l.append(input);form.append(l);return input;};
    const mode=label('Tipo de vínculo',node('select'));mode.name='kind';
    for(const [value,text]of [['identified','Identificar compra antiga'],['automatic','Parcela automática já incluída no saldo manual']]){const o=node('option',text);o.value=value;mode.append(o);}
    const automatic=label('Compra automática nesta fatura',node('select'));automatic.name='automatic';
    const automaticEntries=statement.entries.filter(e=>e.kind==='automatic'&&e.cents>e.coveredCents);
    for(const entry of automaticEntries){const option=node('option',entry.name+' · '+entry.number+'/'+entry.count+' · '+formatBRL(entry.cents/100));option.value=entry.id;automatic.append(option);}
    const legacy=label('Registro original, se já existir',node('select'));legacy.name='legacy';
    const none=node('option','Compra antiga ainda não cadastrada');none.value='';legacy.append(none);
    const legacyPurchases=ledger.purchases.filter(p=>p.sourceNumber<statement.competenceNumber&&(!p.plan||p.plan.count<2));
    for(const p of legacyPurchases){const option=node('option',p.name+' · '+cardPeriodLabel(p.sourceNumber));option.value=p.key;legacy.append(option);}
    const name=label('Nome da compra',node('input'));name.name='purchaseName';name.maxLength=120;
    const amount=label('Valor da parcela / parte identificada (R$)',node('input'));amount.name='amount';amount.type='number';amount.step='.01';amount.min='.01';amount.max=(available/100).toFixed(2);amount.value=(available/100).toFixed(2);
    const number=label('Número da parcela cobrada',node('input'));number.name='number';number.type='number';number.min='1';number.max='120';number.value='1';
    const count=label('Quantidade total de parcelas',node('input'));count.name='count';count.type='number';count.min='1';count.max='120';count.value='1';
    const origin=node('output','');form.append(origin);
    const confirmation=label('Confirmo que este valor já faz parte do saldo manual original',node('input'));confirmation.type='checkbox';confirmation.name='confirm';confirmation.required=true;
    const submit=node('button','Salvar identificação');submit.type='submit';form.append(submit);
    function update(){
      const isAuto=mode.value==='automatic';automatic.parentElement.hidden=!isAuto;
      for(const field of [legacy,name,number,count])field.parentElement.hidden=isAuto;
      name.required=!isAuto;number.required=!isAuto;count.required=!isAuto;
      const entry=automaticEntries.find(e=>e.id===automatic.value);
      origin.textContent=isAuto?(entry?'Esta parcela será descontada somente da parte manual, sem apagar a compra.':'Não há parcelas automáticas disponíveis para conciliar.'):'Origem indicada: '+cardPeriodLabel(statement.competenceNumber-Number(number.value));
      submit.textContent=isAuto?'Conciliar valor já incluído':'Salvar identificação';submit.disabled=isAuto&&!entry;
      if(isAuto&&entry)amount.max=(Math.min(available,entry.cents-entry.coveredCents)/100).toFixed(2);else amount.max=(available/100).toFixed(2);
    }
    mode.onchange=()=>{if(mode.value==='automatic'){const e=automaticEntries.find(e=>e.id===automatic.value);if(e)amount.value=(Math.min(available,e.cents-e.coveredCents)/100).toFixed(2);}update();};
    automatic.onchange=()=>{const e=automaticEntries.find(e=>e.id===automatic.value);if(e)amount.value=(Math.min(available,e.cents-e.coveredCents)/100).toFixed(2);update();};number.oninput=update;
    legacy.onchange=()=>{const p=legacyPurchases.find(p=>p.key===legacy.value);if(p){name.value=p.name;amount.value=(Math.min(available,p.cents)/100).toFixed(2);number.value=String(statement.competenceNumber-p.sourceNumber);count.value=number.value;}update();};
    form.onsubmit=event=>{
      event.preventDefault();if(!authorized())return;
      const cents=cardMoneyCents(amount.value);if(cents<=0||cents>available||!confirmation.checked){status.textContent='Confira o valor e a confirmação do saldo manual.';return;}
      let part;
      if(mode.value==='automatic'){
        const entry=automaticEntries.find(e=>e.id===automatic.value);if(!entry||cents>entry.cents-entry.coveredCents){status.textContent='O vínculo não pode ultrapassar o valor da parcela.';return;}
        part={id:crypto.randomUUID(),kind:'automatic',purchaseId:entry.purchaseId,number:entry.number,cents,source:{name:entry.name,originNumber:entry.originNumber,count:entry.count,numberingBasis:'purchase-month'}};
      }else{
        const n=Number(number.value),total=Number(count.value),title=name.value.trim();
        if(!title||!Number.isInteger(n)||!Number.isInteger(total)||n<1||total<n||total>120){status.textContent='Informe nome e numeração válidos, como 3 de 10.';return;}
        const originNumber=statement.competenceNumber-n,p=legacyPurchases.find(p=>p.key===legacy.value);
        if(statement.entries.some(e=>e.kind==='automatic'&&e.name.toLowerCase()===title.toLowerCase()&&e.originNumber===originNumber&&e.count===total)){status.textContent='Já existe uma compra automática com essa origem. Use a opção de conciliar se ela já estiver no saldo manual; para uma compra diferente, informe uma referência distinta.';return;}
        if(p&&p.sourceNumber!==originNumber){status.textContent='A numeração não corresponde ao mês do registro de origem escolhido.';return;}
        const sources=Object.values(appState.data).flatMap(m=>m.cartoes?.[cardKey]?.manualInstallmentSources||[]);
        let source=sources.find(s=>s.name.toLowerCase()===title.toLowerCase()&&s.originNumber===originNumber&&s.count===total&&s.legacyPurchaseId===p?.purchaseId&&s.legacySourceMonth===p?.sourceMonth);
        if(!source){source={id:'origin_'+crypto.randomUUID(),name:title,originNumber,count:total};if(p){source.legacyPurchaseId=p.purchaseId;source.legacySourceMonth=p.sourceMonth;}}
        if((card.manualInstallmentParts||[]).some(v=>v.kind==='identified'&&v.purchaseId===source.id&&v.number===n)){status.textContent='Esta compra já está identificada nesta fatura.';return;}
        if(!sources.some(s=>s.id===source.id)){card.manualInstallmentSources||=[];card.manualInstallmentSources.push(source);}
        part={id:crypto.randomUUID(),kind:'identified',purchaseId:source.id,number:n,cents};
      }
      card.manualInstallmentParts||=[];const previous=part.kind==='automatic'?card.manualInstallmentParts.find(v=>v.kind==='automatic'&&v.purchaseId===part.purchaseId&&v.number===part.number):null;if(previous)previous.cents+=part.cents;else card.manualInstallmentParts.push(part);save();
    };
    update();block.append(form);dialog.append(block);
  }
  const links=card.manualInstallmentParts||[];
  if(links.length){const edit=node('details');edit.append(node('summary','Revisar vínculos manuais'));for(const part of links){const row=node('p');const entry=statement.entries.find(e=>e.purchaseId===part.purchaseId&&e.number===part.number);row.append(node('span',(entry?.name||'Origem não disponível')+' · '+formatBRL(part.cents/100)+' '));row.append(button('Desfazer vínculo',()=>{if(!authorized()||!confirm('Desfazer este vínculo? O valor volta a ser tratado como saldo manual e poderá aumentar o total desta fatura.'))return;card.manualInstallmentParts=card.manualInstallmentParts.filter(p=>p.id!==part.id);save();}));edit.append(row);}dialog.append(edit);}
  dialog.append(status);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
};
