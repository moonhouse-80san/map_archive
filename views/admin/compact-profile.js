(() => {
	const init = () => document.querySelectorAll('.rm-compact-profile [data-rm-profile-form]').forEach(form => {
		const field = name => form.elements.namedItem(name);
		const profiles = JSON.parse(form.dataset.presets);
		const preset = field('preset'), tabs = Array.from(form.querySelectorAll('[data-rm-preset]'));
		const updateTabs = () => {
			tabs.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.rmPreset === preset.value)));
			form.querySelector('[data-rm-purpose-title]').textContent = profiles[preset.value].name + ' 용도 설정';
		};
		tabs.forEach(button => button.addEventListener('click', () => {
			if (preset.value === button.dataset.rmPreset) return;
			preset.value = button.dataset.rmPreset;
			preset.dispatchEvent(new Event('change', {bubbles:true}));
		}));
		preset.addEventListener('change', updateTabs);
		form.querySelector('.rmcp-preset-fallback').hidden = true;
		updateTabs();
		const defaultVisibility=field('default_visibility'),defaultGroups=form.querySelector('[data-default-visibility-groups]');
		const syncDefaultGroups=()=>{defaultGroups.hidden=defaultVisibility.value!=='group';};
		defaultVisibility.addEventListener('change',syncDefaultGroups);syncDefaultGroups();
		const equipment = form.querySelector('.rmcp-equipment');
		const pickers = [];
		form.querySelectorAll('.rm-usage-design select').forEach((select, index) => {
			const row = select.closest('[data-usage]');
			const design = select.closest('.rm-usage-design');
			const container = document.createElement('div');
			container.className = design.className;
			design.replaceWith(container);
			container.append(...design.childNodes);
			const wrap = document.createElement('div');
			wrap.className = 'rmcp-pin-select';
			const trigger = document.createElement('button');
			trigger.type = 'button';
			trigger.className = 'rmcp-pin-trigger';
			trigger.setAttribute('aria-haspopup', 'listbox');
			trigger.setAttribute('aria-expanded', 'false');
			const list = document.createElement('div');
			list.id = 'rmcp-pin-options-' + index;
			list.className = 'rmcp-pin-options';
			list.hidden = true;
			list.setAttribute('role', 'listbox');
			list.setAttribute('aria-label', select.getAttribute('aria-label'));
			trigger.setAttribute('aria-controls', list.id);
			const buttons = Array.from(select.options, option => {
				const button = document.createElement('button');
				button.type = 'button';
				button.tabIndex = -1;
				button.setAttribute('role', 'option');
				button.dataset.value = option.value;
				const image = window.recordingMapPins.marker(option.value, 'coral');
				image.alt = '';
				const text = document.createElement('span');
				text.textContent = option.textContent;
				button.append(image, text);
				button.addEventListener('click', () => {
					select.value = option.value;
					select.dispatchEvent(new Event('change', {bubbles: true}));
					close(true);
				});
				list.append(button);
				return button;
			});
			const close = focus => {
				list.hidden = true;
				trigger.setAttribute('aria-expanded', 'false');
				if (focus) trigger.focus({preventScroll: true});
			};
			const refresh = () => {
				trigger.textContent = select.selectedOptions[0].textContent;
				trigger.setAttribute('aria-label', select.getAttribute('aria-label') + ': ' + trigger.textContent);
				const color = row.querySelector('.rm-usage-swatches input:checked').value;
				buttons.forEach(button => {
					button.setAttribute('aria-selected', String(button.dataset.value === select.value));
					const image = window.recordingMapPins.marker(button.dataset.value, color);
					image.alt = '';
					button.firstElementChild.replaceWith(image);
				});
			};
			const open = () => {
				pickers.forEach(picker => picker.close(false));
				list.hidden = false;
				trigger.setAttribute('aria-expanded', 'true');
				buttons[select.selectedIndex].focus({preventScroll: true});
				buttons[select.selectedIndex].scrollIntoView({block: 'nearest'});
			};
			trigger.addEventListener('click', () => list.hidden ? open() : close(false));
			trigger.addEventListener('keydown', event => {
				if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); open(); }
			});
			list.addEventListener('keydown', event => {
				const current = buttons.indexOf(document.activeElement);
				let next;
				if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return; }
				if (event.key === 'Tab') { close(true); return; }
				if (event.key === 'ArrowDown') next = (current + 1) % buttons.length;
				if (event.key === 'ArrowUp') next = (current - 1 + buttons.length) % buttons.length;
				if (event.key === 'Home') next = 0;
				if (event.key === 'End') next = buttons.length - 1;
				if (next !== undefined) { event.preventDefault(); buttons[next].focus({preventScroll: true}); buttons[next].scrollIntoView({block: 'nearest'}); }
			});
			wrap.addEventListener('focusout', event => { if (!wrap.contains(event.relatedTarget)) close(false); });
			row.addEventListener('change', refresh);
			select.before(wrap);
			wrap.append(trigger, list);
			select.hidden = true;
			refresh();
			pickers.push({wrap, close});
		});
		document.addEventListener('pointerdown', event => pickers.forEach(picker => { if (!picker.wrap.contains(event.target)) picker.close(false); }));
		const sync = () => {
			equipment.hidden = !Array.from(form.querySelectorAll('[name="display_fields[]"]')).some(input => input.type === 'checkbox' && input.value === 'equipment' && input.checked);
			if (field('preset').value === field('default_preset').value) field('location_mode').value = field('default_location_mode').value;
		};
		field('default_preset').addEventListener('change', () => {
			field('default_location_mode').value = profiles[field('default_preset').value].location_mode || 'gps';
			sync();
		});
		field('default_location_mode').addEventListener('change', sync);
		form.addEventListener('change', sync);
		form.addEventListener('submit', sync);
		sync();
	});
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
