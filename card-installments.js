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
  dialog.append(node('p','Fatura de '+cardPeriodLabel(statement.paymentNumber)+' · lançamentos de '+cardPeriodLabel(statement.competenceNumber)));
  dialog.append(node('p','A fatura é paga no mês seguinte ao lançamento, seguindo o funcionamento atual do Magic. A primeira parcela aparece também no gasto do mês, mas entra uma única vez na fatura.','card-installments-note'));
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
    const legacyPurchases=ledger.purchases.filter(p=>p.sourceNumber<=statement.competenceNumber&&(!p.plan||p.plan.count<2));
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
      origin.textContent=isAuto?(entry?'Esta parcela será descontada somente da parte manual, sem apagar a compra.':'Não há parcelas automáticas disponíveis para conciliar.'):'Origem indicada: '+cardPeriodLabel(statement.competenceNumber-Number(number.value)+1);
      submit.textContent=isAuto?'Conciliar valor já incluído':'Salvar identificação';submit.disabled=isAuto&&!entry;
      if(isAuto&&entry)amount.max=(Math.min(available,entry.cents-entry.coveredCents)/100).toFixed(2);else amount.max=(available/100).toFixed(2);
    }
    mode.onchange=()=>{if(mode.value==='automatic'){const e=automaticEntries.find(e=>e.id===automatic.value);if(e)amount.value=(Math.min(available,e.cents-e.coveredCents)/100).toFixed(2);}update();};
    automatic.onchange=()=>{const e=automaticEntries.find(e=>e.id===automatic.value);if(e)amount.value=(Math.min(available,e.cents-e.coveredCents)/100).toFixed(2);update();};number.oninput=update;
    legacy.onchange=()=>{const p=legacyPurchases.find(p=>p.key===legacy.value);if(p){name.value=p.name;amount.value=(Math.min(available,p.cents)/100).toFixed(2);number.value=String(statement.competenceNumber-p.sourceNumber+1);count.value=number.value;}update();};
    form.onsubmit=event=>{
      event.preventDefault();if(!authorized())return;
      const cents=cardMoneyCents(amount.value);if(cents<=0||cents>available||!confirmation.checked){status.textContent='Confira o valor e a confirmação do saldo manual.';return;}
      let part;
      if(mode.value==='automatic'){
        const entry=automaticEntries.find(e=>e.id===automatic.value);if(!entry||cents>entry.cents-entry.coveredCents){status.textContent='O vínculo não pode ultrapassar o valor da parcela.';return;}
        part={id:crypto.randomUUID(),kind:'automatic',purchaseId:entry.purchaseId,number:entry.number,cents,source:{name:entry.name,originNumber:entry.originNumber,count:entry.count}};
      }else{
        const n=Number(number.value),total=Number(count.value),title=name.value.trim();
        if(!title||!Number.isInteger(n)||!Number.isInteger(total)||n<1||total<n||total>120){status.textContent='Informe nome e numeração válidos, como 3 de 10.';return;}
        const originNumber=statement.competenceNumber-n+1,p=legacyPurchases.find(p=>p.key===legacy.value);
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
