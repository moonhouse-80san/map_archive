(() => {
    const create=(root,adapter,open,getFilter)=>{
        const host=root.querySelector('[data-ma-banner]');if(!host || root.dataset.adminEditor==='Y')return {refresh:()=>{}};
        const config=JSON.parse(host.dataset.maBanner || '{}'),rows=JSON.parse(root.dataset.maParticipants || '[]');
        if(!config.list_enabled || !rows.length)return {refresh:()=>{}};
        const listTitle=typeof config.list_title==='string' && config.list_title.trim()?Array.from(config.list_title.trim()).slice(0,30).join(''):'참여 장소';
        const nav=document.createElement('nav');nav.className='ma-participants';nav.setAttribute('aria-label',listTitle);
        const pause=document.createElement('button');pause.type='button';pause.className='ma-participants-pause';pause.textContent='Ⅱ';pause.setAttribute('aria-label',listTitle+' 목록 멈추기');pause.setAttribute('aria-pressed','false');
        pause.addEventListener('click',()=>{const paused=nav.dataset.paused!=='Y';nav.dataset.paused=paused?'Y':'N';pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',listTitle+' 목록 '+(paused?'재생':'멈추기'));pause.setAttribute('aria-pressed',String(paused));sync();});
        const viewport=document.createElement('div');viewport.className='ma-participants-viewport';const track=document.createElement('div');track.className='ma-participants-track';viewport.append(track);
        const heading=document.createElement('div');heading.className='ma-participants-heading';
        const collapse=document.createElement('button');collapse.type='button';collapse.className='ma-participants-toggle';collapse.textContent=listTitle+' ⌃';collapse.setAttribute('aria-label',listTitle+' 목록 접기');collapse.setAttribute('aria-expanded','true');
        collapse.addEventListener('click',()=>{const collapsed=nav.dataset.collapsed!=='Y';nav.dataset.collapsed=collapsed?'Y':'N';viewport.hidden=collapsed;pause.hidden=collapsed;collapse.textContent=collapsed?listTitle+' ⌄':listTitle+' ⌃';collapse.setAttribute('aria-label',listTitle+' 목록 '+(collapsed?'펼치기':'접기'));collapse.setAttribute('aria-expanded',String(!collapsed));sync();});
        heading.append(collapse,pause);nav.append(heading,viewport);root.append(nav);
        for(const name of ['wheel','pointerdown','mousedown','dblclick','touchstart','touchmove'])nav.addEventListener(name,event=>event.stopPropagation(),{passive:true});
        const reduced=matchMedia('(prefers-reduced-motion: reduce)'),speed={slow:12,normal:20,fast:32}[config.list_speed] || 20;
        let cycle=0,frame=0,last=0,offset=0,hovered=false,touching=false,settling=false,keyboard=false,inView=true,idleTimer,start=null,dragged=false,dragUntil=0;
        const touchCenter=matchMedia('(any-pointer: coarse)');let centerItems=[];
        const updateCenter=()=>{
            nav.dataset.touchCenter=touchCenter.matches?'Y':'N';
            const middle=viewport.scrollTop+viewport.clientHeight/2;
            for(const item of centerItems){const distance=Math.abs(item.center-middle),t=touchCenter.matches?Math.max(0,1-distance/(item.step/2)):0;const weight=t*t*(3-2*t);item.button.style.setProperty('--ma-center-scale',String(1+.40*weight));}
        };
        const measureCenter=()=>{const box=track.getBoundingClientRect(),items=[...track.querySelectorAll('.ma-participant')],step=cycle/(track.firstElementChild?.children.length || 1);centerItems=items.map(button=>{const r=button.getBoundingClientRect();return{button,center:r.top+r.height/2-box.top,step:step||48};});updateCenter();};
        touchCenter.addEventListener('change',updateCenter);
        const wrap=value=>cycle+((value%cycle)+cycle)%cycle;
        const active=()=>cycle>0 && nav.dataset.static!=='Y' && nav.dataset.paused!=='Y' && nav.dataset.collapsed!=='Y' && !nav.hidden && !hovered && !touching && !settling && !keyboard && !reduced.matches && !document.hidden && inView;
        const tick=time=>{
            frame=0;if(!active()){last=0;return;}
            if(last)offset+=(Math.min(64,time-last)/1000)*speed;last=time;
            offset=wrap(offset);viewport.scrollTop=offset;frame=requestAnimationFrame(tick);
        };
        const sync=()=>{cancelAnimationFrame(frame);frame=0;last=0;offset=cycle?wrap(viewport.scrollTop):0;if(active()){viewport.scrollTop=offset;frame=requestAnimationFrame(tick);}};
        const settle=()=>{clearTimeout(idleTimer);settling=true;sync();idleTimer=setTimeout(()=>{settling=false;sync();},800);};
        nav.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'||event.pointerType==='pen'){hovered=true;sync();}});
        nav.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'||event.pointerType==='pen'){hovered=false;sync();}});
        nav.addEventListener('pointerdown',event=>{keyboard=false;start={x:event.clientX,y:event.clientY};dragged=false;if(event.pointerType==='touch'){touching=true;sync();}});
        nav.addEventListener('pointermove',event=>{if(start && Math.hypot(event.clientX-start.x,event.clientY-start.y)>8)dragged=true;});
        const touchDone=()=>{start=null;if(touching){touching=false;settle();}if(dragged)dragUntil=performance.now()+350;};
        window.addEventListener('pointerup',touchDone);nav.addEventListener('pointercancel',touchDone);
        nav.addEventListener('touchstart',()=>{touching=true;keyboard=false;sync();},{passive:true});
        nav.addEventListener('touchend',touchDone,{passive:true});nav.addEventListener('touchcancel',touchDone,{passive:true});
        nav.addEventListener('click',event=>{if(performance.now()<dragUntil){event.preventDefault();event.stopImmediatePropagation();}},true);
        viewport.addEventListener('wheel',event=>{if(!cycle || !event.deltaY || nav.dataset.static==='Y')return;event.preventDefault();const count=track.firstElementChild?.children.length || 1;const step=cycle/count;viewport.scrollTop=wrap(viewport.scrollTop+Math.sign(event.deltaY)*step);settle();},{passive:false});
        viewport.addEventListener('scroll',()=>{updateCenter();if(settling)settle();},{passive:true});
        nav.addEventListener('focusin',event=>{keyboard=event.target.matches(':focus-visible');sync();});
        nav.addEventListener('focusout',event=>{if(!nav.contains(event.relatedTarget)){keyboard=false;sync();}});
        reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
        const visibility=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sync();});visibility.observe(nav);
        const count=(value,fallback)=>Number.isInteger(Number(value)) && Number(value)>=1 && Number(value)<=20?Number(value):fallback;
        nav.style.setProperty('--ma-list-desktop-limit',count(config.list_desktop_count,9)*48+'px');nav.style.setProperty('--ma-list-mobile-limit',count(config.list_mobile_count,4)*48+'px');
        const position=()=>{const banner=host.querySelector('.ma-event-banner'),area=root.getBoundingClientRect(),top=Math.max(70,banner?banner.getBoundingClientRect().bottom-area.top+10:70);nav.style.top=top+'px';nav.style.setProperty('--ma-list-available',Math.max(44,area.height-top-48)+'px');measureCenter();};
        const clearReadable=()=>track.querySelectorAll('.ma-participant-readable').forEach(item=>item.classList.remove('ma-participant-readable'));
        nav.addEventListener('pointerover',event=>{if(event.pointerType!=='mouse' && event.pointerType!=='pen')return;const target=event.target.closest('.ma-participant');if(!target)return;clearReadable();const items=[...track.querySelectorAll('.ma-participant')],index=items.indexOf(target);items.slice(Math.max(0,index-1),index+2).forEach(item=>item.classList.add('ma-participant-readable'));});
        nav.addEventListener('pointerleave',clearReadable);
        viewport.addEventListener('pointerout',event=>{if(!event.relatedTarget?.closest?.('.ma-participant'))clearReadable();});
        const refresh=()=>{
            cancelAnimationFrame(frame);cycle=0;viewport.scrollTop=0;const filter=getFilter(),visible=rows.filter(row=>!filter || filter.split(',').includes(row.preset));track.replaceChildren();nav.hidden=!visible.length;if(!visible.length)return;
            const group=document.createElement('div');group.className='ma-participants-group';
            for(const row of visible){
                const button=document.createElement('button');button.type='button';button.className='ma-participant';button.setAttribute('aria-label',row.title+' 기록 열기');button.title=row.title;
                const pin=window.recordingMapPins.marker(row.pin_style,row.pin_color),tag=document.createElement('span');tag.className='ma-participant-tag';tag.textContent=row.text_tags || row.title;tag.style.background=pin.style.getPropertyValue('--rm-tag-background');tag.style.setProperty('--ma-tag-tint',pin.style.getPropertyValue('--rm-tag-background'));tag.style.color=pin.style.getPropertyValue('--rm-tag-color');button.append(pin,tag);button.addEventListener('click',()=>open(row));group.append(button);
            }
            track.append(group);nav.dataset.static=visible.length===1?'Y':'N';
            if(visible.length>1)for(let copy=0;copy<2;copy++){const clone=group.cloneNode(true);clone.setAttribute('aria-hidden','true');clone.querySelectorAll('button').forEach((button,index)=>{button.tabIndex=-1;button.addEventListener('click',()=>open(visible[index]));});track.append(clone);}
            requestAnimationFrame(()=>{cycle=group.offsetHeight;nav.style.setProperty('--ma-list-height',cycle+'px');viewport.scrollTop=reduced.matches?0:cycle;position();sync();});
        };
        const resize=new ResizeObserver(position);resize.observe(root);resize.observe(host);refresh();
        window.addEventListener('pagehide',()=>{resize.disconnect();visibility.disconnect();cancelAnimationFrame(frame);clearTimeout(idleTimer);window.removeEventListener('pointerup',touchDone);touchCenter.removeEventListener('change',updateCenter);reduced.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);},{once:true});return {refresh};
    };
    window.recordingMapParticipants={create};
})();
