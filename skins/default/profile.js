(() => {
    const boxes=new WeakMap();
    const baseKinds={recorder:'장비',microphone:'보조 장비',other:'기타 장비'};
    const sync=(form,profile,applyPin=false)=>{
        const box=form.querySelector('[data-rm-record-profile]');if(!box)return;
        const configured=JSON.parse(box.dataset.presets)[profile.preset];
        profile={...profile,fields:configured.fields,equipment:configured.equipment,media:configured.media,location_mode:configured.location_mode};
        boxes.set(box,profile);
        const field=name=>form.elements.namedItem(name);
        field('record_preset').value=profile.preset;
        field('record_location_mode').value=profile.location_mode;
        
        for(const key of ['equipment','media'])field('record_use_'+key).checked=Boolean(profile[key]);
        apply(form);
        const picker=form.querySelector('[data-rm-pin-picker]');
        if(picker&&window.recordingMapPins){picker.dataset.moduleStyle ||= picker.dataset.defaultStyle || 'original';picker.dataset.moduleColor ||= picker.dataset.defaultColor || 'coral';picker.dataset.defaultStyle=applyPin?(profile.pin_style || picker.dataset.moduleStyle):picker.dataset.moduleStyle;picker.dataset.defaultColor=applyPin?(profile.pin_color || picker.dataset.moduleColor):picker.dataset.moduleColor;if(applyPin)window.recordingMapPins.sync(form,picker.dataset.defaultStyle,picker.dataset.defaultColor);form.dispatchEvent(new Event('change',{bubbles:true}));}
    };
    const apply=form=>{
        const box=form.querySelector('[data-rm-record-profile]');if(!box)return;
        const field=name=>form.elements.namedItem(name),profile=boxes.get(box);
        const equipment=field('record_use_equipment').checked,media=field('record_use_media').checked;
        const visible=profile.fields || {},title=field('title'),optional=profile.preset==='photo'||visible.title===false;
        if(title){title.required=!optional;title.placeholder=optional?'기록명 (선택)':'기록명 *';}
        form.querySelectorAll('[data-rm-title-required]').forEach(item=>{item.hidden=optional;});
        form.querySelectorAll('[data-rm-required-note]').forEach(item=>{item.textContent=optional?'위치는 필수 입력입니다. 기록명은 비워도 저장할 수 있습니다.':'기록명과 위치는 필수 입력입니다.';});

        for(const key of ['date','environment','notes'])form.querySelectorAll('[data-rm-record-label="'+key+'"]').forEach(label=>{label.textContent=profile[key];});
        form.querySelectorAll('[data-rm-record-equipment]').forEach(item=>{item.hidden=!equipment;});
        form.querySelectorAll('[data-rm-equipment-kind]').forEach(item=>{const label=(profile.kinds || baseKinds)[item.dataset.rmEquipmentKind];item.textContent=label || '';item.parentElement.hidden=!equipment || !label;item.parentElement.querySelectorAll('input').forEach(input=>{input.disabled=!equipment || !label;});});
        form.querySelectorAll('.rm-media-fields').forEach(item=>{item.hidden=!media;const marker=item.querySelector('[name=media_form]');if(marker)marker.disabled=!media;});
        const address=field('address'),mode=field('record_location_mode').value;
        if(address)address.required=true;
        const label=form.querySelector('[data-rm-address-label]');if(label)label.textContent='주소 *';
        const addressBox=form.querySelector('[data-rm-address]');if(addressBox)addressBox.dataset.mode=mode;
        const targets={tags:[field('text_tags')?.closest('label')],title:[title?.closest('label')],address:[form.querySelector('[data-rm-address]')],location:[form.querySelector('.rm-editor-location')||field('latitude')?.closest('.rm-columns')],date:[form.querySelector('[data-rm-datetime]')],environment:[field('environment')?.closest('label')],equipment:[...form.querySelectorAll('[data-rm-record-equipment],[data-rm-equipment-chips]')],media:[...form.querySelectorAll('.rm-media-fields')],original:[...form.querySelectorAll('.rm-original-file-field')],photos:[form.querySelector('[data-rm-photos]')],notes:[field('notes')?.closest('label')]};
        for(const [key,nodes] of Object.entries(targets))for(const node of nodes.filter(Boolean)){
            const hidden=visible[key]===false;node.hidden=hidden;node.dataset.rmDisplayField=key;
            node.querySelectorAll('input,select,textarea,button').forEach(input=>{
                if(hidden&&input.required){input.dataset.rmDisplayRequired='Y';input.required=false;}
                if(!hidden&&input.dataset.rmDisplayRequired){input.required=true;delete input.dataset.rmDisplayRequired;}
                if(hidden&&!input.disabled&&!['latitude','longitude'].includes(input.name)){input.disabled=true;input.dataset.rmDisplayDisabled='Y';}
                if(!hidden&&input.dataset.rmDisplayDisabled){input.disabled=false;delete input.dataset.rmDisplayDisabled;}
            });
        }
        if(title)title.required=visible.title!==false&&profile.preset!=='photo';
        if(address)address.required=true;
        form.querySelectorAll('[data-rm-required-note]').forEach(item=>{item.hidden=false;item.textContent=visible.title===false||profile.preset==='photo'?'주소와 기록 위치는 필수 입력입니다.':'기록명, 주소와 기록 위치는 필수 입력입니다.';});
        form.querySelectorAll('[data-rm-equipment-kind]').forEach(item=>{const allowed=equipment&&Boolean((profile.kinds||baseKinds)[item.dataset.rmEquipmentKind]);item.parentElement.querySelectorAll('input').forEach(input=>input.disabled=!allowed);});
        const locationOptions=box.querySelector('.rm-location-buttons')?.closest('.rm-usage-section');if(locationOptions)locationOptions.hidden=true;
        box.querySelectorAll('.rm-record-profile-checks').forEach(item=>item.hidden=true);
        const compact=Boolean(form.closest('[data-rm-editor]'))&&profile.preset!=='recording';
        let simple=form.querySelector('[data-rm-simple-location]');
        if(!simple&&form.closest('[data-rm-editor]')){
            simple=document.createElement('section');simple.dataset.rmSimpleLocation='Y';simple.className='rm-simple-location';
            const label=document.createElement('strong');label.textContent='위치 *';
            const actions=document.createElement('div');actions.className='rm-simple-location-actions';
            const make=(text,path,handler)=>{const button=document.createElement('button');button.type='button';button.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="'+path+'"/></svg>';button.append(document.createTextNode(text));button.addEventListener('click',handler);return button;};
            const current=make('현재위치','M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0',()=>form.querySelector('.rm-editor-location [data-rm-use-current]').click());
            const pick=make('지도에서 선택','M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',()=>form.querySelector('[data-rm-pick]').click());
            const status=document.createElement('p');status.className='rm-simple-location-status';status.setAttribute('role','status');
            const alert=document.createElement('div');alert.className='rm-simple-location-alert';alert.setAttribute('role','alert');alert.hidden=true;alert.textContent='현재위치 또는 지도에서 선택 버튼으로 위치를 선택해 주세요.';simple.addEventListener('recording-map-location-required',()=>{simple.dataset.error='Y';alert.hidden=false;for(const button of [current,pick])button.setAttribute('aria-invalid','true');simple.scrollIntoView({block:'nearest'});current.focus({preventScroll:true});});const search=make('주소 검색','M21 21l-6-6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',()=>form.dispatchEvent(new Event('recording-map-open-address')));actions.append(current,pick,search);simple.append(label,actions,alert,status);form.querySelector('[data-rm-address]').before(simple);
            const original=form.querySelector('[data-rm-pick]');const refresh=()=>{pick.setAttribute('aria-pressed',original.getAttribute('aria-pressed')||'false');const lat=Number(field('latitude').value),lng=Number(field('longitude').value);if(field('latitude').value&&field('longitude').value&&field('latitude').checkValidity()&&field('longitude').checkValidity()){delete simple.dataset.error;alert.hidden=true;for(const button of [current,pick])button.removeAttribute('aria-invalid');}status.textContent=field('latitude').value&&field('longitude').value&&Number.isFinite(lat)&&Number.isFinite(lng)?'선택한 위치가 지도 핀으로 표시됩니다.':'';};
            new MutationObserver(refresh).observe(original,{attributes:true,attributeFilter:['aria-pressed']});form.addEventListener('recording-map-location',refresh);form.addEventListener('recording-map-photo-position',refresh);form.addEventListener('recording-map-profile-updated',refresh);
        }
        if(simple)simple.hidden=!compact;
        if(form.closest('[data-rm-editor]')){form.querySelector('[data-rm-address]').hidden=compact;form.querySelector('.rm-editor-location').hidden=compact;if(address)address.required=!compact;for(const name of ['latitude','longitude'])field(name).required=!compact;}
        form.dispatchEvent(new CustomEvent('recording-map-profile-updated'));
    };
    const init=()=>document.querySelectorAll('[data-rm-record-profile]').forEach(box=>{
        const form=box.closest('form'),field=name=>form.elements.namedItem(name);
        sync(form,JSON.parse(box.dataset.profile));
        if(!field('record_id')?.value)requestAnimationFrame(()=>{if(!form.closest('[data-rm-editor]'))sync(form,JSON.parse(box.dataset.profile),true);});
        field('record_preset').addEventListener('change',()=>{
            const preset=field('record_preset').value,source=JSON.parse(box.dataset.presets)[preset];
            sync(form,{...source,preset,location_mode:field('record_location_mode').value,kinds:source.kinds || baseKinds},true);
        });
        box.addEventListener('input',()=>apply(form));box.addEventListener('change',()=>apply(form));
        box.addEventListener('invalid',event=>{const details=event.target.closest('details');if(details)details.open=true;},true);
        form.addEventListener('submit',()=>{box.querySelectorAll('details').forEach(details=>{if(Array.from(details.querySelectorAll('input')).some(input=>!input.checkValidity()))details.open=true;});},true);
    });
    window.recordingMapProfiles={sync,apply};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
