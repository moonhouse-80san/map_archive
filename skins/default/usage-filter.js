(() => {
    const names={recording:'녹음',video:'영상',daily:'일상',photo:'사진',food:'맛집',place:'장소'};
    const paths={recording:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3M8 22h8"/>',daily:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M8 2v4m8-4v4M8 10h8M8 14h5"/>',photo:'<path d="M3 7h5l2-3h4l2 3h5v13H3Z"/><circle cx="12" cy="13" r="4"/>',video:'<path d="m7 3 14 9-14 9Z"/>',food:'<path d="M4 3v7m4-7v7M2 3v5a4 4 0 0 0 8 0V3M6 12v10M18 3v19M18 3c-5 2-5 10 0 10"/>',place:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'};
    const create=(root,onChange)=>{
        const config=JSON.parse(root.dataset.rmFilterMenu || '{}');
        if(config.enabled===false || root.dataset.adminEditor==='Y')return {value:()=>''};
        const selected=new Set((config.items || []).filter(key=>Object.hasOwn(names,key)));
        const nav=document.createElement('nav');nav.className='rm-usage-filter';nav.setAttribute('aria-label','기록 용도 필터');
        for(const [key,name] of Object.entries(names)){
            if(!config.items.includes(key))continue;
            const button=document.createElement('button');button.type='button';button.dataset.usage=key;
            button.setAttribute('aria-label',name+' 기록 표시');button.setAttribute('aria-pressed','true');button.title=name+' 기록 표시/숨기기';
            button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[key]+'</svg>';
            const label=document.createElement('span');label.textContent=name;button.append(label);
            button.addEventListener('click',()=>{if(selected.has(key))selected.delete(key);else selected.add(key);button.setAttribute('aria-pressed',String(selected.has(key)));onChange();});nav.append(button);
        }
        for(const name of ['wheel','pointerdown','mousedown','dblclick','touchstart','touchmove'])nav.addEventListener(name,event=>event.stopPropagation(),{passive:true});
        root.append(nav);
        return {value:()=>selected.size===Object.keys(names).length?'':(Array.from(selected).join(',') || 'none')};
    };
    window.recordingMapUsageFilter={create};
})();
