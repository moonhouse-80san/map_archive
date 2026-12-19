(() => {
    const mount = form => {
        const photos = form.querySelector('[data-rm-photos]'), marker = document.createElement('span');
        photos.before(marker); marker.hidden = true;
        const profile = form.querySelector('[data-rm-record-profile]');
        const field = name => form.elements.namedItem(name);
        const photoMode = () => field('record_preset').value === 'photo';
        let sequence = 0, applied = null, summary = null;
        const arrange = () => { if (photoMode()) profile.after(photos); else marker.after(photos); };
        const fillEquipment = rows => {
            const normalize = value => value.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
            const host = form.querySelector('[data-rm-equipment]');
            if(!host.children.length)host.textContent='';
            host.querySelectorAll('[data-rm-exif-equipment]').forEach(item=>item.remove());
            for(const row of rows || []) {
                let section = [...host.querySelectorAll('fieldset')].find(item=>item.querySelector('[data-rm-equipment-kind]')?.dataset.rmEquipmentKind===row.kind);
                if(!section){section=document.createElement('fieldset');const legend=document.createElement('legend');legend.dataset.rmEquipmentKind=row.kind;legend.textContent=row.kind==='camera'?'카메라':'렌즈';section.append(legend);host.append(section);}
                const match = [...section.querySelectorAll('[name="equipment_ids[]"]')].find(input=>{const candidate=normalize(input.closest('label').textContent);return candidate===normalize(row.name) || candidate===normalize(row.model);});
                if(match){match.checked=true;continue;}
                const label=document.createElement('label');label.className='rm-editor-check';label.dataset.rmExifEquipment='Y';
                const input=document.createElement('input');input.type='checkbox';input.name='photo_equipment['+row.kind+']';input.value=row.name;input.checked=true;
                label.append(input,document.createTextNode(row.name));section.append(label);
            }
            window.recordingMapProfiles.apply(form);
            form.dispatchEvent(new Event('change',{bubbles:true}));
        };
        const status = photos.querySelector('[data-rm-photo-status]');
        const renderSummary = () => {
            if(!summary)return;
            status.replaceChildren();status.classList.add('rm-photo-meta-summary');
            const caption=document.createElement('span');caption.className='rm-photo-meta-caption';caption.textContent='첫 번째 사진 기준';
            const icons=document.createElement('span');icons.className='rm-batch-icons rm-photo-meta-icons';
            const detail=document.createElement('span');detail.className='rm-photo-meta-detail';detail.textContent=summary.fallback?'촬영 일시 없음: 입력된 일시 사용':'파랑: 반영 / 회색: 미반영';
            ['GPS','촬영 일시','카메라','렌즈'].forEach((label,index)=>{
                const icon=document.createElement('span');icon.tabIndex=0;icon.dataset.available=String(summary.values[index]);
                icon.title=label+': '+(summary.values[index]?'사진 정보 반영':index===1&&summary.fallback?'촬영 정보 없음, 입력된 일시 사용':'미반영');icon.setAttribute('aria-label',icon.title);
                icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="'+window.recordingMapPhotoMetadata.paths[index]+'"/></svg>';
                icon.addEventListener('click',()=>{detail.textContent=icon.title;});icon.addEventListener('focus',()=>{detail.textContent=icon.title;});icons.append(icon);
            });
            status.append(caption,icons,detail);
        };
        const load = async () => {
            arrange();
            const file = window.recordingMapExtras.firstPhoto(form), current = ++sequence;
            if (!file) { if(summary)status.replaceChildren();summary=null;status.classList.remove('rm-photo-meta-summary');return; }
            if (field('record_id')?.value || photos.dataset.batch==='Y') return;
            if (applied === file) { renderSummary();return; }
            summary=null;status.classList.remove('rm-photo-meta-summary');
            const before = {lat:field('latitude').value,lng:field('longitude').value,date:field('recorded_at').value};
            status.textContent = '대표 사진(첫 번째 사진)의 촬영 정보를 확인하고 있습니다.';
            try {
                const data = await window.recordingMapPhotoMetadata.read(file);
                if (current !== sequence || field('record_id')?.value || photos.dataset.batch==='Y' || window.recordingMapExtras.firstPhoto(form) !== file || form.closest('[data-rm-editor]')?.hidden) return;
                applied = file;
                const values=[false,false,false,false];let fallback=false;
                if (data.equipment?.length && photoMode()) { fillEquipment(data.equipment); values[2]=data.equipment.some(row=>row.kind==='camera');values[3]=data.equipment.some(row=>row.kind==='lens'); }
                if (data.recordedAt && field('recorded_at').value === before.date) { window.recordingMapDateTime.sync(form,data.recordedAt); values[1]=true; }
                else if (!data.recordedAt) {if(!field('recorded_at').value)window.recordingMapDateTime.sync(form,window.recordingMapPhotoMetadata.now());fallback=true;}
                if (data.position && field('latitude').value === before.lat && field('longitude').value === before.lng) {
                    field('latitude').value = data.position.lat.toFixed(8); field('longitude').value = data.position.lng.toFixed(8);
                    form.dispatchEvent(new CustomEvent('recording-map-photo-position'));
                    values[0]=true;
                }
                summary={values,fallback};renderSummary();
            } catch {
                if (current === sequence) status.textContent = '사진 촬영 정보를 읽지 못했습니다. 위치와 일시는 직접 입력해 주세요.';
            }
        };
        form.addEventListener('recording-map-photos-updated',load);
        field('record_preset').addEventListener('change',() => { applied = null; load(); });
        form.addEventListener('recording-map-editor-closed',() => { sequence++; applied=null;summary=null;status.classList.remove('rm-photo-meta-summary'); });
        form.addEventListener('recording-map-profile-updated',arrange);
        arrange();
    };
    const init = () => document.querySelectorAll('[data-rm-editor-form]').forEach(mount);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
