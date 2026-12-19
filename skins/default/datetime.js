(() => {
    const states = new WeakMap();
    const pad = value => String(value).padStart(2, '0');
    let closeActive;
    const mount = box => {
        if (states.has(box)) return states.get(box);
        const form = box.closest('form'), hidden = box.querySelector('[name="recorded_at"]');
        const date = box.querySelector('[data-rm-date]'), display = box.querySelector('[data-rm-date-display]');
        const hour = box.querySelector('[data-rm-hour]'), minute = box.querySelector('[data-rm-minute]');
        const digits=box.querySelector('[data-rm-datetime-digits]');let typingDigits=false;
        const omit=box.querySelector('[data-rm-date-omit]'),controls=[date,hour,minute,digits,box.querySelector('[data-rm-datetime-now]')].filter(Boolean);
        const applyOmit=()=>{for(const input of controls)input.disabled=Boolean(omit?.checked)||box.hidden;box.classList.toggle('is-date-omitted',Boolean(omit?.checked));if(omit?.checked){hidden.value='';date.setCustomValidity('');digits?.setCustomValidity('');picker?.close();}};
        let picker;
        const render = () => {
            display.textContent = date.value || '날짜 선택';
            hour.textContent = hour.value || '시'; minute.textContent = minute.value || '분';
            hour.setAttribute('aria-label', '시 선택 (24시간제)' + (hour.value ? ', ' + hour.value + '시' : ''));
            minute.setAttribute('aria-label', '분 선택' + (minute.value ? ', ' + minute.value + '분' : ''));
            if(digits&&!typingDigits){digits.value=date.value&&hour.value&&minute.value?date.value.replaceAll('-','')+hour.value+minute.value:'';digits.setCustomValidity('');}
        };
        const validate = () => {
            if(omit?.checked){hidden.value='';date.setCustomValidity('');digits?.setCustomValidity('');return true;}
            date.setCustomValidity(''); hidden.value = ''; render();
            if (!date.value && !hour.value && !minute.value) return true;
            if (!date.value) date.setCustomValidity('날짜를 선택해 주세요.');
            else if (!/^\d{2}$/.test(hour.value) || Number(hour.value) > 23 || !/^\d{2}$/.test(minute.value) || Number(minute.value) > 59) date.setCustomValidity('시와 분을 선택해 주세요.');
            if (!date.checkValidity()) return false;
            hidden.value = date.value + 'T' + hour.value + ':' + minute.value; return true;
        };
        const sync = (value,omitted) => {
            if(omit&&typeof omitted==='boolean')omit.checked=omitted;
            const match = String(value).match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})$/);
            date.value = match?.[1] || ''; hour.value = match?.[2] || ''; minute.value = match?.[3] || '';render();applyOmit();validate();
        };
        const changed = () => {
            if (!date.value) { hour.value = ''; minute.value = ''; }
            else { if (!hour.value) hour.value = '00'; if (!minute.value) minute.value = '00'; }
            validate();
        };
        digits?.addEventListener('input',()=>{
            const value=digits.value.replace(/\D/g,'').slice(0,12);digits.value=value;
            if(!value){sync('');return;}
            const year=Number(value.slice(0,4)),month=Number(value.slice(4,6)),day=Number(value.slice(6,8)),hours=Number(value.slice(8,10)),minutes=Number(value.slice(10,12));
            const test=new Date(0);test.setUTCFullYear(year,month-1,day);test.setUTCHours(hours,minutes,0,0);
            const valid=value.length===12&&year>=1&&test.getUTCFullYear()===year&&test.getUTCMonth()===month-1&&test.getUTCDate()===day&&test.getUTCHours()===hours&&test.getUTCMinutes()===minutes;
            digits.setCustomValidity(valid?'':'날짜와 시간을 12자리 숫자로 입력해 주세요. 예: 202611241522');if(!valid)return;
            typingDigits=true;sync(value.slice(0,4)+'-'+value.slice(4,6)+'-'+value.slice(6,8)+'T'+value.slice(8,10)+':'+value.slice(10,12));typingDigits=false;
        });
        date.addEventListener('input', changed); date.addEventListener('change', changed);
        date.parentElement.addEventListener('click', () => { try { date.showPicker?.(); } catch (error) {} });
        const choose = (trigger, count, title) => {
            closeActive?.();
            picker = document.createElement('dialog'); picker.className = 'rm-time-picker'; picker.setAttribute('aria-label', title);
            const head = document.createElement('div'); head.className = 'rm-time-picker-head';
            const heading = document.createElement('h2'); heading.textContent = title;
            const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.classList.add('rm-close-icon'); close.setAttribute('aria-label', title + ' 닫기'); close.addEventListener('click', () => picker.close());
            const grid = document.createElement('div'); grid.className = 'rm-time-grid'; grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', title + ' 목록');
            const buttons = [];
            for (let i = 0; i < count; i++) {
                const button = document.createElement('button'); button.type = 'button'; button.textContent = pad(i); button.setAttribute('aria-pressed', String(trigger.value === pad(i)));
                button.addEventListener('click', () => { trigger.value = pad(i); if (!hour.value) hour.value = '00'; if (!minute.value) minute.value = '00'; validate(); picker.close(); });
                buttons.push(button); grid.append(button);
            }
            grid.addEventListener('keydown', event => {
                const index = buttons.indexOf(document.activeElement); if (index < 0) return;
                const columns = window.innerWidth <= 360 ? 5 : 6;
                const next = {ArrowRight:index+1,ArrowLeft:index-1,ArrowDown:index+columns,ArrowUp:index-columns,Home:0,End:count-1}[event.key];
                if (next === undefined) return; event.preventDefault(); buttons[Math.max(0,Math.min(count-1,next))].focus();
            });
            head.append(heading, close); picker.append(head, grid); document.body.append(picker);
            const dialog = picker; closeActive = () => dialog.close();
            dialog.showModal(); const release = window.recordingMapOverlay.acquire(dialog);
            dialog.addEventListener('close', () => { release(); dialog.remove(); if (picker === dialog) picker = null; if (closeActive === dismiss) closeActive = null; trigger.focus({preventScroll:true}); }, {once:true});
            const dismiss = closeActive;
            const selected = buttons[Number(trigger.value) || 0]; selected.focus({preventScroll:true}); grid.scrollTop = Math.max(0,selected.offsetTop - grid.offsetTop - grid.clientHeight / 2);
        };
        hour.addEventListener('click', () => choose(hour,24,'시 선택 (24시간제)')); minute.addEventListener('click', () => choose(minute,60,'분 선택'));
        box.querySelector('[data-rm-datetime-now]').addEventListener('click', () => {
            const now = new Date(); date.value = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()); hour.value = pad(now.getHours()); minute.value = pad(now.getMinutes()); validate();
        });

        omit?.addEventListener('change',()=>{applyOmit();validate();});
        form.addEventListener('recording-map-profile-updated',applyOmit);
        form.addEventListener('submit', event => { if(digits&&!digits.checkValidity()){event.preventDefault();event.stopImmediatePropagation();digits.reportValidity();return;} if (!validate()) { event.preventDefault(); event.stopImmediatePropagation(); form.reportValidity(); } }, true);
        form.addEventListener('reset', () => { picker?.close(); setTimeout(() => sync(hidden.value,Boolean(omit?.checked)), 0); });
        form.addEventListener('recording-map-editor-closed', () => picker?.close());
        const state = {sync}; states.set(box, state); sync(hidden.value,Boolean(omit?.checked)); return state;
    };
    window.recordingMapDateTime = {sync:(form,value,omitted)=>{ const box = form.querySelector('[data-rm-datetime]'); if (box) mount(box).sync(value,omitted); }};
    const init = () => document.querySelectorAll('[data-rm-datetime]').forEach(mount);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    window.addEventListener('pagehide', () => closeActive?.());
})();

