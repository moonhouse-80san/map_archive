(() => {
    const phone = () => window.matchMedia('(max-width:600px), (pointer:coarse) and (max-width:950px) and (max-height:600px)').matches;
    const viewport = () => {
        const view = window.visualViewport;
        return {left:view?.offsetLeft || 0,top:view?.offsetTop || 0,width:view?.width || innerWidth,height:view?.height || innerHeight};
    };
    const editable = element => element?.matches?.('textarea,select,input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file])');
    const reveal = (scroller, element, header = null) => {
        if (!scroller || !editable(element) || !scroller.contains(element)) return;
        const view=viewport();
        if (!scroller) return;
        const rect = scroller===document.scrollingElement ? {top:view.top,bottom:view.top+view.height} : scroller.getBoundingClientRect(),head = header?.getBoundingClientRect().height || 0;
        const top = rect.top + head + 12,bottom = rect.bottom - 16;
        const label = element.closest('label'),candidate = label && label.getBoundingClientRect().height < bottom-top ? label : element;
        const box = candidate.getBoundingClientRect();
        if (box.bottom > bottom) scroller.scrollTop += box.bottom-bottom;
        else if (box.top < top) scroller.scrollTop -= top-box.top;
    };
    const editor = (root, panel) => {
        let host,anchor,release,frame=0,timer=0,picking=false;
        const restore = () => {
            release?.();release=null;delete root.dataset.rmInputMode;
            if (host) { anchor.before(panel);anchor.remove();host.remove();host=anchor=null; }
            panel.classList.remove('rm-mobile-expanded');
            for(const key of ['left','height','--rm-editor-room'])panel.style.removeProperty(key);
        };
        const align = value => {
            picking=value;
            if (!phone() || panel.hidden) { restore();return false; }
            if (!host) {
                anchor=document.createElement('span');anchor.hidden=true;panel.before(anchor);
                host=document.createElement('div');host.className='recording-map rm-editor-mobile-host';
                const backdrop=document.createElement('div');backdrop.className='rm-editor-mobile-backdrop';host.append(backdrop,panel);document.body.append(host);
            }
            host.classList.toggle('is-selecting',picking);panel.classList.toggle('rm-mobile-expanded',!picking);
            if (picking) { release?.();release=null;delete root.dataset.rmInputMode; }
            else { root.dataset.rmInputMode='Y';release ||= window.recordingMapOverlay.acquire(panel); }
            const view=viewport(),bounds=(root.querySelector('.rm-canvas') || root).getBoundingClientRect();
            const available=Math.max(0,view.height-16),minimum=Math.min(480,available);
            const bottom=Math.min(view.top+view.height-8,Math.max(bounds.bottom-16,view.top+8+minimum));
            const top=Math.max(view.top+8,Math.min(bounds.top+16,bottom-minimum));
            const height=Math.max(0,bottom-top);
            Object.assign(panel.style,{width:Math.max(0,view.width-16)+'px',left:view.left+8+'px',right:'auto',top:picking?'auto':top+'px',bottom:picking?Math.max(8,innerHeight-view.top-view.height+8)+'px':'auto',height:picking?'auto':height+'px',maxHeight:height+'px'});
            panel.style.setProperty('--rm-editor-room',Math.max(64,height-140)+'px');
            if (!picking) reveal(panel.querySelector('.rm-editor-scroll'),document.activeElement,panel.querySelector('.rm-editor-head'));
            return true;
        };
        const schedule = () => {
            cancelAnimationFrame(frame);clearTimeout(timer);
            frame=requestAnimationFrame(()=>align(picking));timer=setTimeout(()=>align(picking),180);
        };
        panel.addEventListener('focusin',schedule);
        window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);window.addEventListener('resize',schedule);
        window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);clearTimeout(timer);restore();});window.addEventListener('pageshow',schedule);
        return {align};
    };
    const surface = root => {
        const html=document.documentElement;
        const sync=()=>{
            const active=phone() && root.isConnected;html.classList.toggle('rm-map-mobile-page',active);root.classList.toggle('rm-mobile-surface',active);
            if(active && !editable(document.activeElement)){const top=root.getBoundingClientRect().top+window.scrollY;root.style.setProperty('--rm-map-phone-height',Math.max(240,innerHeight-Math.max(0,top)-12)+'px');}
        };
        const stop=event=>{
            if(!phone() || !root.isConnected || !html.classList.contains('rm-map-mobile-page'))return;
            if(event.type.startsWith('touch') && event.touches.length<2)return;
            if(event.target?.closest?.('.rm-canvas') && root.dataset.rmInputMode!=='Y')return;
            if(event.cancelable)event.preventDefault();
        };
        for(const name of ['touchstart','touchmove','gesturestart','gesturechange'])document.addEventListener(name,stop,{capture:true,passive:false});
        window.addEventListener('resize',sync);window.addEventListener('pageshow',sync);window.addEventListener('pagehide',()=>html.classList.remove('rm-map-mobile-page'));
        sync();
    };
    const popup = page => {
        const update=()=>{if(phone()){page.style.setProperty('--rm-popup-input-room',Math.max(64,viewport().height-72)+'px');reveal(document.scrollingElement,document.activeElement);}};
        page.addEventListener('focusin',()=>{requestAnimationFrame(update);setTimeout(update,200);});window.visualViewport?.addEventListener('resize',update);
        const guard=event=>{if(phone() && (!event.type.startsWith('touch') || event.touches.length>1) && event.cancelable)event.preventDefault();};
        for(const name of ['touchstart','touchmove','gesturestart','gesturechange'])document.addEventListener(name,guard,{capture:true,passive:false});
    };
    window.recordingMapMobile={phone,viewport,editor};
    const init=()=>{document.querySelectorAll('[data-rm-map]').forEach(surface);document.querySelectorAll('.rm-popup-page').forEach(popup);};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
