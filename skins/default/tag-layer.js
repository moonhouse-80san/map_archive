(() => {
    const intersects=(a,b,gap=0)=>a.left<b.right+gap && a.right>b.left-gap && a.top<b.bottom+gap && a.bottom>b.top-gap;
    const union=(a,b)=>({left:Math.min(a.left,b.left),right:Math.max(a.right,b.right),top:Math.min(a.top,b.top),bottom:Math.max(a.bottom,b.bottom)});
    const visible=(step,box,others,previous=false)=>step>=9 || (step>=6 && !others.some(other=>intersects(box,other,previous?3:6)));
    const create=(root,adapter)=>{
        let entries=[],frame=0,history=new Map(),latest=[];
        const clear=()=>{cancelAnimationFrame(frame);entries.forEach(item=>{item.marker.map=null;item.off();});entries=[];};
        const refresh=records=>{
            latest=records;
            clear();
            const zoom=Number(adapter.map.getZoom()),step=Math.floor(zoom-Number(adapter.minZoom)+1+1e-6);
            root.dataset.rmZoomLevel=String(zoom);root.dataset.rmZoomStep=String(step);
            if(step<6){history.clear();return;}
            const canvas=root.querySelector('.rm-canvas');
            const rows=records.map(record=>{
                const pixel=adapter.pixelAt(record.position),scale=Number(record.content?.style.getPropertyValue('--rm-pin-scale')) || Number(getComputedStyle(root).getPropertyValue('--rm-pin-scale')) || 1;
                if(!pixel)return null;
                const cluster=Number(record.point.count)>1,clusterScale=Number(getComputedStyle(root).getPropertyValue('--rm-cluster-scale')) || 1;
                const width=cluster?21*clusterScale:19.2*scale,height=cluster?width:26.4*scale;
                return {...record,box:{left:pixel.x-width/2,right:pixel.x+width/2,top:pixel.y-height,bottom:pixel.y}};
            }).filter(Boolean);
            for(const row of rows){
                if(Number(row.point.count)!==1 || !row.point.text_tags)continue;
                const node=window.recordingMapPins.tagged(row.content.cloneNode(true),row.point.text_tags);
                node.querySelector('.rm-tagged-image').remove();
                const caption=node.querySelector('.rm-pin-tags');caption.style.visibility='hidden';
                const marker=adapter.marker({map:adapter.map,position:row.position,content:node,title:'',zIndex:-1,isTag:true});
                const entry={...row,node,caption,marker,shown:false,hover:false};
                const show=active=>{entry.hover=active;marker.zIndex=active?5:-1;caption.style.visibility=active || entry.shown?'visible':'hidden';};
                const enter=()=>show(true),leave=()=>show(false);
                row.content.addEventListener('pointerenter',enter);row.content.addEventListener('pointerleave',leave);
                const button=row.content.closest('button');button?.addEventListener('focusin',enter);button?.addEventListener('focusout',leave);
                entry.off=()=>{row.content.removeEventListener('pointerenter',enter);row.content.removeEventListener('pointerleave',leave);button?.removeEventListener('focusin',enter);button?.removeEventListener('focusout',leave);};
                entries.push(entry);
            }
            frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
                const area=canvas.getBoundingClientRect(),accepted=[],next=new Map();
                for(const entry of entries){
                    const host=entry.node.closest('.rm-tag-marker');
                    if(host?.parentElement)host.parentElement.style.pointerEvents='none';
                    const rect=entry.caption.getBoundingClientRect();
                    if(!rect.width || !rect.height)continue;
                    const tag={left:rect.left-area.left,right:rect.right-area.left,top:rect.top-area.top,bottom:rect.bottom-area.top};
                    const box=union(entry.box,tag),id=String(entry.point.record_id);
                    const others=rows.filter(row=>row!==entry && row.content!==entry.content).map(row=>row.box).concat(accepted);
                    entry.shown=visible(step,box,others,history.get(id)===true);
                    entry.caption.style.visibility=entry.hover || entry.shown?'visible':'hidden';
                    if(entry.shown)accepted.push(tag);
                    next.set(id,entry.shown);
                }
                history=next;
            });});
        };
        new ResizeObserver(()=>{if(entries.length)refresh(latest);}).observe(root.querySelector('.rm-canvas'));
        return {refresh,clear};
    };
    window.recordingMapTags={create,visible};
})();
