(() => {
    let viewer = null, photoOpener = null, viewerCleanup = null;
    const sdkLoads = {};
    const addressSDK = async box => {
        const provider=box.dataset.provider,key=box.dataset.key;
        if(!['naver','google','kakao'].includes(provider))throw new Error('지도 제공자를 확인해 주세요.');
        if(box.dataset.addressEnabled!=='Y')throw new Error('지도 설정에서 '+(provider==='naver'?'네이버':'Google')+' 주소 API의 활성화와 무료 한도를 확인한 뒤 주소 검색을 켜 주세요.');
        if(!key)throw new Error('선택한 지도 제공자의 API 키를 등록해 주세요.');
        const loading=window.recordingMapProviders?.ready(provider);if(loading)await loading;
        const available=()=>provider==='naver'?window.naver?.maps?.Service:provider==='google'?window.google?.maps?.importLibrary:window.kakao?.maps?.services?.Geocoder;
        if(!available())await (sdkLoads[provider] ||= new Promise((resolve,reject)=>{
            const node=document.createElement('script'),callback='recordingMapAddressReady_'+provider;
            const timer=setTimeout(()=>{reject(new Error('주소 검색 연결 시간이 초과되었습니다.'));},20000);
            const done=()=>{clearTimeout(timer);delete window[callback];resolve();};window[callback]=done;
            if(provider==='naver')node.src='https://oapi.map.naver.com/openapi/v3/maps.js?'+new URLSearchParams({ncpKeyId:key,submodules:'geocoder',callback});
            else if(provider==='google')node.src='https://maps.googleapis.com/maps/api/js?'+new URLSearchParams({key,callback,v:'quarterly',loading:'async'});
            else {node.src='https://dapi.kakao.com/v2/maps/sdk.js?'+new URLSearchParams({appkey:key,libraries:'services',autoload:'false'});node.onload=()=>window.kakao.maps.load(done);}
            node.onerror=()=>{clearTimeout(timer);delete window[callback];reject(new Error('주소 검색 API를 불러오지 못했습니다.'));};document.head.append(node);
        }).catch(error=>{delete sdkLoads[provider];throw error;}));
        if(provider==='google')await window.google.maps.importLibrary('geocoding');
        if(!available())throw new Error('주소 검색 API 활성화와 키의 도메인 설정을 확인해 주세요.');
        return provider==='naver'?window.naver.maps:provider==='google'?window.google.maps:window.kakao.maps;
    };
    const reserveAddress = async (box,service) => {
        const body=new FormData();
        box.closest('form').querySelectorAll('input[type=hidden]').forEach(input=>{if(/csrf/i.test(input.name))body.append(input.name,input.value);});
        body.set('map_srl',box.dataset.addressMap);body.set('address_provider',box.dataset.provider);body.set('address_service',service);
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
        try{const response=await fetch(box.dataset.addressReserve,{method:'POST',body,credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json','X-Requested-With':'XMLHttpRequest'}});if(!response.ok)throw new Error('주소 API 사용량을 확인하지 못했습니다.');const data=await response.json();if(!data.allowed)throw new Error(data.message||'주소 API 요청이 차단되었습니다.');}finally{clearTimeout(timer);}
    };
    const addressRequest = async (box,query) => {
        const sdk=await addressSDK(box),provider=box.dataset.provider,reverse=typeof query!=='string';
        await reserveAddress(box,reverse?'rev':'geo');
        return new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(new Error('주소 조회 시간이 초과되었습니다.')),15000);
            const finish=rows=>{clearTimeout(timer);resolve(rows.filter(row=>row.address&&Number.isFinite(Number(row.x))&&Number.isFinite(Number(row.y))));};
            const fail=()=>{clearTimeout(timer);reject(new Error('주소 조회에 실패했습니다. 선택한 제공자의 API 활성화·인증·한도를 확인해 주세요.'));};
            if(provider==='google')new sdk.Geocoder().geocode(reverse?{location:query}:{address:query},(rows,status)=>{
                if(status==='ZERO_RESULTS'){finish([]);return;}if(status!=='OK'){fail();return;}
                finish((rows||[]).map(row=>({address:row.formatted_address,x:row.geometry.location.lng(),y:row.geometry.location.lat()})));
            });
            else if(provider==='naver'){
                const callback=(status,response)=>{
                    if(status!==sdk.Service.Status.OK){fail();return;}
                    if(reverse){const address=response.v2?.address,legacy=response.result?.items||[];finish([{address:address?.roadAddress||address?.jibunAddress||legacy[0]?.address||'',x:query.lng,y:query.lat}]);}
                    else finish((response.v2?.addresses||response.result?.items||[]).map(row=>({address:row.roadAddress||row.jibunAddress||row.address,x:row.x??row.point?.x,y:row.y??row.point?.y})));
                };
                if(reverse)sdk.Service.reverseGeocode({coords:new sdk.LatLng(query.lat,query.lng),orders:'roadaddr,addr,legalcode'},callback);
                else sdk.Service.geocode({query},callback);
            }else{
                const geocoder=new sdk.services.Geocoder();
                if(reverse)geocoder.coord2Address(query.lng,query.lat,(rows,status)=>{
                    if(status!==sdk.services.Status.OK&&status!==sdk.services.Status.ZERO_RESULT){fail();return;}
                    const address=rows[0]?.road_address?.address_name||rows[0]?.address?.address_name;
                    if(address){finish([{address,x:query.lng,y:query.lat}]);return;}
                    reserveAddress(box,'rev').then(()=>geocoder.coord2RegionCode(query.lng,query.lat,(regions,state)=>{if(state!==sdk.services.Status.OK){finish([]);return;}finish([{address:(regions.find(row=>row.region_type==='B')||regions[0])?.address_name,x:query.lng,y:query.lat}]);})).catch(error=>{clearTimeout(timer);reject(error);});
                });
                else geocoder.addressSearch(query,(rows,status)=>{if(status!==sdk.services.Status.OK&&status!==sdk.services.Status.ZERO_RESULT){fail();return;}finish(rows.map(row=>({address:row.road_address?.address_name||row.address_name,x:row.x,y:row.y})));});
            }
        });
    };
    const closePhoto = () => {
        if(!viewer)return;
        viewerCleanup?.();viewerCleanup=null;viewer.remove();viewer=null;
        if(photoOpener?.isConnected)photoOpener.focus({preventScroll:true});
        window.dispatchEvent(new Event('recording-map-photo-closed'));
    };
    const openPhoto = (photos,index,title,opener) => {
        closePhoto();photoOpener=opener;
        const controller=new AbortController(),options={signal:controller.signal};
        const backdrop=document.createElement('div');backdrop.className='rm-photo-viewer';backdrop.setAttribute('role','dialog');backdrop.setAttribute('aria-modal','true');backdrop.setAttribute('aria-label',title+' 사진 확대');
        const panel=document.createElement('div');panel.className='rm-photo-viewer-panel';
        const mapRoot=opener?.closest('.recording-map')||document.querySelector('.recording-map[data-provider]');
        if(mapRoot){backdrop.dataset.rmMapPhoto='Y';const alpha=getComputedStyle(mapRoot).getPropertyValue('--rm-compact-opacity').trim();if(alpha)panel.style.setProperty('--rm-compact-opacity',alpha);}
        const head=document.createElement('div');head.className='rm-photo-viewer-head';
        const text=document.createElement('span');text.textContent=title;
        const close=document.createElement('button');close.type='button';close.textContent='×';close.classList.add('rm-close-icon');close.setAttribute('aria-label','확대 사진 닫기');close.addEventListener('click',closePhoto);
        const stage=document.createElement('div');stage.className='rm-photo-stage';
        const image=document.createElement('img');image.draggable=false;
        const status=document.createElement('p');status.className='rm-photo-status';status.setAttribute('role','status');stage.append(image,status);
        const nav=document.createElement('div');nav.className='rm-photo-navigation';nav.hidden=photos.length<2;
        const previous=document.createElement('button');previous.type='button';previous.textContent='‹';previous.setAttribute('aria-label','이전 사진');
        const next=document.createElement('button');next.type='button';next.textContent='›';next.setAttribute('aria-label','다음 사진');
        const counter=document.createElement('span');counter.setAttribute('aria-live','polite');nav.append(previous,counter,next);
        head.append(text,close);panel.append(head,stage,nav);backdrop.append(panel);document.body.append(backdrop);viewer=backdrop;
        const fit=()=>{
            if(!image.naturalWidth || stage.dataset.loaded!=='Y')return;
            const viewport=window.visualViewport,availableWidth=Math.max(1,Math.min(1100,(viewport?.width || innerWidth)-64));
            const controls=head.getBoundingClientRect().height+(nav.hidden?0:nav.getBoundingClientRect().height+12);
            const availableHeight=Math.max(1,(viewport?.height || innerHeight)-64-controls-12);
            const ratio=Math.min(1,availableWidth/image.naturalWidth,availableHeight/image.naturalHeight);
            const width=Math.max(1,Math.floor(image.naturalWidth*ratio)),height=Math.max(1,Math.floor(image.naturalHeight*ratio));
            panel.style.width=Math.min(availableWidth,Math.max(Math.min(240,availableWidth),width))+32+'px';
            image.style.width=width+'px';image.style.height=height+'px';stage.style.height=height+'px';
        };
        const show=number=>{
            index=Math.max(0,Math.min(photos.length-1,number));
            previous.disabled=index===0;next.disabled=index===photos.length-1;counter.textContent=(index+1)+' / '+photos.length;
            stage.dataset.loaded='N';stage.setAttribute('aria-busy','true');image.style.visibility='hidden';status.hidden=false;status.textContent='사진을 불러오는 중입니다.';
            if(!panel.style.width){panel.style.width='320px';stage.style.height='180px';}
            image.alt=photos[index].name || title;image.src=photos[index].src;
        };
        image.addEventListener('load',()=>{stage.dataset.loaded='Y';stage.setAttribute('aria-busy','false');status.hidden=true;fit();image.style.visibility='visible';});
        image.addEventListener('error',()=>{stage.setAttribute('aria-busy','false');status.hidden=false;status.textContent='사진을 불러오지 못했습니다.';});
        previous.addEventListener('click',()=>show(index-1));next.addEventListener('click',()=>show(index+1));
        backdrop.addEventListener('click',event=>{if(event.target===backdrop)closePhoto();});
        backdrop.addEventListener('keydown',event=>{
            if(event.key==='Escape'){event.stopPropagation();closePhoto();}
            else if(event.key==='ArrowLeft' || event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();show(index+(event.key==='ArrowLeft'?-1:1));}
            else if(event.key==='Tab'){
                const buttons=[close,previous,next].filter(button=>!button.disabled && !button.closest('[hidden]'));
                const current=buttons.indexOf(document.activeElement);event.preventDefault();buttons[(current+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
            }
        });
        const pointers=new Set();let start=null;
        stage.addEventListener('pointerdown',event=>{if(event.pointerType!=='touch')return;pointers.add(event.pointerId);start=pointers.size===1?{x:event.clientX,y:event.clientY}:null;});
        stage.addEventListener('pointerup',event=>{
            const single=pointers.size===1;pointers.delete(event.pointerId);
            if(single && start && (window.visualViewport?.scale || 1)===1){const dx=event.clientX-start.x,dy=event.clientY-start.y;if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*1.3)show(index+(dx<0?1:-1));}start=null;
        });
        stage.addEventListener('pointercancel',event=>{pointers.delete(event.pointerId);start=null;});
        window.addEventListener('resize',fit,options);window.visualViewport?.addEventListener('resize',fit,options);
        const releaseScroll=window.recordingMapOverlay.acquire(backdrop);
        viewerCleanup=()=>{controller.abort();releaseScroll();};show(index);close.focus({preventScroll:true});
    };
    const gallery = (photos,title) => {
        const list=document.createElement('div');list.className='rm-record-photos';const items=(photos || []).slice(0,5);
        items.forEach((photo,index)=>{const button=document.createElement('button');button.type='button';button.className='rm-photo-thumb';button.setAttribute('aria-label',`${title} 사진 ${index+1} 확대`);const image=document.createElement('img');image.src=photo.thumb;image.alt=photo.name || '사진';image.loading='lazy';button.append(image);button.addEventListener('click',()=>openPhoto(items,index,title,button));list.append(button);});
        return list;
    };
    const states=new WeakMap();
    const sortable = (box,list,item) => {
        item.addEventListener('pointerdown',event=>{
            if(event.button!==0 || event.target.closest('button') || list.children.length<2)return;
            const rectOf=()=>{const saved=item.style.transform;item.style.transform='';const rect=item.getBoundingClientRect();item.style.transform=saved;return rect;};
            const start=rectOf(),grabX=event.clientX-start.left,grabY=event.clientY-start.top,startX=event.clientX,startY=event.clientY;let dragging=false;
            const move=e=>{
                if(!dragging){if(Math.hypot(e.clientX-startX,e.clientY-startY)<5)return;dragging=true;item.classList.add('rm-photo-dragging');}
                e.preventDefault();item.style.transform='';
                const items=Array.from(list.children),over=items.find(el=>{if(el===item)return false;const r=el.getBoundingClientRect();return e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;});
                if(over)list.insertBefore(item,items.indexOf(over)>items.indexOf(item)?over.nextSibling:over);
                const rect=item.getBoundingClientRect();item.style.transform=`translate(${e.clientX-grabX-rect.left}px,${e.clientY-grabY-rect.top}px)`;
            };
            const end=()=>{
                list.removeEventListener('pointermove',move);list.removeEventListener('pointerup',end);list.removeEventListener('pointercancel',end);
                try{list.releasePointerCapture(event.pointerId);}catch(error){}
                if(!dragging)return;
                const state=states.get(box);state.order=Array.from(list.children).map(el=>el._photoRow);renderPhotos(box);
            };
            list.setPointerCapture(event.pointerId);list.addEventListener('pointermove',move);list.addEventListener('pointerup',end);list.addEventListener('pointercancel',end);
        });
    };
    const renderPhotos = box => {
        const state=states.get(box),list=box.querySelector('[data-rm-photo-list]');list.replaceChildren();
        const rows=(state.order || []).filter(row=>state.old.includes(row) || state.files.includes(row));
        for(const row of [...state.old,...state.files])if(!rows.includes(row))rows.push(row);
        state.order=rows;
        rows.forEach(row=>{
            const kind=state.old.includes(row)?'old':'new';
            const item=document.createElement('div');item.className='rm-photo-edit-item';item._photoRow=row;const image=document.createElement('img');image.alt=row.name;image.draggable=false;image.src=kind==='old'?row.thumb:URL.createObjectURL(row);if(kind==='new')image.addEventListener('load',()=>URL.revokeObjectURL(image.src),{once:true});item.append(image);
            if(kind==='old'){const keep=document.createElement('input');keep.type='hidden';keep.name='photo_keep[]';keep.value=row.id;item.append(keep);}
            const order=document.createElement('input');order.type='hidden';order.name='photo_order[]';order.value=kind==='old'?'o:'+row.id:'n:'+state.files.indexOf(row);item.append(order);
            const remove=document.createElement('button');remove.type='button';remove.textContent='제거';remove.setAttribute('aria-label',`${row.name || '사진'} 제거`);remove.addEventListener('click',()=>{if(kind==='old')state.old.splice(state.old.indexOf(row),1);else{state.files.splice(state.files.indexOf(row),1);const transfer=new DataTransfer();state.files.forEach(file=>transfer.items.add(file));box.querySelector('[data-rm-photo-input]').files=transfer.files;}renderPhotos(box);});item.append(remove);list.append(item);
            sortable(box,list,item);
        });
        box.closest('form').dispatchEvent(new CustomEvent('recording-map-photos-updated'));
    };
    const originals = new WeakMap();
    const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
    const readBytes = async file => {
        for(let round=0;round<4;round++){
            try{const buffer=await file.arrayBuffer();if(buffer.byteLength)return buffer;}catch(error){}
            try{const buffer=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsArrayBuffer(file);});if(buffer && buffer.byteLength)return buffer;}catch(error){}
            await pause(500*(round+1));
        }
        return null;
    };
    const sniffType = buffer => {
        const head=new Uint8Array(buffer,0,Math.min(16,buffer.byteLength)),text=Array.from(head,code=>String.fromCharCode(code)).join('');
        if(head[0]===0xFF && head[1]===0xD8)return 'image/jpeg';
        if(head[0]===0x89 && text.slice(1,4)==='PNG')return 'image/png';
        if(text.slice(0,4)==='RIFF' && text.slice(8,12)==='WEBP')return 'image/webp';
        if(text.slice(0,3)==='GIF')return 'image/gif';
        if(/^ftyp(heic|heix|hevc|hevx|mif1|msf1)/.test(text.slice(4,12)))return 'image/heic';
        if(/^ftypavi[fs]/.test(text.slice(4,12)))return 'image/avif';
        return '';
    };
    const optimize = async file => {
        if(file.size>100*1024*1024)throw new Error('원본 사진은 한 장당 100MB 이하로 선택해 주세요.');
        const bytes = await readBytes(file);
        if(!bytes)throw new Error('사진 파일을 읽지 못했습니다. 구글 포토 등 클라우드 사진은 내려받는 데 시간이 걸릴 수 있으니 잠시 후 다시 선택하거나, 기기에 저장한 뒤 선택해 주세요.');
        const kind = sniffType(bytes) || (/^image\//.test(file.type) ? file.type : '');
        if(!kind)throw new Error('사진 파일이 아닙니다. 이미지를 선택해 주세요.');
        if(window.recordingMapPhotoMetadata)await window.recordingMapPhotoMetadata.read(file).catch(()=>({}));
        const source = new Blob([bytes],{type:kind});
        let image = null, url = '', reason = '';
        const attempts = window.createImageBitmap ? [()=>createImageBitmap(source,{imageOrientation:'from-image'}),()=>createImageBitmap(source),()=>createImageBitmap(source,{resizeWidth:1600,resizeQuality:'low'})] : [];
        for(let round=0;round<2 && !image && attempts.length;round++){
            for(const attempt of attempts){try{image=await attempt();break;}catch(error){reason=(error && error.name) || 'error';}}
            if(!image)await new Promise(resolve=>setTimeout(resolve,300));
        }
        if(!image){
            url = URL.createObjectURL(source);const element = new Image();
            try {
                await new Promise((resolve,reject)=>{element.onload=resolve;element.onerror=()=>reject(new Error('사진을 읽지 못했습니다. 잠시 후 다시 선택해 주세요. ('+kind+', '+(file.size/1048576).toFixed(1)+'MB'+(reason ? ', '+reason : '')+')'));element.src=url;});
                image = element;
            } catch (error) {URL.revokeObjectURL(url);throw error;}
        }
        try {
            const width=image.naturalWidth || image.width,height=image.naturalHeight || image.height;
            if(!width || !height)throw new Error('사진 크기를 확인하지 못했습니다.');
            const ratio=Math.min(1,2000/Math.max(width,height));
            const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(width*ratio));canvas.height=Math.max(1,Math.floor(height*ratio));
            try {
                const context=canvas.getContext('2d');
                if(!context)throw new Error('사진 크기를 조절하지 못했습니다.');
                let blob, target='image/webp';
                for(let attempt=0;attempt<10;attempt++){
                    context.drawImage(image,0,0,canvas.width,canvas.height);
                    blob=await new Promise(resolve=>canvas.toBlob(resolve,target,target==='image/webp' ? .75 : .9));
                    if(target==='image/webp' && (!blob || blob.type!=='image/webp')){
                        target=(kind==='image/png' || kind==='image/gif')?'image/png':'image/jpeg';
                        blob=await new Promise(resolve=>canvas.toBlob(resolve,target,.9));
                    }
                    if(!blob || blob.size<=2*1024*1024)break;
                    canvas.width=Math.max(1,Math.floor(canvas.width*.8));canvas.height=Math.max(1,Math.floor(canvas.height*.8));
                }
                if(!blob || blob.size>2*1024*1024)throw new Error('사진 용량을 줄이지 못했습니다. 더 작은 사진으로 다시 선택해 주세요.');
                const extension={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[blob.type];
                if(!extension)throw new Error('사진 변환 형식을 확인하지 못했습니다.');
                const name=((file.name||'').replace(/\.[^.]+$/,'').replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g,'_').replace(/^[.\s_]+|[.\s_]+$/g,'').slice(0,80)||'사진')+'.'+extension;
                const output=new File([blob],name,{type:blob.type,lastModified:file.lastModified>0?file.lastModified:Date.now()});
                originals.set(output,file);return output;
            } finally {canvas.width=canvas.height=1;}
        } finally {if(image.close)image.close();else{image.onload=image.onerror=null;image.src='';}if(url)URL.revokeObjectURL(url);}
    };
    const reset = (form,photos=[]) => {
        const address=form.elements.namedItem('address');if(address)address.dispatchEvent(new Event('input',{bubbles:true}));
        const box=form.querySelector('[data-rm-photos]');if(!box)return;
        const previous=states.get(box);states.set(box,{old:photos.slice(0,5),files:[],generation:(previous?.generation || 0)+1,busy:false});box.querySelector('[data-rm-photo-input]').value='';box.querySelector('[data-rm-photo-input]').disabled=false;box.querySelector('[data-rm-photo-status]').textContent='';renderPhotos(box);
    };
    const mountPhotos = box => {
        const form=box.closest('form');reset(form,JSON.parse(box.dataset.existing || '[]'));
        const input=box.querySelector('[data-rm-photo-input]'),status=box.querySelector('[data-rm-photo-status]');
        input.addEventListener('change',async()=>{
            const state=states.get(box),chosen=Array.from(input.files);const generation=++state.generation;
            const restore=()=>{const transfer=new DataTransfer();state.files.forEach(file=>transfer.items.add(file));input.files=transfer.files;};
            if(!chosen.length){restore();return;}
            if(state.old.length+state.files.length+chosen.length>5){state.busy=false;restore();status.textContent='기존 사진을 포함하여 최대 5장까지 선택할 수 있습니다.';return;}
            state.busy=true;input.disabled=true;status.textContent='사진을 최적화하는 중입니다.';
            try{const files=state.files.slice();for(let index=0;index<chosen.length;index++){if(states.get(box)!==state || state.generation!==generation)return;status.textContent='사진을 최적화하는 중입니다. '+(index+1)+' / '+chosen.length;files.push(await optimize(chosen[index]));await new Promise(resolve=>requestAnimationFrame(resolve));}if(states.get(box)!==state || state.generation!==generation)return;state.files=files;restore();status.textContent='';renderPhotos(box);}
            catch(error){if(states.get(box)===state && state.generation===generation){restore();status.textContent=error.message || '사진을 처리하지 못했습니다.';renderPhotos(box);}}
            finally{if(states.get(box)===state && state.generation===generation){state.busy=false;input.disabled=false;}}
        });
        form.addEventListener('submit',event=>{if(states.get(box).busy){event.preventDefault();event.stopImmediatePropagation();status.textContent='사진 최적화가 끝난 뒤 저장해 주세요.';}},true);
    };
    const mountAddress = box => {
        const form=box.closest('form'),input=form.elements.namedItem('address'),button=box.querySelector('[data-rm-address-search]'),results=box.querySelector('[data-rm-address-results]'),status=box.querySelector('[data-rm-address-status]');
        const latitude=form.elements.namedItem('latitude'),longitude=form.elements.namedItem('longitude');let sequence=0,timer=0,timeout=0;
        if(form.closest('[data-rm-editor]')){
            const popup=document.createElement('dialog');popup.className='rm-editor-option-dialog rm-address-dialog';popup.setAttribute('aria-label','주소 검색');
            const head=document.createElement('div');head.className='rm-editor-option-head';const title=document.createElement('h2');title.textContent='주소 검색';const close=document.createElement('button');close.type='button';close.textContent='×';close.classList.add('rm-close-icon');close.setAttribute('aria-label','주소 검색 닫기');close.onclick=()=>popup.close();head.append(title,close);popup.append(head);form.append(popup);
            let anchor=null,opener=null,wasHidden=false,disabled=[];
            form.addEventListener('recording-map-open-address',()=>{if(popup.open)return;opener=document.activeElement;anchor=document.createComment('address');box.before(anchor);wasHidden=box.hidden;disabled=[...box.querySelectorAll('input,button')].map(e=>[e,e.disabled]);box.hidden=false;for(const [e]of disabled)e.disabled=false;popup.append(box);results.replaceChildren();status.textContent='';popup.showModal();input.focus();});
            popup.addEventListener('close',()=>{if(anchor){anchor.replaceWith(box);anchor=null;box.hidden=wasHidden;for(const [e,value]of disabled)e.disabled=value;}opener?.focus({preventScroll:true});});
            popup.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target===input){event.preventDefault();button.click();}});
            form.addEventListener('recording-map-address-selected',()=>{if(popup.open)popup.close();});
            form.addEventListener('recording-map-editor-closed',()=>{if(popup.open)popup.close();});
        }
        const cancel=()=>{sequence++;clearTimeout(timer);clearTimeout(timeout);box.dataset.lookupPending='N';};
        input.addEventListener('input',()=>{cancel();results.replaceChildren();status.textContent='';});
        box.querySelector('[data-rm-address-clear]')?.addEventListener('click',()=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.focus({preventScroll:true});});
        form.addEventListener('recording-map-editor-closed',cancel);
        const reverse=async()=>{
            if(!latitude.value || !longitude.value || !latitude.checkValidity() || !longitude.checkValidity())return;
            cancel();const current=sequence,lat=Number(latitude.value),lng=Number(longitude.value);
            input.value='';results.replaceChildren();box.dataset.lookupPending='Y';status.textContent='선택 위치의 주소를 확인하고 있습니다.';
            const finish=(address,message)=>{if(current!==sequence || box.dataset.lookupPending!=='Y')return;clearTimeout(timeout);box.dataset.lookupPending='N';input.value=address;status.textContent=message;form.dispatchEvent(new CustomEvent('recording-map-address-resolved',{detail:{lat,lng,address}}));};
            timeout=setTimeout(()=>finish('','주소 조회 시간이 초과되었습니다. 주소를 직접 입력하거나 위치를 다시 선택해 주세요.'),15000);
            try{
                const rows=await addressRequest(box,{lat,lng});if(current!==sequence)return;
                const address=rows[0]?.address||'';
                finish(address,address?'핀 위치의 주소를 입력했습니다.':'주소를 찾지 못했습니다. 주소를 직접 입력해 주세요.');
            }catch(error){finish('',error.message || '주소를 확인하지 못했습니다.');}
        };
        form.addEventListener('recording-map-location',reverse);
        for(const field of [latitude,longitude])for(const name of ['input','change'])field.addEventListener(name,()=>{if(box.dataset.selecting==='Y')return;cancel();if(latitude.value && longitude.value && latitude.checkValidity() && longitude.checkValidity()){input.value='';box.dataset.lookupPending='Y';status.textContent='선택 위치의 주소를 확인하고 있습니다.';timer=setTimeout(reverse,500);}});
        form.addEventListener('submit',event=>{if(box.dataset.lookupPending==='Y'){event.preventDefault();event.stopImmediatePropagation();status.textContent='주소 확인이 끝난 뒤 저장해 주세요.';}},true);
        button.addEventListener('click',async()=>{
            const query=input.value.trim();if(!query){status.textContent='검색할 주소를 입력해 주세요.';input.focus();return;}cancel();const current=sequence;button.disabled=true;results.replaceChildren();status.textContent='주소를 찾는 중입니다.';
            try{
                const rows=await addressRequest(box,query);
                button.disabled=false;if(current!==sequence)return;status.textContent='';
                if(!rows.length){status.textContent='주소를 찾지 못했습니다. 도로명 또는 지번 주소를 확인해 주세요.';return;}
                for(const row of rows.slice(0,5)){
                    const option=document.createElement('button');option.type='button';option.textContent=row.address;
                    option.addEventListener('click',()=>{
                        cancel();input.value=option.textContent;box.dataset.selecting='Y';
                        latitude.value=Number(row.y).toFixed(8);longitude.value=Number(row.x).toFixed(8);
                        latitude.dispatchEvent(new Event('change',{bubbles:true}));longitude.dispatchEvent(new Event('change',{bubbles:true}));box.dataset.selecting='N';
                        form.dispatchEvent(new CustomEvent('recording-map-address-selected'));results.replaceChildren();status.textContent='주소 위치에 핀을 배치했습니다. 드래그하여 조정할 수 있습니다.';
                    });results.append(option);if(rows.length===1)option.click();
                }
            }catch(error){button.disabled=false;if(current===sequence)status.textContent=error.message;}
        });
        const camera=box.querySelector('[data-rm-photo-camera]');
        if(camera)camera.addEventListener('change',()=>{
            const file=camera.files[0];camera.value='';if(!file)return;
            if(input.disabled){status.textContent='사진 처리가 끝난 뒤 다시 촬영해 주세요.';return;}
            const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
        });
    };
    const syncDisplayLabels=form=>{for(const [key,suffix] of [['environment','설명'],['notes','메모']]){const label=form.querySelector('[data-rm-display-label="'+key+'"]'),input=form.elements.namedItem('label_'+key);if(label&&input)label.textContent=(input.value.trim()||suffix)+' ('+suffix+')';}};
    const init = () => {
        document.querySelectorAll('[data-rm-photos]').forEach(mountPhotos);document.querySelectorAll('[data-rm-address]').forEach(mountAddress);
        document.querySelectorAll('[data-rm-profile-form]').forEach(form=>{syncDisplayLabels(form);for(const key of ['environment','notes'])form.elements.namedItem('label_'+key).addEventListener('input',()=>syncDisplayLabels(form));form.elements.namedItem('preset').addEventListener('change',()=>{const profile=JSON.parse(form.dataset.presets)[form.elements.namedItem('preset').value];for(const field of ['heading','date','environment','notes'])form.elements.namedItem('label_'+field).value=profile[field];form.querySelectorAll('[name="display_fields[]"]').forEach(input=>{input.checked=profile.fields?.[input.value]??(input.value==='equipment'?profile.equipment:input.value==='media'?profile.media:true);});form.elements.namedItem('use_equipment').checked=profile.equipment;form.elements.namedItem('use_media').checked=profile.media;form.querySelectorAll('[name="equipment_kinds[]"]').forEach(input=>{input.checked=Object.hasOwn(profile.kinds || {},input.value);});form.elements.namedItem('location_mode').value=profile.location_mode || 'gps';syncDisplayLabels(form);});});
    };
    window.recordingMapExtras={lookupAddress:(form,point)=>{const box=form.querySelector('[data-rm-address]');if(!box)return Promise.reject(new Error('주소 조회 설정을 확인해 주세요.'));return addressRequest(box,point);},optimize,reset,gallery,closePhoto,firstPhoto:form=>{const state=states.get(form.querySelector('[data-rm-photos]'));return state && !state.old.length ? originals.get(state.files[0]) || state.files[0] || null : null;}};window.addEventListener('pagehide',closePhoto);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
