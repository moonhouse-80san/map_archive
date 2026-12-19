(() => {
    async function init(root) {
        if(root.dataset.rmInitializing==='Y')return;
        root.dataset.rmInitializing='Y';
        const manageActions = {refresh:()=>{}, beforeOpen:()=>{}};
        window.recordingMapManage?.(root, manageActions);
        const status = root.querySelector('.rm-status');
        const message = text => { status.textContent = text; status.hidden = !text; };
        if (root.dataset.available === 'N') { message('지도의 하루 또는 한 달 지도 표시 한도에 도달했습니다. 해당 기간이 초기화된 후 다시 이용해 주세요.'); return; }
        if (!root.dataset.apiKey || (root.dataset.provider === 'google' && !root.dataset.mapId)) { message('지도가 아직 설정되지 않았습니다.'); return; }
        message('지도를 불러오고 있습니다.');
        try {
            const adapter = await window.recordingMapProviders.create(root);
            window.recordingMapMobileUI?.(root,adapter);
            const {map, popup} = adapter;
            const driving=window.recordingMapDriving?.create(root,adapter);
            const tags=window.recordingMapTags.create(root,adapter);
            const occluded=window.recordingMapOccludedPins.create(root);
            let popupContent=null,lastPopupPan=0;
            const avoidControls=()=>requestAnimationFrame(()=>{
                if(root.classList.contains('rm-mobile-fixed-detail') || !popupContent?.isConnected || Date.now()-lastPopupPan<450)return;
                const canvas=root.querySelector('.rm-canvas'),area=canvas.getBoundingClientRect();
                const frame=popupContent.closest('.rm-kakao-popup,.gm-style-iw-c') || popupContent;
                const box=frame.getBoundingClientRect();if(!box.width || !box.height)return;
                const menu=root.querySelector('.rm-usage-filter'),participantsMenu=root.querySelector('.ma-participants:not([hidden])');
                const searchPanel=matchMedia('(min-width:601px)').matches&&!root.querySelector('.rm-search-list')?.hidden?root.querySelector('.rm-search-results:not([hidden])'):null;
                const left=Math.max(area.left+12,searchPanel?.getBoundingClientRect().right+10 || 0,menu?.getBoundingClientRect().right+10 || 0,participantsMenu?.getBoundingClientRect().right+10 || 0);
                const topControls=[...root.querySelectorAll('.rm-toolbar,.rm-map-type-control,.rm-fullscreen-control,.ma-event-banner'),...(matchMedia('(max-width:600px)').matches?[...root.querySelectorAll('.rm-search.is-open')]:[])].filter(node=>node.getClientRects().length && getComputedStyle(node).visibility!=='hidden');
                const top=Math.max(area.top+12,...topControls.map(node=>node.getBoundingClientRect().bottom+10));
                const grouped=!!popupContent.querySelector('.rm-cluster-grid')&&matchMedia('(min-width:601px)').matches;const viewport=window.visualViewport;const viewTop=viewport?.offsetTop||0;const right=area.right-12,bottom=grouped?Math.min(area.bottom-8,viewTop+(viewport?.height||innerHeight)-8):area.bottom-12;const effectiveTop=grouped?Math.max(area.top+8,viewTop+8,...topControls.map(node=>node.getBoundingClientRect().bottom+6)):top;
                if(grouped){const cardCount=popupContent.querySelectorAll('.rm-cluster-card').length;const columns=cardCount===4?2:Math.min(3,cardCount||3);popupContent.style.setProperty('--rm-group-columns',columns);const usable=Math.max(180,bottom-effectiveTop-54);popupContent.classList.add('rm-group-desktop');popupContent.style.width=Math.max(240,Math.min(columns===2?320:480,right-Math.max(area.left+8,viewport?.offsetLeft||0)-32))+'px';popupContent.style.setProperty('--rm-group-image',Math.max(24,Math.min(112,Math.floor((usable-110)/3)-68))+'px');}
                popupContent.style.maxWidth=Math.max(80,right-left-36)+'px';
                popupContent.style.maxHeight=Math.max(80,bottom-effectiveTop-(grouped?54:64))+'px';
                const updated=frame.getBoundingClientRect();
                const dx=updated.left<left?left-updated.left:updated.right>right?right-updated.right:0;
                const dy=updated.top<effectiveTop?effectiveTop-updated.top:updated.bottom>bottom?bottom-updated.bottom:0;
                if(Math.abs(dx)>.5 || Math.abs(dy)>.5){lastPopupPan=Date.now();adapter.panPopup?.(dx,dy);}
            });
            map.addListener('idle',avoidControls);window.addEventListener('resize',avoidControls);window.addEventListener('scroll',avoidControls,{passive:true});window.visualViewport?.addEventListener('resize',avoidControls);
            let participants,search;
            const usageFilter=window.recordingMapUsageFilter.create(root,()=>{detailSerial++;popup.close();window.recordingMapMedia.stopPopup();window.recordingMapExtras.closePhoto();markers.forEach(marker=>{marker.map=null;});markers=[];tags.clear();occluded.clear();participants?.refresh();search?.refresh();update();});
            let effects = {saved:()=>{},motion:()=>{},refresh:()=>{}};
            try { effects = window.recordingMapEffects?.create(root, JSON.parse(root.dataset.rmEffects || '{}'), adapter) || effects; } catch (error) { console.error('map_archive effects',error); }
            window.recordingMapLocation(root, adapter);
        window.recordingMapPlaceSearch?.(root, adapter);
            let markers = [], controller, timer, serial = 0, detailSerial = 0;
            popup.addListener('closeclick', () => { detailSerial++; window.recordingMapMedia.stopPopup(); window.recordingMapExtras.closePhoto(); });
            const fetchData = async (endpoint, values, signal) => {
                const url = new URL(endpoint, location.href);
                Object.entries(values).forEach(([key, value]) => url.searchParams.set(key, value));
                const response = await fetch(url, {credentials:'same-origin', cache:'no-store', signal, headers:{Accept:'application/json'}});
                if (!response.ok) throw new Error('기록을 불러오지 못했습니다.');
                return response.json();
            };
            const showDetails = async (point, anchor, page = 1, group = null) => {
                window.recordingMapMedia.stopPopup(); window.recordingMapExtras.closePhoto();
                popup.close();
                const version = ++detailSerial;
                const box = document.createElement('div');
                popupContent=box;
                box.className = 'rm-map-popup'; box.tabIndex=0; box.setAttribute('aria-label','기록 상세 내용');
                for (const name of ['wheel','mousedown','mouseup','click','dblclick','pointerdown','pointerup','touchstart','touchmove','touchend','contextmenu','keydown']) box.addEventListener(name,event=>event.stopPropagation(),{passive:true});
                box.textContent = '불러오는 중입니다.';
                popup.setContent(box);
                popup.setPosition(anchor.position);
                try {
                    const params = Number(point.count) === 1 ? {record_id:point.record_id} : {south:point.south, north:point.north, west:point.west, east:point.east, page, page_size:matchMedia('(min-width:601px)').matches?9:10};
                    if(Number(point.count)>1){params.usage_filter=usageFilter.value();params.q=search?.value()||'';}
                    const data = await fetchData(root.dataset.detail, params);
                    if (version !== detailSerial) return;
                    box.replaceChildren();
                    if (Number(point.count) > 1) {
                        const heading=document.createElement('h3');heading.textContent='그룹 기록 '+data.total+'개';box.append(heading);
                        const grid=document.createElement('div');grid.className='rm-cluster-grid';
                        data.records.forEach(record=>{
                            const button=document.createElement('button');button.type='button';button.className='rm-cluster-card';
                            const visual=document.createElement('span');visual.className='rm-cluster-visual';
                            const profile=record.profile || data.profile;
                            if(record.photos?.length){
                                const image=document.createElement('img');image.src=record.photos[0].thumb || record.photos[0].src;image.alt='';image.loading='lazy';visual.append(image);
                                image.addEventListener('error',()=>{image.remove();visual.textContent='사진';},{once:true});
                            }else{
                                const kind=profile.media && record.media?.playable ? (record.media.type==='youtube' || profile.preset==='video' ? 'video' : 'audio') : 'text';
                                const paths={audio:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',video:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3Z"/>',text:'<path d="M6 3h9l4 4v14H6ZM14 3v5h5M9 12h7M9 16h7"/>'};
                                visual.dataset.kind=kind;visual.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[kind]+'</svg>';
                                const badge=document.createElement('span');badge.className='rm-cluster-type';badge.textContent={audio:'사운드',video:'영상',text:'텍스트'}[kind];visual.append(badge);
                            }
                            const title=document.createElement('span');title.className='rm-cluster-title';title.textContent=record.title;
                            const date=document.createElement('span');date.className='rm-cluster-date';date.textContent=record.recorded_at || '';
                            button.append(visual,title,date);button.setAttribute('aria-label',record.title+' 기록 열기');
                            button.addEventListener('click',()=>showDetails({count:1,record_id:record.view_id},anchor,1,{point,page:data.page}));grid.append(button);
                        });box.append(grid);
                    } else {
                    if(group){const back=document.createElement('button');back.type='button';back.className='rm-cluster-back';back.textContent='← 그룹 목록';back.addEventListener('click',()=>showDetails(group.point,anchor,group.page));box.append(back);}
                    data.records.forEach(record => {
                        const article = document.createElement('article');
                        if(!(record.profile || data.profile).media)article.className='rm-without-media';
                        const original=(record.profile || data.profile).original_file_url;
                        if(original && record.media?.playable && !record.media.locked && (record.profile || data.profile).media && /^https?:\/\//i.test(original)){
                            const link=document.createElement('a');link.className='rm-original-download';link.href=original;link.textContent='원본 파일 다운로드';link.download='';link.target='_blank';link.rel='noopener noreferrer';article.append(link);
                        }
                        if((record.profile || data.profile).media)article.append(window.recordingMapMedia.create({...record.media,photo:(record.profile || data.profile).fields?.photos!==false ? record.photos?.[0]?.src || record.photos?.[0]?.thumb || '' : ''}, record.title));
                        const title = document.createElement('h3');
                        title.textContent = record.title;
                        article.append(title);
                        if((record.profile || data.profile).fields?.photos!==false && record.photos?.length)article.append(window.recordingMapExtras.gallery(record.photos,record.title));
                        const labels=record.profile || data.profile;
                        const fields = [[labels.date,labels.fields?.date!==false?record.recorded_at:''],['주소',record.address],['GPS',record.latitude + ', ' + record.longitude],[labels.environment,labels.fields?.environment!==false?record.environment:'']];
                        if(labels.location_mode==='address' && record.address)fields.splice(2,1);
                        if(labels.equipment)Object.entries(labels.kinds).forEach(([kind,label])=>fields.push([label,record.equipment.filter(item=>item.kind===kind).map(item=>item.name).join(', ')]));
                        fields.push([labels.notes,labels.fields?.notes!==false?record.notes:'']);
                        fields.forEach(([label, value]) => {
                            if (!value) return;
                            const p = document.createElement('p');
                            const strong = document.createElement('strong');
                            strong.textContent = label;
                            p.append(strong, document.createTextNode(value));
                            if(label==='주소' && driving){const button=driving.button(record);if(button)p.append(button);}
                            article.append(p);
                        });
                        if (editor && record.record_id) {
                            const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = '수정';
                            edit.addEventListener('click', () => editor.open(record.record_id)); article.append(edit);
                        }
                        window.recordingMapCard.decorate(article,record,labels,()=>{popup.refresh?.();avoidControls();});
                        if(driving)driving.summary(article,record);
                        box.append(article);
                    });
                    }
                    if (!data.records.length) box.textContent = '열람할 수 있는 기록이 없습니다.';
                    if (data.total > (data.page_size || 10)) {
                        const nav = document.createElement('div');
                        nav.className = 'rm-popup-nav';
                        for (const [label, next] of [['이전',data.page - 1],['다음',data.page + 1]]) {
                            const button = document.createElement('button');
                            button.type = 'button'; button.textContent = label;
                            button.disabled = next < 1 || next > Math.ceil(data.total / (data.page_size || 10));
                            button.addEventListener('click', () => showDetails(point, anchor, next));
                            nav.append(button);
                        }
                        const pageLabel=document.createElement('span');pageLabel.textContent=data.page+' / '+Math.ceil(data.total/(data.page_size||10));nav.insertBefore(pageLabel,nav.lastChild);box.append(nav);
                    }
                    popup.open({map}); popup.refresh?.(); avoidControls(); box.querySelectorAll('img').forEach(image=>image.addEventListener('load',()=>{popup.refresh?.();avoidControls();},{once:true}));
                } catch (error) { if (version === detailSerial) { box.textContent = '기록을 불러오지 못했습니다.'; popup.open({map}); popup.refresh?.(); } }
            };
            const update = async () => {
                if (root.classList.contains('rm-ipad-pinching')) return;
                const bounds = map.getBounds();
                if (!bounds) return;
                controller?.abort();
                controller = new AbortController();
                const version = ++serial;
                try {
                    const sw = bounds.getSouthWest(), ne = bounds.getNorthEast();
                    const data = await fetchData(root.dataset.endpoint, {q:search?.value()||'',usage_filter:usageFilter.value(),south:sw.lat().toFixed(8),north:ne.lat().toFixed(8),west:sw.lng().toFixed(8),east:ne.lng().toFixed(8),zoom:map.getZoom(),width:root.querySelector('.rm-canvas').clientWidth,height:root.querySelector('.rm-canvas').clientHeight}, controller.signal);
                    if (version !== serial) return;
                    markers.forEach(marker => { marker.map = null; });
                    const tagRecords=[];
                    markers = data.points.map(point => {
                        const options = {map, position:{lat:Number(point.latitude),lng:Number(point.longitude)}, title:Number(point.count) > 1 ? point.count + '개 기록' : (point.title || '기록')};
                        if (Number(point.count) > 1) {
                            const badge = document.createElement('div'); badge.className = 'rm-map-cluster'; badge.textContent = point.count;
                            options.content = badge;
                        }
                        if (Number(point.count) === 1) options.content = window.recordingMapPins.marker(point.pin_style || root.dataset.pinStyle, point.pin_color || root.dataset.pinColor, point.pin_size || '', point.pin_thumbnail || '');

                        if(Number(point.count)===1)options.content=window.recordingMapPins.counted(options.content);
                        if(search?.value())options.content?.classList.add('rm-search-match');
                        if (options.content) {
                            options.content.dataset.rmEffectRecord = point.record_id;
                            if (Number(point.count) > 1) options.content.dataset.rmEffectBounds = JSON.stringify({south:Number(point.south),north:Number(point.north),west:Number(point.west),east:Number(point.east)});
                        }
                        if(Number(point.count)===1 && point.pin_front===true)options.zIndex=3;
                        const marker = adapter.marker(options);
                        tagRecords.push({point,position:options.position,content:options.content});
                        marker.addListener('click', () => {
                            if (options.content?.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                                options.content.getAnimations().forEach(animation => animation.cancel());
                                options.content.animate([{translate:'0 0'},{translate:'0 -12px',offset:0.3},{translate:'0 0',offset:0.65},{translate:'0 -4px',offset:0.82},{translate:'0 0'}],{duration:440,easing:'ease-out'});
                            }
                            search?.collapseMobile?.();if(Number(point.count)===1)search?.select(point);showDetails(point, marker);
                        });
                        return marker;
                    });
                    search?.markers?.(tagRecords);
                    tags.refresh(tagRecords);
                    occluded.refresh(tagRecords);
                    message('');
                    effects.refresh();
                } catch (error) { if (error.name !== 'AbortError' && version === serial) { console.error('map_archive points',error); message('기록을 불러오지 못했습니다. 지도를 움직여 다시 시도해 주세요.'); } }
            };
            const editor = window.recordingMapEditor?.(root, adapter, {refresh:update, saved:rows=>effects.saved(rows), closeDetails:()=>{ detailSerial++; popup.close(); window.recordingMapMedia.stopPopup(); window.recordingMapExtras.closePhoto(); }});
            if(root.dataset.adminEditor==='Y')requestAnimationFrame(()=>editor?.open(root.dataset.adminRecordId || ''));
            participants=window.recordingMapParticipants?.create(root,adapter,row=>{const position={lat:Number(row.latitude),lng:Number(row.longitude)};map.setCenter(position);showDetails({count:1,record_id:row.record_id},{position});},()=>usageFilter.value());
            search=window.recordingMapSearch?.create(root,adapter,{filter:()=>usageFilter.value(),changed:()=>{detailSerial++;popup.close();update();},close:()=>{detailSerial++;popup.close();window.recordingMapMedia.stopPopup();window.recordingMapExtras.closePhoto();},open:(row,anchor)=>showDetails({count:1,record_id:row.record_id},anchor)});
            manageActions.refresh = ()=>{search?.refresh();update();};
            manageActions.beforeOpen = () => {editor?.close(false);detailSerial++;popup.close();window.recordingMapMedia.stopPopup();window.recordingMapExtras.closePhoto();};
            root.addEventListener('recording-map-pinchstart', () => {detailSerial++;popup.close();window.recordingMapMedia.stopPopup(); window.recordingMapExtras.closePhoto();controller?.abort();clearTimeout(timer);});
            root.addEventListener('recording-map-rider-follow-stop',()=>{clearTimeout(timer);timer=setTimeout(()=>{timer=0;update();},180);});
            map.addListener('idle', () => { effects.motion(false); if(root.dataset.maRiderFollowing==='Y'){if(!timer)timer=setTimeout(()=>{timer=0;update();},5000);}else{clearTimeout(timer);timer=setTimeout(()=>{timer=0;update();},180);} });
            map.addListener('zoom_changed', () => effects.motion(true));
            map.addListener('dragstart', () => { search?.interact?.();search?.collapseMobile?.();effects.motion(true); detailSerial++; popup.close(); window.recordingMapMedia.stopPopup(); window.recordingMapExtras.closePhoto(); });
            const focus={lat:Number(root.dataset.focusLat),lng:Number(root.dataset.focusLng)};
            if(root.dataset.focusRecord && root.dataset.focusLat!=='' && root.dataset.focusLng!=='' && Number.isFinite(focus.lat) && Number.isFinite(focus.lng)){
                const openFocus=()=>showDetails({count:1,record_id:root.dataset.focusRecord},{position:focus});
                try{map.setZoom(17);map.setCenter(focus);}catch(error){console.error('map_archive focus',error);}
                let opened=false;
                const run=()=>{if(opened)return;opened=true;openFocus();};
                // Kakao level animation needs idle; also keep timeout fallback.
                const idle=map.addListener?.('idle',()=>{run();});
                setTimeout(run, root.dataset.provider==='kakao' ? 900 : 700);
            }
            update();
        } catch (error) {
            console.error('map_archive initialization',error);
            message((root.dataset.provider === 'naver' ? '네이버 지도' : (root.dataset.provider === 'kakao' ? '카카오맵' : '구글 지도')) + ' 연결이 지연되거나 초기화에 실패했습니다. 다시 시도해 주세요.');
            const retry=document.createElement('button');retry.type='button';retry.textContent='지도 다시 불러오기';retry.style.marginLeft='12px';retry.addEventListener('click',()=>location.reload());status.append(retry);
        } finally { root.dataset.rmInitializing='N'; }
    }
    const start=()=>document.querySelectorAll('[data-rm-map]').forEach(init);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
