(() => {
    document.querySelectorAll('[data-rm-registration]').forEach(form => {
        const mode = form.elements.namedItem('registration_mode'), groups = form.querySelector('#rm-registration-groups');
        const update = () => { groups.hidden = mode.value !== 'group'; groups.disabled = groups.hidden; };
        mode.addEventListener('change', update); update();
    });
    document.querySelectorAll('[data-rm-api-help]').forEach(button=>{
        const dialog=document.getElementById('rm-api-help-'+button.dataset.rmApiHelp);if(!dialog)return;let release=null;
        button.addEventListener('keydown',event=>event.stopPropagation());
        button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();if(dialog.open)return;dialog.showModal();release=window.recordingMapOverlay.acquire(dialog);});
        dialog.querySelector('[data-rm-api-help-close]').addEventListener('click',()=>dialog.close());
        dialog.addEventListener('close',()=>{release?.();release=null;button.focus({preventScroll:true});});
        dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const box=dialog.getBoundingClientRect();if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom)dialog.close();});
    });
    document.querySelectorAll('[data-rm-api-usage]').forEach(root => {
        const status = root.querySelector('[data-rm-usage-status]');
        const button = root.querySelector('[data-rm-usage-refresh]');
        let busy = false;
        const update = async () => {
            if (busy || document.hidden) return;
            busy = true; button.disabled = true;
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 15000);
            try {
                const response = await fetch(root.dataset.endpoint, {credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'},signal:controller.signal});
                if (!response.ok) throw new Error();
                const data = await response.json();
                if (!Array.isArray(data.rows)) throw new Error();
                data.rows.forEach(row => {
                    const tr = root.querySelector('[data-rm-usage-row="' + row.provider + '"]');
                    if (!tr) return;
                    const valid = row.registered && row.ready;
                    tr.querySelector('[data-rm-daily]').textContent = valid ? row.daily.toLocaleString('ko-KR') : '—';
                    tr.querySelector('[data-rm-monthly]').textContent = valid ? row.monthly.toLocaleString('ko-KR') : '—';
                    tr.querySelector('[data-rm-daily-ratio]').textContent = valid ? (row.daily / row.daily_limit * 100).toFixed(2) + '%' : '조회 불가';
                    tr.querySelector('[data-rm-monthly-ratio]').textContent = valid ? (row.monthly / row.monthly_limit * 100).toFixed(2) + '%' : '조회 불가';
                    for (const period of ['daily','monthly']) { const meter=tr.querySelector('[data-rm-'+period+'-progress]'); if(meter)meter.value=valid?Math.min(100,row[period]/row[period+'_limit']*100):0; }
                    tr.querySelector('[data-rm-updated]').textContent = row.updated_at || '집계 기록 없음';
                    tr.querySelector('[data-rm-first]').textContent = row.first_seen || '첫 API 요청부터 집계';
                });
                status.textContent = data.checked_at + ' 확인 / 5분 자동 갱신';
            } catch (error) { status.textContent = '사용량을 갱신하지 못했습니다. 마지막 표시 값을 유지합니다.'; }
            finally { clearTimeout(timeout); busy = false; button.disabled = false; }
        };
        button.addEventListener('click', update);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
        setInterval(update, 300000);
    });
    document.querySelectorAll('[data-rm-provider-settings]').forEach(form => {
        const select = form.querySelector('[name="provider"]');
        select.addEventListener('change', () => {
            form.querySelectorAll('[data-rm-provider]').forEach(panel => {
                const active = panel.dataset.rmProvider === select.value;
                panel.open = active;
                panel.querySelector('.rm-provider-state').textContent = active ? '현재 사용중' : '설정 보기';
                panel.querySelector('.rm-provider-state').dataset.active = active ? 'Y' : 'N';
            });
        });
    });
    document.querySelectorAll('.rm-admin [data-rm-delete-map]').forEach(form => {
        const destination = form.querySelector('[data-rm-destination]');
        const update = () => {
            const transfer = form.querySelector('input[name="delete_mode"]:checked')?.value === 'transfer';
            destination.disabled = !transfer;
            destination.required = transfer;
        };
        form.querySelectorAll('input[name="delete_mode"]').forEach(input => input.addEventListener('change', update));
        form.addEventListener('submit', event => {
            const transfer = form.querySelector('input[name="delete_mode"]:checked')?.value === 'transfer';
            const message = transfer ? '선택한 지도로 모든 기록과 장비를 이전한 뒤 현재 지도를 삭제하시겠습니까?' : '이 지도와 모든 기록 및 장비를 영구 삭제하시겠습니까? 복구할 수 없습니다.';
            if (!window.confirm(message)) event.preventDefault();
        });
        update();
    });
    document.querySelectorAll('.rm-admin form[data-rm-confirm]').forEach(form => {
        form.addEventListener('submit', event => { if (!window.confirm(form.dataset.rmConfirm)) event.preventDefault(); });
    });
    document.querySelectorAll('.rm-admin [data-rm-visibility]').forEach(select => {
        const group = select.form.querySelector('[data-rm-groups]');
        const update = () => { group.hidden = select.value !== 'group'; };
        select.addEventListener('change', update);
        update();
    });
    document.querySelectorAll('.rm-admin [data-rm-select-all]').forEach(all => {
        const boxes = [...all.form.querySelectorAll('input[name="record_ids[]"]')];
        const update = () => {
            const count = boxes.filter(item => item.checked).length;
            all.form.querySelector('[data-rm-selection]').textContent = count + '건 선택';
            const selectedButton = all.form.querySelector('button[value=selected]');
            if (selectedButton) selectedButton.disabled = count === 0;
        };
        all.addEventListener('change', () => { boxes.forEach(box => { box.checked = all.checked; }); all.indeterminate = false; update(); });
        boxes.forEach(box => box.addEventListener('change', () => {
            const count = boxes.filter(item => item.checked).length;
            all.checked = boxes.length > 0 && count === boxes.length;
            all.indeterminate = count > 0 && count < boxes.length; update();
        }));
        update();
        all.form.addEventListener('submit', event => {
            if (event.submitter?.value === 'selected' && !boxes.some(box => box.checked)) { event.preventDefault(); window.alert('출력할 기록을 선택해 주세요.'); }
        });
    });
    document.querySelectorAll('.rm-admin form[method="post"]:not([data-rm-export])').forEach(form => {
        if (form.querySelector('[name="export_key"]')) return;
        form.addEventListener('submit', event => {
            if (event.defaultPrevented) return;
            if (form.dataset.rmSubmitting === 'Y') { event.preventDefault(); return; }
            form.dataset.rmSubmitting = 'Y';
            form.setAttribute('aria-busy', 'true');
            const button = event.submitter;
            if (button) { button.dataset.rmLabel = button.textContent; button.textContent = '처리 중…'; }
        });
    });
    window.addEventListener('pageshow', () => {
        document.querySelectorAll('.rm-admin form[aria-busy]').forEach(form => {
            delete form.dataset.rmSubmitting;
            form.removeAttribute('aria-busy');
            form.querySelectorAll('[data-rm-label]').forEach(button => { button.textContent = button.dataset.rmLabel; delete button.dataset.rmLabel; });
        });
    });
})();
