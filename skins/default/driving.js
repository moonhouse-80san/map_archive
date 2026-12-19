(() => {
 const arrow='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m14 4 6 6-6 6M20 10H9a5 5 0 0 0-5 5v5"/></svg>';
 const shapes={car:'<path d="m5 10 2-5h10l2 5M4 10h16v9H4zM7 19v2m10-2v2M7 14h1m8 0h1"/>',trn:'<rect x="5" y="3" width="14" height="16" rx="3"/><path d="M5 10h14M8 15h1m6 0h1M8 19l-2 3m10-3 2 3"/>',wlk:'<circle cx="14" cy="4" r="2"/><path d="m10 22 2-8-4-3 3-4 4 2 3 4h3M5 15l3-4m4 3 5 8"/>',bik:'<circle cx="5" cy="17" r="4"/><circle cx="19" cy="17" r="4"/><path d="m5 17 5-9 5 9H5m5-9h7l2 9M8 5h4m3-2h3l1 5"/>'};
 const labels={car:'자동차',trn:'대중교통',wlk:'도보',bik:'자전거'};
 const svg=mode=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+shapes[mode]+'</svg>';
 const create=(root,adapter)=>{
  if(root.dataset.drivingEnabled!=='Y'||!adapter.drawDriving)return null;
  const kakao=root.dataset.provider==='kakao';let modes=['car'];try{modes=JSON.parse(root.dataset.routeModes||'["car"]').filter(m=>labels[m]);}catch{}
  let busy=false,serial=0,active=null,mode=modes[0]||'car',anchor=null;
  const panel=document.createElement('div');panel.className='rm-driving-panel';panel.hidden=true;
  const modeButton=document.createElement('button');modeButton.type='button';modeButton.className='rm-route-mode';modeButton.hidden=!kakao;modeButton.setAttribute('aria-label','이동수단 변경');
  const text=document.createElement('span');text.setAttribute('role','status');
  const close=document.createElement('button');close.type='button';close.textContent='×';close.classList.add('rm-close-icon');close.setAttribute('aria-label','경로 닫기');panel.append(modeButton,text,close);root.append(panel);
  let drag=null,moved=false,offset={x:0,y:0};
  const draggable=()=>matchMedia('(max-width:600px)').matches||matchMedia('(pointer:coarse)').matches;
  const place=()=>{
   if(panel.hidden)return;
   const area=root.getBoundingClientRect(),box=panel.getBoundingClientRect(),view=window.visualViewport;
   const left=Math.max(area.left,(view?.offsetLeft||0))+8,top=Math.max(area.top,(view?.offsetTop||0))+8;
   const right=Math.min(area.right,(view?.offsetLeft||0)+(view?.width||innerWidth))-8;
   const bottom=Math.min(area.bottom,(view?.offsetTop||0)+(view?.height||innerHeight))-8;
   offset.x+=Math.max(left,Math.min(box.left,Math.max(left,right-box.width)))-box.left;
   offset.y+=Math.max(top,Math.min(box.top,Math.max(top,bottom-box.height)))-box.top;
   panel.style.translate=offset.x+'px '+offset.y+'px';
  };
  panel.addEventListener('pointerdown',event=>{
   moved=false;if(!draggable()||event.button!==0||event.target.closest('button'))return;
   event.stopPropagation();drag={id:event.pointerId,x:event.clientX,y:event.clientY,ox:offset.x,oy:offset.y};moved=false;
   panel.setPointerCapture(event.pointerId);panel.classList.add('is-dragging');
  });
  panel.addEventListener('pointermove',event=>{
   if(!drag||event.pointerId!==drag.id)return;event.preventDefault();event.stopPropagation();
   if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>4)moved=true;
   offset={x:drag.ox+event.clientX-drag.x,y:drag.oy+event.clientY-drag.y};panel.style.translate=offset.x+'px '+offset.y+'px';place();
  });
  const end=event=>{if(!drag||event.pointerId!==drag.id)return;event.stopPropagation();drag=null;panel.classList.remove('is-dragging');if(panel.hasPointerCapture(event.pointerId))panel.releasePointerCapture(event.pointerId);};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(type,end);
  panel.addEventListener('click',event=>{if(moved){event.preventDefault();event.stopPropagation();moved=false;}},true);
  for(const type of ['mousedown','touchstart'])panel.addEventListener(type,event=>event.stopPropagation());
  window.addEventListener('resize',()=>{if(!draggable()){offset={x:0,y:0};panel.style.removeProperty('translate');}else place();});
  window.visualViewport?.addEventListener('resize',place);
  new ResizeObserver(()=>{if(offset.x||offset.y)place();}).observe(panel);
  const picker=document.createElement('div');picker.className='rm-route-picker';picker.hidden=true;picker.setAttribute('role','dialog');picker.setAttribute('aria-label','이동수단 선택');root.append(picker);
  const hide=()=>{picker.hidden=true;anchor?.setAttribute('aria-expanded','false');};
  const show=(button,record)=>{
   if(!picker.hidden&&anchor===button){hide();return;}
   hide();anchor=button;button.setAttribute('aria-expanded','true');picker.replaceChildren();
   modes.forEach(m=>{const b=document.createElement('button');b.type='button';b.innerHTML=svg(m)+'<span>'+labels[m]+'</span>';b.onclick=e=>{e.stopPropagation();hide();go(record,m);};picker.append(b);});
   picker.hidden=false;
   const r=root.getBoundingClientRect(),b=button.getBoundingClientRect(),scale=r.width/root.offsetWidth||1,w=picker.offsetWidth,h=picker.offsetHeight;
   picker.style.left=Math.max(8,Math.min((b.left-r.left)/scale,root.clientWidth-w-8))+'px';
   const above=(b.top-r.top)/scale-h-8;picker.style.top=Math.max(8,Math.min(above>=8?above:(b.bottom-r.top)/scale+8,root.clientHeight-h-8))+'px';
   picker.querySelector('button')?.focus();
  };
  ['click','pointerdown','wheel','touchstart'].forEach(event=>picker.addEventListener(event,e=>e.stopPropagation()));
  root.addEventListener('click',e=>{if(!picker.contains(e.target)&&e.target!==anchor&&!anchor?.contains(e.target))hide();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!picker.hidden){hide();anchor?.focus();}});
  close.onclick=()=>{serial++;busy=false;hide();adapter.drawDriving(null);panel.hidden=true;};
  modeButton.onclick=e=>{e.stopPropagation();if(active)show(modeButton,active);};
  const go=async(record,selected='car')=>{
   if(busy)return;busy=true;active=record;mode=selected;const request=++serial;panel.hidden=false;adapter.drawDriving(null);modeButton.innerHTML=svg(mode)+'<span>'+labels[mode]+' ▾</span>';text.textContent='현재 위치를 확인하고 있습니다…';
   try{
    if(!navigator.geolocation)throw Error('현재 위치를 지원하지 않는 브라우저입니다.');
    const position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:15000,maximumAge:30000}));
    if(request!==serial)return;text.textContent=labels[mode]+' 경로를 찾고 있습니다…';
    const body=new FormData();body.set('act','procMap_archiveDriving');body.set('map_srl',root.dataset.drivingMap);body.set('record_id',record.view_id);body.set('route_mode',mode);body.set('start_lat',position.coords.latitude);body.set('start_lng',position.coords.longitude);
    root.previousElementSibling?.querySelectorAll('input').forEach(input=>body.set(input.name,input.value));
    const response=await fetch(root.dataset.drivingUrl,{method:'POST',body,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json','X-Requested-With':'XMLHttpRequest'}});const data=await response.json();
    if(request!==serial)return;if(!response.ok||data.error)throw Error(data.error||'경로를 불러오지 못했습니다.');
    if(!Array.isArray(data.path)||data.path.length<2)throw Error('경로를 찾지 못했습니다.');
    adapter.popup.close();window.recordingMapMedia?.stopPopup();adapter.drawDriving(data.path,data.paths);
    const bounds=data.path.reduce((b,p)=>({south:Math.min(b.south,p[1]),north:Math.max(b.north,p[1]),west:Math.min(b.west,p[0]),east:Math.max(b.east,p[0])}),{south:90,north:-90,west:180,east:-180});adapter.map.fitBounds(bounds);
    text.textContent=(kakao?'':'자동차 · ')+(data.distance/1000).toFixed(1)+' km · 약 '+Math.max(1,Math.round(data.duration/60000))+'분 → '+record.title;
   }catch(error){if(request===serial)text.textContent=error.code===1?'현재 위치 접근을 허용해 주세요.':error.code===2||error.code===3?'현재 위치를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.':error.message||'경로를 불러오지 못했습니다.';}
   finally{if(request===serial)busy=false;}
  };
  const button=record=>{const b=document.createElement('button');b.type='button';b.className='rm-driving-button';b.innerHTML=arrow;b.title='현재 위치에서 '+(kakao?'':'자동차 ')+'길찾기';b.setAttribute('aria-label',record.title+' 길찾기');if(kakao){b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');}b.onclick=e=>{e.stopPropagation();kakao?show(b,record):go(record);};return b;};
  const summary=(article,record)=>{const toggle=article.querySelector('.rm-card-toggle');if(!toggle)return;const group=document.createElement('span');group.className='rm-card-route-actions';toggle.before(group);group.append(button(record),toggle);};
  return {button,summary};
 };
 window.recordingMapDriving={create};
})();
