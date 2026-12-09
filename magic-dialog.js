/* Theme-aware input and confirmation dialogs. No financial data is stored here. */
window.MagicDialog=(()=>{
  let active=null;
  function open(kind,message,value=''){
    if(active)return Promise.resolve(kind==='prompt'?null:false);
    const owner=window.MAGIC_BOOTSTRAP?.userId;
    const month=typeof appState==='undefined'?null:appState.currentMonth;
    return new Promise(resolve=>{
      const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='magic-message-dialog';
      const form=document.createElement('form');form.method='dialog';
      const header=document.createElement('header'),title=document.createElement('h3');title.textContent=kind==='prompt'?'Editar informação':kind==='confirm'?'Confirmar ação':'Magic';
      const close=document.createElement('button');close.type='button';close.className='magic-message-close';close.setAttribute('aria-label','Fechar');close.textContent='×';header.append(title,close);
      const label=document.createElement(kind==='prompt'?'label':'p');label.textContent=String(message);label.id='magicMessageText';dialog.setAttribute('aria-labelledby',label.id);
      let input;if(kind==='prompt'){input=document.createElement('input');input.type='text';input.value=String(value??'');input.setAttribute('aria-labelledby',label.id);input.autocomplete='off';}
      const actions=document.createElement('div');actions.className='magic-message-actions';
      const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancelar';
      const submit=document.createElement('button');submit.type='submit';submit.textContent=kind==='alert'?'Entendi':kind==='prompt'?'Salvar':'Confirmar';
      if(kind!=='alert')actions.append(cancel);actions.append(submit);form.append(header,label);if(input)form.append(input);form.append(actions);dialog.append(form);
      const fallback=kind==='prompt'?null:false;let result=fallback;
      const sameContext=()=>owner===window.MAGIC_BOOTSTRAP?.userId&&(month===null||appState.currentMonth===month);
      function done(value){result=sameContext()?value:fallback;dialog.close();}
      close.onclick=cancel.onclick=()=>done(fallback);
      form.onsubmit=e=>{e.preventDefault();done(input?input.value:true);};
      dialog.addEventListener('cancel',e=>{e.preventDefault();done(fallback);});
      dialog.addEventListener('close',()=>{active=null;dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});resolve(sameContext()?result:fallback);},{once:true});
      document.body.append(dialog);active=dialog;dialog.showModal();if(input){input.focus();input.select();}else cancel.focus();
    });
  }
  return {prompt:(message,value)=>open('prompt',message,value),confirm:message=>open('confirm',message),alert:message=>open('alert',message)};
})();
