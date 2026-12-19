@include ('header')
@load ('../../skins/default/banner.css')
@load ('../../skins/default/banner.js', 'body')
@load ('../../skins/default/participants.css')
@load ('participants.js', 'body')
@load ('banner-settings.css')
@load ('banner-settings.js', 'body')
@load ('admin-redesign.css')
@load ('map-panels-redesign.css')
<div class="rm-admin rmv rm-admin-redesign rm-panel-redesign rmrd-banner"><div class="rmv-breadcrumb">모듈 관리 <span>›</span> 지도 관리 <span>›</span> 행사 배너</div><div class="rmv-pagehead"><div><h2>행사 배너</h2><p>{{ $rm_map->browser_title }} 지도 상단에 표시할 행사 안내를 설정합니다.</p></div><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminMaps') }}">지도 관리</a></div>
<div class="ma-banner-settings"><form class="rm-panel rm-form" method="post" action="./" enctype="multipart/form-data" rx-autoform="false" data-ma-banner-form>
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminSaveBanner"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}">
<div class="ma-banner-tabs" role="tablist" aria-label="행사 배너 설정"><button type="button" role="tab" id="ma-tab-banner" aria-controls="ma-panel-banner" aria-selected="true" data-banner-tab="banner">행사 배너</button><button type="button" role="tab" id="ma-tab-list" aria-controls="ma-panel-list" aria-selected="false" tabindex="-1" data-banner-tab="list">참여 장소 목록</button></div>
<section role="tabpanel" id="ma-panel-banner" aria-labelledby="ma-tab-banner" data-banner-panel="banner">
<label><input type="checkbox" name="banner_enabled" value="Y" @checked($rm_banner['enabled'])>행사 배너 표시</label>
<h3 class="rmrd-section-heading">표시 방식</h3><label>표시 방식<select name="banner_mode"><option value="image" @selected($rm_banner['mode'] === 'image')>이미지 현수막형</option><option value="text" @selected($rm_banner['mode'] === 'text')>텍스트 + 포스터형</option></select></label>
<div data-banner-fields="image"><label>배너 이미지<input type="file" name="banner_image" accept="image/jpeg,image/png,image/webp"></label><p class="ma-banner-help">가로형 이미지 권장 / JPEG, PNG, WebP / 5MB 이하</p>@if ($rm_banner['image'])<label><input type="checkbox" name="banner_remove_image" value="Y">저장된 배너 이미지 제거</label>@endif</div>
<div data-banner-fields="text">
<label>디자인<select name="banner_design"><option value="classic" @selected($rm_banner['design'] === 'classic')>기본 현수막</option><option value="glass" @selected($rm_banner['design'] === 'glass')>플로팅 글래스</option><option value="typography" @selected($rm_banner['design'] === 'typography')>아트 타이포그래피</option><option value="gallery" @selected($rm_banner['design'] === 'gallery')>갤러리 라벨</option></select></label>
<h3 class="rmrd-section-heading">문구</h3><label>상단 문구<input type="text" name="banner_eyebrow" maxlength="80" value="{{ $rm_banner['eyebrow'] }}" placeholder="ART IN THE NEIGHBORHOOD"></label>
<label>행사명<input type="text" name="banner_title" maxlength="80" value="{{ $rm_banner['title'] }}"></label>
<label>일정<input type="text" name="banner_dates" maxlength="80" value="{{ $rm_banner['dates'] }}" placeholder="2026. 4. 10 — 4. 19"></label>
<label>간단 설명<input type="text" name="banner_description" maxlength="180" value="{{ $rm_banner['description'] }}"></label>
<label data-banner-accent-field>큰 배경 문구<input type="text" name="banner_accent_text" maxlength="16" value="{{ $rm_banner['accent_text'] }}" placeholder="2026"></label>
<p class="ma-banner-help">상단 문구, 일정, 설명, 큰 배경 문구는 비워두면 표시하지 않습니다.</p>
<h3 class="rmrd-section-heading">포스터</h3><label>오른쪽 포스터<input type="file" name="banner_poster" accept="image/jpeg,image/png,image/webp"></label>@if ($rm_banner['poster'])<label><input type="checkbox" name="banner_remove_poster" value="Y">저장된 포스터 제거</label>@endif</div>
<details class="ma-banner-advanced"><summary>세부 디자인</summary><label>배경 불투명도 <output data-banner-opacity>{{ $rm_banner['opacity'] }}%</output><input type="range" name="banner_opacity" min="20" max="100" step="5" value="{{ $rm_banner['opacity'] }}"></label><p class="ma-banner-help">이미지형은 이미지 전체, 텍스트형은 배경에 적용됩니다.</p><label data-banner-cloth-field><input type="checkbox" name="banner_cloth" value="Y" @checked($rm_banner['cloth'])>현수막 효과</label></details></section><section role="tabpanel" id="ma-panel-list" aria-labelledby="ma-tab-list" data-banner-panel="list"><div class="ma-participant-settings" data-ma-participant-select data-selected="{{ json_encode($rm_banner_selected) }}" data-endpoint="{{ getNotEncodedUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminBanner', 'map_srl', $rm_map->module_srl, 'banner_records', 'Y') }}">
<input type="hidden" name="banner_list_form" value="Y">
<label><input type="checkbox" name="banner_list_enabled" value="Y" @checked($rm_banner['list_enabled'])>참여 장소 목록 표시</label>
<label>목록 제목<input type="text" name="banner_list_title" maxlength="30" value="{{ $rm_banner['list_title'] }}" placeholder="참여 장소"></label>
<div class="ma-list-options"><label>이동 속도<select name="banner_list_speed"><option value="slow" @selected($rm_banner['list_speed'] === 'slow')>느리게</option><option value="normal" @selected($rm_banner['list_speed'] === 'normal')>보통</option><option value="fast" @selected($rm_banner['list_speed'] === 'fast')>빠르게</option></select></label>
<label>컴퓨터 표시 개수<input type="number" name="banner_list_desktop_count" min="1" max="20" step="1" required value="{{ $rm_banner['list_desktop_count'] }}"></label>
<label>모바일 표시 개수<input type="number" name="banner_list_mobile_count" min="1" max="20" step="1" required value="{{ $rm_banner['list_mobile_count'] }}"></label>
</div><p class="ma-banner-help">각각 1~20개 / 지도 높이나 선택한 장소 수가 부족하면 표시 영역이 줄어듭니다.</p>
<label for="ma-participant-search">표시할 기록 검색</label><div class="ma-list-search-row"><div class="ma-participant-search"><input id="ma-participant-search" type="search" maxlength="100" placeholder="기록명 검색" data-participant-search><button class="x_btn" type="button" data-participant-search-button>검색</button></div>
<div class="rm-actions"><button class="x_btn" type="button" data-participant-select-all>전체 선택</button><button class="x_btn" type="button" data-participant-clear-all>전체 해제</button></div></div><p data-participant-count>0개 선택</p><div data-participant-values></div><div class="ma-participant-results" data-participant-results></div><p role="status" data-participant-status></p>
<p class="ma-banner-help">최대 100개 / 태그가 없으면 기록명을 표시합니다. 열람할 수 있는 기록만 지도에 표시됩니다.</p>
</div>
</section><div class="ma-banner-save"><span>두 탭의 설정을 함께 저장합니다.</span><button type="submit" class="x_btn x_btn-primary">변경사항 저장</button></div></form>
<details class="ma-settings-preview" open><summary>미리보기</summary><div class="ma-banner-preview"><div class="ma-banner-host" data-ma-banner-preview data-stored="{{ json_encode($rm_banner) }}"></div></div></details></div></div>
