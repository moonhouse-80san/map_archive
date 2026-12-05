@include ('header')
@if (($rm_rename_pending ?? 0) > 0 || ($rm_storage_pending ?? false))
<section class="rm-admin"><form method="post" action="./" rx-autoform="false" class="rm-panel">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminMigrate">
<p>기존 저장소를 지도 아카이브로 이전합니다. 모든 기록과 첨부파일을 검증하고 DB 테이블과 사진 경로를 전환합니다.</p>
<button type="submit" class="x_btn x_btn-primary">저장소 이전 및 검증</button>
</form></section>
@endif

<div class="rm-admin rmv rmv-maps"><div class="rmv-breadcrumb">모듈 관리 <span>›</span> 지도 관리</div><div class="rmv-pagehead"><div><h2>지도 관리</h2><p>등록한 지도를 확인하고 지도별 기록을 관리합니다.</p></div><div class="rmv-pageactions"><button type="button" class="x_btn x_btn-primary" data-rmv-open="rmv-map-dialog">+ 지도 추가</button></div></div><div class="rmv-split"><div><p class="rmv-map-count">등록된 지도 <strong>{{ count($rm_maps) }}</strong>개</p><div class="rmv-map-grid">@foreach ($rm_maps as $rmv_map)<section class="rm-panel rmv-map-card"><div class="rmv-map-art rmv-icon-cover" data-rmv-cover="{{ $rm_map_covers[$rmv_map->module_srl] ?? 'recording' }}"><form method="post" action="./" rx-autoform="false" data-rmv-cover-form>@csrf<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminSaveCover"><input type="hidden" name="map_srl" value="{{ $rmv_map->module_srl }}"><div class="rmv-cover-choices" role="group" aria-label="{{ $rmv_map->browser_title }} 대표 아이콘">@foreach ($rm_cover_choices as $rm_cover_key => $rm_cover_label)<button type="submit" name="cover_icon" value="{{ $rm_cover_key }}" aria-pressed="{{ ($rm_map_covers[$rmv_map->module_srl] ?? 'recording') === $rm_cover_key ? 'true' : 'false' }}"><span data-rmv-icon="{{ $rm_cover_key }}"></span><span>{{ $rm_cover_label }}</span></button>@endforeach</div></form><div class="rmv-cover-large" data-rmv-icon="{{ $rm_map_covers[$rmv_map->module_srl] ?? 'recording' }}" aria-hidden="true"></div><span class="rmv-cover-status" role="status" aria-live="polite"></span></div><div class="rmv-map-body"><div class="rmv-map-title"><div><h3>{{ $rmv_map->browser_title }}</h3><p>{{ $rmv_map->mid }}</p></div><span class="rm-badge" data-state="Y">사용 중</span></div><div class="rmv-map-metrics"><div><small>누적 기록</small><strong>{{ number_format($rm_map_stats[$rmv_map->module_srl]['records'] ?? 0) }} <small>건</small></strong></div><div><small>등록 장비</small><strong>{{ number_format($rm_map_stats[$rmv_map->module_srl]['equipment'] ?? 0) }} <small>개</small></strong></div><div><small>지도 제공자</small><strong class="rmv-provider-name">{{ ['naver'=>'네이버 지도', 'kakao'=>'카카오맵', 'google'=>'Google Maps'][$rm_map_providers[$rmv_map->module_srl]] }}</strong></div></div><div class="rmv-provider-row">
<form method="post" action="./" rx-autoform="false" class="rmv-provider-form">
@csrf
<input type="hidden" name="module" value="admin">
<input type="hidden" name="act" value="procMap_archiveAdminSaveProvider">
<input type="hidden" name="map_srl" value="{{ $rmv_map->module_srl }}">
<label for="rm-provider-{{ $rmv_map->module_srl }}">지도 제공자</label>
<div class="rmv-inline-field">
<select id="rm-provider-{{ $rmv_map->module_srl }}" name="map_provider">
@foreach (['naver'=>'네이버 지도', 'kakao'=>'카카오맵', 'google'=>'Google Maps'] as $rm_provider_key => $rm_provider_label)
<option value="{{ $rm_provider_key }}" @selected($rm_map_providers[$rmv_map->module_srl] === $rm_provider_key)>{{ $rm_provider_label }}</option>
@endforeach
</select>
<button type="submit" class="x_btn">저장</button>
</div>
</form>
@php $rm_vis = $rm_map_record_defaults[$rmv_map->module_srl]['visibility'] ?? 'public'; @endphp
<form method="post" action="./" rx-autoform="false" class="rmv-visibility-form">
@csrf
<input type="hidden" name="module" value="admin">
<input type="hidden" name="act" value="procMap_archiveAdminSaveDefaultVisibility">
<input type="hidden" name="map_srl" value="{{ $rmv_map->module_srl }}">
<label for="rm-visibility-{{ $rmv_map->module_srl }}">기본 공개 범위</label>
<div class="rmv-inline-field">
<select id="rm-visibility-{{ $rmv_map->module_srl }}" name="default_visibility">
<option value="public" @selected($rm_vis === 'public')>전체 공개</option>
<option value="member" @selected($rm_vis === 'member')>로그인 사용자 공개</option>
<option value="group" @selected($rm_vis === 'group')>선택 그룹 공개</option>
<option value="admin" @selected($rm_vis === 'admin')>관리자 공개</option>
<option value="private" @selected($rm_vis === 'private')>비공개</option>
</select>
<button type="submit" class="x_btn">저장</button>
</div>
</form>
</div><div class="rmv-card-actions"><a class="x_btn x_btn-primary" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminRecords', 'map_srl', $rmv_map->module_srl) }}">기록 관리 →</a><a class="x_btn" href="{{ getUrl('', 'mid', $rmv_map->mid) }}" target="_blank" rel="noopener noreferrer">지도 보기</a><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminProfile', 'map_srl', $rmv_map->module_srl) }}">용도 설정</a><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminEffects', 'map_srl', $rmv_map->module_srl) }}">화면 효과</a><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminMapView', 'map_srl', $rmv_map->module_srl) }}">시작 화면 설정</a><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminBanner', 'map_srl', $rmv_map->module_srl) }}">행사 배너</a></div><a class="rm-map-delete" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminDeleteMap', 'map_srl', $rmv_map->module_srl) }}">지도 삭제</a></div></section>@endforeach</div>@if (!count($rm_maps))<section class="rm-panel rmv-empty"><h3>등록된 지도가 없습니다</h3><p>지도 추가 버튼으로 첫 지도를 만드세요.</p></section>@endif</div><aside class="rmv-summary"><h3>하나의 지도, 여러 가지 기록</h3><p>녹음, 일상, 사진, 영상, 맛집과 장소를 한 지도에서 관리합니다.</p><dl><dt>지도별 설정</dt><dd>지도 제공자 / 기록 / 장비 / 용도 / 화면 효과 / 휴지통</dd><dt>공통 설정</dt><dd>API 키 / API 사용량 / 기본 화면 표시</dd></dl></aside></div><dialog class="rmv-dialog" id="rmv-map-dialog"><div class="rmv-dialog-head"><h2>지도 추가</h2><button type="button" class="x_btn" data-rmv-close>닫기</button></div><div class="rmv-dialog-body"><section class="rm-panel rm-map-add" id="rm-add-map"><p class="rm-form-note">지도 ID와 이름을 입력해 새로운 기록 공간을 만듭니다.</p><form method="post" action="./" rx-autoform="false" class="rm-form">@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminSaveMap"><div class="rm-columns"><label>지도 ID<input name="map_mid" required pattern="[a-zA-Z][a-zA-Z0-9_]{1,39}" maxlength="40" autocomplete="off"></label><label>지도 이름<input name="browser_title" required maxlength="150"></label></div><button type="submit" class="x_btn x_btn-primary">지도 추가</button></form></section></div></dialog></div>