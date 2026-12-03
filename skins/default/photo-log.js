(() => {
    const mount = form => {
        const photos = form.querySelector('[data-rm-photos]'), marker = document.createElement('span');
        photos.before(marker); marker.hidden = true;
        const profile = form.querySelector('[data-rm-record-profile]');
        const field = name => form.elements.namedItem(name);
        const photoMode = () => field('record_preset').value === 'photo';
        let sequence = 0, applied = null;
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
        const load = async () => {
            arrange();
            const file = window.recordingMapExtras.firstPhoto(form), current = ++sequence;
            if (!photoMode() || !file || applied === file) return;
            const status = photos.querySelector('[data-rm-photo-status]');
            const before = {lat:field('latitude').value,lng:field('longitude').value,date:field('recorded_at').value};
            status.textContent = '첫 번째 사진의 촬영 정보를 확인하고 있습니다.';
            try {
                const data = await window.recordingMapPhotoMetadata.read(file);
                if (current !== sequence || !photoMode() || window.recordingMapExtras.firstPhoto(form) !== file || form.closest('[data-rm-editor]')?.hidden) return;
                applied = file;
                const messages = [];
                if (data.equipment?.length) { fillEquipment(data.equipment); messages.push('사진의 카메라와 렌즈 정보를 입력했습니다.'); }
                if (data.recordedAt && field('recorded_at').value === before.date) { window.recordingMapDateTime.sync(form,data.recordedAt); messages.push('촬영 날짜와 시간을 입력했습니다.'); }
                else if (!data.recordedAt) messages.push('촬영 날짜 정보가 없어 기존 일시를 유지합니다.');
                if (data.position && field('latitude').value === before.lat && field('longitude').value === before.lng) {
                    field('latitude').value = data.position.lat.toFixed(8); field('longitude').value = data.position.lng.toFixed(8);
                    form.dispatchEvent(new CustomEvent('recording-map-photo-position'));
                    messages.push('사진 위치에 핀을 배치했습니다. 위치를 확인해 주세요.');
                } else if (!data.position) messages.push('GPS 정보가 없어 기존 위치를 유지합니다.');
                status.textContent = messages.join(' ');
            } catch {
                if (current === sequence) status.textContent = '사진 촬영 정보를 읽지 못했습니다. 위치와 일시는 직접 입력해 주세요.';
            }
        };
        form.addEventListener('recording-map-photos-updated',load);
        field('record_preset').addEventListener('change',() => { applied = null; load(); });
        form.addEventListener('recording-map-editor-closed',() => { sequence++; applied=null; });
        form.addEventListener('recording-map-profile-updated',arrange);
        arrange();
    };
    const init = () => document.querySelectorAll('[data-rm-editor-form]').forEach(mount);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
