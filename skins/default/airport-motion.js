(() => {
    const distance=(a,b)=>Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*111320*Math.cos((a[0]+b[0])*Math.PI/360));
    const mix=(a,b,t)=>a.map((value,index)=>value+(b[index]-value)*t);
    const path=points=>{const lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+distance(points[i-1],points[i]));return {points,lengths,total:lengths.at(-1)};};
    const along=(route,progress)=>{
        const d=Math.max(0,Math.min(1,progress))*route.total;let i=1;
        while(i<route.lengths.length-1&&route.lengths[i]<d)i++;
        return mix(route.points[i-1],route.points[i],(d-route.lengths[i-1])/(route.lengths[i]-route.lengths[i-1]||1));
    };
    const create=(airport,random=Math.random,options={})=>{
        const operations=airport.operations.filter(o=>(!options.runway||o.runway===options.runway)&&(options.direction===undefined||o.direction===options.direction)).map(o=>({...o,out:path(o.taxiOut),inside:path(o.taxiIn)}));
        const home=operations[0].gate||airport.gate;
        let bag=[];
        const pick=()=>{
            if(!bag.length){bag=[...new Set(operations.map(o=>o.runway))];for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}}
            const runway=bag.pop(),choices=operations.filter(o=>o.runway===runway);return choices[Math.floor(random()*choices.length)];
        };
        const model=()=>airport.models[Math.floor(random()*airport.models.length)];
        const state={airport,phase:'park',time:0,duration:2+random()*3,operation:pick(),model:model(),cycles:0};
        const enter=phase=>{
            state.phase=phase;state.time=0;
            const o=state.operation;
            state.duration=phase==='park'?12+random()*20:phase==='taxiOut'?Math.max(22,Math.min(48,o.out.total/85)):phase==='hold'?2+random()*3:phase==='takeoff'?10:phase==='lift'?3:phase==='fly'?5:phase==='absent'?4+random()*8:phase==='approach'?5:phase==='roll'?10:Math.max(22,Math.min(48,o.inside.total/85));
        };
        const next=()=>{
            const transitions={park:'taxiOut',taxiOut:'hold',hold:'takeoff',takeoff:'lift',lift:'fly',fly:'absent',absent:'approach',approach:'roll',roll:'taxiIn',taxiIn:'park'};
            if(state.phase==='absent'){state.operation=pick();state.model=model();}
            if(state.phase==='taxiIn'){state.cycles++;state.operation=pick();}
            enter(transitions[state.phase]);
        };
        const advance=dt=>{let remaining=Math.max(0,Math.min(.1,Number(dt)||0));while(remaining>0){const step=Math.min(remaining,state.duration-state.time);state.time+=step;remaining-=step;if(state.time>=state.duration-1e-9)next();}return state;};
        const pose=(ahead=0)=>{
            const o=state.operation,t=Math.min(1,(state.time+ahead)/state.duration),runway=p=>mix(o.start,o.end,p);let position,next,scale=1,alpha=1,air=0;
            if(state.phase==='park'){position=home;next=o.taxiOut[1]||o.end;}
            else if(state.phase==='taxiOut'||state.phase==='taxiIn'){const route=state.phase==='taxiOut'?o.out:o.inside;position=along(route,t);next=along(route,Math.min(1,t+5/route.total));if(t>.999)next=state.phase==='taxiOut'?o.end:mix(position,route.points.at(-2),-1);}
            else if(state.phase==='hold'){position=runway(o.entryFraction);next=o.end;}
            else if(state.phase==='takeoff'){const at=o.entryFraction+(.76-o.entryFraction)*Math.pow(t,2.2);position=runway(at);next=runway(at+.01);}
            else if(state.phase==='lift'){position=runway(.76+.32*t);next=runway(.77+.32*t);scale=1+.22*t;air=t;}
            else if(state.phase==='fly'){position=runway(1.08+.62*t);next=runway(1.09+.62*t);scale=1.22;air=1;alpha=Math.min(1,(1-t)*5);}
            else if(state.phase==='absent'){position=o.start;next=o.end;alpha=0;}
            else if(state.phase==='approach'){position=runway(-.45+.57*t);next=runway(-.44+.57*t);scale=1.22-.22*t;air=1-t;alpha=Math.min(1,t*5);}
            else {const at=.12+(o.exitFraction-.12)*(1-Math.pow(1-t,2));position=runway(at);next=runway(at+.01);}
            return {position,next,scale,alpha,air,phase:state.phase,runway:o.runway,model:state.model};
        };
        return {state,advance,pose,depart:()=>enter('taxiOut'),launch:()=>enter('takeoff'),arrive:()=>{state.operation=pick();state.model=model();enter('approach');},waitForArrival:()=>enter('absent')};
    };
    const createFleet=(airport,random=Math.random)=>{
        if(airport.id!=='incheon'){const workers=[{traffic:create(airport,random)}];return {workers,advance:dt=>workers[0].traffic.advance(dt),mode:()=>workers[0].traffic.state.phase};}
        const direction=random()<.5?0:1;
        const workers=[...new Set(airport.operations.map(o=>o.runway))].map((runway,index)=>{const traffic=create(airport,random,{runway,direction});if(index%2)traffic.waitForArrival();return {traffic,launched:false,delay:0};});
        let phase='idle',clock=0,wait=2+random()*3,wave=[],mode='';
        const advance=(dt,canMove=()=>true)=>{
            clock+=dt;
            if(phase==='idle'){
                if(clock<wait)return;
                const shuffled=workers.slice();for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
                wave=shuffled.slice(0,random()<.65?4:2);
                const departures=wave.filter(w=>w.traffic.state.phase==='park').length;
                mode=departures===wave.length?'departures':departures===0?'arrivals':'mixed';
                wave.forEach((w,index)=>{w.launched=false;w.delay=index*1.1;if(w.traffic.state.phase==='park')w.traffic.depart();});
                phase='taxi';clock=0;
            }
            if(phase==='taxi'){
                for(const w of wave)if(!['hold','absent'].includes(w.traffic.state.phase)&&canMove(w))w.traffic.advance(dt);
                if(wave.every(w=>['hold','absent'].includes(w.traffic.state.phase))){phase='run';clock=0;}
                return;
            }
            for(const w of wave){
                if(!w.launched&&clock>=w.delay){if(w.traffic.state.phase==='hold')w.traffic.launch();else w.traffic.arrive();w.launched=true;}
                if(w.launched&&!['park','absent'].includes(w.traffic.state.phase)&&canMove(w))w.traffic.advance(dt);
            }
            if(wave.every(w=>w.launched&&['park','absent'].includes(w.traffic.state.phase))){phase='idle';clock=0;wait=5+random()*10;}
        };
        return {workers,advance,mode:()=>mode};
    };
    window.mapArchiveAirportMotion={create,createFleet,path,along,distance};
})();
