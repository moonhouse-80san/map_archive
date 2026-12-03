(() => {
    const art='<svg viewBox="-28 -26 56 52" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse class="ma-airliner-shadow" cx="0" cy="4" rx="17" ry="5" fill="#172b4538"/><g class="ma-airliner-body"><path d="M-19-3-24-13-20-13-10-4H0L-6-24-1-24 10-4H20Q27-4 27 0T20 4H10L-1 24H-6L0 4H-10L-20 13H-24L-19 3Z" fill="#f5f7fb" stroke="#34637f" stroke-width="1.2" stroke-linejoin="round"/><path d="M-21-2H19M-20 2H19" stroke="#5c98b8" stroke-width="1.2"/><path d="m21-3 3 1v4l-3 1" fill="#365a77"/><path d="M0-12h7v4H0zm0 20h7v4H0z" fill="#567b93"/><path d="m-20-3-5-10 5 1 7 9Z" fill="#39739a"/></g></svg>';
    const silhouettes={
        B737:'<path d="M-21-2-25-12-21-11-13-3H-2L-7-19-3-20 8-3H20Q27-3 27 0T20 3H8L-3 20-7 19-2 3H-13L-21 11H-25L-21 2Z"/><path d="m-3-20 1-4m-1 44 1 4" fill="none"/>',
        A330:'<path d="M-22-3-27-14-23-13-12-4H-1L-10-24-5-24 10-4H19Q27-4 27 0T19 4H10L-5 24H-10L-1 4H-12L-23 13H-27L-22 3Z"/><path d="M-7-24v-2m0 50v2" fill="none"/>',
        B777:'<path d="M-23-3-27-14-22-13-12-4H0L-9-24-3-25 12-4H19Q28-4 28 0T19 4H12L-3 25-9 24 0 4H-12L-22 13H-27L-23 3Z"/><path d="m-3-25 7-1m-7 51 7 1" fill="none"/>'
    };
    const aircraftArt=model=>art.replace(/<path d="M-19[\s\S]*?<path d="M-21-2H19/, '<g fill="#f5f7fb" stroke="#34637f" stroke-width="1.1" stroke-linejoin="round">'+silhouettes[model]+'</g><path d="M-21-2H19');
    const create=(layer,adapter,settings,preview=false)=>{
        const data=window.mapArchiveAirportData,motion=window.mapArchiveAirportMotion;
        if(!data||!motion||(!preview&&!adapter?.pixelAt))return {render:()=>{},destroy:()=>{}};
        const scene=document.createElement('div');scene.className='ma-airport-scene';scene.setAttribute('aria-hidden','true');layer.append(scene);
        const previewAirport=settings.airportPreview||(settings.airport_incheon?'incheon':'gimpo');
        const selected=data.airports.filter(a=>settings['airport_'+a.id]&&(!preview||a.id===previewAirport));
        const airports=selected.map(data=>({data,fleet:motion.createFleet(data),nodes:[]}));
        let geometry=null;
        if(preview&&airports.length){
            const ns='http://www.w3.org/2000/svg';geometry=document.createElementNS(ns,'svg');geometry.classList.add('ma-airport-preview-runways');scene.prepend(geometry);
        }
        let previewProjection=null,projectionKey='';
        const project=(p,width,height)=>{
            if(!preview)return adapter.pixelAt({lat:p[0],lng:p[1]});
            if(projectionKey!==width+','+height){
            projectionKey=width+','+height;
            const airport=airports[0].data,points=airport.operations.flatMap(o=>[o.start,o.end,...o.taxiOut,...o.taxiIn]),cos=Math.cos(airport.gate[0]*Math.PI/180);
            const xs=points.map(p=>p[1]*cos),ys=points.map(p=>p[0]),west=Math.min(...xs),east=Math.max(...xs),south=Math.min(...ys),north=Math.max(...ys);
            const scale=Math.min((width-80)/(east-west),(height-55)/(north-south));
            previewProjection={cos,scale,x:(east+west)/2,y:(north+south)/2};
            }
            const view=previewProjection;
            return {x:width/2+(p[1]*view.cos-view.x)*view.scale,y:height/2-(p[0]-view.y)*view.scale};
        };
        let zoomScale=1;
        const applyModel=(node,model,airport)=>{if(node.dataset.maAircraftModel!==model){node.dataset.maAircraftModel=model;node.innerHTML=aircraftArt(model);}const size=(model==='B777'?56:model==='A330'?50:airport.data.id==='gimpo'?36:42)*(preview?.55:zoomScale);node.style.width=size+'px';node.style.height=(size*52/56)+'px';};
        const nodeFor=(airport,model,parked=false)=>{const node=document.createElement('span');node.className='ma-airliner';applyModel(node,model,airport);node.dataset.maAirport=airport.data.id;node.dataset.maAirportPhase=parked?'parked':'park';scene.append(node);return node;};
        const hide=airport=>{for(const node of airport.nodes)node.hidden=true;for(const worker of airport.fleet.workers)if(worker.node)worker.node.hidden=true;};
        const paint=(node,pose,airport,width,height,boxes,dt)=>{
            applyModel(node,pose.model,airport);
            node.dataset.maAirportPhase=pose.phase;node.dataset.maAirportRunway=pose.runway||'';
            const size=parseFloat(node.style.width),p=project(pose.position,width,height),next=project(pose.next,width,height),radius=size*pose.scale*.7+pose.air*5+2;
            if(!p||!next||pose.alpha<=0||p.x<-radius||p.y<-radius||p.x>width+radius||p.y>height+radius||boxes.some(b=>p.x+radius>b.left&&p.x-radius<b.right&&p.y+radius>b.top&&p.y-radius<b.bottom)){node.hidden=true;return;}
            node.hidden=false;
            boxes.push({left:p.x-radius,right:p.x+radius,top:p.y-radius,bottom:p.y+radius});
            const angle=Math.atan2(next.y-p.y,next.x-p.x)*180/Math.PI;
            const previous=Number(node.dataset.maAirportHeading),delta=((angle-previous+540)%360)-180,heading=Number.isFinite(previous)&&node.dataset.maAirportHeading!==undefined?previous+delta*Math.min(1,dt*8):angle;
            node.dataset.maAirportHeading=heading.toFixed(2);node.dataset.maAirportPhase=pose.phase;node.dataset.maAirportRunway=pose.runway||'';
            node.style.opacity=pose.alpha.toFixed(3);node.style.setProperty('--ma-airliner-lift',(pose.air*5).toFixed(2)+'px');
            node.style.transform='translate3d('+(p.x-size/2).toFixed(2)+'px,'+(p.y-size*52/112).toFixed(2)+'px,0) rotate('+heading.toFixed(2)+'deg) scale('+pose.scale.toFixed(3)+')';
        };
        let previewKey='';
        const render=(dt,view)=>{
            const zoom=preview?13:adapter.map.getZoom();
            zoomScale=Math.max(.12,Math.min(2.2,Math.pow(2,(zoom-13)*(zoom<13?1:.18))));
            for(const airport of airports){
                const threshold=airport.data.id==='incheon'?Number(adapter?.minZoom??6)+5:12;
                if(!preview&&zoom<threshold){hide(airport);continue;}
                const bounds=airport.data.operations.flatMap(o=>[o.start,o.end]).map(p=>project(p,view.width,view.height)).filter(Boolean);
                if(!bounds.length||Math.max(...bounds.map(p=>p.x))<-150||Math.min(...bounds.map(p=>p.x))>view.width+150||Math.max(...bounds.map(p=>p.y))<-150||Math.min(...bounds.map(p=>p.y))>view.height+150){hide(airport);continue;}
                if(preview&&geometry&&previewKey!==view.width+','+view.height){
                    previewKey=view.width+','+view.height;geometry.replaceChildren();const seen=new Set();
                    for(const o of airport.data.operations){if(seen.has(o.runway))continue;seen.add(o.runway);const line=document.createElementNS('http://www.w3.org/2000/svg','line'),a=project(o.start,view.width,view.height),b=project(o.end,view.width,view.height);for(const [k,v]of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(k,v);geometry.append(line);}
                }
                while(airport.nodes.length<airport.data.parked.length)airport.nodes.push(nodeFor(airport,airport.data.models[airport.nodes.length%airport.data.models.length],true));
                const occupied=view.boxes.slice();
                for(let i=0;i<airport.nodes.length;i++)paint(airport.nodes[i],{position:airport.data.parked[i],next:airport.data.gate,scale:1,alpha:1,air:0,phase:'parked',model:airport.data.models[i%airport.data.models.length]},airport,view.width,view.height,occupied,dt);
                const airborne=airport.fleet.workers.some(w=>['approach','lift','fly'].includes(w.traffic.state.phase)),speedup=preview&&!airborne?3:1;
                const canMove=worker=>{
                    if(!['taxiOut','taxiIn'].includes(worker.traffic.state.phase))return true;
                    const current=project(worker.traffic.pose().position,view.width,view.height),next=project(worker.traffic.pose(dt*speedup).position,view.width,view.height);
                    if(!current||!next)return true;
                    for(const other of airport.fleet.workers){if(other===worker)continue;const pose=other.traffic.pose();if(pose.alpha<=0)continue;const p=project(pose.position,view.width,view.height);if(!p)continue;const gap=airport.data.size*(preview?.55:zoomScale)*.8;
                        if(Math.hypot(current.x-p.x,current.y-p.y)>=gap&&Math.hypot(next.x-p.x,next.y-p.y)<gap){worker.blockedFor=(worker.blockedFor||0)+dt;return worker.blockedFor>4+airport.fleet.workers.indexOf(worker)*1.5;}
                    }
                    worker.blockedFor=0;
                    return true;
                };
                airport.fleet.advance(dt*speedup,canMove);
                for(const worker of airport.fleet.workers){if(!worker.node)worker.node=nodeFor(airport,worker.traffic.state.model);paint(worker.node,worker.traffic.pose(),airport,view.width,view.height,occupied,dt);}
                scene.dataset.maAirportPhase=airport.fleet.workers.map(w=>w.traffic.state.phase).join(',');scene.dataset.maAirportMode=airport.fleet.mode();
            }
        };
        return {render,destroy:()=>scene.remove()};
    };
    window.mapArchiveAirportEffects={create};
})();
