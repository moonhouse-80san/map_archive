<dialog id="rm-api-help-kakao" class="rm-api-help" aria-labelledby="rm-api-help-kakao-title">
<div class="rm-api-help-head"><h2 id="rm-api-help-kakao-title">카카오맵 JavaScript 키 등록</h2><button type="button" class="x_btn" data-rm-api-help-close>닫기</button></div>
<ol><li><a href="https://developers.kakao.com/" target="_blank" rel="noopener noreferrer">카카오디벨로퍼스</a>에 로그인하고 사용할 앱을 만들거나 선택합니다.</li>
<li>앱의 <strong>카카오맵 → 사용 설정</strong>에서 상태를 <strong>ON</strong>으로 설정합니다.</li>
<li><strong>앱 → 플랫폼 키 → JavaScript 키</strong>에서 <strong>JavaScript SDK 도메인</strong>에 홈페이지 도메인을 등록합니다. <code>https://example.com</code>처럼 입력하며, 사용하는 www 도메인도 등록합니다.</li>
<li>해당 <strong>JavaScript 키</strong>를 복사해 이 화면의 JavaScript 키 입력란에 붙여넣습니다.</li>
<li>지도 제공 API를 <strong>카카오맵</strong>으로 선택하고 <strong>설정 저장</strong>을 누릅니다.</li></ol>
<p class="rm-api-help-note">무료 쿼터는 계정에서 카카오맵을 처음 활성화한 앱에 배정됩니다. 활성화 전에 대상 앱을 확인해 주세요.</p>
<div class="rm-api-help-links"><a href="https://developers.kakao.com/docs/ko/kakaomap/common" target="_blank" rel="noopener noreferrer">카카오맵 공식 안내 ↗</a><a href="https://apis.map.kakao.com/web/guide/" target="_blank" rel="noopener noreferrer">지도 Web SDK 가이드 ↗</a></div>
</dialog>
<dialog id="rm-api-help-google" class="rm-api-help" aria-labelledby="rm-api-help-google-title">
<div class="rm-api-help-head"><h2 id="rm-api-help-google-title">Google Maps API 키와 지도 ID 등록</h2><button type="button" class="x_btn" data-rm-api-help-close>닫기</button></div>
<ol><li><a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">Google Cloud 콘솔</a>에서 사용할 프로젝트를 만들거나 선택합니다.</li>
<li>프로젝트에 결제 계정을 연결하고 <strong>Maps JavaScript API</strong>를 사용 설정합니다.</li>
<li><strong>Google Maps Platform → 키 및 사용자 인증 정보</strong>에서 API 키를 만듭니다. 웹사이트 제한에 <code>https://example.com/*</code>처럼 사용할 주소를 등록하고, API 제한은 <strong>Maps JavaScript API</strong>로 지정합니다.</li>
<li><strong>지도 관리 → 지도 ID 만들기</strong>에서 지도 유형을 <strong>JavaScript</strong>로 선택하고 저장합니다.</li>
<li>API 키와 지도 ID를 각각 이 화면의 입력란에 붙여넣고, 지도 제공 API를 <strong>Google Maps</strong>로 선택한 뒤 <strong>설정 저장</strong>을 누릅니다.</li></ol>
<p class="rm-api-help-note">운영용 Google Maps는 결제 계정 연결이 필요하며, 무료 제공량을 초과하면 요금이 발생할 수 있습니다.</p>
<div class="rm-api-help-links"><a href="https://developers.google.com/maps/documentation/javascript/get-api-key?hl=ko" target="_blank" rel="noopener noreferrer">API 키 공식 안내 ↗</a><a href="https://developers.google.com/maps/documentation/javascript/map-ids/get-map-id?hl=ko" target="_blank" rel="noopener noreferrer">지도 ID 공식 안내 ↗</a></div>
</dialog>
