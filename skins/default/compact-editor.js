(() => {
    const mount = panel => {
        const form = panel.querySelector('form');
        const clearControls=[];
        const splitNames={title:'기록명 *',text_tags:'태그(선택)',latitude:'위도 *',longitude:'경도 *'};
        for(const input of form.querySelectorAll('input:not([type]),input[type=text],input[type=url],input[type=number],input[type=date],textarea')){
            if(input.readOnly || input.closest('[data-rm-pin-picker]'))continue;
            const name=input.name,label=splitNames[name];
            let wrap=input.closest('.rm-address-input,.rm-media-input,.rm-date-shell'),button=wrap?.querySelector('button[data-rm-address-clear],button[data-rm-media-clear],button[data-rm-original-clear]');
            if(!wrap){wrap=document.createElement('span');wrap.className='rm-input-control';input.before(wrap);wrap.append(input);}
            if(label){
                wrap.classList.add('rm-input-split');
                if(name==='latitude'||name==='longitude')wrap.classList.add('rm-input-coordinate');
                const heading=document.createElement('span');heading.className='rm-input-caption';heading.textContent=(name==='latitude'||name==='longitude')?label.replace(' *','*'):label;heading.setAttribute('aria-hidden','true');wrap.prepend(heading);
                if(name==='latitude'||name==='longitude'){input.setAttribute('aria-label',label.replace(' *',''));for(const node of [...wrap.parentElement.childNodes])if(node.nodeType===Node.TEXT_NODE)node.remove();}
                input.placeholder=name==='text_tags'?'최대 3개 · 각 12자':'';
            }
            if(!button){
                button=document.createElement('button');button.type='button';button.className='rm-input-clear';
                const text=input.getAttribute('aria-label') || input.closest('label')?.textContent.trim() || name || '입력 내용';button.setAttribute('aria-label',text+' 지우기');button.title='내용 지우기';
                button.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>';
                wrap.append(button);
                button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));if(input.type!=='date')input.focus({preventScroll:true});syncClear();});
            }
            clearControls.push({input,button});
        }
        const syncClear=()=>{for(const {input,button}of clearControls){if(splitNames[input.name])input.placeholder=input.name==='text_tags'?'최대 3개 · 각 12자':'';if(input.name==='environment'||input.name==='notes')button.setAttribute('aria-label',(input.closest('label')?.querySelector('[data-rm-record-label]')?.textContent || input.name)+' 지우기');button.hidden=!input.value;button.disabled=input.disabled;}};
        for(const event of ['input','change','click','reset','recording-map-profile-updated'])form.addEventListener(event,()=>requestAnimationFrame(syncClear));
        new MutationObserver(()=>requestAnimationFrame(syncClear)).observe(panel,{attributes:true,attributeFilter:['hidden']});
        syncClear();
        const moveUsage=()=>{const choices=panel.querySelector('.rm-usage-buttons'),head=panel.querySelector('.rm-editor-head');if(!choices||!head)return false;if(!head.contains(choices)){choices.closest('.rm-usage-section').hidden=true;head.prepend(choices);}panel.classList.add('rm-header-usage');return true;};
        const usageObserver=new MutationObserver(()=>{if(moveUsage())usageObserver.disconnect();});
        if(!moveUsage())usageObserver.observe(panel,{childList:true,subtree:true});
        const chips = panel.querySelector('[data-rm-equipment-chips]');
        const update = () => {
            syncClear();
            const selected = [...form.querySelectorAll('[name="equipment_ids[]"]:checked,[name^="photo_equipment["]:checked')].filter(input => !input.disabled);
            chips.replaceChildren();
            const enabled = form.elements.namedItem('record_use_equipment')?.checked;
            if (enabled) {
                selected.slice(0,2).forEach(input => { const chip = document.createElement('span'); chip.className = 'rm-equipment-chip'; chip.textContent = input.closest('label').textContent.trim(); chips.append(chip); });
                if (selected.length > 2) { const chip = document.createElement('span'); chip.className = 'rm-equipment-chip'; chip.textContent = '+' + (selected.length - 2); chips.append(chip); }
            }
            const picker = form.querySelector('[data-rm-pin-picker]');
            const style = form.elements.namedItem('pin_style')?.value || picker.dataset.defaultStyle;
            const color = form.elements.namedItem('pin_color')?.value || picker.dataset.defaultColor;
            if (window.recordingMapPins) panel.querySelector('[data-rm-compact-pin]').replaceChildren(window.recordingMapPins.marker(style,color));
            const count = panel.querySelector('[data-rm-photo-count]');
            count.textContent = panel.querySelectorAll('.rm-photo-edit-item').length + '/5';
        };
        form.addEventListener('change', () => requestAnimationFrame(update));
        new MutationObserver(update).observe(panel.querySelector('[data-rm-equipment]'),{childList:true,subtree:true});
        new MutationObserver(update).observe(panel.querySelector('[data-rm-photo-list]'),{childList:true});
        new MutationObserver(() => { if (!panel.hidden) requestAnimationFrame(update); }).observe(panel,{attributes:true,attributeFilter:['hidden']});
        panel.addEventListener('recording-map-profile',update);
        update();
    };
    const init = () => document.querySelectorAll('.rm-compact-editor').forEach(mount);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init); else init();
})();



