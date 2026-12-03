(() => {
    const pending = {};
    const draftImage = label => 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="66" viewBox="0 0 100 66"><path d="M10 1H90Q99 1 99 10V32Q99 41 90 41H58L50 65L42 41H10Q1 41 1 32V10Q1 1 10 1Z" fill="#2166a5" stroke="white" stroke-width="2" stroke-linejoin="round"/><text x="50" y="26" text-anchor="middle" font-family="system-ui,sans-serif" font-size="14" font-weight="600" fill="white">' + (label === '현재위치' ? '현재위치' : '선택위치') + '</text></svg>');
    const locationImage = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="56" viewBox="0 0 40 56"><path d="M20 2L10 20L20 16L30 20Z" fill="#e45542" stroke="white" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="35" r="15" fill="white" stroke="#d7dce2" stroke-width="1.5"/><circle cx="20" cy="35" r="10" fill="#e45542"/></svg>');
    const script = (provider, url, ready) => pending[provider] ||= new Promise((resolve, reject) => {
        const node = document.createElement('script');
        const timeout = setTimeout(() => reject(new Error('지도 응답이 없습니다.')), 20000);
        node.src = url;
        node.async = true;
        node.onload = () => ready(() => { clearTimeout(timeout); resolve(); });
        node.onerror = () => { clearTimeout(timeout); reject(new Error('지도 SDK를 불러오지 못했습니다.')); };
        document.head.append(node);
    });
    const mapModes = (root, select) => {
        const key='map_archive:view:'+new URL(root.dataset.endpoint || location.href,location.href).pathname+':'+new URL(root.dataset.endpoint || location.href,location.href).searchParams.get('mid')+':'+root.dataset.provider;
        let saved='road';try{saved=localStorage.getItem(key)||'road';}catch{}
        if(!['road','gray','sky'].includes(saved))saved='road';
        const control=document.createElement('div');control.className='rm-map-type-control';control.setAttribute('role','group');control.setAttribute('aria-label','지도 보기 방식');
        const modes=['road','gray','sky'],titles=['지도','흑백 지도','스카이뷰'];
        const buttons=modes.map((mode,index)=>{
            const button=document.createElement('button');button.type='button';button.title=titles[index];button.setAttribute('aria-label',titles[index]);button.setAttribute('aria-pressed','false');
            button.innerHTML='<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" fill="'+(mode==='sky'?'#455b44':mode==='gray'?'#bfc1c3':'#e5eddf')+'"/><path d="M-2 20 34 9M12-2 20 34" stroke="'+(mode==='sky'?'#aeb1a0':'#fff')+'" stroke-width="6"/>'+(mode==='gray'?'<path d="M16 0v32" stroke="#72767a" stroke-width="2"/>':'')+'</svg>';
            button.onclick=()=>select(mode);control.append(button);return button;
        });
        root.querySelector('[data-rm-fullscreen]').before(control);
        const commit=mode=>{root.dataset.rmMapMode=mode;buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(modes[i]===mode)));try{localStorage.setItem(key,mode);}catch{}};
        return {saved,buttons,commit};
    };
    const google = async root => {
        if (!window.google?.maps?.importLibrary) {
            pending.google ||= new Promise((resolve,reject) => {
                const node=document.createElement('script');
                const timeout=setTimeout(()=>reject(new Error('구글 지도 응답이 없습니다.')),20000);
                window.recordingMapGoogleReady=()=>{clearTimeout(timeout);delete window.recordingMapGoogleReady;resolve();};
                const query=new URLSearchParams({key:root.dataset.apiKey,callback:'recordingMapGoogleReady',v:'quarterly',loading:'async',libraries:'maps,marker'});
                node.src='https://maps.googleapis.com/maps/api/js?'+query;node.async=true;
                node.onerror=()=>{clearTimeout(timeout);reject(new Error('구글 지도를 불러오지 못했습니다.'));};
                document.head.append(node);
            });
            await pending.google;
        }
        const {Map, InfoWindow, OverlayView} = await window.google.maps.importLibrary('maps');
        const {AdvancedMarkerElement} = await window.google.maps.importLibrary('marker');
        const map = new Map(root.querySelector('.rm-canvas'),{center:{lat:Number(root.dataset.latitude),lng:Number(root.dataset.longitude)},zoom:Number(root.dataset.zoom),mapId:root.dataset.mapId,zoomControl:false,gestureHandling:'auto',streetViewControl:false,mapTypeControl:false});
        const modes=mapModes(root,mode=>{map.setMapTypeId(mode==='sky'?'hybrid':'roadmap');modes.commit(mode);});
        map.setMapTypeId(modes.saved==='sky'?'hybrid':'roadmap');modes.commit(modes.saved);
        const coordinateOverlay = new OverlayView(); coordinateOverlay.onAdd = coordinateOverlay.draw = coordinateOverlay.onRemove = () => {}; coordinateOverlay.setMap(map);
        window.recordingMapOverlay.watch(()=>{
            const keys=['draggable','gestureHandling','scrollwheel','keyboardShortcuts','disableDoubleClickZoom'];
            const defaults=[true,'auto',true,true,false],saved=Object.fromEntries(keys.map((key,index)=>[key,map.get(key) ?? defaults[index]]));
            map.setOptions({draggable:false,gestureHandling:'none',scrollwheel:false,keyboardShortcuts:false,disableDoubleClickZoom:true});
            return()=>map.setOptions(saved);
        });
        const draftMarker = options => {
            const image = document.createElement('img'); image.src = draftImage(options.label); image.width = 100; image.height = 66; image.alt = options.label || '선택위치'; image.draggable = false; image.style.display = 'block';
            const {label, ...markerOptions} = options;
            const pin = new AdvancedMarkerElement({...markerOptions, content:image, gmpDraggable:true, zIndex:100});
            return {setLabel:label=>{image.src=draftImage(label);image.alt=label;pin.title=label+' 핀, 드래그하여 이동';},set map(value){pin.map = value;}, addListener:(name,callback)=>pin.addListener(name,()=>{
                const position = pin.position;
                callback({latLng:{lat:()=>Number(typeof position.lat === 'function' ? position.lat() : position.lat),lng:()=>Number(typeof position.lng === 'function' ? position.lng() : position.lng)}});
            })};
        };
        const currentMarker = options => {
            const image=document.createElement('img');image.src=locationImage;image.width=40;image.height=56;image.alt='현재위치';image.style.transform='translateY(21px)';
            const pin=new AdvancedMarkerElement({...options,map,content:image,zIndex:90});
            return {set map(value){pin.map=value;}};
        };
        return {map,panPopup:(dx,dy)=>{const projection=coordinateOverlay.getProjection(),canvas=root.querySelector('.rm-canvas');if(projection)map.panTo(projection.fromContainerPixelToLatLng(new window.google.maps.Point(canvas.clientWidth/2-dx,canvas.clientHeight/2-dy)));},followPoint:(p,offset)=>{const projection=coordinateOverlay.getProjection();if(!projection)return;const pixel=projection.fromLatLngToContainerPixel(new window.google.maps.LatLng(Number(p.lat),Number(p.lng)));map.setCenter(projection.fromContainerPixelToLatLng(new window.google.maps.Point(pixel.x,pixel.y-offset)));},pixelAt:p=>coordinateOverlay.getProjection()?.fromLatLngToContainerPixel(new window.google.maps.LatLng(Number(p.lat),Number(p.lng))),focusPoint:(position,offset)=>{map.setCenter(position);map.panBy(offset.x,offset.y);},pointAt:(x,y)=>coordinateOverlay.getProjection()?.fromContainerPixelToLatLng(new window.google.maps.Point(x,y)),currentMarker,popup:new InfoWindow(),marker:options=>{const {isTag,...settings}=options;if(isTag){settings.content.classList.add('rm-tag-marker');settings.content.setAttribute('aria-hidden','true');}return new AdvancedMarkerElement(settings);},draftMarker,get minZoom(){return Number(map.get("minZoom")??0);},maxZoom:19};
    };
    const kakao = async root => {
        if (!window.kakao?.maps?.Map) {
            const query = new URLSearchParams({appkey:root.dataset.apiKey,libraries:'services',autoload:'false'});
            await script('kakao','https://dapi.kakao.com/v2/maps/sdk.js?' + query,done=>window.kakao.maps.load(done));
        }
        const sdk = window.kakao.maps;
        const coordinates = value => new sdk.LatLng(Number(value.lat),Number(value.lng));
        const plain = value => ({lat:()=>value.getLat(),lng:()=>value.getLng()});
        const canvas = root.querySelector('.rm-canvas');
        const stage = window.recordingMapIPad?.prepare(canvas) || canvas;
        const original = new sdk.Map(stage,{center:coordinates({lat:root.dataset.latitude,lng:root.dataset.longitude}),level:Number(root.dataset.kakaoLevel),keyboardShortcuts:true});
        const modes=mapModes(root,mode=>{original.setMapTypeId(mode==='sky'?sdk.MapTypeId.HYBRID:sdk.MapTypeId.ROADMAP);modes.commit(mode);});
        original.setMapTypeId(modes.saved==='sky'?sdk.MapTypeId.HYBRID:sdk.MapTypeId.ROADMAP);modes.commit(modes.saved);


        if(stage===canvas){
            let size={width:canvas.clientWidth,height:canvas.clientHeight};
            new ResizeObserver(()=>{
                const next={width:canvas.clientWidth,height:canvas.clientHeight};
                if(!next.width || !next.height || (next.width===size.width && next.height===size.height))return;
                const center=original.getCenter();size=next;original.relayout();original.setCenter(center);
            }).observe(canvas);
        }
        window.recordingMapIPad?.attach(root,canvas,stage,original,sdk);
        window.recordingMapOverlay.watch(()=>{
            root.dispatchEvent(new Event('recording-map-overlay-start'));
            const saved={drag:original.getDraggable(),zoom:original.getZoomable(),keyboard:original.getKeyboardShortcuts()};
            original.setDraggable(false);original.setZoomable(false);original.setKeyboardShortcuts(false);
            return()=>{original.setDraggable(saved.drag);original.setZoomable(saved.zoom);original.setKeyboardShortcuts(saved.keyboard);};
        });
        const map = {
            getZoom:()=>19-original.getLevel(),
            setZoom:zoom=>original.setLevel(Math.max(1,Math.min(14,19-Number(zoom)))),
            getCenter:()=>plain(original.getCenter()),
            panTo:position=>original.panTo(coordinates(position)),
            setCenter:position=>original.setCenter(coordinates(position)),
            getBounds:()=>{
                if(stage===canvas){const bounds=original.getBounds();return {getSouthWest:()=>plain(bounds.getSouthWest()),getNorthEast:()=>plain(bounds.getNorthEast())};}
                const pad=window.recordingMapIPad.padding(canvas,stage),projection=original.getProjection();
                return {getSouthWest:()=>plain(projection.coordsFromContainerPoint(new sdk.Point(pad.x,pad.y+canvas.clientHeight))),getNorthEast:()=>plain(projection.coordsFromContainerPoint(new sdk.Point(pad.x+canvas.clientWidth,pad.y)))};
            },
            fitBounds:bounds=>{
                const pad=stage===canvas?{x:0,y:0}:window.recordingMapIPad.padding(canvas,stage);
                original.setBounds(new sdk.LatLngBounds(new sdk.LatLng(bounds.south,bounds.west),new sdk.LatLng(bounds.north,bounds.east)),pad.y+60,pad.x+60,pad.y+60,pad.x+60);
            },
            addListener:(name,callback)=>sdk.event.addListener(original,name,event=>callback(name==='click'||name==='rightclick'?{latLng:plain(event.latLng)}:event))
        };
        const overlay = new sdk.CustomOverlay({yAnchor:1,xAnchor:0.5,zIndex:10,clickable:true});
        const closeListeners=[];
        const frame=document.createElement('div'); frame.className='rm-kakao-popup';frame.style.visibility='hidden';
        for (const name of ['wheel','mousedown','mouseup','click','dblclick','pointerdown','pointerup','touchstart','touchmove','touchend','contextmenu','keydown']) frame.addEventListener(name,event=>{sdk.event.preventMap();event.stopPropagation();},{passive:true});
        const close=document.createElement('button'); close.type='button'; close.className='rm-kakao-close'; close.textContent='닫기'; close.setAttribute('aria-label','기록 팝업 닫기');
        const body=document.createElement('div');frame.append(close,body);overlay.setContent(frame);
        let opened=false, queued=0, entrance=null;
        const hide=()=>{opened=false;entrance?.cancel();entrance=null;frame.style.visibility='hidden';cancelAnimationFrame(queued);queued=0;overlay.setMap(null);};
        close.addEventListener('click',()=>{hide();closeListeners.forEach(callback=>callback());});
        const refresh=()=>{
            if(!opened || !frame.isConnected || window.recordingMapOverlay.active() || document.querySelector('.rm-photo-viewer'))return;
            frame.style.translate='none';
            const area=canvas.getBoundingClientRect(),viewport=window.visualViewport;
            const vx=viewport?.offsetLeft||0,vy=viewport?.offsetTop||0;
            const bounds={left:Math.max(area.left,vx)+12,right:Math.min(area.right,vx+(viewport?.width||innerWidth))-12,top:Math.max(area.top,vy)+12,bottom:Math.min(area.bottom,vy+(viewport?.height||innerHeight))-12};
            const clearAt=y=>[.2,.5,.8].filter(part=>{const element=document.elementFromPoint(bounds.left+(bounds.right-bounds.left)*part,y);return element && root.contains(element);}).length>=2;
            while(bounds.top+100<bounds.bottom && !clearAt(bounds.top))bounds.top+=4;
            while(bounds.bottom-100>bounds.top && !clearAt(bounds.bottom))bounds.bottom-=4;
            const initial=frame.getBoundingClientRect(),scale=initial.width/frame.offsetWidth||1;
            const padding=(parseFloat(getComputedStyle(frame).paddingTop)+parseFloat(getComputedStyle(frame).paddingBottom)+2)*scale;
            const content=body.querySelector('.rm-map-popup');
            if(content){content.style.maxHeight=Math.max(48,Math.min(360,(bounds.bottom-bounds.top-padding)/scale))+'px';content.style.maxWidth=Math.max(80,(bounds.right-bounds.left-padding)/scale)+'px';}
            overlay.setContent(frame);
            if(frame.parentElement)frame.parentElement.style.pointerEvents='none';
            frame.style.pointerEvents='auto';
            const box=frame.getBoundingClientRect(),w=box.width,h=box.height;
            const px=box.left+w/2,py=box.bottom+parseFloat(getComputedStyle(frame).marginBottom)*scale;
            const choices=[['above',px-w/2,py-h-48*scale],['below',px-w/2,py+12*scale],['right',px+20*scale,py-h/2],['left',px-w-20*scale,py-h/2]];
            const toolbar=root.querySelector('.rm-toolbar')?.getBoundingClientRect();
            let best=null;
            for(const [direction,x,y] of choices){
                const overflow=Math.max(0,bounds.left-x)+Math.max(0,x+w-bounds.right)+Math.max(0,bounds.top-y)+Math.max(0,y+h-bounds.bottom);
                const left=Math.max(bounds.left,Math.min(x,bounds.right-w)),top=Math.max(bounds.top,Math.min(y,bounds.bottom-h));
                const overlap=toolbar?Math.max(0,Math.min(left+w,toolbar.right)-Math.max(left,toolbar.left))*Math.max(0,Math.min(top+h,toolbar.bottom)-Math.max(top,toolbar.top)):0;
                const blocked=[[left+8,top+8],[left+w-8,top+8],[left+w/2,top+h/2],[left+8,top+h-8],[left+w-8,top+h-8]].filter(([cx,cy])=>{const element=document.elementFromPoint(cx,cy);return element && !root.contains(element);}).length;
                const score=overflow*10000+overlap*20+blocked*1000000;
                if(!best || score<best.score)best={direction,left,top,score};
            }
            frame.style.translate=((best.left-box.left)/scale)+'px '+((best.top-box.top)/scale)+'px';frame.dataset.placement=best.direction;frame.dispatchEvent(new Event('recording-map-popup-position'));
            if(frame.style.visibility==='hidden' || frame.style.opacity==='0'){frame.style.visibility='visible';frame.style.opacity='1';if(!matchMedia('(prefers-reduced-motion: reduce)').matches)entrance=frame.animate([{opacity:0},{opacity:1}],{duration:130,easing:'ease-out'});}
        };
        const schedule=()=>{if(opened && !queued)queued=requestAnimationFrame(()=>{queued=0;refresh();});};
        const observer=new ResizeObserver(schedule);observer.observe(frame);observer.observe(canvas);
        window.addEventListener('resize',schedule);window.addEventListener('scroll',event=>{if(!frame.contains(event.target))schedule();},true);
        window.addEventListener('recording-map-photo-closed',schedule);window.addEventListener('recording-map-overlay-change',schedule);
        window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);
        window.addEventListener('pagehide',hide);sdk.event.addListener(original,'idle',schedule);
        const popup={
            setContent:content=>{body.replaceChildren(content);schedule();},
            setPosition:position=>{overlay.setPosition(coordinates(position));schedule();},
            open:()=>{opened=true;frame.style.visibility='hidden';frame.style.opacity='0';overlay.setMap(original);requestAnimationFrame(()=>{refresh();schedule();});},
            close:hide,
            refresh,
            addListener:(name,callback)=>{if(name==='closeclick')closeListeners.push(callback);}
        };
        const marker=options=>{
            const button=document.createElement('button');button.type='button';button.className=options.content?.classList.contains('rm-pin-image')?'rm-kakao-marker rm-designed-pin':options.content?'rm-kakao-cluster':'rm-kakao-marker';button.setAttribute('aria-label',options.title);button.title=options.title;
            if(options.content){const scale=options.content.style.getPropertyValue('--rm-pin-scale');if(scale)button.style.setProperty('--rm-pin-scale',scale);button.append(options.content);}
            const pin=new sdk.CustomOverlay({position:coordinates(options.position),content:button,yAnchor:1,zIndex:options.zIndex ?? 2,clickable:true});pin.setMap(original);
            if(options.isTag){button.classList.add('rm-tag-marker');button.tabIndex=-1;button.setAttribute('aria-hidden','true');}
            return {set zIndex(value){pin.setZIndex(value);},position:options.position,set map(value){pin.setMap(value?original:null);},addListener:(name,callback)=>button.addEventListener(name,callback)};
        };
        const draftMarker = options => {
            const imageFor = label => new sdk.MarkerImage(draftImage(label),new sdk.Size(100,66),{offset:new sdk.Point(50,66),alt:(label || '선택위치')+' 핀, 드래그하여 이동'});
            const image = imageFor(options.label);
            const pin = new sdk.Marker({map:original,position:coordinates(options.position),image,draggable:true,title:options.title,zIndex:100});
            return {setLabel:label=>{pin.setImage(imageFor(label));pin.setTitle(label+' 핀, 드래그하여 이동');},set map(value){pin.setMap(value?original:null);},addListener:(name,callback)=>sdk.event.addListener(pin,name,()=>callback({latLng:plain(pin.getPosition())}))};
        };
        const currentMarker = options => {
            const image=new sdk.MarkerImage(locationImage,new sdk.Size(40,56),{offset:new sdk.Point(20,35),alt:'현재위치'});
            const pin=new sdk.Marker({map:original,position:coordinates(options.position),image,title:options.title,zIndex:90});
            return {set map(value){pin.setMap(value?original:null);}};
        };
        let routeLines=[];
        return {map,drawDriving:(path,segments)=>{routeLines.forEach(line=>line.setMap(null));routeLines=[];if(path)routeLines=(segments || [path]).map(points=>new sdk.Polyline({map:original,path:points.map(p=>new sdk.LatLng(p[1],p[0])),strokeWeight:6,strokeColor:'#2676ed',strokeOpacity:.9,strokeStyle:'solid'}));},panPopup:(dx,dy)=>{const pad=stage===canvas?{x:0,y:0}:window.recordingMapIPad.padding(canvas,stage);original.panTo(original.getProjection().coordsFromContainerPoint(new sdk.Point(pad.x+canvas.clientWidth/2-dx,pad.y+canvas.clientHeight/2-dy)));},followPoint:(p,offset)=>{const projection=original.getProjection(),pixel=projection.containerPointFromCoords(coordinates(p));original.setCenter(projection.coordsFromContainerPoint(new sdk.Point(pixel.x,pixel.y-offset)));},pixelAt:p=>{const pad=stage===canvas?{x:0,y:0}:window.recordingMapIPad.padding(canvas,stage);const point=original.getProjection().containerPointFromCoords(coordinates(p));return {x:point.x-pad.x,y:point.y-pad.y};},focusPoint:(position,offset)=>{original.setCenter(coordinates(position));const pad=stage===canvas?{x:0,y:0}:window.recordingMapIPad.padding(canvas,stage);original.setCenter(original.getProjection().coordsFromContainerPoint(new sdk.Point(pad.x+canvas.clientWidth/2+offset.x,pad.y+canvas.clientHeight/2+offset.y)));},pointAt:(x,y)=>{const pad=stage===canvas?{x:0,y:0}:window.recordingMapIPad.padding(canvas,stage);return plain(original.getProjection().coordsFromContainerPoint(new sdk.Point(pad.x+x,pad.y+y)));},popup,marker,draftMarker,currentMarker,minZoom:5,maxZoom:18};
    };
    const naver = async root => {
        if(!pending.naver)pending.naver=new Promise((resolve,reject)=>{
            let node,poll,timer,settled=false;
            const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);clearTimeout(poll);delete window.recordingMapNaverReady;if(error){node?.remove();reject(error);}else resolve();};
            const ready=()=>{if(window.naver?.maps?.Map && window.naver.maps.glEnabled){finish();return;}poll=setTimeout(ready,50);};
            window.recordingMapNaverReady=()=>{clearTimeout(poll);ready();};
            timer=setTimeout(()=>finish(new Error('네이버 지도 SDK 준비 시간이 초과되었습니다.')),20000);
            if(!window.naver?.maps?.Map){
                node=document.createElement('script');node.src='https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId='+encodeURIComponent(root.dataset.apiKey)+'&submodules=gl,geocoder&callback=recordingMapNaverReady';node.async=true;
                node.onload=()=>{clearTimeout(poll);ready();};node.onerror=()=>finish(new Error('네이버 지도 SDK 연결에 실패했습니다.'));document.head.append(node);
            }
            ready();
        }).catch(error=>{delete pending.naver;throw error;});
        await pending.naver;
        const sdk=window.naver.maps,canvas=root.querySelector('.rm-canvas'),coord=p=>new sdk.LatLng(Number(typeof p.lat==='function'?p.lat():p.lat),Number(typeof p.lng==='function'?p.lng():p.lng));
        let native,sky=false,busy=false;
        const instances=new Map(),managed=new Set(),mapListeners=[];let drivingLine=null;
        const dark=()=>document.body.classList.contains('color_scheme_dark') || document.documentElement.classList.contains('dark') || document.documentElement.dataset.theme==='dark';
        const bind=(item,name,fn)=>sdk.Event.addListener(item.map,name,event=>{if(native===item.map)fn(name==='click'||name==='rightclick'?{latLng:event.coord}:event);});
        const create=(kind,center,zoom)=>{
            const stage=document.createElement('div');stage.className='rm-naver-stage';stage.dataset.rmKind=kind;canvas.append(stage);
            const options={center,zoom,zoomControl:false,zoomControlOptions:{position:sdk.Position.RIGHT_TOP},mapTypeControl:false,minZoom:6,maxZoom:20};
            if(kind==='dark'||kind==='gray'){options.gl=true;options.customStyleId=kind==='gray'?root.dataset.naverGrayStyle:root.dataset.naverDarkStyle;}
            const item={stage,map:new sdk.Map(stage,options)};instances.set(kind,item);for(const [name,fn] of mapListeners)bind(item,name,fn);return item;
        };
        const initial=dark() && root.dataset.naverDarkStyle?'dark':'base';native=create(initial,coord({lat:root.dataset.latitude,lng:root.dataset.longitude}),Number(root.dataset.naverZoom)).map;
        const setupSwitch=()=>{
            const modes=mapModes(root,mode=>{selected=mode;sky=mode==='sky';apply();});
            const buttons=modes.buttons;let selected=modes.saved;sky=selected==='sky';
            const apply=async()=>{
                root.dataset.rmDark=dark()?'Y':'N';if(busy)return;busy=true;buttons.forEach(b=>b.disabled=true);
                let completed=false;const requested=sky,requestedMode=selected,kind=!sky && selected==='gray' && root.dataset.naverGrayStyle?'gray':(!sky && selected!=='gray' && dark() && root.dataset.naverDarkStyle?'dark':'base');
                try{
                    const center=native.getCenter(),zoom=native.getZoom();let next=instances.get(kind);
                    if(!next){const response=await fetch(root.dataset.naverReserve,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});if(!response.ok || !(await response.json()).allowed)throw new Error('지도의 하루 또는 한 달 표시 한도에 도달했습니다.');next=create(kind,center,zoom);}
                    info.close();instances.forEach(item=>{item.stage.hidden=item!==next;});
                    const previous=native;native=next.map;if(previous!==native){native.setSize(new sdk.Size(canvas.clientWidth,canvas.clientHeight));native.setCenter(center);native.setZoom(zoom);}
                    if(kind==='base')native.setMapTypeId(requested?sdk.MapTypeId.HYBRID:sdk.MapTypeId.NORMAL);
                    if(previous!==native){managed.forEach(marker=>marker.setMap(native));drivingLine?.setMap(native);}
                    modes.commit(requestedMode);
                    if(previous!==native)mapListeners.filter(([name])=>name==='idle').forEach(([,fn])=>fn());completed=true;
                }catch(error){const status=root.querySelector('.rm-status');status.textContent=error.message || '지도 전환에 실패했습니다.';status.hidden=false;selected=root.dataset.rmMapMode || 'road';sky=selected==='sky';}
                finally{busy=false;buttons.forEach(b=>b.disabled=false);const desired=!sky && selected==='gray' && root.dataset.naverGrayStyle?'gray':(!sky && selected!=='gray' && dark() && root.dataset.naverDarkStyle?'dark':'base');if(completed && (instances.get(desired)?.map!==native || selected!==requestedMode))apply();}
            };
            new MutationObserver(()=>apply()).observe(document.body,{attributes:true,attributeFilter:['class']});new MutationObserver(()=>apply()).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme']});root.dataset.rmDark=dark()?'Y':'N';queueMicrotask(()=>apply());
        };
        const map={getBounds:()=>{const bounds=native.getBounds();return {getSouthWest:()=>bounds.getSW(),getNorthEast:()=>bounds.getNE()};},getZoom:()=>native.getZoom(),setZoom:z=>native.setZoom(z),setCenter:p=>native.setCenter(coord(p)),panTo:p=>native.panTo(coord(p)),fitBounds:b=>native.fitBounds(new sdk.LatLngBounds(coord({lat:b.south,lng:b.west}),coord({lat:b.north,lng:b.east}))),addListener:(name,fn)=>{mapListeners.push([name,fn]);for(const item of instances.values())bind(item,name,fn);}};
        window.recordingMapOverlay.watch(()=>{const keys=['draggable','scrollWheel','pinchZoom','keyboardShortcuts','disableDoubleClickZoom'];const saved=Object.fromEntries(keys.map(k=>[k,native.getOptions(k)]));native.setOptions({draggable:false,scrollWheel:false,pinchZoom:false,keyboardShortcuts:false,disableDoubleClickZoom:true});return()=>native.setOptions(saved);});
        const resize=()=>{const size=native.getSize();if(size.width===canvas.clientWidth && size.height===canvas.clientHeight)return;const center=native.getCenter();native.setSize(new sdk.Size(canvas.clientWidth,canvas.clientHeight));native.setCenter(center);};
        new ResizeObserver(resize).observe(canvas);
        const createMarker=(options,draggable=false,custom=null)=>{
            const content=custom || options.content,button=document.createElement('button');button.type='button';button.title=options.title;button.setAttribute('aria-label',options.title);button.className='rm-naver-marker';
            let width=32,height=44;
            if(content){button.append(content);if(content.classList.contains('rm-pin-image')){const scale=Number(content.style.getPropertyValue('--rm-pin-scale')) || Number(getComputedStyle(root).getPropertyValue('--rm-pin-scale')) || 1;width=19.2*scale;height=26.4*scale;}else if(content.classList.contains('rm-map-cluster')){const scale=Number(getComputedStyle(root).getPropertyValue('--rm-cluster-scale')) || 1;width=height=21*scale;}else{width=content.width || 32;height=content.height || 44;}}
            button.style.width=width+'px';button.style.height=height+'px';
            if(options.isTag){button.classList.add('rm-tag-marker');button.tabIndex=-1;button.setAttribute('aria-hidden','true');}
            const marker=new sdk.Marker({map:native,position:coord(options.position),title:options.title,zIndex:options.zIndex ?? 0,draggable,icon:{content:button,size:new sdk.Size(width,height),anchor:new sdk.Point(width/2,height)}});
            managed.add(marker);
            return {set zIndex(value){marker.setZIndex(value);},position:options.position,set map(value){marker.setMap(value?native:null);if(value)managed.add(marker);else managed.delete(marker);},setLabel:label=>{if(content)content.src=draftImage(label);},addListener:(name,fn)=>name==='click'?button.addEventListener('click',fn):sdk.Event.addListener(marker,name,()=>fn({latLng:marker.getPosition()}))};
        };
        const frame=document.createElement('div');frame.className='rm-kakao-popup';const close=document.createElement('button');close.type='button';close.className='rm-kakao-close';close.textContent='닫기';close.setAttribute('aria-label','기록 팝업 닫기');frame.append(close);
        const info=new sdk.InfoWindow({content:frame,borderWidth:0,backgroundColor:'transparent',disableAnchor:true,pixelOffset:new sdk.Point(0,-28),maxWidth:360});const listeners=[];
        close.onclick=()=>{info.close();listeners.forEach(fn=>fn());};
        const popup={setContent:content=>{frame.replaceChildren(close,content);},setPosition:p=>info.setPosition(coord(p)),open:()=>info.open(native,info.getPosition()),close:()=>info.close(),refresh:()=>{},addListener:(name,fn)=>{if(name==='closeclick')listeners.push(fn);}};
        setupSwitch();
        return {map,popup,drawDriving:path=>{drivingLine?.setMap(null);drivingLine=path?new sdk.Polyline({map:native,path:path.map(p=>coord({lat:p[1],lng:p[0]})),strokeColor:'#2676ed',strokeWeight:6,strokeOpacity:.9}):null;},panPopup:(dx,dy)=>{const projection=native.getProjection(),center=projection.fromCoordToOffset(native.getCenter());native.panTo(projection.fromOffsetToCoord(new sdk.Point(center.x-dx,center.y-dy)));},followPoint:(p,offset)=>{const projection=native.getProjection(),pixel=projection.fromCoordToOffset(coord(p));native.setCenter(projection.fromOffsetToCoord(new sdk.Point(pixel.x,pixel.y-offset)));},minZoom:6,maxZoom:20,pixelAt:p=>{const projection=native.getProjection(),point=projection.fromCoordToOffset(coord(p)),center=projection.fromCoordToOffset(native.getCenter());return {x:point.x-center.x+canvas.clientWidth/2,y:point.y-center.y+canvas.clientHeight/2};},pointAt:(x,y)=>{const projection=native.getProjection(),center=projection.fromCoordToOffset(native.getCenter());return projection.fromOffsetToCoord(new sdk.Point(center.x+x-canvas.clientWidth/2,center.y+y-canvas.clientHeight/2));},focusPoint:(p,offset)=>{native.setCenter(coord(p));native.panBy(new sdk.Point(offset.x,offset.y));},marker:options=>createMarker(options),draftMarker:options=>{const img=document.createElement('img');img.src=draftImage(options.label);img.width=100;img.height=66;return createMarker(options,true,img);},currentMarker:options=>{const img=document.createElement('img');img.src=locationImage;img.width=40;img.height=56;return createMarker(options,false,img);}};
    };

    window.recordingMapProviders={ready:provider=>pending[provider],create:async root=>{
        root.querySelector('.rm-canvas').style.height=root.dataset.height+'px';
        return root.dataset.provider==='naver'?naver(root):(root.dataset.provider==='kakao'?kakao(root):google(root));
    }};
})();

