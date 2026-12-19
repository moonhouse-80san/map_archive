(() => {
    window.recordingMapPlaceSearch = (root, adapter) => {
        const box = root.querySelector('[data-rm-psearch]');
        if (!box) return;
        const toggle = box.querySelector('[data-rm-psearch-toggle]'), form = box.querySelector('[data-rm-psearch-form]'), input = form.elements.rm_search_text;
        const list = box.querySelector('[data-rm-psearch-results]'), note = box.querySelector('[data-rm-psearch-note]');
        let marker = null, sequence = 0;
        const message = text => { note.textContent = text; note.hidden = !text; };
        const clearResults = () => { list.replaceChildren(); list.hidden = true; };
        const clearMarker = () => { if (marker) marker.map = null; marker = null; };
        const worldwide = box.dataset.searchProvider === 'google';
        const valid = item => Number.isFinite(item.lat) && Number.isFinite(item.lng) && (worldwide ? Math.abs(item.lat) <= 90 && Math.abs(item.lng) <= 180 : item.lat >= 33 && item.lat <= 39.5 && item.lng >= 124 && item.lng <= 132);
        const post = async values => {
            const body = new FormData(), csrf = document.querySelector('[data-driving-token] [name=_rx_csrf_token]')?.value || '';
            body.set('act', 'procMap_archiveSearch'); body.set('map_srl', box.dataset.searchMap);
            Object.entries(values).forEach(([key, value]) => body.set(key, value));
            if (csrf) body.set('_rx_csrf_token', csrf);
            const response = await fetch(box.dataset.searchUrl, {method:'POST', body, credentials:'same-origin', cache:'no-store', headers:{Accept:'application/json', 'X-Requested-With':'XMLHttpRequest', ...(csrf ? {'X-CSRF-Token':csrf} : {})}});
            const data = await response.json().catch(() => ({error:'검색하지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.'}));
            if (data.error) throw new Error(data.error);
            return data;
        };
        const reserve = values => post(values).then(() => true, () => false);
        const naverAddress = query => new Promise(resolve => {
            const service = window.naver?.maps?.Service;
            if (!service?.geocode) { resolve([]); return; }
            service.geocode({query}, (status, response) => {
                if (status !== service.Status.OK) { resolve([]); return; }
                resolve((response.v2?.addresses || []).slice(0, 5).map(row => ({title:row.roadAddress || row.jibunAddress || query, category:'주소', address:row.roadAddress && row.jibunAddress ? row.jibunAddress : '', lat:Number(row.y), lng:Number(row.x), zoom:17})));
            });
        });
        const kakaoServices = () => window.kakao?.maps?.services;
        const kakaoPlace = async query => {
            await post({search_query:query, search_mode:'reserve'});
            const services = kakaoServices();
            if (!services) return [];
            return new Promise(resolve => new services.Places().keywordSearch(query, (rows, status) => {
                if (status !== services.Status.OK) { resolve([]); return; }
                resolve(rows.slice(0, 5).map(row => ({title:row.place_name, category:row.category_name || '', address:row.road_address_name || row.address_name || '', lat:Number(row.y), lng:Number(row.x)})));
            }, {size:5}));
        };
        const kakaoAddress = query => new Promise(resolve => {
            const services = kakaoServices();
            if (!services) { resolve([]); return; }
            new services.Geocoder().addressSearch(query, (rows, status) => {
                if (status !== services.Status.OK) { resolve([]); return; }
                resolve(rows.slice(0, 5).map(row => ({title:row.road_address?.address_name || row.address_name, category:'주소', address:row.road_address && row.address_name ? row.address_name : '', lat:Number(row.y), lng:Number(row.x), zoom:17})));
            });
        });
        const zoomFor = types => {
            const list = types || [];
            if (list.includes('country')) return 5;
            if (list.includes('administrative_area_level_1')) return 8;
            if (['administrative_area_level_2', 'administrative_area_level_3', 'locality', 'sublocality'].some(type => list.includes(type))) return 12;
            if (list.includes('neighborhood')) return 14;
            return list.includes('street_address') || list.includes('premise') ? 17 : 16;
        };
        const googlePlace = async query => {
            await post({search_query:query, search_mode:'reserve'});
            try {
                const {Place} = await window.google.maps.importLibrary('places');
                const {places} = await Place.searchByText({textQuery:query, fields:['displayName', 'formattedAddress', 'location', 'types'], maxResultCount:5, language:'ko', region:'kr'});
                return (places || []).filter(place => place.location).map(place => ({title:place.displayName || place.formattedAddress || query, category:'', address:place.formattedAddress || '', lat:place.location.lat(), lng:place.location.lng(), zoom:zoomFor(place.types)}));
            } catch (error) { console.error('Google Places 검색 실패 (Places API (New) 사용 설정 확인):', error); return []; }
        };
        const googleAddress = async query => {
            await window.google.maps.importLibrary('geocoding');
            return new Promise(resolve => new window.google.maps.Geocoder().geocode({address:query, region:'kr', language:'ko'}, (rows, status) => {
                if (status !== 'OK' || !rows) { resolve([]); return; }
                resolve(rows.slice(0, 5).map(row => ({title:row.formatted_address, category:'주소', address:'', lat:row.geometry.location.lat(), lng:row.geometry.location.lng(), zoom:zoomFor(row.types)})));
            }));
        };
        const engines = {
            naver: {place:async query => (await post({search_query:query})).items || [], address:naverAddress, addressReady:() => !!window.naver?.maps?.Service?.geocode},
            kakao: {place:kakaoPlace, address:kakaoAddress, addressReady:() => !!kakaoServices()?.Geocoder},
            google: {place:googlePlace, address:googleAddress, addressReady:() => !!window.google?.maps?.importLibrary}
        };
        const engine = engines[box.dataset.searchProvider || 'naver'];
        if (!engine) return;
        const select = item => {
            clearResults(); message(''); clearMarker(); input.value = item.title;
            marker = adapter.currentMarker({position:{lat:item.lat, lng:item.lng}, title:item.title});
            adapter.map.setZoom(item.zoom || 16); adapter.map.panTo({lat:item.lat, lng:item.lng});
        };
        const render = items => {
            list.replaceChildren(...items.map(item => {
                const row = document.createElement('li'), button = document.createElement('button'), name = document.createElement('strong'), meta = document.createElement('span');
                button.type = 'button'; name.textContent = item.title;
                meta.textContent = [item.category ? item.category.split('>').pop() : '', item.address].filter(Boolean).join(' · ');
                button.append(name, meta); button.addEventListener('click', () => select(item)); row.append(button);
                return row;
            }));
            list.hidden = !items.length;
        };
        const run = async query => {
            const current = ++sequence;
            clearResults(); message('검색하고 있습니다.');
            try {
                let items = (await engine.place(query)).filter(valid);
                if (current !== sequence) return;
                if (!items.length && box.dataset.searchGeo === 'Y' && engine.addressReady()) {
                    const allowed = await reserve({search_query:query, search_mode:'geo'});
                    if (current !== sequence) return;
                    if (allowed) items = (await engine.address(query)).filter(valid);
                    if (current !== sequence) return;
                }
                if (!items.length) { message('검색 결과가 없습니다. 다른 검색어로 다시 찾아 보세요.'); return; }
                message(''); render(items);
            } catch (error) { if (current === sequence) message(error.message || '검색하지 못했습니다.'); }
        };
        const close = () => {
            sequence++; clearResults(); message(''); clearMarker();
            form.hidden = true; toggle.hidden = false; toggle.setAttribute('aria-expanded', 'false');
        };
        box.hidden = false;
        box.addEventListener('click', event => event.stopPropagation());
        toggle.addEventListener('click', () => { toggle.hidden = true; form.hidden = false; toggle.setAttribute('aria-expanded', 'true'); input.focus(); });
        box.querySelector('[data-rm-psearch-close]').addEventListener('click', close);
        form.addEventListener('submit', event => { event.preventDefault(); const query = input.value.trim(); if (query) run(query); });
        input.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
        input.addEventListener('input', () => { if (!input.value.trim()) { sequence++; clearResults(); message(''); } });
    };
})();
