(() => {
    const meters = (a,b) => Math.hypot((b[0]-a[0])*111320,(b[1]-a[1])*111320*Math.cos((a[0]+b[0])*Math.PI/360));
    const insideRing = (p,ring) => {
        let inside=false;
        for(let i=0,j=ring.length-1;i<ring.length;j=i++){
            const a=ring[i],b=ring[j];
            if((a[0]>p[0])!==(b[0]>p[0]) && p[1]<(b[1]-a[1])*(p[0]-a[0])/(b[0]-a[0])+a[1])inside=!inside;
        }
        return inside;
    };
    const build = data => {
        const route=data.route, lengths=[0];
        for(let i=1;i<route.length;i++)lengths.push(lengths[i-1]+meters(route[i-1],route[i]));
        const total=lengths.at(-1), inside=p=>data.polygons.some(ring=>insideRing(p,ring))&&!(data.bridges||[]).some(ring=>insideRing(p,ring));
        const sample = (distance,offset=0) => {
            const d=Math.max(0,Math.min(total-0.001,distance));
            let lo=0,hi=lengths.length-1;
            while(hi-lo>1){const mid=(lo+hi)>>1;if(lengths[mid]<=d)lo=mid;else hi=mid;}
            const a=route[lo],b=route[hi],t=(d-lengths[lo])/(lengths[hi]-lengths[lo]||1);
            const lat=a[0]+(b[0]-a[0])*t,lng=a[1]+(b[1]-a[1])*t;
            const dx=(b[1]-a[1])*Math.cos(lat*Math.PI/180),dy=b[0]-a[0],len=Math.hypot(dx,dy)||1;
            return [lat+dx/len*offset/111320,lng-dy/len*offset/(111320*Math.cos(lat*Math.PI/180))];
        };
        return {total,sample,inside};
    };
    window.mapArchiveStreamGeometry={build,meters,insideRing};
})();
