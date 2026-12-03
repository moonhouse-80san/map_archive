(() => {
    document.querySelectorAll('[data-ma-banner-form]').forEach(form=>{
        const tabs=Array.from(form.querySelectorAll('[data-banner-tab]')),panels=Array.from(form.querySelectorAll('[data-banner-panel]'));
        const select=key=>{tabs.forEach(tab=>{const active=tab.dataset.bannerTab===key;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;});panels.forEach(panel=>panel.hidden=panel.dataset.bannerPanel!==key);};
        tabs.forEach((tab,index)=>{
            tab.addEventListener('click',()=>select(tab.dataset.bannerTab));
            tab.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%tabs.length;else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();select(tabs[next].dataset.bannerTab);tabs[next].focus();});
        });
        form.addEventListener('invalid',event=>{const panel=event.target.closest('[data-banner-panel]');if(panel)select(panel.dataset.bannerPanel);event.target.closest('details')?.setAttribute('open','');},true);
        const preview=form.parentElement.querySelector('.ma-settings-preview'),small=matchMedia('(max-width:1000px)');
        const resize=()=>preview.open=!small.matches;resize();small.addEventListener('change',resize);
        select('banner');window.addEventListener('pagehide',()=>small.removeEventListener('change',resize),{once:true});
    });
})();
