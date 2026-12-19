(() => {
    if(window.recordingMapOverlay)return;
    const inputMode=keyboard=>{document.documentElement.dataset.rmKeyboardInput=keyboard?'Y':'N';};
    inputMode(false);
    document.addEventListener('pointerdown',()=>inputMode(false),true);
    document.addEventListener('keydown',event=>{if(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(event.key)&&!event.altKey&&!event.ctrlKey&&!event.metaKey)inputMode(true);},true);
    const owners=new Set();let snapshot=null,guards=null,lastTouch=null;
    const active=()=>owners.size>0;
    const panelFor=target=>Array.from(owners).reverse().find(owner=>owner.panel.contains(target))?.panel;
    const notify=()=>window.dispatchEvent(new Event('recording-map-overlay-change'));
    const save=(element,names)=>Object.fromEntries(names.map(name=>[name,element.style[name]]));
    const restore=(element,values)=>Object.assign(element.style,values);
    const interactive=target=>Boolean(target?.closest?.('input,textarea,select,video,audio,iframe,[contenteditable="true"]'));
    const canScroll=(target,panel,dx,dy)=>{
        if(Math.abs(dx)<1 && Math.abs(dy)<1)return true;
        for(let node=target?.nodeType===1?target:target?.parentElement;node;node=node.parentElement){
            const style=getComputedStyle(node),vertical=Math.abs(dy)>=Math.abs(dx);
            if(vertical && /auto|scroll/.test(style.overflowY) && node.scrollHeight>node.clientHeight+1 && (dy>0?node.scrollTop<node.scrollHeight-node.clientHeight-1:node.scrollTop>1))return true;
            if(!vertical && /auto|scroll/.test(style.overflowX) && node.scrollWidth>node.clientWidth+1 && (dx>0?node.scrollLeft<node.scrollWidth-node.clientWidth-1:node.scrollLeft>1))return true;
            if(node===panel)break;
        }
        return false;
    };
    const block=event=>{if(event.cancelable)event.preventDefault();};
    const freeze=()=>{
        const html=document.documentElement,body=document.body;
        snapshot={x:window.scrollX,y:window.scrollY,html:save(html,['overflow','overscrollBehavior','scrollBehavior']),body:save(body,['position','top','left','right','width','overflow','overscrollBehavior','paddingRight'])};
        const gap=Math.max(0,innerWidth-html.clientWidth),padding=parseFloat(getComputedStyle(body).paddingRight)||0;
        Object.assign(html.style,{overflow:'hidden',overscrollBehavior:'none',scrollBehavior:'auto'});
        Object.assign(body.style,{position:'fixed',top:-snapshot.y+'px',left:-snapshot.x+'px',right:'0',width:'auto',overflow:'hidden',overscrollBehavior:'none',paddingRight:padding+gap+'px'});
        html.dataset.rmOverlayLocked='Y';guards=new AbortController();const options={capture:true,passive:false,signal:guards.signal};
        document.addEventListener('wheel',event=>{const panel=panelFor(event.target);if(!panel || (!interactive(event.target) && !canScroll(event.target,panel,event.deltaX,event.deltaY)))block(event);},options);
        document.addEventListener('touchstart',event=>{lastTouch=event.touches.length===1?{x:event.touches[0].clientX,y:event.touches[0].clientY}:null;},options);
        document.addEventListener('touchmove',event=>{
            const panel=panelFor(event.target);if(!panel){block(event);return;}
            if(event.touches.length!==1){lastTouch=null;return;}
            const point=event.touches[0],dx=lastTouch?lastTouch.x-point.clientX:0,dy=lastTouch?lastTouch.y-point.clientY:0;lastTouch={x:point.clientX,y:point.clientY};
            if(!interactive(event.target) && !canScroll(event.target,panel,dx,dy))block(event);
        },options);
        document.addEventListener('keydown',event=>{if(!panelFor(event.target) && ['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))block(event);},options);
        notify();
    };
    const unfreeze=()=>{
        if(!snapshot)return;const state=snapshot;snapshot=null;guards.abort();guards=null;lastTouch=null;
        restore(document.body,state.body);restore(document.documentElement,{...state.html,scrollBehavior:'auto'});delete document.documentElement.dataset.rmOverlayLocked;
        window.scrollTo(state.x,state.y);document.documentElement.style.scrollBehavior=state.html.scrollBehavior;notify();
    };
    const acquire=panel=>{
        const owner={panel},events=new AbortController();let released=false;owners.add(owner);
        for(const name of ['wheel','touchstart','touchmove','touchend','pointerdown','pointermove','pointerup','mousedown','mouseup','click','dblclick','contextmenu','keydown'])panel.addEventListener(name,event=>event.stopPropagation(),{passive:true,signal:events.signal});
        const release=()=>{if(released)return;released=true;events.abort();owners.delete(owner);if(!active())unfreeze();};owner.release=release;
        if(owners.size===1)freeze();return release;
    };
    const watch=lock=>{
        let release=null;
        const update=()=>{if(active() && !release)release=lock();else if(!active() && release){const restore=release;release=null;restore();}};
        window.addEventListener('recording-map-overlay-change',update);update();
        return()=>{window.removeEventListener('recording-map-overlay-change',update);release?.();};
    };
    window.addEventListener('pagehide',()=>{for(const owner of [...owners])owner.release();});
    window.recordingMapOverlay={active,acquire,watch};
})();
