(() => {
    window.recordingMapLocation = (root, adapter) => {
        const button = root.querySelector('[data-rm-locate]');
        if (!button) return;
        const status = root.querySelector('.rm-status');
        let marker, selected = false, sequence = 0, timeout, ownMessage = '';
        const message = text => {
            if (!text && status.textContent !== ownMessage) return;
            ownMessage = text; status.textContent = text; status.hidden = !text;
        };
        const reset = () => {
            sequence++; clearTimeout(timeout); selected = false;
            if (marker) marker.map = null;
            marker = null;
            button.setAttribute('aria-pressed', 'false'); button.setAttribute('aria-busy', 'false');
            button.setAttribute('aria-label', '현재 위치 표시'); button.title = '현재 위치 표시';
        };
        button.hidden = false;
        button.addEventListener('click', event => {
            event.stopPropagation();
            if (selected) { reset(); message(''); return; }
            selected = true; const current = ++sequence;
            button.setAttribute('aria-pressed', 'true'); button.setAttribute('aria-busy', 'true');
            button.setAttribute('aria-label', '현재 위치 숨기기'); button.title = '현재 위치 숨기기';
            const failed = text => { if (current !== sequence) return; reset(); message(text + ' 기기와 브라우저의 위치 설정을 확인해 주세요.'); };
            if (!window.isSecureContext || !navigator.geolocation) { failed('이 환경에서는 현재 위치를 확인할 수 없습니다.'); return; }
            message('기기의 현재 위치를 확인하고 있습니다. 위치 접근 요청이 나오면 허용해 주세요.');
            timeout = setTimeout(() => failed('현재 위치 확인 시간이 초과되었습니다.'), 15000);
            try {
                navigator.geolocation.getCurrentPosition(result => {
                    if (current !== sequence) return;
                    const lat = result.coords.latitude, lng = result.coords.longitude;
                    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { failed('현재 위치를 확인하지 못했습니다.'); return; }
                    clearTimeout(timeout); button.setAttribute('aria-busy', 'false');
                    marker = adapter.currentMarker({position:{lat,lng}, title:'현재위치'});
                    adapter.map.setZoom(16); adapter.map.panTo({lat,lng}); message('');
                }, error => failed(error.code === 1 ? '위치 접근이 허용되지 않았습니다.' : error.code === 3 ? '현재 위치 확인 시간이 초과되었습니다.' : '현재 위치를 확인하지 못했습니다.'), {enableHighAccuracy:true, timeout:10000, maximumAge:0});
            } catch (error) { failed('현재 위치를 확인하지 못했습니다.'); }
        });
        window.addEventListener('pagehide', reset);
    };
})();
