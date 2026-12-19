(() => {
    let activeAudio = null, floating = null, floatingOwner = null, releasePosition = null, returnFocus = null, releaseScroll = null, releaseEmbed = null;
    const playIcon = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
    const pauseIcon = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 5h4v14H7zm6 0h4v14h-4z" fill="currentColor"/></svg>';
    const closeFloating = (restore = true) => {
        if (!floating) return;
        if (activeAudio && floating.contains(activeAudio)) { activeAudio.pause(); activeAudio = null; }
        releasePosition?.(); releasePosition = null; releaseEmbed?.(); releaseEmbed=null;
        floating.remove(); floating = null; floatingOwner = null;
        releaseScroll?.(); releaseScroll = null;
        if (restore && returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
    };
    const stopAll = () => { activeAudio?.pause(); activeAudio = null; closeFloating(false); };
    const stopPopup = () => { if (floatingOwner) closeFloating(false); if (activeAudio && !floating?.contains(activeAudio)) { activeAudio.pause(); activeAudio = null; } };
    const parse = value => {
        const url = new URL(value.trim());
        if (url.protocol !== 'https:' || url.username || url.password || url.port || value.length > 2048) throw new Error('유효한 HTTPS 음원 링크를 입력해 주세요.');
        const host = url.hostname.toLowerCase(), path = url.pathname;
        if (['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(host)) {
            const match = path.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
            const id = match?.[1] || (host === 'youtu.be' ? path.replace(/^\/|\/$/g,'') : url.searchParams.get('v'));
            if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) throw new Error('유튜브 영상 링크를 확인해 주세요.');
            return {type:'youtube',id,playable:true,locked:false};
        }
        if (['drive.google.com','drive.usercontent.google.com'].includes(host)) {
            const id = path.match(/\/file\/d\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1] || url.searchParams.get('id');
            if (!/^[A-Za-z0-9_-]{10,128}$/.test(id || '')) throw new Error('구글 드라이브 파일 링크를 확인해 주세요.');
            const query = new URLSearchParams({id,export:'download',confirm:'t'}), key = url.searchParams.get('resourcekey');
            if (key) { if (!/^[A-Za-z0-9_-]{1,200}$/.test(key)) throw new Error('구글 드라이브 공유 링크를 확인해 주세요.'); query.set('resourcekey',key); }
            return {type:'drive',src:'https://drive.google.com/file/d/'+id+'/preview'+(key?'?resourcekey='+encodeURIComponent(key):''),playable:true,locked:false};
        }
        if (['freesound.org','www.freesound.org'].includes(host)) {
            const id=path.match(/^\/(?:people\/[^/]+\/sounds\/|s\/|embed\/sound\/iframe\/)([1-9][0-9]{0,11})(?:\/(?:simple\/(?:small|medium|large)\/?)?)?$/)?.[1];
            if(!id)throw new Error('프리사운드 사운드 링크를 확인해 주세요.');
            return {type:'freesound',id,src:'https://freesound.org/embed/sound/iframe/'+id+'/simple/large/',playable:true,locked:false};
        }
        if(['soundcloud.com','www.soundcloud.com','m.soundcloud.com','api.soundcloud.com'].includes(host)){
            const valid=host==='api.soundcloud.com'?/^\/tracks\/[1-9][0-9]*\/?$/.test(path):/^\/[A-Za-z0-9_-]+\/(?:sets\/)?[A-Za-z0-9_-]+(?:\/s-[A-Za-z0-9]+)?\/?$/.test(path);
            if(!valid)throw new Error('사운드클라우드 곡 또는 재생목록의 전체 주소를 입력해 주세요.');
            return {type:'soundcloud',src:url.href,playable:true,locked:false};
        }
        if(['on.soundcloud.com','soundcloud.app.goo.gl'].includes(host))throw new Error('단축 주소 대신 사운드클라우드 곡 페이지의 전체 주소를 입력해 주세요.');
        return {type:'direct',src:url.href,playable:true,locked:false};
    };
    const anchorWindow = (panel, owner) => {
        floatingOwner = owner; panel.classList.add('rm-media-anchored');
        const position = () => {
            if (!owner.isConnected) { closeFloating(false); return; }
            const bounds = owner.getBoundingClientRect(), viewport = window.visualViewport;
            const left = (viewport?.offsetLeft || 0) + 16, top = (viewport?.offsetTop || 0) + 16;
            const width = viewport?.width || innerWidth, height = viewport?.height || innerHeight;
            panel.style.width = Math.min(bounds.width, width - 32) + 'px';
            panel.style.maxHeight = Math.max(200, height - 32) + 'px';
            panel.style.left = Math.max(left, Math.min(bounds.left, left + width - 32 - panel.getBoundingClientRect().width)) + 'px';
            const panelHeight = panel.getBoundingClientRect().height;
            const above = bounds.top - panelHeight - 8;
            const minimumTop = top + (['drive','freesound','soundcloud'].includes(panel.dataset.kind) ? 34 : 0);
            panel.style.top = Math.max(minimumTop, Math.min(above >= minimumTop ? above : bounds.top + 56, top + height - 32 - panelHeight)) + 'px';
        };
        const observer = new ResizeObserver(position); observer.observe(owner); observer.observe(panel);
        owner.addEventListener('recording-map-popup-position',position);
        window.addEventListener('resize',position); window.addEventListener('scroll',position,true);
        window.visualViewport?.addEventListener('resize',position); window.visualViewport?.addEventListener('scroll',position);
        releasePosition = () => { owner.removeEventListener('recording-map-popup-position',position); observer.disconnect(); window.removeEventListener('resize',position); window.removeEventListener('scroll',position,true); window.visualViewport?.removeEventListener('resize',position); window.visualViewport?.removeEventListener('scroll',position); };
        position();
    };
    const openWindow = (source, title, preview = false, owner = null) => {
        stopAll(); returnFocus = document.activeElement;
        const panel = document.createElement('aside'); panel.className = 'rm-media-window'; panel.dataset.kind = source.type;
        const opacityRoot = owner?.closest('.recording-map') || document.querySelector('.recording-map');
        if (opacityRoot) for (const key of ['--rm-youtube-opacity','--rm-sound-opacity']) panel.style.setProperty(key,getComputedStyle(opacityRoot).getPropertyValue(key).trim());
        panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','false'); panel.setAttribute('aria-label',source.type === 'youtube' ? '유튜브 재생' : '음원 재생 확인');
        const head = document.createElement('div'); head.className = 'rm-media-window-head';
        const heading = document.createElement('h2'); heading.textContent = title || '음원 재생';
        const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.classList.add('rm-close-icon'); close.setAttribute('aria-label','재생 창 닫기'); close.addEventListener('click',()=>closeFloating());
        head.append(heading,close); panel.append(head); document.body.append(panel); floating = panel;
        if (source.type === 'drive') {
            heading.hidden = true; close.textContent = '×'; close.title = '재생 창 닫기';
            const iframe = document.createElement('iframe'); iframe.src = source.preview || source.src;
            iframe.title = title || '구글 드라이브 음원'; iframe.allow = 'autoplay'; iframe.referrerPolicy = 'strict-origin-when-cross-origin';
            panel.append(iframe);
        } else if (source.type === 'freesound') {
            heading.hidden=true;close.textContent='×';close.title='재생 창 닫기';
            const status=document.createElement('p');status.className='rm-freesound-status';status.textContent='프리사운드 음원을 불러오는 중입니다.';status.setAttribute('role','status');panel.append(status);
            const url=source.resolve?new URL(source.resolve,location.href):new URL(location.href);
            if(!source.resolve){url.searchParams.set('act','dispMap_archiveAudio');url.searchParams.set('media_url','https://freesound.org/s/'+source.id+'/');}
            const request=new AbortController();releaseEmbed=()=>request.abort();
            fetch(url,{credentials:'same-origin',cache:'no-store',signal:request.signal,headers:{Accept:'application/json'}}).then(response=>response.json()).then(data=>{
                if(!panel.isConnected)return;if(data.error||!data.src)throw new Error(data.message || '음원을 불러오지 못했습니다.');status.remove();
                const player=create({...data,locked:source.locked,freesoundNative:true},title);panel.append(player);mountVisuals(panel,player,data.visuals,source.photo);
            }).catch(error=>{if(error.name!=='AbortError'&&panel.isConnected)status.textContent=error.message || '프리사운드 연결을 확인해 주세요.';});
        } else if(source.type==='soundcloud'){
            heading.hidden=true;close.textContent='×';close.title='재생 창 닫기';
            const iframe=document.createElement('iframe'),query=new URLSearchParams({url:source.src,auto_play:'false',hide_related:'true',show_comments:'false',show_reposts:'false',show_teaser:'false',visual:'false',show_artwork:'false',show_user:'false',show_playcount:'false',sharing:'false',buying:'false',download:'false',color:'#3479b7'});
            iframe.src='https://w.soundcloud.com/player/?'+query.toString();iframe.title=title || '사운드클라우드 음원';iframe.allow='autoplay';iframe.setAttribute('scrolling','no');iframe.referrerPolicy='strict-origin-when-cross-origin';panel.append(iframe);
        } else if (source.type === 'youtube') {
            const iframe = document.createElement('iframe'); iframe.src = 'https://www.youtube.com/embed/'+source.id+'?autoplay=1&playsinline=1&rel=0';
            iframe.title = title || '유튜브 영상'; iframe.allow = 'autoplay; encrypted-media; picture-in-picture'; iframe.allowFullscreen = true; iframe.referrerPolicy = 'strict-origin-when-cross-origin';
            panel.append(iframe);
        } else {
            const player = create(source, title); panel.append(player);
            if (preview) player.querySelector('.rm-audio-play').click();
        }
        panel.addEventListener('keydown',event=>{if(event.key === 'Escape'){event.stopPropagation();closeFloating();}});
        releaseScroll=window.recordingMapOverlay.acquire(panel);
        if (owner) anchorWindow(panel,owner);
        close.focus({preventScroll:true}); return panel;
    };
    const mountVisuals=(panel,player,visuals={},photo='')=>{
        const choices=[['waveform','파형',visuals?.waveform],['spectrum','스펙트럼',visuals?.spectrum],['photo','사진',photo]].filter(item=>item[2]);
        if(!choices.length)return;
        const box=document.createElement('div');box.className='rm-player-visuals';
        const image=document.createElement('img');image.alt=choices[0][1];
        const tabs=document.createElement('div');tabs.className='rm-player-visual-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','재생창 이미지 선택');
        const choose=item=>{image.src=item[2];image.alt=item[1];box.dataset.view=item[0];for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.view===item[0]));};
        for(const item of choices){const button=document.createElement('button');button.type='button';button.textContent=item[1];button.dataset.view=item[0];button.addEventListener('click',()=>choose(item));tabs.append(button);}
        image.addEventListener('error',()=>{box.hidden=true;panel.classList.remove('rm-player-has-visual');});
        image.addEventListener('load',()=>{box.hidden=false;panel.classList.add('rm-player-has-visual');});
        box.append(image,tabs);player.before(box);choose(choices[0]);
    };
    const format = value => {
        if (!Number.isFinite(value) || value < 0) return '0:00';
        return Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0');
    };
    const create = (source = {}, title = '') => {
        const wrapper = document.createElement('div'); wrapper.className = 'rm-record-media';
        const row = document.createElement('div'); row.className = 'rm-audio-preview'; row.setAttribute('role','group'); row.setAttribute('aria-label','미디어 재생');
        const play = document.createElement('button'); play.type = 'button'; play.className = 'rm-audio-play'; play.innerHTML = playIcon;
        const progress = document.createElement('input'); progress.type = 'range'; progress.min = '0'; progress.max = '100'; progress.step = '0.1'; progress.value = '0'; progress.disabled = true; progress.setAttribute('aria-label','미디어 재생 위치');
        const lock = document.createElement('span'); lock.className = 'rm-audio-lock'; lock.setAttribute('role','img');
        const locked = source.locked !== false; lock.setAttribute('aria-label',locked ? '링크 비공개' : '링크 공개'); lock.title = locked ? '링크 비공개' : '링크 공개'; lock.dataset.state = locked ? 'locked' : 'unlocked';
        lock.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/>'+(locked?'<path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>':'<path d="M8 10V6a4 4 0 0 1 7-2.65l2 2.3M12 14v3"/>')+'</svg>';
        const feedback = document.createElement('p'); feedback.className = 'rm-audio-feedback'; feedback.setAttribute('role','status');
        row.append(play,progress,lock); wrapper.append(row,feedback);
        const timestamp=document.createElement('span');timestamp.className='rm-freesound-time';if(source.freesoundNative){timestamp.textContent='0:00 / 0:00';wrapper.append(timestamp);}
        play.disabled = !source.playable; play.setAttribute('aria-label',source.playable ? '미디어 재생' : '미디어 재생, 잠김');
        if (!source.playable) { play.title = '음원이 없거나 공개되지 않았습니다.'; return wrapper; }
        if (['youtube','drive','freesound','soundcloud'].includes(source.type)) {
            play.title = source.type === 'soundcloud' ? '별도 창에서 사운드클라우드 음원 재생' : source.type === 'freesound' ? '별도 창에서 프리사운드 음원 재생' : source.type === 'drive' ? '별도 창에서 구글 드라이브 음원 재생' : '별도 창에서 유튜브 영상 재생'; progress.title = '별도 재생 창에서 조작해 주세요.';
            play.addEventListener('click',()=>openWindow(source,title,false,play.closest('.rm-kakao-popup') || play.closest('.rm-map-popup'))); return wrapper;
        }
        const audio = document.createElement('audio'); audio.preload = 'none'; audio.hidden = true; row.append(audio);
        let scrubbing = false;
        const update = () => {
            const duration = audio.duration;
            progress.disabled = !Number.isFinite(duration) || duration <= 0;
            if (!progress.disabled) { progress.max = String(duration); if (!scrubbing) progress.value = String(audio.currentTime); }
            progress.title = format(audio.currentTime)+' / '+format(duration);if(source.freesoundNative)timestamp.textContent=progress.title;
            play.innerHTML = audio.paused ? playIcon : pauseIcon; play.setAttribute('aria-label',audio.paused ? '미디어 재생' : '미디어 일시정지'); play.setAttribute('aria-pressed',String(!audio.paused));
        };
        play.addEventListener('click',()=>{
            feedback.textContent = '';
            if (!audio.paused) { audio.pause(); return; }
            if (activeAudio && activeAudio !== audio) activeAudio.pause();
            if (floating && !floating.contains(audio)) closeFloating(false);
            activeAudio = audio;
            if (!audio.src) audio.src = source.src;
            if (audio.ended) audio.currentTime = 0;
            feedback.textContent = '불러오는 중입니다.';
            audio.play().then(()=>{feedback.textContent='';update();}).catch(error=>{feedback.textContent=error.name === 'NotAllowedError' ? '브라우저에서 자동 재생이 제한되었습니다. 재생 버튼을 다시 눌러 주세요.' : '재생하지 못했습니다. 링크의 공개 및 다운로드 허용 상태를 확인해 주세요.';update();});
        });
        for (const event of ['loadedmetadata','durationchange','timeupdate','play','pause','ended']) audio.addEventListener(event,update);
        audio.addEventListener('playing',()=>{feedback.textContent='';});
        audio.addEventListener('error',()=>{feedback.textContent='음원을 불러오지 못했습니다. 파일 링크와 공유 상태를 확인해 주세요.';update();});
        progress.addEventListener('pointerdown',()=>{scrubbing=true;});
        progress.addEventListener('pointerup',()=>{scrubbing=false;});
        progress.addEventListener('change',()=>{scrubbing=false;if(Number.isFinite(audio.duration))audio.currentTime=Number(progress.value);});
        return wrapper;
    };
    document.addEventListener('click',event=>{
        const button = event.target.closest?.('[data-rm-media-preview]'); if (!button) return;
        const form = button.closest('form'), input = form?.elements.namedItem('media_url'); if (!input) return;
        const area = button.closest('.rm-media-fields'); let status = area.querySelector('.rm-media-preview-status');
        if (!status) { status=document.createElement('p');status.className='rm-media-preview-status';status.setAttribute('role','status');area.append(status); }
        try { if (!input.value.trim()) throw new Error('파일 링크를 입력해 주세요.'); const source=parse(input.value);status.textContent='';openWindow(source,'재생 확인',true); }
        catch (error) {status.textContent=error.message || '파일 링크를 확인해 주세요.';input.focus();}
    });
    document.addEventListener('click',event=>{
        const button=event.target.closest?.('[data-rm-media-clear],[data-rm-original-clear]');if(!button)return;
        event.preventDefault();
        const input=button.closest('.rm-media-input').querySelector(button.hasAttribute('data-rm-original-clear')?'[name=original_file_url]':'[name=media_url]');
        input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
        const status=button.closest('.rm-media-fields')?.querySelector('.rm-media-preview-status');if(status)status.textContent='';
        input.focus({preventScroll:true});
    },true);
    document.addEventListener('pointerdown',event=>{if(floating && !floating.contains(event.target))closeFloating(false);},true);
    window.addEventListener('pagehide',stopAll);
    window.recordingMapMedia = {create,parse,stopPopup,stopAll};
})();



