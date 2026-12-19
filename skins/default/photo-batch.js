(() => {
    window.recordingMapPhotoBatch=(form,actions)=>{
        const photos=form.querySelector('[data-rm-photos]');if(!photos)return;
        const field=name=>form.elements.namedItem(name),panel=form.closest('[data-rm-editor]');
        const mode=document.createElement('div');mode.className='rm-batch-modes';
        const single=document.createElement('button'),batch=document.createElement('button');
        single.type=batch.type='button';single.textContent='한 기록에 여러 사진';batch.textContent='사진별 일괄 등록';mode.append(single,batch);photos.prepend(mode);
        const box=document.createElement('section');box.className='rm-photo-batch';box.hidden=true;
        const help=document.createElement('p');help.textContent='한 번에 최대 20장, 사진 한 장당 독립 기록으로 저장합니다. 촬영 정보가 없는 사진은 직접 입력해 주세요. 아래 폼의 공개 범위와 핀 설정을 공통으로 사용합니다.';
        const chooser=document.createElement('input');chooser.type='file';chooser.accept='image/*';chooser.multiple=true;chooser.setAttribute('aria-label','개별 기록으로 등록할 사진 선택');
        const list=document.createElement('div'),status=document.createElement('p'),stop=document.createElement('button');
        status.setAttribute('role','status');stop.type='button';stop.textContent='현재 사진 완료 후 중단';stop.hidden=true;
        const toolbar=document.createElement('div');toolbar.className='rm-batch-toolbar';const retry=document.createElement('button');retry.type='button';retry.textContent='주소 일괄 조회';retry.onclick=()=>rows.filter(row=>row.state!=='saved'&&!row.address.trim()).forEach(row=>lookup(row));toolbar.append(retry);const overview=document.createElement('p');overview.className='rm-batch-overview';box.append(help,chooser,toolbar,overview,list,status);mode.after(box);form.querySelector('[data-rm-editor-fields],fieldset').after(stop);
        let rows=[],active=null,running=false,reading=false,stopping=false,generation=0,enabled=false,selectedToken='',pointSignature='';
        let addressQueue=Promise.resolve();
        const scrollHost=panel?.querySelector('.rm-editor-scroll')||panel;
        const common=document.createElement('details');common.className='rm-batch-common';common.hidden=true;const summary=document.createElement('summary');summary.textContent='공통 정보 (선택)';common.append(summary);photos.after(common);
        const commonNodes=[];
        const arrangeCommon=value=>{if(value&&!commonNodes.length){for(const node of [field('title')?.closest('label'),field('text_tags')?.closest('label'),form.querySelector('[data-rm-datetime]'),field('environment')?.closest('label'),form.querySelector('[data-rm-record-equipment]'),form.querySelector('[data-rm-equipment-chips]'),field('notes')?.closest('label')]){if(!node)continue;const anchor=document.createTextNode('');node.before(anchor);commonNodes.push([node,anchor]);common.append(node);}}else if(!value){for(const [node,anchor] of commonNodes)anchor.replaceWith(node);commonNodes.length=0;}common.hidden=!value;if(value){field('title').required=false;field('title').placeholder='공통 기록명 (선택)';}};
        const validPosition=row=>row.lat!==''&&row.lng!==''&&Number.isFinite(Number(row.lat))&&Number.isFinite(Number(row.lng))&&Math.abs(Number(row.lat))<=90&&Math.abs(Number(row.lng))<=180;
        const needs=row=>!validPosition(row)||!row.address.trim();
        const lookup=(row,force=false)=>{if(!validPosition(row)||row.state==='saved'||(!force&&row.address.trim()))return;const version=generation,lat=row.lat,lng=row.lng,previous=row.address;row.lookup='pending';render();addressQueue=addressQueue.then(async()=>{if(version!==generation||!rows.includes(row)||row.lat!==lat||row.lng!==lng)return;try{const result=await window.recordingMapExtras.lookupAddress(form,{lat:Number(lat),lng:Number(lng)});if(version!==generation||!rows.includes(row)||row.lat!==lat||row.lng!==lng||row.address!==previous)return;row.address=result[0]?.address||'';row.lookup=row.address?'done':'failed';row.message=row.address?'주소를 확인했습니다.':'주소를 찾지 못했습니다. 직접 입력하거나 재조회해 주세요.';}catch(error){if(version!==generation||!rows.includes(row))return;row.lookup='failed';row.message=error.message||'주소 조회 실패';}finally{if(version===generation&&rows.includes(row))render();}});};
        const submit=form.querySelector('[type=submit]');
        const visible=()=>field('record_preset').value==='photo' && !field('record_id').value;
        const setMode=value=>{
            if(running || reading)return;
            enabled=value && visible();arrangeCommon(enabled);box.hidden=!enabled;photos.dataset.batch=enabled?'Y':'N';submit.formNoValidate=enabled;
            single.setAttribute('aria-pressed',String(!enabled));batch.setAttribute('aria-pressed',String(enabled));
            submit.textContent=enabled?'선택 사진 일괄 등록':'저장';
            form.dataset.photoBatch=enabled?'Y':'N';if(enabled){const singleInput=photos.querySelector('[data-rm-photo-input]');if(singleInput)singleInput.disabled=true;}else{const singleInput=photos.querySelector('[data-rm-photo-input]');if(singleInput)singleInput.disabled=false;}if(!enabled)form.dispatchEvent(new CustomEvent('recording-map-batch-points',{detail:[]}));else render();
        };
        const updateMode=()=>{mode.hidden=!visible();if(!visible())setMode(false);};
        single.onclick=()=>setMode(false);batch.onclick=()=>setMode(true);
        const element=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
        const render=()=>{
            const focusLabel=list.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;const selection=document.activeElement?.selectionStart;const top=scrollHost?.scrollTop||0,stripLeft=list.querySelector('.rm-batch-strip')?.scrollLeft||0;
            list.replaceChildren();
            if(!rows.some(row=>row.token===selectedToken))selectedToken=rows[0]?.token||'';
            const strip=element('div');strip.className='rm-batch-strip';strip.setAttribute('aria-label','등록할 사진 목록');
            const paths=window.recordingMapPhotoMetadata.paths;
            rows.forEach((row,index)=>{const thumb=element('div');thumb.className='rm-batch-thumb';thumb.dataset.active=String(row.token===selectedToken);thumb.dataset.invalid=String(needs(row));thumb.dataset.state=row.state;const select=element('button');select.type='button';select.setAttribute('aria-label',(index+1)+'번 '+row.file.name+' 정보 편집');select.setAttribute('aria-pressed',String(row.token===selectedToken));const image=element('img');image.src=row.url;image.alt=row.file.name;select.append(image);select.onclick=()=>{selectedToken=row.token;active=null;render();};const include=element('input');include.type='checkbox';include.checked=row.selected;include.disabled=row.state==='saved'||running;include.setAttribute('aria-label',row.file.name+' 등록 선택');include.onchange=()=>{row.selected=include.checked;overview.textContent='선택 '+rows.filter(x=>x.selected).length+'장 / 확인 필요 '+rows.filter(x=>x.selected&&needs(x)).length+'장';};const icons=element('div');icons.className='rm-batch-icons';const values=[validPosition(row)?row.lat+', '+row.lng:'',row.dateFallback?'':row.date,row.camera,row.lens,row.address];['GPS','촬영 일시','카메라','렌즈','장소'].forEach((label,i)=>{const icon=element('span');icon.tabIndex=0;icon.dataset.available=String(Boolean(values[i]));icon.title=label+': '+(i===1&&row.dateFallback?'촬영 정보 없음, 등록 일시 사용':values[i]||'정보 없음');icon.setAttribute('aria-label',icon.title);icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="'+paths[i]+'"/></svg>';icon.addEventListener('click',()=>{status.textContent=icon.title;});icons.append(icon);});thumb.append(select,include,icons);if(needs(row)){const warning=element('span','!');warning.className='rm-batch-warning';warning.title=!validPosition(row)?'위치가 필요합니다.':'주소가 필요합니다.';thumb.append(warning);}strip.append(thumb);});list.append(strip);strip.scrollLeft=stripLeft;
            overview.textContent='선택 '+rows.filter(x=>x.selected).length+'장 / 등록 가능 '+rows.filter(x=>x.selected&&!needs(x)).length+'장 / 확인 필요 '+rows.filter(x=>x.selected&&needs(x)).length+'장';
            rows.forEach((row,index)=>{
                const card=element('article');card.className='rm-batch-card';card.dataset.state=row.state;card.dataset.token=row.token;card.hidden=row.token!==selectedToken;
                const head=element('div');head.className='rm-batch-head';const image=element('img');image.src=row.url;image.alt=row.file.name;image.loading='lazy';image.decoding='async';
                const selected=element('input');selected.type='checkbox';selected.checked=row.selected;selected.disabled=row.state==='saved';selected.setAttribute('aria-label',row.file.name+' 등록 선택');selected.onchange=()=>{row.selected=selected.checked;};
                head.append(selected,image,element('strong',(index+1)+'. '+row.file.name));card.append(head);
                const inputs=element('div');inputs.className='rm-batch-inputs';
                for(const [key,label,type] of [['title','기록명 (선택)','text'],['date','촬영 일시','datetime-local'],['lat','위도','number'],['lng','경도','number'],['address','주소','text'],['camera','카메라','text'],['lens','렌즈','text']]){
                    const wrap=element('label',label),input=element('input');input.type=type;if(type==='text')input.maxLength=150;input.value=row[key] || '';input.disabled=row.state==='saved';if(['date','title','address'].includes(key))wrap.className='rm-batch-wide';
                    if(type==='number'){input.step='0.00000001';input.min=key==='lat'?'-90':'-180';input.max=key==='lat'?'90':'180';}
                    input.setAttribute('aria-label',(index+1)+'번 사진 '+label);input.oninput=()=>{row[key]=input.value;if(key==='date')row.dateFallback=false;if(key==='address'){row.lookup='manual';row.message='직접 입력한 주소를 유지합니다.';}};input.onchange=()=>{if(['lat','lng'].includes(key)){row.address='';row.lookup='';lookup(row);}else{const top=scrollHost?.scrollTop||0;render();if(scrollHost)scrollHost.scrollTop=top;}};wrap.append(input);inputs.append(wrap);
                }
                card.append(inputs);
                const tools=element('div');tools.className='rm-batch-tools';const locate=element('button','지도에서 위치 확인·수정');locate.type='button';locate.dataset.batchLocate='Y';locate.disabled=row.state==='saved';
                locate.onclick=()=>{
                    active=row;selectedToken=row.token;field('latitude').value=row.lat;field('longitude').value=row.lng;field('address').value=row.address;
                    if(row.lat!=='' && row.lng!=='')form.dispatchEvent(new CustomEvent('recording-map-photo-position'));
                    else form.querySelector('[data-rm-pick]').click();
                    status.textContent=(index+1)+'번 사진의 위치를 수정 중입니다. 위치 선택을 완료하면 이 사진에 반영됩니다.';
                };
                const apply=element('button','현재 폼 설정을 이 사진에 적용');apply.type='button';apply.disabled=row.state==='saved';apply.onclick=()=>{
                    row.overrides={pin_front:field('pin_front')?.checked?'Y':'N',visibility:field('visibility').value,pin_size:field('pin_size')?.value || '',pin_style:field('pin_style')?.value || '',pin_color:field('pin_color')?.value || '',groups:[...form.querySelectorAll('[name="group_ids[]"]:checked')].map(x=>x.value)};
                    row.message='이 사진의 공개 범위와 핀 설정을 적용했습니다.';render();
                };
                const remove=element('button','제거');remove.type='button';remove.disabled=row.state==='saved';remove.onclick=()=>{if(active===row)active=null;URL.revokeObjectURL(row.url);rows=rows.filter(item=>item!==row);render();};
                const retry=element('button','주소 재조회');retry.type='button';retry.disabled=row.state==='saved'||row.lookup==='pending';retry.onclick=()=>lookup(row,true);const original=element('input');original.type='file';original.accept='.dng,.tif,.tiff,.jpg,.jpeg,.webp,.png';original.hidden=true;const importButton=element('button','원본 정보 가져오기');importButton.type='button';importButton.disabled=row.state==='saved';importButton.onclick=()=>original.click();original.onchange=async()=>{const file=original.files[0];if(!file)return;if(file.size>100*1024*1024){status.textContent='원본 정보 파일은 100MB 이하로 선택해 주세요.';return;}const version=generation;try{const data=await window.recordingMapPhotoMetadata.read(file);if(version!==generation||!rows.includes(row))return;const imported=[];if(data.position&&!validPosition(row)){row.lat=data.position.lat.toFixed(8);row.lng=data.position.lng.toFixed(8);imported.push('GPS');}if(data.recordedAt&&(!row.date||row.dateFallback)){row.date=data.recordedAt;row.dateFallback=false;imported.push('촬영 일시');}for(const kind of ['camera','lens']){const value=data.equipment?.find(x=>x.kind===kind)?.name;if(value&&!row[kind]){row[kind]=value;imported.push(kind==='camera'?'카메라':'렌즈');}}row.message=imported.length?imported.join(', ')+' 정보를 가져왔습니다.':'가져올 정보가 없습니다. 원본에 촬영 정보가 보존되어 있는지 확인해 주세요.';render();lookup(row);}catch{status.textContent='원본 촬영 정보를 읽지 못했습니다.';}original.value='';};const done=element('button','위치 수정 완료');done.type='button';done.hidden=active!==row;done.onclick=()=>{form.querySelector('[data-rm-pick-done]')?.click();active=null;render();};tools.append(locate,done,retry,importButton,original,apply,remove);card.append(tools,element('p',row.state==='saved'?'등록 완료':row.dateFallback?'촬영 일시가 없어 등록 일시를 사용합니다. '+(row.message||''):(row.lookup==='pending'?'주소 확인 중입니다.':row.message) || ((!row.lat || !row.lng)?'GPS 없음: 위치를 지정해 주세요.':!row.date?'촬영 일시 없음: 직접 입력할 수 있습니다.':'촬영 정보 확인 완료')));list.append(card);
            });
            const signature=JSON.stringify(rows.map(row=>[row.token,row.lat,row.lng,row.state==='saved']));if(enabled&&signature!==pointSignature){pointSignature=signature;form.dispatchEvent(new CustomEvent('recording-map-batch-points',{detail:rows.filter(row=>row.state!=='saved'&&row.lat!==''&&row.lng!=='').map(row=>({token:row.token,title:row.file.name,lat:Number(row.lat),lng:Number(row.lng)})).filter(row=>Number.isFinite(row.lat)&&Number.isFinite(row.lng)&&Math.abs(row.lat)<=90&&Math.abs(row.lng)<=180)}));}if(scrollHost)scrollHost.scrollTop=top;if(focusLabel){const target=[...list.querySelectorAll('[aria-label]')].find(node=>node.getAttribute('aria-label')===focusLabel&&!node.closest('[hidden]'));target?.focus({preventScroll:true});if(target&&typeof selection==='number'&&['text','search'].includes(target.type))target.setSelectionRange(selection,selection);}
        };
        form.addEventListener('recording-map-batch-select',event=>{selectedToken=event.detail;render();const card=[...list.children].find(item=>item.dataset.token===event.detail);card?.querySelector('[data-batch-locate]')?.click();});
        chooser.onchange=async()=>{
            if(running || reading)return;const files=[...chooser.files];chooser.value='';
            if(rows.length+files.length>20){status.textContent='한 번에 최대 20장까지 추가할 수 있습니다.';return;}
            const version=generation;reading=true;chooser.disabled=true;
            try{for(let index=0;index<files.length;index++){
                if(generation!==version)break;const file=files[index];if(file.size>100*1024*1024){status.textContent='사진은 한 장당 100MB 이하로 선택해 주세요.';continue;}
                status.textContent='촬영 정보 확인 '+(index+1)+' / '+files.length;
                const data=await window.recordingMapPhotoMetadata.read(file).catch(()=>({}));if(generation!==version)break;
                let processed;try{processed=await window.recordingMapExtras.optimize(file);}catch(error){status.textContent=file.name+': '+error.message;continue;}if(generation!==version)break;
                const bytes=crypto.getRandomValues(new Uint8Array(16)),token=[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');
                rows.push({file:processed,url:URL.createObjectURL(processed),token,selected:true,state:'ready',title:'',date:data.recordedAt || window.recordingMapPhotoMetadata.now(),dateFallback:!data.recordedAt,lat:data.position?.lat.toFixed(8) ?? '',lng:data.position?.lng.toFixed(8) ?? '',address:'',camera:data.equipment?.find(x=>x.kind==='camera')?.name || '',lens:data.equipment?.find(x=>x.kind==='lens')?.name || '',lookup:''});render();lookup(rows[rows.length-1]);
                await new Promise(resolve=>requestAnimationFrame(resolve));
            }if(generation===version)status.textContent=rows.length+'장 준비됨. 사진별 위치와 정보를 확인한 뒤 등록해 주세요.';}
            finally{reading=false;chooser.disabled=false;}
        };
        const syncPosition=()=>{if(!active||running)return;const lat=field('latitude').value,lng=field('longitude').value;if(active.lat!==lat||active.lng!==lng){active.lat=lat;active.lng=lng;active.address='';active.lookup='';}else if(field('address').value)active.address=field('address').value;render();};
        for(const name of ['latitude','longitude','address'])field(name).addEventListener('change',syncPosition);
        form.querySelector('[data-rm-pick-done]')?.addEventListener('click',()=>{syncPosition();if(active)lookup(active);});
        form.addEventListener('recording-map-address-selected',syncPosition);
        form.addEventListener('recording-map-address-resolved',event=>{if(active&&!running&&Number(active.lat)===event.detail.lat&&Number(active.lng)===event.detail.lng){active.address=event.detail.address;render();}});
        form.addEventListener('recording-map-location',()=>setTimeout(syncPosition,0));
        stop.onclick=()=>{stopping=true;status.textContent='현재 사진 저장 후 중단합니다.';};
        form.addEventListener('submit',async event=>{
            if(!enabled)return;event.preventDefault();event.stopImmediatePropagation();if(running||reading)return;
            const pending=rows.filter(row=>row.selected && row.state!=='saved');if(!pending.length){status.textContent='등록할 사진을 선택해 주세요.';return;}
            if(field('visibility').value==='group'&&!form.querySelector('[name="group_ids[]"]:checked')){status.textContent='공개 그룹을 선택해 주세요.';return;}
            for(const row of pending){if(row.lookup==='pending'){status.textContent='주소 확인이 끝난 뒤 등록해 주세요.';return;}if(row.lat===''||row.lng===''||!Number.isFinite(Number(row.lat))||!Number.isFinite(Number(row.lng))||Math.abs(Number(row.lat))>90||Math.abs(Number(row.lng))>180){status.textContent=row.file.name+': 위치를 확인해 주세요.';return;}if(!row.address.trim()){status.textContent=row.file.name+': 주소를 입력해 주세요.';return;}}
            const common=new FormData(form),celebrations=[];running=true;stopping=false;actions.lock(true);chooser.disabled=true;single.disabled=batch.disabled=true;stop.hidden=false;
            try{for(let index=0;index<pending.length;index++){
                if(stopping)break;const row=pending[index];row.state='saving';row.message='사진 최적화 및 저장 중';render();status.textContent=(index+1)+' / '+pending.length+' 처리 중';
                try{
                    const optimized=row.file,body=new FormData();
                    for(const [key,value] of common)if(!['photos[]','photo_keep[]','photo_order[]','equipment_ids[]','record_id','revision','photo_equipment[camera]','photo_equipment[lens]'].includes(key))body.append(key,value);
                    for(const [key,value] of Object.entries({record_id:'',revision:'',record_preset:'photo',title:row.title,recorded_at:row.date,latitude:row.lat,longitude:row.lng,address:row.address,media_url:'',photo_batch_token:row.token,photo_form:'Y'}))body.set(key,value);
                    for(const kind of ['camera','lens'])if(row[kind].trim())body.set('photo_equipment['+kind+']',row[kind].trim());
                    if(row.overrides){for(const key of ['visibility','pin_style','pin_color','pin_size','pin_front'])body.set(key,row.overrides[key]);body.delete('group_ids[]');row.overrides.groups.forEach(value=>body.append('group_ids[]',value));}
                    body.append('photos[]',optimized,optimized.name);
                    const response=await fetch(form.action,{method:'POST',body,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json','X-Requested-With':'XMLHttpRequest'}});
                    const result=await response.json();if(!response.ok||Number(result.error)!==0||!result.record_id)throw Error(result.message || '저장 응답을 확인하지 못했습니다.');
                    row.state='saved';row.selected=false;row.id=result.record_id;row.message='등록 완료';
                    if(result.created===true)celebrations.push({record_id:result.record_id,lat:Number(row.lat),lng:Number(row.lng)});
                }catch(error){row.state='failed';row.message=error.message || '등록 실패. 같은 로그인 상태에서 재시도해 주세요.';}
                render();await new Promise(resolve=>requestAnimationFrame(resolve));
            }}finally{running=false;actions.lock(false);chooser.disabled=false;single.disabled=batch.disabled=false;stop.hidden=true;status.textContent='완료 '+rows.filter(x=>x.state==='saved').length+'장 / 실패 '+rows.filter(x=>x.state==='failed').length+'장. 미완료 사진만 선택해 재시도할 수 있습니다.';if(rows.length&&rows.every(row=>row.state==='saved'))actions.complete(rows.length);await actions.refresh();if(celebrations.length)actions.saved?.(celebrations);}
        },true);
        const reset=()=>{if(running)return;generation++;rows.forEach(row=>URL.revokeObjectURL(row.url));rows=[];active=null;selectedToken='';pointSignature='';addressQueue=Promise.resolve();list.replaceChildren();status.textContent='';setMode(false);updateMode();};
        field('record_preset').addEventListener('change',updateMode);form.addEventListener('recording-map-profile-updated',updateMode);form.addEventListener('recording-map-editor-closed',reset);
        window.addEventListener('beforeunload',event=>{if(running){event.preventDefault();event.returnValue='';}});
        updateMode();setMode(false);
    };
})();




