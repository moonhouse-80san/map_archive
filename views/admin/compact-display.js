(()=>{
const init=()=>{
const root=document.querySelector('.rmv-config'),panel=root?.querySelector('[data-rm-config-panel=display]');if(!panel)return;
const sections=[...panel.children],display=sections[0],pins=sections[1],fields=display.querySelector('.rm-provider-fields'),form=display.closest('form');
panel.classList.add('rm-compact-display');
const main=document.createElement('div');main.className='rm-display-main';panel.append(main);main.append(display,pins);
const row=(title,nodes)=>{const wrap=document.createElement('div');wrap.className='rm-display-row';const label=document.createElement('strong');label.textContent=title;const body=document.createElement('div');body.className='rm-display-row-body';nodes.forEach(node=>body.append(node));wrap.append(label,body);return wrap;};
const location=fields.querySelector('[name=latitude]').closest('.rm-config-coordinates'),height=fields.querySelector('[name=height]').closest('label'),sizes=fields.querySelector('[name=pin_size]').closest('.rm-config-coordinates');location.append(height);location.classList.add('rm-display-location');
fields.replaceChildren(row('시작 위치 · 높이',[location]),row('표시 크기',[sizes]));
const picker=pins.querySelector('[data-rm-pin-picker]'),designs=picker.querySelector('.rm-pin-styles'),colors=picker.querySelector('.rm-pin-colors'),result=picker.querySelector('.rm-pin-result');
designs.querySelector('legend').hidden=true;colors.querySelector('legend').hidden=true;
const hidden=[...picker.querySelectorAll(':scope>input')];picker.replaceChildren(...hidden,row('디자인',[designs]),row('색상',[colors]),result);result.style.display='none';
pins.querySelector('h2').textContent='기본 핀';pins.querySelector(':scope>.rm-form-note')?.remove();
const aside=document.createElement('aside');aside.className='rm-display-preview';aside.innerHTML='<h3>미리보기</h3><div class="rm-display-preview-map"></div><div class="rm-display-preview-summary"></div><p>기본 설정을 사용하는 모든 기록에 적용됩니다.<br>기록별 개별 설정은 유지됩니다.</p>';panel.append(aside);
const summary=aside.querySelector('.rm-display-preview-summary');
const map=aside.querySelector('.rm-display-preview-map');
const update=()=>{const clone=result.cloneNode(true);clone.style.display='flex';summary.replaceChildren(clone);map.replaceChildren();for(const name of ['pin_size','cluster_size']){const source=form.elements.namedItem(name).parentElement.querySelector('.rm-admin-size-visual');if(source)map.append(source.cloneNode(true));}};
form.addEventListener('change',()=>requestAnimationFrame(update));form.addEventListener('reset',()=>requestAnimationFrame(update));update();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(init));else requestAnimationFrame(init);
})();
