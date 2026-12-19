@include ('header')
@load ('admin-redesign.css')
@load ('file-protection.css')
<div class="rm-admin rmv ma-protection rm-admin-redesign">
<div class="rmv-breadcrumb">모듈 관리 <span>›</span> 지도 설정 <span>›</span> 사진 보호</div>
<div class="rmv-pagehead"><div><h2>사진 보호</h2><p>현재 저장 경로를 유지하며 사진 원본과 썸네일의 직접 접근 차단을 확인합니다.</p></div><div class="rmv-pageactions"><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminConfig') }}">지도 설정</a></div></div>
<section class="rm-panel">
<div class="ma-protection-heading"><h2>보호 상태</h2></div><div class="ma-protection-body">
<p>등록된 기본 URL로 로그인 없이 임시 진단 파일을 요청합니다. 사진이나 기록 내용은 진단에 사용하지 않습니다.</p>
<div class="ma-protection-list">
@foreach ($rm_protection as $ma_protection)
<div class="ma-protection-row"><div><strong>{{ $ma_protection['name'] }}</strong><code>{{ $ma_protection['path'] }}</code></div><div><strong class="ma-protection-status" data-state="{{ $ma_protection['status'] }}">{{ ['protected' => '보호 확인', 'exposed' => '차단 설정 필요', 'unknown' => '확인 필요'][$ma_protection['status']] }}</strong><p>{{ $ma_protection['message'] }}</p>@if ($ma_protection['checked'])<small>최근 진단 {{ date('Y-m-d H:i:s', $ma_protection['checked']) }}</small>@endif</div></div>
@endforeach
</div>
<form method="post" action="./" rx-autoform="false" class="ma-protection-check">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminCheckFileProtection">
<button type="submit" class="x_btn x_btn-primary">보호 상태 진단</button>
</form>
<p class="rm-form-note">보호 확인 결과는 1시간 유지됩니다. 새 사진 저장 시 만료된 결과를 자동 재확인합니다. 차단을 확인하지 못하면 사진 업로드와 사진이 포함된 가져오기를 중단하며, 기존 기록과 사진 조회는 유지합니다.</p>
</div></section>
<section class="rm-panel"><div class="ma-protection-heading"><h2>서버별 설정</h2></div><div class="ma-protection-body">
<details open><summary>카페24 등 Apache 공유호스팅</summary><p>현재 보호 확인 상태라면 별도 변경이 필요하지 않습니다. 모듈이 보호 폴더에 .htaccess를 생성하며 기존 설정은 덮어쓰지 않습니다. 확인이 되지 않으면 호스팅 업체에 해당 폴더의 직접 접근 차단과 AllowOverride 적용 여부를 문의해 주세요.</p></details>
<details><summary>Nginx 또는 Nginx + Apache</summary><p>Nginx는 .htaccess를 적용하지 않습니다. 아래 규칙을 해당 사이트의 server 블록에 추가하고 설정 검사 후 반영해 주세요. 이미지 전용 location보다 우선하도록 ^~를 유지합니다. Apache 앞에서 정적 파일을 제공하는 Nginx에도 적용해야 합니다.</p><pre>location ^~ /files/attach/map_archive/ {
    deny all;
}
location ^~ /files/map_archive_migration/ {
    deny all;
}</pre><p>라이믹스를 하위 폴더에 설치했다면 URL 앞에 그 경로를 붙여 주세요. 예: /rhymix/files/attach/map_archive/.</p></details>
<details><summary>Windows IIS</summary><p>모듈이 보호 폴더에 web.config 차단 규칙을 생성합니다. IIS의 URL Authorization 기능과 해당 폴더의 설정 위임이 필요합니다. 500 오류나 확인 필요 상태가 나오면 서버 관리자에게 해당 폴더의 모든 사용자 직접 접근 차단을 요청해 주세요.</p></details>
<details><summary>CDN, 프록시 및 연결 제한 환경</summary><p>CDN과 프록시에서도 사진·백업 경로의 공개 제공과 캐시를 차단하고, 과거 공개 캐시가 있다면 삭제해 주세요. 기본 URL 이외 별도 도메인·원본 서버 주소도 같은 차단 규칙이 필요합니다. 이 진단은 별칭 도메인 전체나 서버 내부망을 확인하지 않습니다.</p><p>PHP cURL, 인증서, 자체 도메인 접속 또는 방화벽 때문에 진단이 실패할 수 있습니다. 연결 실패, 다른 페이지로 이동, 404·500 응답은 보호 성공으로 처리하지 않습니다. 호스팅 업체와 설정을 확인한 뒤 다시 진단해 주세요.</p></details>
<p class="rm-form-note">서버 설정을 수정할 수 없는 환경은 호스팅 업체의 차단 지원이 필요합니다. 이 버전은 사진 저장 경로를 자동으로 옮기지 않습니다.</p>
</div></section>
</div>

