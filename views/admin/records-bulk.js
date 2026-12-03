(() => {
 const root=document.querySelector('.rmv-records');if(!root)return;
 const launch=document.querySelector('[data-ma-bulk-open]'),dialog=document.querySelector('[data-ma-bulk-dialog]'),form=dialog.querySelector('form'),list=document.querySelector('[data-rm-export]');
 const selected=()=>[...list.querySelectorAll('[name="record_ids[]"]:checked')];
 const update=()=>launch.disabled=!selected().length;list.addEventListener('change',()=>requestAnimationFrame(update));update();
 const pins=window.recordingMapPins;
 const value=n=>form.elements.namedItem('batch_pin_'+n).value;
 const refresh=()=>{
  for(const kind of ['style','color'])for(const button of form.querySelectorAll('[data-bulk-choices="'+kind+'"] button')){
   const active=button.dataset.value===value(kind);button.setAttribute('aria-pressed',String(active));
   if(kind==='style'&&button.dataset.value){const img=button.querySelector('img');if(img)img.src=pins.marker(button.dataset.value,value('color') in pins.colors?value('color'):'coral').src;}
  }
  const preview=form.querySelector('[data-bulk-size-preview]'),size=form.elements.namedItem('batch_pin_size'),scale=Number(size.selectedOptions[0].dataset.scale)||1;
  const image=pins.marker(value('style') in pins.styles?value('style'):'original',value('color') in pins.colors?value('color'):'coral');image.style.width=(19.2*scale)+'px';image.style.height=(26.4*scale)+'px';image.alt='핀 크기 예시';preview.replaceChildren(image);
 };
 for(const kind of ['style','color']){
  const box=form.querySelector('[data-bulk-choices="'+kind+'"]');
  const values=[['keep','변경 안 함'],['','기본 설정 사용'],...(kind==='style'?pins.groups.flatMap(g=>g[1].map(k=>[k,pins.styles[k]])):Object.entries(pins.colors).map(([k,v])=>[k,v[0]]))];
  for(const [key,label]of values){const button=document.createElement('button');button.type='button';button.dataset.value=key;button.title=label;button.setAttribute('aria-label',label);
   if(key==='keep'||key===''){button.textContent=label;button.className='ma-bulk-choice-text';}
   else if(kind==='style'){const image=pins.marker(key,'coral');image.alt='';button.append(image);}
   else{const dot=document.createElement('span');dot.style.background=pins.colors[key][1];button.append(dot);}
   button.onclick=()=>{form.elements.namedItem('batch_pin_'+kind).value=key;refresh();};box.append(button);
  }
 }
 form.elements.namedItem('batch_pin_size').addEventListener('change',refresh);refresh();
 const groups=form.querySelector('[data-ma-bulk-groups]');form.elements.namedItem('batch_visibility').addEventListener('change',()=>groups.hidden=form.elements.namedItem('batch_visibility').value!=='group');
 launch.addEventListener('click',()=>{form.reset();refresh();groups.hidden=true;form.querySelectorAll('[data-ma-bulk-payload]').forEach(e=>e.remove());for(const row of selected())for(const [name,value]of [['record_ids[]',row.value],['record_revisions['+row.value+']',row.dataset.revision]]){const i=document.createElement('input');i.type='hidden';i.name=name;i.value=value;i.dataset.maBulkPayload='Y';form.append(i);}dialog.querySelector('[data-ma-bulk-count]').textContent=selected().length+'건 선택';dialog.showModal();});
 dialog.querySelector('[data-ma-bulk-close]').onclick=()=>dialog.close();
 form.addEventListener('submit',e=>{if(['batch_pin_style','batch_pin_color','batch_pin_size','batch_visibility'].every(n=>form.elements.namedItem(n).value==='keep')){e.preventDefault();alert('변경할 설정을 선택해 주세요.');return;}if(!confirm('선택한 기록 '+selected().length+'건에 설정을 적용하시겠습니까?'))e.preventDefault();});
})();




