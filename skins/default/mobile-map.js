(() => {
    window.recordingMapMobileUI=(root,adapter)=>{
        if(root.dataset.adminEditor==='Y')return;
        root.classList.add('rm-common-map-ui');
        root.querySelector('[data-rm-create]')?.setAttribute('aria-label','기록 등록');
        const media=matchMedia('(max-width:600px)'),base=adapter.popup,listeners=[],moved=[];
        const controls=document.createElement('div');controls.className='rm-mobile-controls';
        const make=(text,label)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);return b;};
        const filter=make('','용도 필터 펼치기'),more=make('⋯','지도 더보기');
        filter.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h18l-7 8v8l-4-2v-6Z"/></svg>';filter.className='rm-mobile-filter-toggle';more.className='rm-mobile-more-toggle';
        const panel=document.createElement('div');panel.className='rm-mobile-more-panel';panel.hidden=true;
        panel.setAttribute('role','group');panel.setAttribute('aria-label','지도 추가 메뉴');
        more.setAttribute('aria-expanded','false');filter.setAttribute('aria-expanded','false');controls.append(filter,more,panel);root.append(controls);
        const closeMenus=()=>{panel.hidden=true;more.setAttribute('aria-expanded','false');root.classList.remove('rm-mobile-filters-open');filter.setAttribute('aria-expanded','false');};
        more.addEventListener('click',()=>{const show=panel.hidden;closeMenus();panel.hidden=!show;more.setAttribute('aria-expanded',String(show));});
        filter.addEventListener('click',()=>{const show=!root.classList.contains('rm-mobile-filters-open');closeMenus();root.classList.toggle('rm-mobile-filters-open',show);filter.setAttribute('aria-expanded',String(show));});
        panel.addEventListener('click',event=>{if(event.target.closest('[data-rm-manage],button'))closeMenus();});
        const sheet=document.createElement('section');sheet.className='rm-mobile-sheet';sheet.hidden=true;sheet.setAttribute('role','dialog');sheet.setAttribute('aria-label','기록 상세');
        const head=document.createElement('div');head.className='rm-mobile-sheet-head';
        const close=make('×','기록 상세 닫기'),body=document.createElement('div');body.className='rm-mobile-sheet-body';
        close.classList.add('rm-close-icon');head.append(close);sheet.append(head,body);root.append(sheet);
        let content,position,opened=false,focusBefore;
        const fit=()=>requestAnimationFrame(()=>{
            if(sheet.hidden || !media.matches)return;
            const area=root.querySelector('.rm-canvas').getBoundingClientRect(),view=window.visualViewport;
            const vx=view?.offsetLeft || 0,vy=view?.offsetTop || 0,vw=view?.width || innerWidth,vh=view?.height || innerHeight;
            const width=Math.max(160,Math.min(320,area.width*.76,vw-24));
            const top=Math.max(area.top+64,vy+12),bottom=Math.min(area.bottom-14,vy+vh-18);
            sheet.style.width=width+'px';sheet.style.maxHeight=Math.max(100,bottom-top)+'px';
            sheet.style.left=Math.max(vx+12,Math.min(area.left+area.width/2-width/2,vx+vw-width-12))+'px';
            sheet.style.top=Math.max(top,bottom-sheet.getBoundingClientRect().height)+'px';
        });
        window.addEventListener('resize',fit);window.addEventListener('scroll',fit,{passive:true});
        window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit);
        new ResizeObserver(fit).observe(body);
        const hide=()=>{sheet.hidden=true;root.classList.remove('rm-mobile-fixed-detail');opened=false;};
        const dismiss=()=>{base.close();hide();listeners.forEach(fn=>fn());if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});};
        close.addEventListener('click',dismiss);
        for(const name of ['wheel','pointerdown','mousedown','click','dblclick','touchstart','touchmove'])sheet.addEventListener(name,event=>event.stopPropagation(),{passive:true});
        document.addEventListener('pointerdown',event=>{if(!controls.contains(event.target)&&!root.querySelector('.rm-usage-filter')?.contains(event.target))closeMenus();});
        document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;if(!sheet.hidden&&!document.querySelector('.rm-photo-viewer,.rm-media-window')){event.preventDefault();dismiss();}closeMenus();});
        base.addListener('closeclick',()=>listeners.forEach(fn=>fn()));
        adapter.popup={
            setContent:node=>{content=node;if(media.matches){body.replaceChildren(node);body.scrollTop=0;}else base.setContent(node);},
            setPosition:p=>{position=p;base.setPosition(p);},
            open:options=>{if(!media.matches){base.open(options);return;}base.close();closeMenus();focusBefore=document.activeElement;opened=true;body.replaceChildren(content);sheet.hidden=false;fit();root.classList.add('rm-mobile-fixed-detail');requestAnimationFrame(()=>close.focus({preventScroll:true}));},
            close:()=>{base.close();hide();},
            refresh:()=>{if(media.matches)fit();else base.refresh?.();},
            addListener:(name,fn)=>{if(name==='closeclick')listeners.push(fn);else base.addListener(name,fn);}
        };
        const sync=()=>{
            closeMenus();
            for(const selector of ['[data-rm-manage]','.rm-map-type-control']){const node=root.querySelector(selector);if(node&&!moved.some(item=>item.node===node)){const mark=document.createElement('span');mark.hidden=true;node.before(mark);moved.push({node,mark});panel.append(node);}}
            const config=JSON.parse(root.dataset.rmFilterMenu || '{}');filter.hidden=config.enabled===false||!config.items?.length;
            if(!media.matches&&opened){hide();if(content){base.setContent(content);base.setPosition(position);base.open({map:adapter.map});}}
        };
        media.addEventListener('change',sync);sync();
    };
})();
