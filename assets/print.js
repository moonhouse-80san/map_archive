(() => {
    const button = document.querySelector('[data-ma-print]');
    const status = document.querySelector('[data-ma-print-status]');
    if (!button || !status) return;
    button.addEventListener('click', async () => {
        button.disabled = true;
        status.textContent = '인쇄 화면을 준비하고 있습니다.';
        try {
            const images = [...document.images];
            await Promise.all(images.map(image => image.decode().catch(() => {})));
            if (document.fonts?.ready) await document.fonts.ready;
            status.textContent = images.some(image => !image.complete || !image.naturalWidth) ? '일부 사진을 불러오지 못했습니다. 화면을 확인한 뒤 다시 시도해 주세요.' : '';
            if (!status.textContent) window.print();
        } catch (error) {
            status.textContent = '브라우저 메뉴의 인쇄 기능을 이용해 주세요.';
        } finally {
            button.disabled = false;
        }
    });
})();
