(() => {
	const init = () => {
		const root = document.querySelector('.rm-admin-redesign.rmv-config');
		if (!root) return;
		const connection = root.querySelector('[data-rm-config-panel="connection"]');
		if (!connection) return;
		const choice = connection.querySelector('.rm-config-choice');
		const providerPanel = connection.querySelector('.rm-provider-box')?.closest('.rm-panel');
		if (!choice || !providerPanel) return;
		const main = document.createElement('div');
		main.className = 'rmrd-connection-main';
		connection.prepend(main);
		main.append(choice);
		const freesound = providerPanel.querySelector('.rm-freesound-settings');
		if (freesound) {
			const card = document.createElement('section');
			card.className = 'rm-panel rmrd-freesound';
			const heading = document.createElement('h2');
			heading.textContent = freesound.querySelector('legend').textContent;
			freesound.querySelector('legend').remove();
			card.append(heading, freesound);
			main.append(card);
		}
		main.append(providerPanel);
		for (const box of providerPanel.querySelectorAll('.rm-provider-box')) {
			const fields = box.querySelector('.rm-provider-fields');
			const buckets = new Map(['basic','map','route','address'].map(key => [key, []]));
			let previous = 'basic';
			for (const child of Array.from(fields.children)) {
				const names = Array.from(child.querySelectorAll('[name]'), input => input.name);
				let group = previous;
				if (names.length) {
					if (child.classList.contains('rm-kakao-route-settings') || names.some(name => /^driving_|^naver_car_|^kakao_route_/.test(name))) group = 'route';
					else if (names.some(name => /_(geo|rev)_(daily|monthly)_limit$|_address_enabled$/.test(name))) group = 'address';
					else if (names.some(name => /^(naver|kakao|google)_(daily|monthly)_limit$/.test(name))) group = 'map';
					else group = 'basic';
				}
				buckets.get(group).push(child);
				previous = group;
			}
			const titles = {basic:'기본 연결', map:'지도 표시 한도', route:'길찾기', address:'주소 검색 / 조회'};
			const sections = [];
			for (const [key, children] of buckets) {
				if (!children.length) continue;
				const section = document.createElement('section');
				section.className = 'rmrd-provider-section';
				const heading = document.createElement('h3');
				heading.textContent = titles[key];
				section.append(heading, ...children);
				sections.push(section);
			}
			fields.replaceChildren(...sections);
		}
	};
	const schedule = () => requestAnimationFrame(init);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule); else schedule();
})();
