(() => {
    const summary=(record,profile)=>{
        const enabled=key=>profile.fields?.[key]!==false;
        const photos=enabled('photos')?(record.photos || []):[];
        let info='';
        if(profile.equipment && enabled('equipment')){
            for(const [kind,label] of Object.entries(profile.kinds || {})){
                const names=(record.equipment || []).filter(item=>item.kind===kind).map(item=>item.name);
                if(names.length){info=label+' | '+names.join(', ');break;}
            }
        }
        if(profile.preset==='photo' && photos.length)info='사진 '+photos.length+'장'+(info?' / '+info:'');
        const note=(enabled('environment')?record.environment:'') || (enabled('notes')?record.notes:'') || '';
        return {photos,info,note,date:enabled('date')?record.recorded_at:'',title:record.title || profile.name};
    };
    const decorate=(article,record,profile,refresh)=>{
        const data=summary(record,profile),binaural=(profile.pin_style || record.pin_style)==='binaural';
        article.classList.add('rm-record-card');
        for(const node of article.children)if(!node.classList.contains('rm-record-media'))node.classList.add('rm-card-detail');
        if(!record.media?.playable)article.classList.add('rm-card-no-media');
        const hero=document.createElement('div'),visual=document.createElement('div'),body=document.createElement('div');
        hero.className='rm-card-hero';visual.className='rm-card-visual';body.className='rm-card-copy';
        const fallback=()=>{
            visual.replaceChildren();visual.classList.add('rm-card-placeholder');
            const image=document.createElement('img'),style={recording:'microphone',daily:'original',photo:'photo',video:'video',food:'drop',place:'slim'}[profile.preset] || 'original';
            image.src=window.recordingMapPins.marker(style,profile.pin_color || 'blue').src;image.alt=profile.name || '기록';visual.append(image);
        };
        if(binaural){
            visual.classList.add('rm-card-placeholder','rm-card-binaural');
            const pins=window.recordingMapPins,color=profile.pin_color || record.pin_color || 'coral';
            const image=document.createElement('img');image.alt='바이뉴럴 배지';image.src=pins.marker('binaural',color).src;visual.append(image);
        }else if(data.photos.length){
            const button=document.createElement('button'),image=document.createElement('img');button.type='button';button.className='rm-card-photo';button.setAttribute('aria-label',data.title+' 대표 사진 확대');
            image.src=data.photos[0].thumb || data.photos[0].src;image.alt='';image.addEventListener('error',fallback,{once:true});image.addEventListener('load',refresh,{once:true});
            button.append(image);button.addEventListener('click',()=>article.querySelector('.rm-record-photos button')?.click());visual.append(button);
        }else fallback();
        const title=document.createElement('h3');title.textContent=data.title;body.append(title);
        for(const [className,text] of [['rm-card-date',data.date],['rm-card-info',data.info],['rm-card-note',data.note]])if(text){const line=document.createElement('p');line.className=className;line.textContent=text;body.append(line);}
        hero.append(visual,body);
        article.dataset.cardKind=profile.preset;
        const themed=['food','photo','place','daily'].includes(profile.preset);
        if(themed){
            article.classList.add('rm-card-themed');
            const strip=document.createElement('div');strip.className='rm-card-strip';
            const start=profile.preset==='daily'?0:1,limit=profile.preset==='photo'?4:profile.preset==='daily'?2:3;
            data.photos.slice(start,limit).forEach((photo,index)=>{
                const button=document.createElement('button'),image=document.createElement('img');button.type='button';button.className='rm-card-extra-photo';button.setAttribute('aria-label',data.title+' 사진 '+(start+index+1)+' 확대');
                image.src=photo.thumb || photo.src;image.alt='';image.addEventListener('load',refresh,{once:true});image.addEventListener('error',()=>{button.remove();refresh();},{once:true});button.append(image);
                button.addEventListener('click',()=>article.querySelectorAll('.rm-record-photos button')[start+index]?.click());strip.append(button);
            });
            if(profile.preset==='food'){
                const badge=document.createElement('span');badge.className='rm-card-visit';badge.textContent='방문 기록';const heading=document.createElement('div');heading.className='rm-food-heading';heading.append(badge);hero.prepend(heading);
                if(strip.children.length)body.append(strip);
            }else if(profile.preset==='photo'){
                if(strip.children.length)body.append(strip);
            }else if(profile.preset==='daily'){
                const privacy={public:'전체 공개',member:'회원 공개',group:'그룹 공개',admin:'관리자 공개',private:'비공개'}[record.visibility];
                
                hero.replaceChildren(body);
                if(strip.children.length)hero.append(strip);else if(!data.photos.length)hero.append(visual);
                const note=body.querySelector('.rm-card-note');if(note)hero.append(note);
            }
        }
        article.prepend(hero);
        const actions=document.createElement('div'),toggle=document.createElement('button');actions.className='rm-card-actions';toggle.type='button';toggle.className='rm-card-toggle';toggle.textContent='자세히 보기';toggle.setAttribute('aria-expanded','false');
        const mediaRow=record.media?.playable?article.querySelector('.rm-audio-preview'):null;
        let summaryTarget=mediaRow || actions;
        if(themed && !mediaRow){
            if(profile.preset==='daily'){
                const footer=document.createElement('div');footer.className='rm-card-inline-footer';
                const note=hero.querySelector('.rm-card-note');if(note)footer.append(note);hero.append(footer);summaryTarget=footer;
            }else summaryTarget=profile.preset==='place'?actions:body;
        }
        const placeToggle=expanded=>(expanded?actions:summaryTarget).append(article.querySelector('.rm-card-route-actions') || toggle);
        toggle.addEventListener('click',()=>{
            const expanded=article.classList.toggle('rm-card-expanded');toggle.textContent=expanded?'간략히 보기':'자세히 보기';toggle.setAttribute('aria-expanded',String(expanded));placeToggle(expanded);
            const box=article.closest('.rm-map-popup');if(box)box.scrollTop=0;
            refresh();requestAnimationFrame(()=>{refresh();(article.closest('.rm-kakao-popup') || box)?.dispatchEvent(new Event('recording-map-popup-position'));});
        });
        if(record.author_nickname){
            const badge=document.createElement('span'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),head=document.createElementNS('http://www.w3.org/2000/svg','circle'),body=document.createElementNS('http://www.w3.org/2000/svg','path');
            badge.className='rm-author-indicator';badge.title=record.author_nickname;badge.tabIndex=0;badge.setAttribute('role','img');badge.setAttribute('aria-label','회원 작성: '+record.author_nickname);
            svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');head.setAttribute('cx','12');head.setAttribute('cy','7');head.setAttribute('r','4');body.setAttribute('d','M4 21v-3a8 8 0 0 1 16 0v3Z');svg.append(head,body);badge.append(svg);article.append(badge);
        }
        article.append(actions);placeToggle(false);
        const privacyModes={public:['전체 공개','<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>'],private:['비공개','<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'],member:['로그인 공개','<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3Z"/>'],admin:['관리자 공개','<path d=\"M12 3 4 6v6c0 4.6 3.2 7.8 8 9 4.8-1.2 8-4.4 8-9V6Z\"/><path d=\"m9 12 2 2 4-4\"/>'],group:['그룹 공개','<circle cx="9" cy="7" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3ZM16 4a3 3 0 0 1 0 6m2 3a6 6 0 0 1 4 5v3"/>']};
        if(privacyModes[record.admin_visibility]){
            const [label,path]=privacyModes[record.admin_visibility],badge=document.createElement('span');badge.className='rm-visibility-icon';badge.dataset.visibility=record.admin_visibility;badge.title=label;badge.tabIndex=0;badge.setAttribute('role','img');badge.setAttribute('aria-label',label);badge.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">'+path+'</svg>';article.classList.add('rm-has-visibility-icon');article.append(badge);
            const alignBadge=()=>{if(!article.isConnected)return;const heading=article.querySelector(profile.preset==='food'?'.rm-food-heading':'.rm-card-heading');if((profile.preset==='daily'||profile.preset==='food')&&!article.classList.contains('rm-card-expanded')&&heading){heading.append(badge);badge.style.position='static';return;}if(badge.parentElement!==article)article.append(badge);badge.style.position='absolute';const a=article.getBoundingClientRect(),t=toggle.getBoundingClientRect();badge.style.top=(t.top+t.height/2-a.top-12)+'px';badge.style.left=profile.preset==='photo'&&!article.classList.contains('rm-card-expanded')?(body.getBoundingClientRect().left-a.left)+'px':'0px';};
            new ResizeObserver(alignBadge).observe(article);toggle.addEventListener('click',()=>requestAnimationFrame(alignBadge));requestAnimationFrame(alignBadge);
        }
        if(profile.preset==='daily'){
            const heading=document.createElement('div');heading.className='rm-card-heading';heading.append(title);
            const privacy=body.querySelector('.rm-card-privacy');if(privacy)heading.append(privacy);body.prepend(heading);
            let observer;
            const align=()=>{
                if(!article.isConnected){observer?.disconnect();return;}
                if(article.classList.contains('rm-card-expanded'))return;
                const frame=article.closest('.rm-kakao-popup,.rm-mobile-sheet,.gm-style-iw-c');if(!frame)return;
                const box=frame.getBoundingClientRect(),head=heading.getBoundingClientRect(),scale=box.width/frame.offsetWidth || 1;
                frame.style.setProperty('--rm-card-header-y',((head.top+head.height/2-box.top)/scale)+'px');
            };
            requestAnimationFrame(()=>{align();if(article.isConnected){observer=new ResizeObserver(align);observer.observe(heading);const frame=article.closest('.rm-kakao-popup,.rm-mobile-sheet,.gm-style-iw-c');if(frame)observer.observe(frame);}});
        }

    };
    window.recordingMapCard={decorate,summary};
})();
