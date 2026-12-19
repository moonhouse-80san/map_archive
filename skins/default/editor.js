(() => {
    window.recordingMapEditor = (root, adapter, actions) => {
        const panel = root.querySelector('[data-rm-editor]');
        if (!panel) return null;
        const form = panel.querySelector('form');
        const fields = panel.querySelector('[data-rm-editor-fields]');
        const deleteButton = panel.querySelector('[data-rm-delete]');
        const moveButton = panel.querySelector('[data-rm-move]');
        let moveMaps = [];
        try { moveMaps = JSON.parse(panel.dataset.moveMaps || '[]'); } catch { moveMaps = []; }
        const feedback = panel.querySelector('[data-rm-editor-feedback]');
        const pickButton = panel.querySelector('[data-rm-pick]');
        const pickStatus = panel.querySelector('[data-rm-pick-status]');
        const pickSummary = panel.querySelector('[data-rm-pick-summary]');
        const pickDone = panel.querySelector('[data-rm-pick-done]');
        let savedScroll = 0;const editorScroll=panel.querySelector('.rm-editor-scroll')||panel;
        const mobile = () => window.recordingMapMobile?.phone() ?? innerWidth <= 600;
        const setPickStatus = text => { pickStatus.textContent = text; pickStatus.dataset.important = /확인할 수 없|못했습니다|초과|실패|허용|지원하지|찾을 수 없|다시 선택/.test(text) ? 'Y' : 'N'; if (pickSummary) pickSummary.textContent = text; };
        const groupBox = panel.querySelector('[data-rm-editor-groups]');
        const field = name => form.elements.namedItem(name);
        const mobileInput = window.recordingMapMobile?.editor(root, panel);
        let locationSequence = 0, locationTimeout, draftLabel = '선택위치';
        const cancelLocation = () => { locationSequence++; clearTimeout(locationTimeout); panel.dataset.locating = 'N'; };
        const markSelected = () => { cancelLocation(); if (draftLabel !== '선택위치') { draftLabel = '선택위치'; draft?.setLabel(draftLabel); } };
        let draft, picking = false, busy = false, loading = false, request, version = 0, opener;
        const setFeedback = (text, error = false) => { feedback.textContent = text; feedback.dataset.error = error ? 'Y' : 'N'; };
        const setPicking = value => {
            if (mobile() && value && !picking) { savedScroll = editorScroll.scrollTop; document.activeElement?.blur?.(); }
            if (!value) cancelLocation();
            picking = value;
            pickButton.setAttribute('aria-pressed', String(value));
            pickButton.textContent = value ? '위치 선택 종료' : '지도에서 선택';
            setPickStatus(value ? '지도에서 기록 위치를 클릭해 주세요.' : 'GPS 입력, 지도 클릭 또는 핀 드래그로 위치를 선택해 주세요.');
            panel.classList.toggle('is-picking', value);
            root.classList.toggle('rm-location-picking', value);
            if (mobile()) {
                if(!value)editorScroll.scrollTop=savedScroll;
                if (value) pickDone?.focus({preventScroll:true});
            }
            align();
        };
        const clearDraft = () => { if (draft) draft.map = null; draft = null; };
        const position = () => {
            if (!field('latitude').value || !field('longitude').value || !field('latitude').checkValidity() || !field('longitude').checkValidity()) return null;
            return {lat:Number(field('latitude').value), lng:Number(field('longitude').value)};
        };
        const preview = (pan, label = '선택위치') => {
            clearDraft();
            draftLabel = label;
            const point = position();
            if (!point) return;
            draft = adapter.draftMarker({map:adapter.map, position:point, label, title:label+' 핀, 드래그하여 이동'});
            const moved = event => {
                if (busy || loading || panel.hidden) return;
                markSelected();
                field('latitude').value = event.latLng.lat().toFixed(8);
                field('longitude').value = event.latLng.lng().toFixed(8);
                setPickStatus('핀 끝을 기준으로 위치를 선택했습니다. 저장하면 반영됩니다.');
            };
            draft.addListener('dragstart', () => { markSelected(); if (!mobile()) setPicking(false); actions.closeDetails(); });
            draft.addListener('drag', moved);
            draft.addListener('dragend', event=>{moved(event);form.dispatchEvent(new CustomEvent('recording-map-location'));});
            if (pan) adapter.map.panTo(point);
        };
        const close = (restore = true) => {
            if (busy) return;
            version++; request?.abort(); loading = false;
            panel.hidden = true; form.dispatchEvent(new CustomEvent('recording-map-editor-closed')); setPicking(false); clearDraft();
            if (restore) opener?.focus({preventScroll:true});
        };
        const updateGroups = () => { groupBox.hidden = field('visibility').value !== 'group'; };
        const updateCount = () => { panel.querySelector('[data-rm-equipment-count]').textContent = form.querySelectorAll('[name="equipment_ids[]"]:checked,[name^="photo_equipment["]:checked').length + '개 선택'; };
        const checkbox = (name, value, text, selected) => {
            const label = document.createElement('label'); label.className = 'rm-editor-check';
            const input = document.createElement('input'); input.type = 'checkbox'; input.name = name; input.value = value; input.checked = selected;
            label.append(input, document.createTextNode(text)); return label;
        };
        const align = () => {
            if (mobileInput?.align(picking)) return;
            if (panel.hidden) return;
            const bounds = (root.querySelector('.rm-canvas') || root).getBoundingClientRect();
            const view=window.visualViewport,viewTop=view?.offsetTop || 0,viewLeft=view?.offsetLeft || 0;
            const viewBottom=viewTop+(view?.height || innerHeight),viewRight=viewLeft+(view?.width || innerWidth);
            const top=Math.max(bounds.top+16,viewTop+8);
            const bottom=Math.min(bounds.bottom-16,viewBottom-8);
            const left=Math.max(bounds.left+12,viewLeft+8),right=Math.min(bounds.right-12,viewRight-8);
            const width=Math.max(0,Math.min(380,right-left));
            panel.style.bottom='auto';panel.style.left='auto';
            panel.style.width=width+'px';panel.style.top=top+'px';
            panel.style.right=Math.max(0,innerWidth-right+(right-left>504?52:0))+'px';
            let limit=Math.max(0,bottom-top);
            const stop=panel.querySelector('.rm-date-shell'),scroller=panel.querySelector('.rm-editor-scroll');
            if(stop && scroller && !picking && stop.offsetParent){
                const box=panel.getBoundingClientRect(),scrollBox=scroller.getBoundingClientRect();
                const wanted=stop.getBoundingClientRect().bottom-box.top+scroller.scrollTop+(box.bottom-scrollBox.bottom)+25;
                if(wanted>120)limit=Math.min(limit,Math.ceil(wanted));
            }
            panel.style.maxHeight=limit+'px';

        };
        window.addEventListener('scroll', align, {passive:true});
        window.addEventListener('resize', align);
        new ResizeObserver(align).observe(root);
        new ResizeObserver(align).observe(fields);
        window.visualViewport?.addEventListener('resize', align);
        window.visualViewport?.addEventListener('scroll', align);
        const dragHead = panel.querySelector('.rm-editor-head');
        let dragX = 0, dragY = 0;
        const clamp = (value, a, b) => Math.min(Math.max(value, Math.min(a, b)), Math.max(a, b));
        const place = (x, y) => {
            const box = panel.getBoundingClientRect(), baseLeft = box.left - dragX, baseTop = box.top - dragY;
            dragX = Math.round(clamp(x, -baseLeft, innerWidth - box.width - baseLeft));
            dragY = Math.round(clamp(y, -baseTop, innerHeight - 56 - baseTop));
            panel.style.translate = dragX || dragY ? dragX + 'px ' + dragY + 'px' : '';
        };
        panel.addEventListener('pointerdown', event => {
            if (event.pointerType === 'touch' || event.button !== 0 || panel.closest('.rm-editor-mobile-host')) return;
            if (!dragHead.contains(event.target) && !(event.target === panel && event.clientY - panel.getBoundingClientRect().top < 24)) return;
            const downX = event.clientX, downY = event.clientY, startX = dragX, startY = dragY;
            let moved = false;
            const move = pointer => {
                if (!moved && Math.hypot(pointer.clientX - downX, pointer.clientY - downY) < 5) return;
                if (!moved) { moved = true; panel.style.userSelect = 'none'; }
                place(startX + pointer.clientX - downX, startY + pointer.clientY - downY);
            };
            const up = () => {
                window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
                panel.style.userSelect = '';
                if (!moved) return;
                const swallow = click => { click.preventDefault(); click.stopPropagation(); };
                panel.addEventListener('click', swallow, true); setTimeout(() => panel.removeEventListener('click', swallow, true), 0);
            };
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
        });
        window.addEventListener('resize', () => { if (dragX || dragY) place(dragX, dragY); });
        const open = async (id = '', entry = null) => {
            if (busy) return;
            opener = document.activeElement;
            request?.abort(); request = new AbortController();
            const current = ++version;
            clearDraft(); setPicking(false); actions.closeDetails();
            panel.hidden = false; dragX = dragY = 0; panel.style.translate = ''; align(); form.reset(); fields.disabled = true; loading = true;
            if (deleteButton) deleteButton.hidden = true;
            if (moveButton) moveButton.hidden = true;
            panel.querySelector('[data-rm-editor-title]').textContent = id ? '기록 수정' : '기록 등록';
            setFeedback('입력 정보를 불러오는 중입니다.');
            try {
                const url = new URL(panel.dataset.endpoint, location.href); if (id) url.searchParams.set('record_id', id);
                const response = await fetch(url, {credentials:'same-origin',cache:'no-store',signal:request.signal,headers:{Accept:'application/json'}});
                const data = await response.json();
                if (!response.ok || !data.record || !Array.isArray(data.equipment)) throw new Error();
                if (current !== version) return;
                const row = data.record;
                if(deleteButton)deleteButton.hidden=!id || data.can_delete!==true;
                if(moveButton)moveButton.hidden=!id || data.can_delete!==true || !moveMaps.length;
                for (const name of ['record_id','revision','title','latitude','longitude','environment','notes','visibility','address']) field(name).value = row[name] ?? '';
                if(field('text_tags'))field('text_tags').value=data.profile.text_tags || '';
                if(field('original_file_url'))field('original_file_url').value=data.profile.original_file_url || '';
                if(field('media_url'))field('media_url').value=row.media_url || '';
                if(field('media_public'))field('media_public').checked = row.media_public === 'Y';
                window.recordingMapExtras.reset(form,data.photos || []);
                window.recordingMapPins.sync(form,row.pin_style || '',row.pin_color || '',data.profile.pin_size || '',data.profile.pin_front===true);
                window.recordingMapDateTime.sync(form, row.recorded_at || '',Boolean(id)&&!row.recorded_at);
                const equipment = panel.querySelector('[data-rm-equipment]'); equipment.replaceChildren();
                for (const [kind, title] of Object.entries({recorder:'레코더',microphone:'마이크',camera:'카메라',lens:'렌즈',other:'기타 장비'})) {
                    const items = data.equipment.filter(item => item.kind === kind);
                    if (!items.length) continue;
                    const section = document.createElement('fieldset'), legend = document.createElement('legend'); legend.textContent = title; legend.dataset.rmEquipmentKind=kind; section.append(legend);
                    items.forEach(item => section.append(checkbox('equipment_ids[]',item.equipment_id,item.name,data.selected_equipment.includes(item.equipment_id))));
                    equipment.append(section);
                }
                if (!data.equipment.length) equipment.textContent = '등록된 장비가 없습니다.';
                const groups = panel.querySelector('[data-rm-groups-list]'); groups.replaceChildren();
                data.groups.forEach(group => groups.append(checkbox('group_ids[]',group.id,group.name,(row.group_ids || '').includes('|' + group.id + '|'))));
                if (!data.groups.length) groups.textContent = '선택할 그룹이 없습니다.';
                window.recordingMapProfiles.sync(form,data.profile,!id);
                if(entry){field('record_preset').value=entry.preset;field('record_preset').dispatchEvent(new Event('change',{bubbles:true}));field('latitude').value=entry.lat.toFixed(8);field('longitude').value=entry.lng.toFixed(8);}
                fields.disabled = false; loading = false; updateGroups(); updateCount(); preview(Boolean(id)); setFeedback('');if(entry)form.dispatchEvent(new CustomEvent('recording-map-location')); if (!mobile()) { const target=[...form.querySelectorAll('input:not([type=hidden]),select,textarea,button')].find(e=>!e.disabled&&e.getClientRects().length);target?.focus({preventScroll:true}); }
            } catch (error) {
                if (current === version && error.name !== 'AbortError') { loading = false; setFeedback('입력 정보를 불러오지 못했습니다. 창을 닫고 다시 열어 주세요.', true); }
            }
        };
        root.querySelector('[data-rm-create]').addEventListener('click', () => open());
        const context=document.createElement('div');context.className='rm-map-context';context.hidden=true;context.setAttribute('role','menu');context.setAttribute('aria-label','이 위치에 기록 등록');root.append(context);
        let contextPoint=null,nativeContextPoint=null;
        root.querySelector('.rm-canvas').addEventListener('pointerdown',()=>{nativeContextPoint=null;},true);
        adapter.map.addListener('rightclick',event=>{
            if(!event?.latLng)return;
            nativeContextPoint={lat:event.latLng.lat(),lng:event.latLng.lng()};
            if(!context.hidden)contextPoint={...nativeContextPoint};
        });
        const hideContext=()=>{context.hidden=true;contextPoint=null;};
        const profiles=JSON.parse(form.querySelector('[data-rm-record-profile]').dataset.presets);
        for(const [preset,profile] of Object.entries(profiles)){
            const button=document.createElement('button');button.type='button';button.setAttribute('role','menuitem');button.textContent=({recording:'녹음 기록',daily:'일상 기록',photo:'사진 기록',video:'영상 기록',food:'맛집 기록',place:'장소 기록'})[preset] || profile.name;button.addEventListener('click',()=>{const point=contextPoint;hideContext();if(point)open('',{...point,preset});});context.append(button);
        }
        root.querySelector('.rm-canvas').addEventListener('contextmenu',event=>{
            if(busy||loading||window.recordingMapOverlay.active()||event.target.closest('.rm-kakao-popup,.gm-style-iw,input,textarea,a'))return;
            const canvas=root.querySelector('.rm-canvas'),bounds=canvas.getBoundingClientRect(),point=adapter.pointAt((event.clientX-bounds.left)*canvas.clientWidth/bounds.width,(event.clientY-bounds.top)*canvas.clientHeight/bounds.height);if(!point)return;
            event.preventDefault();contextPoint=nativeContextPoint ? {...nativeContextPoint} : {lat:point.lat(),lng:point.lng()};context.hidden=false;
            const box=context.getBoundingClientRect();context.style.left=Math.max(8,Math.min(event.clientX,innerWidth-box.width-8))+'px';context.style.top=Math.max(8,Math.min(event.clientY,innerHeight-box.height-8))+'px';
            context.querySelectorAll('button').forEach((button,index)=>{if(button.querySelector('svg'))return;const source=panel.querySelectorAll('.rm-usage-buttons button')[index]?.querySelector('.rm-usage-icon');if(source)button.prepend(source.cloneNode(true));});context.querySelector('button').focus({preventScroll:true});
        });
        document.addEventListener('pointerdown',event=>{if(!context.contains(event.target))hideContext();},true);
        context.addEventListener('keydown',event=>{const buttons=[...context.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);if(event.key==='Escape'){hideContext();event.preventDefault();}if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();buttons[(index+(event.key==='ArrowDown'?1:buttons.length-1))%buttons.length].focus();}});
        adapter.map.addListener('idle',hideContext);window.addEventListener('resize',hideContext);window.addEventListener('scroll',hideContext,{passive:true});
        panel.querySelector('[data-rm-close]').addEventListener('click', () => close());
        panel.querySelector('[data-rm-cancel]').addEventListener('click', () => close());
        panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } });
        const locate = () => {
            cancelLocation();
            const current = locationSequence, editorVersion = version;
            const valid = () => current === locationSequence && editorVersion === version && !panel.hidden && !busy && !loading;
            const failed = text => { if (!valid()) return; cancelLocation(); setPickStatus(text + ' 지도 클릭이나 주소 검색으로 위치를 선택해 주세요.'); };
            if (!window.isSecureContext || !navigator.geolocation) { failed('이 환경에서는 현재 위치를 확인할 수 없습니다.'); return; }
            panel.dataset.locating = 'Y';
            setPickStatus('기기의 현재 위치를 확인하고 있습니다. 위치 접근 요청이 나오면 허용해 주세요.');
            locationTimeout = setTimeout(() => failed('현재 위치 확인 시간이 초과되었습니다.'), 15000);
            try {
                navigator.geolocation.getCurrentPosition(result => {
                    if (!valid()) return;
                    const lat = result.coords.latitude, lng = result.coords.longitude;
                    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { failed('현재 위치를 확인하지 못했습니다.'); return; }
                    cancelLocation();
                    field('latitude').value = lat.toFixed(8); field('longitude').value = lng.toFixed(8);
                    adapter.map.setZoom(16); preview(true, '현재위치');
                    form.dispatchEvent(new CustomEvent('recording-map-location'));
                    setPickStatus('기기에서 확인한 현재위치입니다. 지도 클릭 또는 핀 드래그로 조정할 수 있습니다.');
                }, error => failed(error.code === 1 ? '위치 접근이 허용되지 않았습니다.' : error.code === 3 ? '현재 위치 확인 시간이 초과되었습니다.' : '현재 위치를 확인하지 못했습니다.'), {enableHighAccuracy:true, timeout:10000, maximumAge:0});
            } catch (error) { failed('현재 위치를 확인하지 못했습니다.'); }
        };
        const visibleArea = () => {
            const canvas = root.querySelector('.rm-canvas').getBoundingClientRect();
            const viewport = window.visualViewport;
            let area = {left:Math.max(canvas.left,viewport?.offsetLeft || 0),top:Math.max(canvas.top,viewport?.offsetTop || 0),right:Math.min(canvas.right,(viewport?.offsetLeft || 0)+(viewport?.width || innerWidth)),bottom:Math.min(canvas.bottom,(viewport?.offsetTop || 0)+(viewport?.height || innerHeight))};
            const box = panel.getBoundingClientRect();
            if (box.left < area.right && box.right > area.left && box.top < area.bottom && box.bottom > area.top) {
                const choices = [{...area,right:Math.min(area.right,box.left)},{...area,left:Math.max(area.left,box.right)},{...area,bottom:Math.min(area.bottom,box.top)},{...area,top:Math.max(area.top,box.bottom)}];
                const size = rect => Math.max(0,rect.right-rect.left)*Math.max(0,rect.bottom-rect.top);
                area = choices.reduce((best,rect)=>size(rect)>size(best)?rect:best,choices[0]);
            }
            return {canvas,area};
        };
        const placeVisible = () => {
            if (busy || loading || panel.hidden) return;
            markSelected();
            setPicking(true);
            const {canvas,area} = visibleArea();
            if (canvas.width <= 0 || canvas.height <= 0 || area.right <= area.left || area.bottom <= area.top) { setPickStatus('지도가 보이는 상태에서 다시 선택해 주세요.'); return; }
            const element = root.querySelector('.rm-canvas');
            const point = adapter.pointAt(((area.left+area.right)/2-canvas.left)*element.clientWidth/canvas.width,((area.top+area.bottom)/2-canvas.top)*element.clientHeight/canvas.height);
            if (!point) { setPickStatus('지도를 불러온 뒤 다시 선택해 주세요.'); return; }
            const lat = point.lat(), lng = point.lng();
            field('latitude').value = lat.toFixed(8); field('longitude').value = lng.toFixed(8);
            preview(false); form.dispatchEvent(new CustomEvent('recording-map-location'));
            setPickStatus('가려지지 않는 지도 영역에 핀을 배치했습니다. 클릭 또는 드래그로 조정해 주세요.');
        };
        pickButton.addEventListener('click', () => {
            if (busy || loading) return;
            setPicking(!picking);
            if (picking) requestAnimationFrame(() => { if (picking && !panel.hidden) placeVisible(); });
        });
        panel.querySelectorAll('[data-rm-use-current]').forEach(button=>button.addEventListener('click',()=>{if(busy || loading || panel.hidden)return;setPicking(true);locate();}));
        for (const name of ['latitude','longitude']) {
            field(name).addEventListener('input', () => { markSelected(); preview(false); });
            field(name).addEventListener('change', () => { markSelected(); preview(true); });
        }
        pickDone?.addEventListener('click', () => { setPicking(false); pickButton.focus({preventScroll:true}); });
        form.addEventListener('recording-map-photo-position',()=>{
            if (busy || loading || panel.hidden || !position()) return;
            markSelected(); setPicking(true); actions.closeDetails();
            requestAnimationFrame(()=>{
                if (panel.hidden || !picking || !position()) return;
                const {canvas,area}=visibleArea();
                adapter.map.setZoom(16);
                const element=root.querySelector('.rm-canvas');
                const offset={x:(canvas.left+canvas.width/2-(area.left+area.right)/2)*element.clientWidth/canvas.width,y:(canvas.top+canvas.height/2-(area.top+area.bottom)/2)*element.clientHeight/canvas.height};
                adapter.focusPoint(position(),offset);
                preview(false);form.dispatchEvent(new CustomEvent('recording-map-location'));setPickStatus('사진의 GPS 위치입니다. 핀을 드래그하여 조정한 뒤 위치 선택을 완료해 주세요.');
            });
        });
        field('address').addEventListener('input', cancelLocation);
        form.addEventListener('recording-map-address-selected',()=>{markSelected();adapter.map.setZoom(16);preview(true);setPicking(false);});
        field('visibility').addEventListener('change', updateGroups);
        form.addEventListener('change', updateCount);
        adapter.map.addListener('click', event => {
            if (panel.hidden || !picking || busy || loading || !event.latLng) return;
            markSelected();
            field('latitude').value = event.latLng.lat().toFixed(8); field('longitude').value = event.latLng.lng().toFixed(8);
            preview(false); if (!mobile()) setPicking(false); form.dispatchEvent(new CustomEvent('recording-map-location')); setPickStatus('핀 끝이 선택 위치입니다. 드래그하여 조정할 수 있습니다.');
        });
        const confirmTrash = () => new Promise(resolve => {
            const dialog = document.createElement('dialog'); dialog.className = 'rm-editor-option-dialog';
            dialog.setAttribute('aria-label', '휴지통 이동 확인');
            const heading = document.createElement('h3'); heading.textContent = '기록을 휴지통으로 이동할까요?';
            const message = document.createElement('p'); message.textContent = field('title').value + ' — 기록과 첨부 사진은 보관되며 휴지통에서 복구할 수 있습니다.';
            const controls = document.createElement('div'); controls.className = 'rm-editor-actions';
            const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = '취소';
            const confirm = document.createElement('button'); confirm.type = 'button'; confirm.textContent = '휴지통으로 이동';
            let accepted = false, release;
            cancel.addEventListener('click', () => dialog.close());
            confirm.addEventListener('click', () => { accepted = true; dialog.close(); });
            dialog.addEventListener('close', () => { release?.(); dialog.remove(); resolve(accepted); }, {once:true});
            controls.append(cancel, confirm); dialog.append(heading, message, controls); root.append(dialog);
            dialog.showModal(); release = window.recordingMapOverlay.acquire(dialog); cancel.focus();
        });
        const chooseMap = () => new Promise(resolve => {
            const dialog = document.createElement('dialog'); dialog.className = 'rm-editor-option-dialog';
            dialog.setAttribute('aria-label', '다른 지도로 이동');
            const heading = document.createElement('h3'); heading.textContent = '다른 지도로 이동';
            const message = document.createElement('p'); message.textContent = field('title').value + ' — 기록과 사진을 선택한 지도로 옮깁니다. 등록 장비 연결은 비워지고, 공개 범위와 용도 정보는 그대로 유지됩니다.';
            const select = document.createElement('select'); select.setAttribute('aria-label', '이동할 지도');
            for (const item of moveMaps) { const option = document.createElement('option'); option.value = item.id; option.textContent = item.title; select.append(option); }
            const controls = document.createElement('div'); controls.className = 'rm-editor-actions';
            const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = '취소';
            const confirm = document.createElement('button'); confirm.type = 'button'; confirm.textContent = '이동';
            let chosen = null, release;
            cancel.addEventListener('click', () => dialog.close());
            confirm.addEventListener('click', () => { chosen = moveMaps.find(item => String(item.id) === select.value) || null; dialog.close(); });
            dialog.addEventListener('close', () => { release?.(); dialog.remove(); resolve(chosen); }, {once:true});
            controls.append(cancel, confirm); dialog.append(heading, message, select, controls); root.append(dialog);
            dialog.showModal(); release = window.recordingMapOverlay.acquire(dialog); select.focus();
        });
        moveButton?.addEventListener('click', async () => {
            if (busy || loading || !field('record_id').value) return;
            const target = await chooseMap();
            if (!target) return;
            const body = new FormData();
            for (const name of ['map_srl','record_id','revision']) body.set(name, field(name).value);
            for (const input of form.querySelectorAll('input[type=hidden]')) {
                if (/csrf/i.test(input.name)) body.set(input.name, input.value);
            }
            body.set('act','procMap_archiveEditorMove'); body.set('target_srl', target.id);
            busy = true; fields.disabled = true; setPicking(false);
            panel.querySelector('[data-rm-close]').disabled = true; setFeedback('다른 지도로 옮기는 중입니다.');
            try {
                const response = await fetch(form.action, {method:'POST',body,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json','X-Requested-With':'XMLHttpRequest'}});
                const result = await response.json();
                if (!response.ok || Number(result.error) !== 0) throw new Error(result.message || '이동 결과를 확인하지 못했습니다.');
                busy = false; close(false); await actions.refresh();
                const status = root.querySelector('.rm-status'); status.textContent = '기록을 "' + target.title + '" 지도로 옮겼습니다.'; status.hidden = false;
                root.querySelector('[data-rm-create]').focus();
            } catch (error) { setFeedback(error.message || '이동하지 못했습니다.'); busy = false; fields.disabled = false; panel.querySelector('[data-rm-close]').disabled = false; }
        });
        deleteButton?.addEventListener('click', async () => {
            if (busy || loading || !field('record_id').value) return;
            if (!await confirmTrash()) return;
            const body = new FormData();
            for (const name of ['map_srl','record_id','revision']) body.set(name, field(name).value);
            for (const input of form.querySelectorAll('input[type=hidden]')) {
                if (/csrf/i.test(input.name)) body.set(input.name, input.value);
            }
            body.set('act','procMap_archiveEditorDelete');
            busy = true; fields.disabled = true; setPicking(false);
            panel.querySelector('[data-rm-close]').disabled = true; setFeedback('삭제 중입니다.');
            try {
                const response = await fetch(form.action, {method:'POST',body,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json','X-Requested-With':'XMLHttpRequest'}});
                const result = await response.json();
                if (!response.ok || Number(result.error) !== 0) throw new Error(result.message || '삭제 결과를 확인하지 못했습니다.');
                busy = false; close(false); await actions.refresh();
                const status = root.querySelector('.rm-status'); status.textContent = '기록을 휴지통으로 이동했습니다. 첨부 사진도 보관됩니다.'; status.hidden = false;
                root.querySelector('[data-rm-create]').focus();
            } catch (error) { setFeedback(error.message || '삭제 결과를 확인하지 못했습니다. 목록을 새로 확인해 주세요.', true); }
            finally { busy = false; fields.disabled = false; panel.querySelector('[data-rm-close]').disabled = false; }
        });
        const validateSimpleLocation=()=>{if(form.dataset.photoBatch==='Y')return true;const simple=form.querySelector('[data-rm-simple-location]');if(!simple||simple.hidden||position())return true;simple.dispatchEvent(new Event('recording-map-location-required'));return false;};
        form.addEventListener('click',event=>{const button=event.target.closest('button[type=submit]');if(button&&!validateSimpleLocation()){event.preventDefault();event.stopImmediatePropagation();}},true);
        form.addEventListener('submit',event=>{if(!validateSimpleLocation()){event.preventDefault();event.stopImmediatePropagation();}},true);
        form.addEventListener('submit', async event => {
            event.preventDefault();
            if (busy || loading || !form.reportValidity()) return;
            if (field('visibility').value === 'group' && !form.querySelector('[name="group_ids[]"]:checked')) { setFeedback('공개할 그룹을 선택해 주세요.', true); return; }
            const body = new FormData(form);
            busy = true; fields.disabled = true; setPicking(false); panel.querySelector('[data-rm-close]').disabled = true; setFeedback('저장 중입니다.');
            try {
                const response = await fetch(form.action, {method:'POST',body,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json','X-Requested-With':'XMLHttpRequest'}});
                const result = await response.json();
                if (!response.ok || Number(result.error) !== 0 || !result.record_id) throw new Error(result.message || '저장 결과를 확인하지 못했습니다. 중복 등록하지 않도록 관리자에게 확인해 주세요.');
                busy = false; close(false); await actions.refresh();
                if (result.created === true) actions.saved?.([{record_id:result.record_id,lat:Number(body.get('latitude')),lng:Number(body.get('longitude'))}]);
                const status = root.querySelector('.rm-status'); status.textContent = '기록을 저장했습니다.'; status.hidden = false;
                root.querySelector('[data-rm-create]').focus();
            } catch (error) { setFeedback(error.message || '저장 결과를 확인하지 못했습니다. 관리자에게 확인해 주세요.', true); }
            finally { busy = false; fields.disabled = false; panel.querySelector('[data-rm-close]').disabled = false; }
        });
        let batchPins=[];
        const clearBatchPins=()=>{batchPins.forEach(marker=>{marker.map=null;});batchPins=[];};
        form.addEventListener('recording-map-batch-points',event=>{
            clearBatchPins();
            for(const row of event.detail){
                const marker=adapter.marker({map:adapter.map,position:{lat:row.lat,lng:row.lng},title:row.title,content:window.recordingMapPins.marker(field('pin_style')?.value || root.dataset.pinStyle,field('pin_color')?.value || root.dataset.pinColor)});
                marker.addListener('click',()=>form.dispatchEvent(new CustomEvent('recording-map-batch-select',{detail:row.token})));batchPins.push(marker);
            }
        });
        form.addEventListener('recording-map-editor-closed',clearBatchPins);
        window.recordingMapPhotoBatch?.(form,{lock:value=>{busy=value;fields.disabled=value;panel.querySelector('[data-rm-close]').disabled=value;if(value)setPicking(false);},refresh:actions.refresh,saved:actions.saved,complete:count=>{close(false);const status=root.querySelector('.rm-status');status.textContent=count+'개 기록을 저장했습니다.';status.hidden=false;root.querySelector('[data-rm-create]').focus();}});
        return {open, close};
    };
})();


