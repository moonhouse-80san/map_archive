(() => {
    const styles = {original:'기준 핀',drop:'기본 물방울',slim:'슬림 포인터',wave:'사운드 웨이브',microphone:'마이크 배지',binaural:'바이뉴럴 배지',record:'레코드 디스크',headphones:'헤드폰 실드',outline:'라인 핀',dot:'미니멀 도트',video:'영상 배지',play_outline:'라인 플레이',camera:'카메라 핀',photo:'사진 프레임 배지',photo_outline:'라인 포토',photo_square:'사진 썸네일 사각',photo_circle:'사진 썸네일 원형',calendar_pin:'달력 핀',palette_pin:'아트 팔레트',shopping_pin:'쇼핑백 핀',movie_pin:'비디오 카메라',coffee_pin:'커피 핀',mic_pin:'라운드 마이크',dining_pin:'식사 핀'};
    const groups = [["기본형",["original","drop","slim","outline","dot"]],["녹음",["wave","microphone","binaural","mic_pin","record","headphones"]],["사진",["camera","photo","photo_outline","photo_square","photo_circle"]],["영상",["video","play_outline","movie_pin"]],["일상 / 이벤트",["calendar_pin","palette_pin","shopping_pin"]],["맛집 / 카페",["dining_pin","coffee_pin"]]];
    const colors = {coral:['코랄','#e94e35'],blue:['파랑','#3479b7'],green:['초록','#259477'],amber:['노랑','#FFC928'],purple:['보라','#8367bb'],pink:['네온 핑크','#FF3D9A'],mint:['네온 민트','#5FFFD2']};
    const sizes={smaller2:0.6,smaller1:0.8,normal:1,larger1:1.2,larger2:1.4,larger3:1.6,larger4:1.8,larger5:2,larger6:2.2,larger7:2.4,larger8:2.6,larger9:2.8,larger10:3};
    const svg = (style, color) => {
        const c = (colors[color] || colors.coral)[1];
        const drop = `<path d="M32 88C25 76 6 58 6 34a26 26 0 1 1 52 0c0 24-19 42-26 54Z" fill="${c}" stroke="white" stroke-width="4"/>`;
        let body = drop;
        switch (style) {
            case 'video': body = `<path d="m23 59 9 29 9-29" fill="${c}" stroke="white" stroke-width="4"/><rect x="4" y="4" width="56" height="58" rx="16" fill="${c}" stroke="white" stroke-width="4"/><rect x="14" y="20" width="36" height="26" rx="7" fill="white" fill-opacity=".18"/><path d="m26 20 19 14-19 14Z" fill="white" stroke="white" stroke-linejoin="round" stroke-width="2"/>`; break;
            case 'play_outline': body = `<path d="M32 88C25 76 6 58 6 34a26 26 0 1 1 52 0c0 24-19 42-26 54Z" fill="white" stroke="white" stroke-width="4"/><path d="M32 84C24 72 9 55 9 34a23 23 0 1 1 46 0c0 21-15 38-23 50Z" fill="${c}" fill-opacity=".09" stroke="${c}" stroke-width="2.5"/><path d="m25 21 20 13-20 13Z" fill="${c}"/>`; break;
            case 'camera': body = `<path d="M32 88C25 76 6 58 6 34a26 26 0 1 1 52 0c0 24-19 42-26 54Z" fill="${c}" stroke="white" stroke-width="4"/><path d="M13 25h10l4-6h12l4 6h8v24H13Z" fill="none" stroke="white" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="36" r="8" fill="none" stroke="white" stroke-width="3"/><circle cx="45" cy="30" r="1.5" fill="white"/>`; break;
            case 'photo': body = `<path d="m23 59 9 29 9-29" fill="${c}" stroke="white" stroke-width="4"/><rect x="4" y="4" width="56" height="58" rx="16" fill="${c}" stroke="white" stroke-width="4"/><rect x="15" y="18" width="34" height="31" rx="4" fill="none" stroke="white" stroke-width="3"/><circle cx="25" cy="27" r="3" fill="white"/><path d="m17 43 10-11 8 9 6-6 6 8" fill="none" stroke="white" stroke-width="3" stroke-linejoin="round"/>`; break;
            case 'photo_outline': body = `<path d="M32 88C25 76 6 58 6 34a26 26 0 1 1 52 0c0 24-19 42-26 54Z" fill="white" stroke="white" stroke-width="4"/><path d="M32 84C24 72 9 55 9 34a23 23 0 1 1 46 0c0 21-15 38-23 50Z" fill="${c}" fill-opacity=".09" stroke="${c}" stroke-width="2.5"/><rect x="15" y="18" width="34" height="31" rx="4" fill="none" stroke="${c}" stroke-width="3"/><circle cx="25" cy="27" r="3" fill="${c}"/><path d="m17 43 10-11 8 9 6-6 6 8" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`; break;
            case 'photo_square': body=`<path d="m24 60 8 26 8-26" fill="${c}" stroke="white" stroke-width="4"/><rect x="4" y="4" width="56" height="58" rx="12" fill="${c}" stroke="white" stroke-width="4"/><rect x="11" y="11" width="42" height="44" rx="6" fill="#edf2f6"/><path d="m15 44 12-14 9 10 7-6 7 12M22 21h1" fill="none" stroke="#8b9cad" stroke-width="3"/>`; break;
            case 'photo_circle': body=`<path d="M32 56v30" stroke="white" stroke-width="8"/><path d="M32 56v30" stroke="${c}" stroke-width="4"/><circle cx="32" cy="30" r="28" fill="${c}" stroke="white" stroke-width="4"/><circle cx="32" cy="30" r="21" fill="#edf2f6"/><path d="m16 40 12-14 9 10 7-6 5 10M23 20h1" fill="none" stroke="#8b9cad" stroke-width="3"/>`; break;
            case 'drop': body += '<circle cx="32" cy="34" r="15" fill="white" opacity=".5"/>'; break;
            case 'slim': body = `<path d="M30 48h4l-2 40Z" fill="${c}" stroke="white" stroke-width="2"/><circle cx="32" cy="28" r="20" fill="${c}" stroke="white" stroke-width="4"/><circle cx="32" cy="28" r="7" fill="white"/>`; break;
            case 'wave': body += '<path d="M18 30v10m7-18v26m7-33v40m7-33v26m7-18v10" stroke="white" stroke-width="4" stroke-linecap="round"/>'; break;
            case 'microphone': body = `<path d="m23 59 9 29 9-29" fill="${c}" stroke="white" stroke-width="4"/><rect x="4" y="4" width="56" height="58" rx="16" fill="${c}" stroke="white" stroke-width="4"/><g fill="none" stroke="white" stroke-width="3" stroke-linecap="round"><rect x="26" y="15" width="12" height="24" rx="6"/><path d="M19 30v5a13 13 0 0 0 26 0v-5M32 48v7m-8 0h16"/></g>`; break;
            case 'binaural': body = `<path d="m23 59 9 29 9-29" fill="${c}" stroke="white" stroke-width="4"/><rect x="4" y="4" width="56" height="58" rx="16" fill="${c}" stroke="white" stroke-width="4"/><g fill="none" stroke="white" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M32 11C29 11 26.7 14 24.2 17.3 20.5 22.2 20.2 27.9 20 34.6c-.2 7.3-1 13.8 4.2 17.6 4.2 3.1 11.4 3.1 15.6 0 5.2-3.8 4.4-10.3 4.2-17.6-.2-6.7-.5-12.4-4.2-17.3C37.3 14 35 11 32 11Z"/><path d="M29.5 17.2c-.7-1.4 1.2-3.8 2.5-3.8s3.2 2.4 2.5 3.8M30.7 19.2c.3 3.4-2.2 3.7-4.8 4.3-1.4.3-2.9 1-4 2M33.3 19.2c-.3 3.4 2.2 3.7 4.8 4.3 1.4.3 2.9 1 4 2M26 23.5c-1-.4-2.1-.4-3.1.1M38 23.5c1-.4 2.1-.4 3.1.1"/><path d="M20.1 29c-2-.5-3.7 3.4-4.1 6.9-.4 3.1 1 4.5 3.5 1.7m.5-6.4c-1.8.4-2.3 2.7-1.7 4.1m1.6-1.1-2 3M43.9 29c2-.5 3.7 3.4 4.1 6.9.4 3.1-1 4.5-3.5 1.7m-.5-6.4c1.8.4 2.3 2.7 1.7 4.1m-1.6-1.1 2 3"/><path d="M15.7 31c-3.2 1-3.2 5.6 0 6.6M14.7 28.7c-6.2 1.4-6.2 10.2 0 11.6M13.7 26c-9.2 1.8-9.2 15.2 0 17M48.3 31c3.2 1 3.2 5.6 0 6.6M49.3 28.7c6.2 1.4 6.2 10.2 0 11.6M50.3 26c9.2 1.8 9.2 15.2 0 17"/></g>`; break;
            case 'record': body = `<path d="m22 58 10 30 10-30" fill="${c}" stroke="white" stroke-width="4"/><circle cx="32" cy="32" r="28" fill="${c}" stroke="white" stroke-width="4"/><g fill="none" stroke="white" opacity=".45"><circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="16"/></g><circle cx="32" cy="32" r="9" fill="white"/><circle cx="32" cy="32" r="3" fill="${c}"/>`; break;
            case 'headphones': body = `<path d="M5 6h54v41L32 88 5 47Z" fill="${c}" stroke="white" stroke-width="4"/><path d="M17 38v-6a15 15 0 0 1 30 0v6" fill="none" stroke="white" stroke-width="4"/><rect x="14" y="33" width="9" height="17" rx="4" fill="white"/><rect x="41" y="33" width="9" height="17" rx="4" fill="white"/>`; break;
            case 'outline': body = `<path d="M32 88C25 76 6 58 6 34a26 26 0 1 1 52 0c0 24-19 42-26 54Z" fill="white" stroke="white" stroke-width="4"/><path d="M32 84C24 72 9 55 9 34a23 23 0 1 1 46 0c0 21-15 38-23 50Z" fill="${c}" fill-opacity=".1" stroke="${c}" stroke-width="2.5"/><circle cx="32" cy="34" r="10" fill="${c}"/>`; break;
            case 'dot': body = `<path d="M32 45v43" stroke="white" stroke-width="6"/><path d="M32 45v43" stroke="${c}" stroke-width="2"/><circle cx="32" cy="28" r="18" fill="white"/><circle cx="32" cy="28" r="15" fill="${c}" fill-opacity=".25"/><circle cx="32" cy="28" r="10" fill="${c}"/><circle cx="32" cy="28" r="3" fill="white"/>`; break;
        }
        const symbols={"calendar_pin":"<rect x=\"17\" y=\"21\" width=\"30\" height=\"27\" rx=\"4\" fill=\"none\" stroke=\"white\" stroke-width=\"3\"/><path d=\"M17 29h30M24 17v9m16-9v9\" stroke=\"white\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M24 35h4m8 0h4m-16 7h4m8 0h4\" stroke=\"white\" stroke-width=\"3\"/>","palette_pin":"<path d=\"M47 21c-8-9-26-5-31 6-6 13 2 24 14 22 7-1 4-6 7-9 3-3 9 0 12-6 2-5 1-9-2-13Z\" fill=\"white\"/><g fill=\"PIN_COLOR\"><circle cx=\"25\" cy=\"27\" r=\"3\"/><circle cx=\"35\" cy=\"23\" r=\"3\"/><circle cx=\"21\" cy=\"36\" r=\"3\"/><circle cx=\"29\" cy=\"43\" r=\"3\"/><circle cx=\"43\" cy=\"29\" r=\"4\"/></g>","shopping_pin":"<rect x=\"17\" y=\"28\" width=\"30\" height=\"26\" rx=\"3\" fill=\"white\"/><path d=\"M24 29v-7a8 8 0 0 1 16 0v7\" fill=\"none\" stroke=\"white\" stroke-width=\"3\"/>","movie_pin":"<rect x=\"14\" y=\"24\" width=\"26\" height=\"24\" rx=\"4\" fill=\"white\"/><path d=\"m39 31 12-7v24l-12-7Z\" fill=\"white\"/>","coffee_pin":"<path d=\"M16 31h29v9a12 12 0 0 1-12 12h-5a12 12 0 0 1-12-12Z\" fill=\"white\"/><path d=\"M44 33h4a6 6 0 0 1 0 12h-6M14 56h34M25 16c-6 5 6 5 0 11m10-11c-6 5 6 5 0 11\" fill=\"none\" stroke=\"white\" stroke-width=\"3\" stroke-linecap=\"round\"/>","mic_pin":"<rect x=\"25\" y=\"16\" width=\"14\" height=\"28\" rx=\"7\" fill=\"white\"/><path d=\"M19 32v6a13 13 0 0 0 26 0v-6M32 51v10m-9 0h18\" fill=\"none\" stroke=\"white\" stroke-width=\"3.5\" stroke-linecap=\"round\"/>","dining_pin":"<path d=\"M18 19v14m6-14v14m-12-14v13a9 9 0 0 0 18 0V19M21 41v20M45 42v19\" fill=\"none\" stroke=\"white\" stroke-width=\"4\" stroke-linecap=\"round\"/><ellipse cx=\"45\" cy=\"29\" rx=\"8\" ry=\"13\" fill=\"white\"/>"};
        if(symbols[style])body=`<path d="M32 86C25 75 2 54 2 33a30 30 0 0 1 60 0c0 21-23 42-30 53Z" fill="${c}" stroke="white" stroke-width="4" stroke-linejoin="round"/><path d="M7 33a25 25 0 0 1 50 0" fill="none" stroke="white" stroke-opacity=".22" stroke-width="3"/>`+symbols[style].replaceAll('PIN_COLOR',c);
        const ink = color === 'mint' ? '#176B58' : color === 'amber' ? '#745000' : '';
        if(ink){
            const shells={drop:1,slim:2,wave:1,microphone:2,binaural:2,record:2,headphones:1,outline:2,dot:5,video:2,play_outline:2,camera:1,photo:2,photo_outline:2};
            const count=symbols[style] ? 2 : shells[style];
            if(count){
                let offset=0;
                for(let index=0;index<count;index++)offset=body.indexOf('/>',offset)+2;
                let icon=body.slice(offset).replaceAll('white',ink);
                if(['outline','play_outline','photo_outline'].includes(style))icon=icon.replaceAll(c,ink);
                body=body.slice(0,offset)+icon;
            }
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="44" viewBox="0 0 64 88">${body}</svg>`;
    };
    const marker = (style, color, size = '', thumbnail = '') => {
        const image = document.createElement('img'); image.className = 'rm-pin-image'; image.dataset.pinStyle=style || 'original'; image.src = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg(style,color));
        if (sizes[size]) image.style.setProperty('--rm-pin-scale',String(sizes[size]));
        const hex=(colors[color] || colors.coral)[1],rgb=[1,3,5].map(offset=>parseInt(hex.slice(offset,offset+2),16));
        image.style.setProperty('--rm-tag-background',`rgba(${rgb.map(value=>Math.round(value*.22+255*.78)).join(',')},.76)`);
        image.style.setProperty('--rm-tag-color',`rgb(${rgb.map(value=>Math.round(value*.55)).join(',')})`);
        if(['photo_square','photo_circle'].includes(style) && thumbnail)image.dataset.thumbnail=thumbnail;
        image.width = 32; image.height = 44; image.alt = ''; image.draggable = false; image.setAttribute('aria-hidden','true'); return image;
    };
    const refresh = box => {
        const form = box.closest('form'), selected = form.elements.namedItem('pin_color').value || box.dataset.defaultColor || 'coral';
        box.querySelectorAll('[data-pin-preview]').forEach(image => { image.src = marker(image.dataset.pinPreview,selected).src; });
        const style = form.elements.namedItem('pin_style').value || box.dataset.defaultStyle || 'original';
        const size=form.elements.namedItem('pin_size')?.value || '';
        box.querySelectorAll('[data-size-preview]').forEach(image=>{image.src=marker(style,selected).src;image.style.width=(19.2*(sizes[size] || Number(box.dataset.defaultScale) || 1))+'px';image.style.height=(26.4*(sizes[size] || Number(box.dataset.defaultScale) || 1))+'px';});
        const output = box.querySelector('.rm-pin-result'); output.replaceChildren(marker(style,selected),document.createTextNode(`${styles[style] || styles.original} / ${(colors[selected] || colors.coral)[0]}`));
    };
    const sync = (form, style, color, size, front = false) => {
        if(form.elements.namedItem('pin_front'))form.elements.namedItem('pin_front').checked=front===true;
        if(size!==undefined && form.elements.namedItem('pin_size'))form.elements.namedItem('pin_size').value=size;
        form.querySelectorAll('[name=pin_style]').forEach(input => {input.checked = input.value === style;});
        form.querySelectorAll('[name=pin_color]').forEach(input => {input.checked = input.value === color;});
        form.querySelectorAll('[data-rm-pin-picker]').forEach(refresh);
    };
    const mount = box => {
        if (box.dataset.ready) return; box.dataset.ready = 'Y';
        const global = box.dataset.default === 'Y', style = box.dataset.style || (global ? 'original' : ''), color = box.dataset.color || (global ? 'coral' : '');
        const markerField = document.createElement('input'); markerField.type = 'hidden'; markerField.name = 'pin_form'; markerField.value = 'Y'; box.append(markerField);
        for (const [name,title,values,selected] of [['pin_style','핀 디자인',styles,style],['pin_color','핀 색상',colors,color]]) {
            const field = document.createElement('fieldset'), legend = document.createElement('legend'); legend.textContent = title; field.className = name === 'pin_style' ? 'rm-pin-styles' : 'rm-pin-colors'; field.append(legend);
            const choices = global ? (name==='pin_style'?groups.flatMap(([,keys])=>keys.map(key=>[key,styles[key]])):Object.entries(values)) : [['','기본 설정 사용'],...(name==='pin_style'?groups.flatMap(([,keys])=>keys.map(key=>[key,styles[key]])):Object.entries(values))];
            for (const [value,label] of choices) {
                const item = document.createElement('label'), input = document.createElement('input'), content = document.createElement('span'); input.type = 'radio'; input.name = name; input.value = value; input.checked = input.defaultChecked = selected === value;
                if (value === '') item.className = 'rm-pin-inherit';
                if (name === 'pin_style' && value) {const image = marker(value,color || box.dataset.defaultColor); image.dataset.pinPreview = value; content.append(image);}
                if (name === 'pin_color' && value) {const swatch = document.createElement('i'); swatch.style.backgroundColor = label[1]; swatch.setAttribute('aria-hidden','true'); content.append(swatch);}
                const caption = Array.isArray(label) ? label[0] : label; input.setAttribute('aria-label',caption); item.title = caption;
                if ((name !== 'pin_color' && box.dataset.compact !== 'Y') || value === '') content.append(document.createTextNode(caption)); item.append(input,content); field.append(item);
            }
            box.append(field);
        }
        if(box.dataset.recordSize==='Y'){
            const label=document.createElement('label'),select=document.createElement('select'),preview=document.createElement('img');label.className='rm-pin-size';label.append(document.createTextNode('핀 크기 '));select.name='pin_size';select.setAttribute('aria-label','기록 핀 크기');
            for(const [value,title] of [['','지도 기본값 사용'],...Object.entries(sizes).map(([key,scale])=>[key,Math.round(scale*100)+'%'])]){const option=document.createElement('option');option.value=value;option.textContent=title;select.append(option);}
            select.value=box.dataset.size || '';preview.dataset.sizePreview='Y';preview.alt='선택한 핀 크기 미리보기';label.append(select,preview);box.append(label);
            const priority=document.createElement('label'),check=document.createElement('input'),present=document.createElement('input');
            priority.className='rm-pin-priority';check.type='checkbox';check.name='pin_front';check.value='Y';present.type='hidden';present.name='pin_front_form';present.value='Y';
            priority.append(check,document.createTextNode('다른 핀보다 위에 표시'));box.append(priority,present);
        }
        const output = document.createElement('div'); output.className = 'rm-pin-result'; output.setAttribute('aria-live','polite'); box.append(output);
        box.addEventListener('change',()=>refresh(box)); refresh(box);
    };
    const counted=image=>{
        const box=document.createElement('span'),badge=document.createElement('span');
        box.className='rm-pin-image rm-counted-pin';box.dataset.pinStyle=image.dataset.pinStyle;box.style.cssText=image.style.cssText;
        image.className='rm-counted-image';image.style.removeProperty('--rm-pin-scale');badge.className='rm-pin-occluded';badge.hidden=true;box.append(image,badge);
        if(image.dataset.thumbnail){const photo=document.createElement('img');photo.className='rm-pin-thumbnail';photo.src=image.dataset.thumbnail;photo.alt='';photo.draggable=false;photo.decoding='async';photo.onerror=()=>photo.remove();box.append(photo);}
        return box;
    };
    const tagged=(image,text)=>{
        if(!text)return image;
        const box=document.createElement('span'),caption=document.createElement('span');
        box.className='rm-pin-image rm-tagged-pin';box.dataset.pinStyle=image.dataset.pinStyle;
        box.style.cssText=image.style.cssText;image.className='rm-tagged-image';image.style.removeProperty('--rm-pin-scale');
        caption.className='rm-pin-tags';caption.textContent=text;box.append(image,caption);return box;
    };
    window.recordingMapPins = {marker,counted,tagged,svg,sync,styles,colors,groups};
    const mountSizePreview = select => {
        if(select.dataset.previewReady)return;select.dataset.previewReady='Y';
        const form=select.closest('form'),box=document.createElement('span'),visual=document.createElement('span'),caption=document.createElement('span');
        box.className='rm-admin-size-preview';visual.className='rm-admin-size-visual';caption.setAttribute('aria-live','polite');box.append(visual,caption);select.after(box);
        const update=()=>{
            const scale=sizes[select.value] || 1;visual.replaceChildren();
            if(select.dataset.rmSizePreview==='pin'){
                const image=marker(form.elements.namedItem('pin_style')?.value || 'original',form.elements.namedItem('pin_color')?.value || 'coral');
                image.style.setProperty('width',(19.2*scale)+'px','important');image.style.setProperty('height',(26.4*scale)+'px','important');image.style.setProperty('flex-basis','auto');visual.append(image);
            }else{
                const circle=document.createElement('span');circle.className='rm-admin-cluster-preview';circle.textContent='12';
                circle.style.width=circle.style.height=(21*scale)+'px';circle.style.borderWidth=(1.5*scale)+'px';circle.style.fontSize=(10*scale)+'px';visual.append(circle);
            }
            caption.textContent='미리보기 '+Math.round(scale*100)+'%';
        };
        form.addEventListener('change',update);form.addEventListener('reset',()=>requestAnimationFrame(update));update();
    };
    const init = () => {document.querySelectorAll('[data-rm-pin-picker]').forEach(mount);document.querySelectorAll('[data-rm-size-preview]').forEach(mountSizePreview);};
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
