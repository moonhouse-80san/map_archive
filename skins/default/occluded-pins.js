(() => {
    const create=root=>{
        let records=[],frame=0;
        const clear=()=>{cancelAnimationFrame(frame);records.forEach(row=>{const badge=row.content?.querySelector('.rm-pin-occluded');if(badge)badge.hidden=true;});records=[];};
        const refresh=next=>{
            clear();records=next;
            frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
                const area=root.querySelector('.rm-canvas').getBoundingClientRect(),lookup=new Map(records.map(row=>[row.content,row]));
                const rows=records.map(row=>({...row,rect:row.content.getBoundingClientRect()}));
                const counts=new Map();
                for(const row of rows){
                    const r=row.rect;
                    if(!r.width || !r.height || r.right<area.left || r.left>area.right || r.bottom<area.top || r.top>area.bottom)continue;
                    const hits=new Map();let samples=0;
                    for(const x of [.2,.5,.8])for(const y of [.16,.38,.6]){
                        const px=r.left+r.width*x,py=r.top+r.height*y;
                        if(px<area.left || px>area.right || py<area.top || py>area.bottom || px<0 || py<0 || px>=innerWidth || py>=innerHeight)continue;
                        samples++;
                        const top=document.elementsFromPoint(px,py).map(node=>lookup.get(node.closest('.rm-counted-pin,.rm-map-cluster'))).find(Boolean);
                        if(!top || top.content===row.content || Number(top.point.count)!==1)continue;
                        const cover=top.content.getBoundingClientRect();
                        if(cover.width<r.width*1.15 || cover.height<r.height*1.15)continue;
                        hits.set(top,(hits.get(top)||0)+1);
                    }
                    if(samples<3)continue;
                    const winner=[...hits].sort((a,b)=>b[1]-a[1])[0];
                    if(winner && winner[1]/samples>=1/3)counts.set(winner[0],(counts.get(winner[0])||0)+1);
                }
                for(const row of records){
                    const badge=row.content.querySelector('.rm-pin-occluded');if(!badge)continue;
                    const count=counts.get(row)||0;badge.hidden=count===0;badge.textContent=String(count);
                    badge.setAttribute('aria-label','뒤에 가려진 핀 '+count+'개');
                }
            });});
        };
        new ResizeObserver(()=>{if(records.length)refresh(records);}).observe(root.querySelector('.rm-canvas'));
        return {refresh,clear};
    };
    window.recordingMapOccludedPins={create};
})();
