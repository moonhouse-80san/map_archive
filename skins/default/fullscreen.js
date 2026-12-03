(() => {
    const init = root => {
        const button = root.querySelector('[data-rm-fullscreen]');
        if (!button) return;
        let anchor,active=false,nativeOwned=false,changing=false,scroll={x:0,y:0};
        const appleTouch = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const fit = () => {
            if(!active)return;
            const viewport=window.visualViewport;
            for(const [key,value] of Object.entries({left:viewport?.offsetLeft || 0,top:viewport?.offsetTop || 0,width:viewport?.width || innerWidth,height:viewport?.height || innerHeight}))root.style.setProperty('--rm-full-'+key,value+'px');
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
            active=false;root.classList.remove('rm-fullscreen');document.documentElement.classList.remove('rm-map-fullscreen-page');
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
            active=true;root.classList.add('rm-fullscreen');document.documentElement.classList.add('rm-map-fullscreen-page');sync();
            if(!appleTouch && document.fullscreenEnabled && !document.fullscreenElement && document.documentElement.requestFullscreen){
                try{await document.documentElement.requestFullscreen();nativeOwned=true;}catch{}
            }
            changing=false;
        });
        document.addEventListener('fullscreenchange',()=>{if(nativeOwned && !document.fullscreenElement){nativeOwned=false;restore();}});
        window.addEventListener('keydown',event=>{if(event.key==='Escape' && active && !event.defaultPrevented && !document.querySelector('dialog[open]')){event.preventDefault();leave();}});
        window.addEventListener('pagehide',()=>{nativeOwned=false;restore();});
    };
    const mount=()=>document.querySelectorAll('[data-rm-map]').forEach(init);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();

