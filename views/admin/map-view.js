(() => {
    const form=document.querySelector('[data-ma-map-view]');if(!form)return;
    const root=form.querySelector('[data-ma-view-map]'),canvas=root.querySelector('.rm-canvas'),field=name=>form.elements.namedItem(name),status=form.querySelector('.ma-view-status'),open=form.querySelector('[data-ma-view-open]'),apply=form.querySelector('[data-ma-view-apply]');let adapter;
    open.addEventListener('click',async()=>{
        open.disabled=true;status.textContent='지도를 불러오고 있습니다.';
        try{
            if(!root.dataset.apiKey || (root.dataset.provider==='google'&&!root.dataset.mapId))throw new Error('지도 API 연결을 먼저 설정해 주세요.');
            const response=await fetch(root.dataset.naverReserve,{credentials:'same-origin',cache:'no-store'});if(!response.ok || !(await response.json()).allowed)throw new Error('지도 사용 한도와 연결 설정을 확인해 주세요.');
            const z=Number(field('view_zoom').value);Object.assign(root.dataset,{latitude:field('latitude').value,longitude:field('longitude').value,height:field('height').value,zoom:String(z),naverZoom:String(z),kakaoLevel:String(19-z)});
            root.hidden=false;adapter=await window.recordingMapProviders.create(root);apply.disabled=false;status.textContent='지도를 이동·확대한 뒤 현재 지도 화면 적용을 눌러 주세요.';
        }catch(error){status.textContent=error.message;open.disabled=false;root.hidden=true;}
    });
    apply.addEventListener('click',()=>{
        const p=adapter.pointAt(canvas.clientWidth/2,canvas.clientHeight/2);if(!p)return;field('latitude').value=Number(typeof p.lat==='function'?p.lat():p.lat).toFixed(8);field('longitude').value=Number(typeof p.lng==='function'?p.lng():p.lng).toFixed(8);field('view_zoom').value=adapter.map.getZoom();status.textContent='현재 중심 위치와 확대 수준을 적용했습니다. 시작 화면 저장을 눌러 주세요.';
    });
    for(const name of ['latitude','longitude','view_zoom'])field(name).addEventListener('change',()=>{if(!adapter || !field(name).validity.valid)return;adapter.map.setCenter({lat:Number(field('latitude').value),lng:Number(field('longitude').value)});adapter.map.setZoom(Number(field('view_zoom').value));});
    field('height').addEventListener('change',()=>{if(adapter&&field('height').validity.valid)canvas.style.height=field('height').value+'px';});
})();
