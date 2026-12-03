(() => {
    const art={
        fish:'<ellipse cx="0" cy="0" rx="7" ry="3" fill="#2883a3"/><path class="ma-fish-tail" d="M-5 0-11-4v8Z" fill="#4eaabd"/><path d="m0-2 2-4 2 4" fill="#91d3db"/><circle cx="4" cy="-1" r=".8" fill="#142e43"/>',
        duck:'<ellipse class="ma-life-ripple" cx="-1" cy="5" rx="12" ry="3" fill="none" stroke="#489cbf"/><g class="ma-duck-body"><ellipse cx="-2" cy="1" rx="8" ry="5" fill="#bf9b66"/><path d="M-6 0Q0-5 3 1" fill="#6e6655"/><path d="m-8 0-5-3 2 6" fill="#bf9b66"/><g class="ma-duck-head"><path d="M3 1V-5" stroke="#397869" stroke-width="4"/><circle cx="5" cy="-6" r="4" fill="#397869"/><path d="m8-6 5 2-5 1" fill="#e9b43c"/><circle cx="6" cy="-7" r=".7" fill="#142e43"/></g></g>',
        bird:'<path class="ma-bird-wing" d="M0 0Q-7-12-12-5L-3 2Z" fill="#647386"/><path class="ma-bird-wing ma-bird-wing-alt" d="M0 0Q5-12 11-5L3 2Z" fill="#8796a4"/><ellipse cx="1" cy="1" rx="5" ry="3" fill="#53677e"/><path d="m5 0 5 1-5 1" fill="#d8a453"/>',
        heron:'<path d="m-2 0-1 12m7-12 2 12m-9 0h-4m10 0h4" stroke="#6d6b4f" stroke-width="1.2" fill="none"/><ellipse cx="0" cy="-3" rx="7" ry="5" fill="#a8b6bf"/><path d="m-4-5-6 7 9-2" fill="#6a8193"/><g class="ma-heron-neck"><path d="M3-4Q11-9 5-14Q2-17 7-19" stroke="#e4e9e7" stroke-width="3" fill="none"/><ellipse cx="8" cy="-19" rx="4" ry="2.5" fill="#e4e9e7"/><path d="m11-20 8 2-8 1" fill="#d6aa4e"/><circle cx="9" cy="-20" r=".7" fill="#1c3449"/></g><ellipse class="ma-heron-splash" cx="14" cy="9" rx="5" ry="2" fill="none" stroke="#64b4d1"/>'
    };
    const ns='http://www.w3.org/2000/svg',make=name=>document.createElementNS(ns,name);
    art.duck += [-17,-26,-35].map((x,index)=>'<g class="ma-duckling ma-duckling-'+index+'" transform="translate('+x+' '+(index%2?4:1)+')"><ellipse cy="2" rx="4" ry="2.6" fill="#e4c568"/><circle cx="3" cy="-1" r="2.2" fill="#efd889"/><path d="m5-1 3 1-3 1" fill="#d28f36"/><circle cx="3.5" cy="-1.5" r=".45" fill="#253d47"/></g>').join('');
    art.heron='<g class="ma-heron-wings"><path d="M0-3Q-8-15-19-9L-7 0Z" fill="#8da2b1"/><path d="M1-3Q8-17 20-10L8 0Z" fill="#c5d0d5"/></g>'+art.heron;
    const create=(layer,adapter,preview=false)=>{
        const data=window.mapArchiveStreamData,geometry=window.mapArchiveStreamGeometry;
        if(!data||!geometry||(!preview&&!adapter?.pixelAt))return {render:()=>{},destroy:()=>{}};
        const route=geometry.build(data),svg=make('svg');svg.classList.add('ma-stream-scene');svg.setAttribute('aria-hidden','true');
        const defs=make('defs'),clip=make('clipPath'),id='ma-stream-water-'+Math.random().toString(36).slice(2);clip.id=id;clip.setAttribute('clipPathUnits','userSpaceOnUse');
        const polygons=data.polygons.map(()=>{const p=make('polygon');clip.append(p);return p;});defs.append(clip);svg.append(defs);
        const mask=make('mask');mask.id=id+'-bridges';mask.setAttribute('maskUnits','userSpaceOnUse');mask.setAttribute('x','0');mask.setAttribute('y','0');
        const background=make('rect');background.setAttribute('fill','white');mask.append(background);
        const bridgePolygons=(data.bridges||[]).map(()=>{const p=make('polygon');p.setAttribute('fill','black');mask.append(p);return p;});defs.append(mask);
        const water=make('g'),air=make('g');water.setAttribute('clip-path','url(#'+id+')');water.setAttribute('mask','url(#'+mask.id+')');svg.append(water,air);layer.prepend(svg);
        const actors=[];
        for(let distance=35,index=0;distance<route.total-20;distance+=95,index++){
            actors.push({distance,kind:'fish',seed:index*1.73});
            if(index%2===0)actors.push({distance:distance+25,kind:'duck',seed:index*2.13});
            if(index%3===0)actors.push({distance:distance+45,kind:'bird',seed:index*1.37});
            if(index%4===0)actors.push({distance:distance+60,kind:'heron',seed:index*1.91});
        }
        let elapsed=0,revision=-1,viewKey='',candidates=[];
        const nodes=new Map();
        const project=p=>preview?{x:40+(p[1]-126.9785975)/(127.0506623-126.9785975)*600,y:135+(p[0]-37.5691438)*100}:adapter.pixelAt({lat:p[0],lng:p[1]});
        const clear=()=>{nodes.forEach(n=>n.remove());nodes.clear();};
        const render=(dt,scene)=>{
            const zoom=preview?20:adapter.map.getZoom(),threshold=(adapter?.maxZoom||20)-2;
            if(!preview&&zoom<threshold){if(!svg.hasAttribute('hidden'))svg.setAttribute('hidden','');clear();revision=-1;return;}
            if(svg.hasAttribute('hidden'))svg.removeAttribute('hidden');elapsed+=dt;
            if(scene.revision!==revision){
                revision=scene.revision;
                const first=preview?null:project(data.route[0]),last=preview?null:project(data.route.at(-1));
                const key=preview?scene.width+','+scene.height:first&&last?[first.x,first.y,last.x,last.y,scene.width,scene.height].join(','):String(revision);
                if(key!==viewKey){
                viewKey=key;
                mask.setAttribute('width',scene.width);mask.setAttribute('height',scene.height);background.setAttribute('width',scene.width);background.setAttribute('height',scene.height);
                if(preview){polygons.forEach(p=>p.setAttribute('points','0,95 1000,95 1000,175 0,175'));}
                else polygons.forEach((polygon,index)=>polygon.setAttribute('points',data.polygons[index].map(project).filter(Boolean).map(p=>p.x+','+p.y).join(' ')));
                if(!preview)bridgePolygons.forEach((polygon,index)=>polygon.setAttribute('points',data.bridges[index].map(project).filter(Boolean).map(p=>p.x+','+p.y).join(' ')));
                candidates=preview?['fish','duck','bird','heron'].map((kind,index)=>({kind,distance:route.total*(index+1)/5,seed:index})):actors.filter(actor=>{const p=project(route.sample(actor.distance));return p&&p.x>-70&&p.y>-70&&p.x<scene.width+70&&p.y<scene.height+70;});
                }
            }
            const used=new Set();let visible=0;
            for(const actor of candidates){
                const phase=elapsed+actor.seed,travel=actor.kind==='bird'?Math.sin(phase*.18)*18:actor.kind==='heron'?0:Math.sin(phase*.10)*10;
                const offset=actor.kind==='bird'?Math.sin(phase*.3)*3:Math.sin(phase*.2+actor.seed)*.6;
                const position=route.sample(actor.distance+travel,offset);
                if(!preview&&actor.kind!=='bird'&&!route.inside(position))continue;
                const p=preview?{x:scene.width*(candidates.indexOf(actor)+1)/5+Math.sin(phase*.3)*10,y:actor.kind==='bird'?100:135}:project(position);
                if(!p||p.x<20||p.y<28||p.x>scene.width-20||p.y>scene.height-32)continue;
                const size=actor.kind==='duck'?48:actor.kind==='heron'?24:14;
                const box={left:p.x-size,right:p.x+size,top:p.y-28,bottom:p.y+16};
                if(scene.boxes.some(b=>box.left<b.right+6&&box.right>b.left-6&&box.top<b.bottom+6&&box.bottom>b.top-6)||visible>=32)continue;
                let node=nodes.get(actor);
                if(!node){node=make('g');node.classList.add('ma-stream-animal','ma-stream-'+actor.kind);node.dataset.maLife=actor.kind;node.innerHTML=art[actor.kind];node.style.setProperty('--ma-life-delay',(-actor.seed%10)+'s');(actor.kind==='bird'||actor.kind==='heron'?air:water).append(node);nodes.set(actor,node);}
                const next=preview?{x:p.x+1,y:p.y}:project(route.sample(actor.distance+travel+1,offset));
                const direction=actor.kind==='heron'?(Math.sin(actor.seed)>=0?1:-1):(Math.cos(phase*(actor.kind==='bird'?.18:.10))>=0?1:-1);
                const angle=next?Math.atan2(next.y-p.y,next.x-p.x)*180/Math.PI:0;
                node.setAttribute('transform','translate('+p.x.toFixed(2)+' '+p.y.toFixed(2)+') '+(actor.kind==='fish'?'rotate('+(angle+(direction<0?180:0)).toFixed(2)+')':actor.kind==='duck'?'rotate('+angle.toFixed(2)+') scale('+direction+' 1)':'scale('+direction+' 1)'));
                used.add(actor);visible++;
            }
            for(const [actor,node]of nodes)if(!used.has(actor)){node.remove();nodes.delete(actor);}
            svg.dataset.visible=String(visible);svg.dataset.threshold=String(threshold);
        };
        return {render,destroy:()=>{clear();svg.remove();}};
    };
    window.mapArchiveStreamLife={create};
})();
