(() => {
    const isTarget = () => /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const prepare = canvas => {
        if (!isTarget()) return canvas;
        const stage=document.createElement('div');stage.className='rm-ipad-map-stage';
        Object.assign(canvas.style,{position:'relative',overflow:'hidden'});
        Object.assign(stage.style,{position:'absolute',left:'-100%',top:'-100%',width:'300%',height:'300%',zIndex:'0'});
        canvas.append(stage);return stage;
    };
    const padding = (canvas,stage) => ({x:Math.max(0,(stage.clientWidth-canvas.clientWidth)/2),y:Math.max(0,(stage.clientHeight-canvas.clientHeight)/2)});
    const attach = (root,canvas,stage,map,sdk) => {
        if(stage===canvas)return;
        const pane=element=>{if(!element)return null;while(element.parentElement && element.parentElement!==stage)element=element.parentElement;return element.parentElement===stage?element:null;};
        const attribution=pane(stage.querySelector('a[href*="map.kakao.com"]'));
        const controls=pane(stage.querySelector('button[title="확대"],button[aria-label="확대"]'));
        if(!attribution || !controls || attribution===controls){
            Object.assign(stage.style,{left:'0',top:'0',width:'100%',height:'100%'});map.relayout();canvas.dataset.rmIpadMode='native';return;
        }
        canvas.append(attribution,controls);
        const positionControls=()=>{controls.style.transform=`translateX(${canvas.clientWidth-stage.clientWidth}px)`;};
        positionControls();canvas.dataset.rmIpadMode='live';
        let gesture=null,blocked=false,restoreDrag=true,restoreZoom=true,frame=0,settle=0,pendingCommit=null,remaining=0;
        let size={width:canvas.clientWidth,height:canvas.clientHeight};
        const excluded=target=>Boolean(target?.closest?.('.rm-kakao-popup,button,a,input,select,textarea,[data-rm-editor]'));
        const measure=touches=>({x:(touches[0].clientX+touches[1].clientX)/2,y:(touches[0].clientY+touches[1].clientY)/2,distance:Math.hypot(touches[1].clientX-touches[0].clientX,touches[1].clientY-touches[0].clientY)});
        const stop=event=>{if(event.cancelable)event.preventDefault();event.stopImmediatePropagation();};
        const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
        const paint=(state,scale=state.scale)=>{
            const x=(state.current.x-state.start.x)*state.scaleX,y=(state.current.y-state.start.y)*state.scaleY;
            state.shiftX=clamp(x,state.width+state.pad.x-state.point.x*(1-scale)-state.stageWidth*scale,state.pad.x-state.point.x*(1-scale));
            state.shiftY=clamp(y,state.height+state.pad.y-state.point.y*(1-scale)-state.stageHeight*scale,state.pad.y-state.point.y*(1-scale));
            stage.style.transformOrigin=state.point.x+'px '+state.point.y+'px';
            stage.style.transform=`translate3d(${state.shiftX}px,${state.shiftY}px,0) scale(${scale})`;
        };
        const clearVisual=()=>{
            cancelAnimationFrame(frame);frame=0;clearTimeout(settle);settle=0;
            stage.style.transform='';stage.style.transformOrigin='';stage.style.transition='';stage.style.willChange='';root.classList.remove('rm-ipad-pinching');
        };
        const release=()=>{if(blocked && !remaining && !gesture && !pendingCommit){blocked=false;map.setDraggable(restoreDrag);map.setZoomable(restoreZoom);}};
        const commit=state=>{
            const factor=Math.pow(2,state.initialLevel-state.level);paint(state,factor);
            const x=(state.width/2-state.canvasPoint.x-state.shiftX)/factor,y=(state.height/2-state.canvasPoint.y-state.shiftY)/factor;
            const center=map.getProjection().coordsFromContainerPoint(new sdk.Point(state.point.x+x,state.point.y+y));
            pendingCommit=null;map.jump(center,state.level,{animate:false});clearVisual();release();
        };
        const cancel=()=>{gesture=null;pendingCommit=null;remaining=0;clearVisual();release();};
        const resize=()=>{
            const next={width:canvas.clientWidth,height:canvas.clientHeight};
            if(next.width===size.width && next.height===size.height)return;
            const center=map.getCenter();cancel();size=next;map.relayout();map.setCenter(center);positionControls();
        };
        new ResizeObserver(resize).observe(canvas);window.addEventListener('resize',resize);
        canvas.addEventListener('touchstart',event=>{
            if(window.recordingMapOverlay?.active()){stop(event);return;}
            if(pendingCommit)commit(pendingCommit);
            remaining=event.touches.length;
            if(blocked && !gesture && event.touches.length!==2){stop(event);return;}
            if(event.touches.length!==2 || Array.from(event.touches).some(touch=>excluded(touch.target)))return;
            stop(event);if(gesture)return;
            const area=canvas.getBoundingClientRect(),start=measure(event.touches),pad=padding(canvas,stage);
            const scaleX=canvas.offsetWidth/area.width,scaleY=canvas.offsetHeight/area.height;
            const canvasPoint={x:(start.x-area.left)*scaleX,y:(start.y-area.top)*scaleY};
            if(!blocked){restoreDrag=map.getDraggable();restoreZoom=map.getZoomable();}
            blocked=true;map.setDraggable(false);map.setZoomable(false);
            gesture={start,current:start,pad,canvasPoint,point:{x:pad.x+canvasPoint.x,y:pad.y+canvasPoint.y},width:canvas.offsetWidth,height:canvas.offsetHeight,stageWidth:stage.clientWidth,stageHeight:stage.clientHeight,scaleX,scaleY,initialLevel:map.getLevel(),scale:1,level:map.getLevel(),shiftX:0,shiftY:0};
            root.classList.add('rm-ipad-pinching');root.dispatchEvent(new CustomEvent('recording-map-pinchstart'));stage.style.willChange='transform';
        },{capture:true,passive:false});
        canvas.addEventListener('touchmove',event=>{
            if(!blocked)return;stop(event);if(!gesture || event.touches.length!==2)return;
            const current=measure(event.touches);if(!gesture.start.distance || !current.distance)return;
            const change=Math.log2(current.distance/gesture.start.distance);
            const delta=clamp(change,Math.max(-1,gesture.initialLevel-14),Math.min(2,gesture.initialLevel-1));
            gesture.current=current;gesture.scale=Math.pow(2,delta);gesture.level=clamp(gesture.initialLevel-Math.round(delta),1,14);
            if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(gesture)paint(gesture);});
        },{capture:true,passive:false});
        canvas.addEventListener('touchend',event=>{
            if(!blocked)return;remaining=event.touches.length;stop(event);
            if(gesture && event.touches.length<2){
                const state=gesture;gesture=null;cancelAnimationFrame(frame);frame=0;
                stage.style.transition='transform 100ms ease-out';paint(state,Math.pow(2,state.initialLevel-state.level));
                pendingCommit=state;settle=setTimeout(()=>commit(state),100);
            }
            if(!event.touches.length)release();
        },{capture:true,passive:false});
        canvas.addEventListener('touchcancel',event=>{if(blocked){stop(event);cancel();}},{capture:true,passive:false});
        for(const name of ['gesturestart','gesturechange','gestureend'])canvas.addEventListener(name,event=>{if(blocked && !excluded(event.target))stop(event);},{capture:true,passive:false});
        root.addEventListener('recording-map-overlay-start',cancel);window.addEventListener('pagehide',cancel);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
    };
    window.recordingMapIPad={isTarget,prepare,padding,attach};
})();
