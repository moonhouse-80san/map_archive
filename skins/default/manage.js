(() => {
    window.recordingMapManage = (root, actions) => {
        const links = root.querySelectorAll('[data-rm-manage],[data-rm-settings]');
        if (!links.length) return;
        let dialog, frame, release, timer;
        const close = () => dialog?.close();
        links.forEach(link => link.addEventListener('click', event => {
            event.preventDefault();
            if (dialog?.open) return;
            actions.beforeOpen();
            const settings = link.hasAttribute('data-rm-settings'), label = settings ? '지도 설정' : '기록 관리';
            dialog = document.createElement('dialog'); dialog.className = 'rm-manage-dialog'; dialog.setAttribute('aria-label',label);
            const header = document.createElement('div'); header.className = 'rm-manage-head';
            const title = document.createElement('h2'); title.textContent = label;
            const button = document.createElement('button'); button.type = 'button'; button.textContent = '×'; button.classList.add('rm-close-icon'); button.setAttribute('aria-label',label + '창 닫기'); button.addEventListener('click', close);
            const status = document.createElement('p'); status.className = 'rm-manage-state'; status.setAttribute('role','status'); status.textContent = settings ? '설정 화면을 불러오는 중입니다.' : '기록 목록을 불러오는 중입니다.';
            frame = document.createElement('iframe'); frame.title = '지도 아카이브'; frame.referrerPolicy = 'same-origin';
            const url = new URL(link.href, location.href); url.searchParams.set('rm_popup','Y');
            const load = () => { clearTimeout(timer); status.hidden = false; status.textContent = '응답이 없습니다. 닫은 후 다시 열어 주세요.'; };
            frame.addEventListener('load', () => {
                clearTimeout(timer);
                try {
                    const doc = frame.contentDocument;
                    if (!doc?.querySelector('.rm-popup-page')) { status.textContent = '관리 화면을 불러오지 못했습니다. 로그인 상태를 확인한 뒤 다시 열어 주세요.'; return; }
                    status.hidden = true;
                    doc.addEventListener('keydown', event => { if (event.key === 'Escape' && !event.defaultPrevented && !doc.querySelector('.rm-photo-viewer,.rm-media-window,dialog[open]')) { event.preventDefault(); close(); } });
                } catch (error) { status.textContent = '관리 화면을 불러오지 못했습니다. 닫은 후 다시 열어 주세요.'; }
            });
            header.append(title,button); dialog.append(header,status,frame); document.body.append(dialog);
            dialog.addEventListener('close', () => {
                clearTimeout(timer); frame.remove(); release?.(); release = null; dialog.remove();
                link.focus({preventScroll:true}); actions.refresh();
            }, {once:true});
            const resize = () => {
                if (!window.recordingMapMobile?.phone()) { for (const name of ['position','margin','left','top','width','height']) dialog.style.removeProperty(name); return; }
                const rect = window.recordingMapMobile.viewport();
                Object.assign(dialog.style,{position:'fixed',margin:'0',left:rect.left+8+'px',top:rect.top+8+'px',width:Math.max(0,rect.width-16)+'px',height:Math.max(120,rect.height-16)+'px'});
            };
            window.visualViewport?.addEventListener('resize',resize);window.visualViewport?.addEventListener('scroll',resize);window.addEventListener('resize',resize);
            dialog.addEventListener('close',()=>{window.visualViewport?.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('scroll',resize);window.removeEventListener('resize',resize);},{once:true});
            dialog.showModal(); resize(); release = window.recordingMapOverlay.acquire(dialog); frame.src = url.href;
            timer = setTimeout(load,20000); button.focus({preventScroll:true});
        }));
        window.addEventListener('pagehide', () => { clearTimeout(timer); if (dialog?.open) close(); });
    };
})();

