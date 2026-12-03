(() => {
    document.querySelectorAll('[data-rm-trash-empty]').forEach(form => {
        const status = form.querySelector('[data-rm-trash-status]');
        const button = form.querySelector('[type=submit]');
        let checking = false;
        const check = async () => {
            if (checking) return;
            checking = true; button.disabled = true;
            try {
                const response = await fetch(form.dataset.statusUrl, {credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
                const result = await response.json();
                if (!response.ok || result.valid !== true) throw new Error(result.message || '휴지통 상태를 확인하지 못했습니다. 휴지통을 다시 열어 주세요.');
                status.textContent = result.message; button.disabled = false;
            } catch (error) { status.textContent = error.message; }
            finally { checking = false; }
        };
        form.closest('details')?.addEventListener('toggle', event => { if (event.target.open) check(); });
        check();
    });
})();
