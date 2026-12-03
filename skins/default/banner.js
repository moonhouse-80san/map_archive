(() => {
    const render=(host,data)=>{
        host.replaceChildren();if(!data.enabled)return;
        const design=['classic','glass','typography','gallery'].includes(data.design)?data.design:'classic';
        const cloth=data.cloth && (data.mode==='image' || design==='classic');
        const banner=document.createElement('section');banner.className='ma-event-banner';banner.dataset.mode=data.mode;banner.dataset.design=design;banner.dataset.cloth=cloth?'Y':'N';banner.setAttribute('aria-label',data.title || '행사 안내');banner.style.setProperty('--ma-banner-opacity',String(data.opacity/100));
        const image=(url,className)=>{const img=document.createElement('img');img.src=url;img.alt=className==='ma-banner-image'?'행사 배너':'행사 포스터';img.className=className;img.draggable=false;return img;};
        if(data.mode==='image'){if(data.image)banner.append(image(data.image,'ma-banner-image'));else return;}
        else{
            const copy=document.createElement('div');copy.className='ma-banner-copy';
            for(const [key,tag] of [['eyebrow','p'],['title','h2'],['dates','p'],['description','p']])if(data[key]){const node=document.createElement(tag);node.className='ma-banner-'+key;node.textContent=data[key];copy.append(node);}
            if(design==='typography' && data.accent_text){const accent=document.createElement('span');accent.className='ma-banner-accent';accent.textContent=data.accent_text;accent.setAttribute('aria-hidden','true');copy.append(accent);}
            banner.append(copy);if(data.poster)banner.append(image(data.poster,'ma-banner-poster'));
            const toggle=document.createElement('button');toggle.type='button';toggle.className='ma-banner-toggle';
            const expanded=host.dataset.mobileExpanded==='Y';banner.dataset.mobileExpanded=expanded?'Y':'N';
            const syncToggle=()=>{const show=banner.dataset.mobileExpanded==='Y';toggle.setAttribute('aria-expanded',String(show));toggle.setAttribute('aria-label',show?'행사 안내 접기':'행사 안내 펼치기');};
            toggle.addEventListener('click',event=>{event.stopPropagation();const next=banner.dataset.mobileExpanded==='Y'?'N':'Y';banner.dataset.mobileExpanded=next;host.dataset.mobileExpanded=next;syncToggle();host.dispatchEvent(new Event('ma-banner-layout'));});
            for(const name of ['pointerdown','mousedown','touchstart','dblclick'])toggle.addEventListener(name,event=>event.stopPropagation(),{passive:true});
            syncToggle();banner.append(toggle);
        }
        if(cloth){for(const side of ['left','right']){const tie=document.createElement('i');tie.className='ma-banner-tie ma-banner-tie-'+side;tie.setAttribute('aria-hidden','true');banner.append(tie);}}
        host.append(banner);
    };
    document.querySelectorAll('[data-ma-banner]').forEach(host=>{
        render(host,JSON.parse(host.dataset.maBanner));const root=host.closest('.recording-map');if(!root)return;
        const place=()=>{
            const banner=host.querySelector('.ma-event-banner'),compact=matchMedia('(max-width:767px)').matches && banner?.dataset.mode==='text' && banner.dataset.mobileExpanded!=='Y';
            host.dataset.topCompact=compact?'Y':'N';if(!compact)return;
            const area=root.getBoundingClientRect(),shown=node=>node && node.getClientRects().length && getComputedStyle(node).display!=='none' && getComputedStyle(node).visibility!=='hidden';
            const filter=root.querySelector('.rm-mobile-filter-toggle'),left=shown(filter)?filter.getBoundingClientRect().right-area.left+8:10;
            const controls=Array.from(root.querySelectorAll('.rm-mobile-more-toggle,[data-rm-create],.rm-location-control,.rm-fullscreen-control')).filter(shown);
            const right=controls.length?Math.min(...controls.map(node=>node.getBoundingClientRect().left-area.left))-8:area.width-10;
            host.style.setProperty('--ma-compact-left',left+'px');host.style.setProperty('--ma-compact-width',Math.max(40,right-left)+'px');
        };
        const resize=new ResizeObserver(place);resize.observe(root);const controls=new MutationObserver(place);controls.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
        host.addEventListener('ma-banner-layout',place);place();window.addEventListener('pagehide',()=>{resize.disconnect();controls.disconnect();},{once:true});
    });
    document.querySelectorAll('[data-ma-banner-form]').forEach(form=>{
        const host=document.querySelector('[data-ma-banner-preview]'),stored=JSON.parse(host.dataset.stored),urls={};
        const field=name=>form.elements.namedItem('banner_'+name);
        const update=()=>{
            const mode=field('mode').value,design=field('design').value;
            form.querySelectorAll('[data-banner-fields]').forEach(node=>node.hidden=node.dataset.bannerFields!==mode);
            form.querySelectorAll('[data-banner-accent-field]').forEach(node=>node.hidden=design!=='typography');
            form.querySelectorAll('[data-banner-cloth-field]').forEach(node=>node.hidden=mode==='text' && design!=='classic');
            const data={enabled:true,mode,design,eyebrow:field('eyebrow').value,accent_text:field('accent_text').value,title:field('title').value,dates:field('dates').value,description:field('description').value,opacity:Number(field('opacity').value),cloth:field('cloth').checked};
            for(const kind of ['image','poster'])data[kind]=urls[kind] || (field('remove_'+kind)?.checked?'':stored[kind]);
            form.querySelector('[data-banner-opacity]').textContent=data.opacity+'%';render(host,data);
        };
        for(const kind of ['image','poster'])field(kind).addEventListener('change',()=>{if(urls[kind])URL.revokeObjectURL(urls[kind]);urls[kind]=field(kind).files[0]?URL.createObjectURL(field(kind).files[0]):'';update();});
        form.addEventListener('input',update);form.addEventListener('change',update);update();
        window.addEventListener('pagehide',()=>Object.values(urls).forEach(url=>URL.revokeObjectURL(url)),{once:true});
    });
})();
