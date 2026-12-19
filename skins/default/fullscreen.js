(() => {
    const init = root => {
        const button = root.querySelector('[data-rm-fullscreen]');
        if (!button) return;
        let anchor,runway,active=false,nativeOwned=false,changing=false,scroll={x:0,y:0},viewportMeta,viewportContent,createdViewport=false,background=[],settleTimers=[];
        const appleTouch = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const edgePage=appleTouch && /iPhone|iPod/.test(navigator.userAgent);
        if(edgePage){
            let meta=document.querySelector('meta[name=viewport]');
            if(!meta){meta=document.createElement('meta');meta.name='viewport';document.head.append(meta);}
            const content=(meta.getAttribute('content')||'width=device-width, initial-scale=1').replace(/(?:^|,)\s*viewport-fit\s*=\s*[^,]*/gi,'');
            meta.setAttribute('content',content+', viewport-fit=cover');
        }
        const alignViewport=()=>{
            if(!active||!edgePage)return;
            fit();
            if(!document.querySelector('input:focus,textarea:focus,[contenteditable=true]:focus'))window.scrollTo({left:0,top:root.offsetTop,behavior:'instant'});
            requestAnimationFrame(()=>{if(!active)return;fit();window.dispatchEvent(new Event('resize'));});
        };
        const settle=()=>{settleTimers.forEach(clearTimeout);settleTimers=[0,80,200,400,800,1400].map(delay=>setTimeout(alignViewport,delay));};
        window.addEventListener('orientationchange',settle);window.screen?.orientation?.addEventListener('change',settle);
        const fit = () => {
            if(!active)return;
            const logo=root.querySelector('.rm-naver-stage a[href*="notice/legal.html"]');const nativeBottom=logo?.parentElement?.parentElement;if(nativeBottom?.parentElement?.classList.contains('rm-naver-stage'))nativeBottom.dataset.rmFullBottom='Y';const viewport=window.visualViewport;root.classList.toggle('rm-fullscreen-bleed',edgePage);
            for(const [key,value] of Object.entries({left:viewport?.offsetLeft || 0,top:viewport?.offsetTop || 0,width:viewport?.width || innerWidth,height:viewport?.height || innerHeight}))root.style.setProperty('--rm-full-'+key,value+'px');if(edgePage){const probe=root.querySelector('[data-rm-full-measure]');const large=probe?.getBoundingClientRect().height||innerHeight;const extra=Math.max(2,large-(viewport?.height||innerHeight)+2);root.style.setProperty('--rm-full-document-height',(large+extra)+'px');}const covered=Math.max(0,root.getBoundingClientRect().bottom-((viewport?.offsetTop||0)+(viewport?.height||innerHeight)));root.style.setProperty('--rm-full-covered-bottom',covered+'px');
        };
        window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit);window.addEventListener('resize',fit);
        const sync = () => {
            fit();
            button.setAttribute('aria-pressed',String(active));
            button.setAttribute('aria-label',active?'전체 화면 닫기':'지도 전체 화면');
            button.title=active?'전체 화면 닫기 (Esc)':'지도 전체 화면';
            requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
        };
        const restore = () => {
            if(!active)return;
            active=false;runway?.remove();runway=null;settleTimers.forEach(clearTimeout);settleTimers=[];root.querySelector('[data-rm-full-measure]')?.remove();root.style.removeProperty('--rm-full-document-height');root.classList.remove('rm-fullscreen','rm-fullscreen-bleed');root.style.removeProperty('--rm-full-covered-bottom');document.documentElement.classList.remove('rm-map-fullscreen-page','rm-map-fullscreen-edge');
            background.forEach(node=>node.classList.remove('rm-fullscreen-background'));background=[];
            if(viewportMeta){if(createdViewport)viewportMeta.remove();else if(viewportContent===null)viewportMeta.removeAttribute('content');else viewportMeta.setAttribute('content',viewportContent);}viewportMeta=null;createdViewport=false;
            for(const key of ['left','top','width','height'])root.style.removeProperty('--rm-full-'+key);
            if(anchor?.isConnected){anchor.before(root);anchor.remove();}anchor=null;
            window.scrollTo(scroll.x,scroll.y);sync();button.focus({preventScroll:true});
        };
        const leave = async () => {
            if(changing)return;
            changing=true;
            if(nativeOwned && document.fullscreenElement===document.documentElement){try{await document.exitFullscreen();}catch{}}
            nativeOwned=false;restore();changing=false;
        };
        button.addEventListener('click',async()=>{
            if(changing)return;
            if(active){await leave();return;}
            changing=true;scroll={x:window.scrollX,y:window.scrollY};
            anchor=document.createElement('span');anchor.hidden=true;root.before(anchor);document.body.append(root);
            if(edgePage){
                const measure=document.createElement('span');measure.dataset.rmFullMeasure='Y';measure.setAttribute('aria-hidden','true');root.append(measure);
                viewportMeta=document.querySelector('meta[name=viewport]');createdViewport=!viewportMeta;if(createdViewport){viewportMeta=document.createElement('meta');viewportMeta.name='viewport';document.head.append(viewportMeta);}viewportContent=viewportMeta.getAttribute('content');const content=(viewportContent||'width=device-width, initial-scale=1').replace(/(?:^|,)\s*viewport-fit\s*=\s*[^,]*/gi,'');viewportMeta.setAttribute('content',content+', viewport-fit=cover');
                background=Array.from(document.body.children).filter(node=>node!==root&&!node.matches('script,style,link,.rm-photo-viewer,.rm-media-window,.rm-editor-mobile-host,dialog'));background.forEach(node=>node.classList.add('rm-fullscreen-background'));document.documentElement.classList.add('rm-map-fullscreen-edge');runway=document.createElement('div');runway.setAttribute('aria-hidden','true');runway.style.cssText='display:block!important;height:96px!important;width:1px!important;margin:0!important;padding:0!important;border:0!important;pointer-events:none!important';root.before(runway);window.scrollTo(0,0);
            }
            active=true;root.classList.add('rm-fullscreen');document.documentElement.classList.add('rm-map-fullscreen-page');sync();
            if(!appleTouch && document.fullscreenEnabled && !document.fullscreenElement && document.documentElement.requestFullscreen){
                try{await document.documentElement.requestFullscreen();nativeOwned=true;}catch{}
            }
            if(edgePage){alignViewport();settle();}changing=false;
        });
        document.addEventListener('fullscreenchange',()=>{if(nativeOwned && !document.fullscreenElement){nativeOwned=false;restore();}});
        window.addEventListener('keydown',event=>{if(event.key==='Escape' && active && !event.defaultPrevented && !document.querySelector('dialog[open]')){event.preventDefault();leave();}});
        window.addEventListener('pagehide',()=>{nativeOwned=false;restore();});
    };
    const mount=()=>document.querySelectorAll('[data-rm-map]').forEach(init);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();

