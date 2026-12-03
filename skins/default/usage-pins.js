(() => {
    const paths={recording:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3M8 22h8"/>',daily:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M8 2v4m8-4v4M8 10h8M8 14h5"/>',photo:'<path d="M3 7h5l2-3h4l2 3h5v13H3Z"/><circle cx="12" cy="13" r="4"/>',video:'<path d="m7 3 14 9-14 9Z"/>',food:'<path d="M4 3v7m4-7v7M2 3v5a4 4 0 0 0 8 0V3M6 12v10M18 3v19M18 3c-5 2-5 10 0 10"/>',place:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',gps:'<circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="1"/>',address:'<path d="m2 11 10-8 10 8M5 9v12h14V9M10 21v-7h4v7"/>'};
    const icon=key=>{const span=document.createElement('span');span.className='rm-usage-icon';span.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[key]+'</svg>';return span;};
    const make=(tag,text,className)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node;};
    const settings=box=>{
        const pins=window.recordingMapPins,profiles=JSON.parse(box.dataset.profiles),host=box.querySelector('[data-rm-usage-rows]');
        const heading=make('div',null,'rm-usage-row rm-usage-heading');for(const text of ['사용 용도','기본 핀','핀 색상'])heading.append(make('span',text));host.append(heading);
        for(const [key,profile] of Object.entries(profiles)){
            const row=make('div',null,'rm-usage-row');row.dataset.usage=key;
            const name=make('strong',null,'rm-usage-name');name.append(icon(key),document.createTextNode(profile.name));
            const design=make('label',null,'rm-usage-design'),preview=make('span'),select=make('select');select.name='usage_pin_style['+key+']';select.setAttribute('aria-label',profile.name+' 기본 핀');
            for(const [,keys] of pins.groups){for(const value of keys){const option=make('option',pins.styles[value]);option.value=value;select.append(option);}}select.value=profile.pin_style || box.dataset.defaultStyle || 'original';design.append(preview,select);
            const swatches=make('div',null,'rm-usage-swatches');swatches.setAttribute('role','group');swatches.setAttribute('aria-label',profile.name+' 핀 색상');
            for(const [value,[title,color]] of Object.entries(pins.colors)){
                const label=make('label'),input=make('input'),disc=make('span','✓');input.type='radio';input.name='usage_pin_color['+key+']';input.value=value;input.checked=value===(profile.pin_color || box.dataset.defaultColor || 'coral');input.setAttribute('aria-label',profile.name+' '+title);disc.style.backgroundColor=color;label.title=title;label.append(input,disc);swatches.append(label);
            }
            const paint=()=>preview.replaceChildren(pins.marker(select.value,swatches.querySelector('input:checked').value));select.addEventListener('change',paint);swatches.addEventListener('change',paint);paint();row.append(name,design,swatches);host.append(row);
        }
        const form=box.closest('form'),mark=()=>host.querySelectorAll('[data-usage]').forEach(row=>row.classList.toggle('is-selected',row.dataset.usage===form.elements.namedItem('preset').value));form.elements.namedItem('preset').addEventListener('change',mark);mark();
    };
    const quick=box=>{
        const form=box.closest('form'),field=name=>form.elements.namedItem(name),grid=box.querySelector('.rm-record-profile-grid');grid.hidden=true;
        const host=make('div',null,'rm-usage-quick');grid.after(host);const buttons=[];
        const group=(name,title,choices)=>{
            const section=make('div',null,'rm-usage-section');section.append(make('div',title,'rm-usage-caption'));const options=make('div',null,name==='record_preset'?'rm-usage-buttons':'rm-location-buttons');options.setAttribute('role','group');options.setAttribute('aria-label',title);
            for(const [value,label] of choices){const button=make('button');button.type='button';button.title=name==='record_preset'?JSON.parse(box.dataset.presets)[value].name:label;button.setAttribute('aria-label',button.title);button.append(icon(value),make('span',label));button.onclick=()=>{field(name).value=value;field(name).dispatchEvent(new Event('change',{bubbles:true}));};buttons.push({button,name,value});options.append(button);}section.append(options);host.append(section);
        };
        group('record_preset','기록 용도',[['recording','녹음'],['daily','일상'],['photo','사진'],['video','영상'],['food','맛집'],['place','장소']]);
        group('record_location_mode','위치 입력 기준',[['gps','GPS 중심'],['address','주소 중심']]);
        const note=make('div',null,'rm-usage-applied');note.setAttribute('role','status');box.append(note);
        const update=()=>{
            buttons.forEach(({button,name,value})=>button.setAttribute('aria-pressed',String(field(name).value===value)));
            const picker=form.querySelector('[data-rm-pin-picker]'),profiles=JSON.parse(box.dataset.presets),profile=profiles[field('record_preset').value];if(!picker||!profile||!window.recordingMapPins)return;
            const style=field('pin_style')?.value || picker.dataset.defaultStyle,color=field('pin_color')?.value || picker.dataset.defaultColor;
            const inherited=style===(profile.pin_style || picker.dataset.defaultStyle)&&color===(profile.pin_color || picker.dataset.defaultColor);
            note.replaceChildren(window.recordingMapPins.marker(style,color),make('span',profile.name+(inherited?' 기본 핀 적용':' · 개별 핀 적용')));
        };
        form.addEventListener('recording-map-profile-updated',update);form.addEventListener('change',update);requestAnimationFrame(update);
    };
    const init=()=>{document.querySelectorAll('[data-rm-usage-settings]').forEach(settings);document.querySelectorAll('[data-rm-record-profile]').forEach(quick);};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
