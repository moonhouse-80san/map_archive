(() => {
    const node=(tag,text,className)=>{const element=document.createElement(tag);if(text)element.textContent=text;if(className)element.className=className;return element;};
    const mount=panel=>{
        const form=panel.querySelector('form'),visibility=form.elements.namedItem('visibility'),bottom=form.querySelector('.rm-compact-bottom'),picker=form.querySelector('[data-rm-pin-picker]'),note=form.querySelector('.rm-usage-applied'),location=form.querySelector('.rm-location-buttons');
        if(!bottom||!picker||!note||!location)return;
        const compact=panel.querySelector('[data-rm-compact-pin]');compact.hidden=true;visibility.hidden=true;form.append(visibility,compact);
        const trigger=node('button',null,'rm-visibility-trigger');trigger.type='button';trigger.setAttribute('aria-haspopup','dialog');const privacySection=node('section',null,'rm-privacy-section'),caption=node('div','공개 범위','rm-usage-caption');privacySection.append(caption,trigger);location.closest('.rm-usage-section').after(privacySection);
        location.parentElement.querySelector('.rm-usage-caption').textContent='위치 입력 기준';
        const row=node('div',null,'rm-pin-apply-row');note.before(row);const change=node('button','변경','rm-pin-change');change.type='button';change.setAttribute('aria-label','기록 핀 변경');change.setAttribute('aria-haspopup','dialog');row.append(note,change);const optionsRow=node('div',null,'rm-privacy-pin-row');privacySection.before(optionsRow);const pinGroup=node('div',null,'rm-entry-pin-group');pinGroup.append(node('div','핀','rm-usage-caption'),row);optionsRow.append(privacySection,pinGroup);
        const labels={public:'전체 공개',member:'로그인 사용자',group:'선택 그룹',admin:'관리자 공개',private:'비공개'};
        let active=null,opener=null;
        const dialog=(title,kind)=>{
            const popup=node('dialog',null,'rm-editor-option-dialog '+kind);popup.setAttribute('aria-label',title);
            const head=node('div',null,'rm-editor-option-head'),close=node('button','×');close.type='button';close.classList.add('rm-close-icon');close.setAttribute('aria-label',title+' 닫기');close.onclick=()=>popup.close();head.append(node('h2',title),close);popup.append(head);form.append(popup);
            popup.addEventListener('click',event=>{if(event.target!==popup)return;const b=popup.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)popup.close();});
            popup.addEventListener('cancel',event=>event.stopPropagation());return popup;
        };
        const privacy=dialog('공개 범위 선택','rm-privacy-dialog'),pins=dialog('기록 핀 선택','rm-pin-dialog'),groups=dialog('공개 그룹 선택','rm-groups-dialog');
        const list=node('div',null,'rm-privacy-choices');privacy.append(list);
        const groupBox=form.querySelector('[data-rm-editor-groups]');groups.append(groupBox);const done=node('button','선택 완료','rm-groups-done');done.type='button';done.onclick=()=>groups.close();groups.append(done);
        pins.append(picker);bottom.remove();
        const open=(popup,button)=>{
            active?.close();opener=button;active=popup;popup.showModal();const release=window.recordingMapOverlay.acquire(popup);
            popup.addEventListener('close',()=>{release();if(active===popup){active=null;opener?.focus({preventScroll:true});}},{once:true});
        };
        for(const [value,label] of Object.entries(labels)){
            const option=node('button',label);option.type='button';option.dataset.visibility=value;option.onclick=()=>{visibility.value=value;visibility.dispatchEvent(new Event('change',{bubbles:true}));privacy.close();if(value==='group')open(groups,trigger);};list.append(option);
        }
        trigger.onclick=()=>open(privacy,trigger);change.onclick=()=>open(pins,change);
        const update=()=>{
            const count=form.querySelectorAll('[name="group_ids[]"]:checked').length;trigger.textContent=(labels[visibility.value] || '공개 범위')+(visibility.value==='group'?' '+count:'');trigger.setAttribute('aria-label','공개 범위: '+(labels[visibility.value] || '')+' 변경');
            list.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.visibility===visibility.value)));
        };
        form.addEventListener('change',update);form.addEventListener('recording-map-profile-updated',update);form.addEventListener('recording-map-editor-closed',()=>{active?.close();update();});
        form.addEventListener('submit',event=>{if(visibility.value==='group'&&!form.querySelector('[name="group_ids[]"]:checked')){event.preventDefault();event.stopImmediatePropagation();open(groups,trigger);}},true);
        update();
    };
    const init=()=>requestAnimationFrame(()=>document.querySelectorAll('.rm-compact-editor').forEach(mount));
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

