@load ('search-settings.css')
@include ('header')
@load ('../../skins/default/usage-pins.css')
@load ('../../skins/default/usage-pins.js', 'body')
@load ('compact-profile.css')
@load ('compact-profile.js', 'body')
<div class="rm-admin rmv rmv-profile rm-compact-profile">
<div class="rmv-breadcrumb">{{ $rm_map->browser_title }} <span>›</span> 용도 설정</div>
<div class="rmv-pagehead"><div><h2>용도 설정</h2></div></div>
<div class="rmv-form-width">
<form method="post" action="./" rx-autoform="false" class="rm-form" data-rm-profile-form data-presets="{{ json_encode($rm_presets, JSON_UNESCAPED_UNICODE) }}">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminSaveProfile"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}">
<section class="rm-panel rmv-form-panel rmcp-pin-panel">
<div class="rmv-panel-title"><h3>용도별 기본 핀</h3><span>새 기록에 사용할 핀 색상과 모양</span></div>
<div class="rmv-panel-body"><section class="rm-usage-settings" data-rm-usage-settings data-default-style="{{ $rm_config->pin_style }}" data-default-color="{{ $rm_config->pin_color }}" data-profiles="{{ json_encode($rm_presets, JSON_UNESCAPED_UNICODE) }}"><div data-rm-usage-rows></div></section></div>
</section>
<section class="rm-panel rmv-form-panel rmcp-defaults"><div class="rmv-panel-title"><h3>새 기록 기본값</h3></div><div class="rmv-panel-body">
@php $rm_record_defaults = \Rhymix\Modules\Map_archive\Models\Profile::recordDefaults((int)$rm_map->module_srl); @endphp
<label>기본 공개 범위<select name="default_visibility"><option value="private" @selected($rm_record_defaults['visibility'] === 'private')>비공개</option><option value="public" @selected($rm_record_defaults['visibility'] === 'public')>전체 공개</option><option value="member" @selected($rm_record_defaults['visibility'] === 'member')>로그인 사용자 공개</option><option value="group" @selected($rm_record_defaults['visibility'] === 'group')>선택 그룹 공개</option><option value="admin" @selected($rm_record_defaults['visibility'] === 'admin')>관리자 공개</option></select></label>
<fieldset data-default-visibility-groups @if ($rm_record_defaults['visibility'] !== 'group') hidden @endif><legend>기본 공개 대상 그룹</legend><div class="rm-checks">@foreach ($rm_groups as $group)<label><input type="checkbox" name="default_visibility_groups[]" value="{{ $group->group_srl }}" @checked(in_array((int)$group->group_srl,$rm_record_defaults['groups'],true))>{{ $group->title }}</label>@endforeach</div></fieldset>
<label>기본 용도<select name="default_preset">@foreach ($rm_presets as $key => $preset)<option value="{{ $key }}" @selected($rm_profile['preset'] === $key)>{{ $preset['name'] }}</option>@endforeach</select></label>
<label>위치 기준<select name="default_location_mode"><option value="gps" @selected($rm_profile['location_mode'] === 'gps')>GPS 중심</option><option value="address" @selected($rm_profile['location_mode'] === 'address')>주소 중심</option></select></label>
</div></section>
<section class="rm-panel rmv-form-panel rmcp-input-panel">
<div class="rmv-panel-title"><div><h3>입력 항목과 표시 설정</h3><p class="rm-form-note">설정할 용도를 고르고, 입력 화면에 보여줄 항목을 정합니다.</p></div></div>
<div class="rmcp-tabs" role="group" aria-label="설정할 용도">@foreach ($rm_presets as $key => $preset)<button type="button" data-rm-preset="{{ $key }}" aria-pressed="{{ $rm_profile['preset'] === $key ? 'true' : 'false' }}">{{ $preset['name'] }}</button>@endforeach</div>
<label class="rmcp-preset-fallback">설정할 용도<select name="preset">@foreach ($rm_presets as $key => $preset)<option value="{{ $key }}" @selected($rm_profile['preset'] === $key)>{{ $preset['name'] }}</option>@endforeach</select></label>
<input type="hidden" name="location_mode" value="{{ $rm_profile['location_mode'] }}">
<input type="hidden" name="display_fields_form" value="Y">
<input type="hidden" name="display_fields[]" value="address"><input type="hidden" name="display_fields[]" value="location">
<input type="checkbox" name="use_equipment" value="Y" @checked($rm_profile['equipment']) hidden aria-hidden="true"><input type="checkbox" name="use_media" value="Y" @checked($rm_profile['media']) hidden aria-hidden="true">
<div class="rmv-panel-body rmcp-config"><div class="rmcp-purpose"><h4 data-rm-purpose-title>{{ $rm_presets[$rm_profile['preset']]['name'] }} 용도 설정</h4>
<div class="rmcp-names"><label class="rmcp-heading">관리 화면 제목<input name="label_heading" maxlength="60" value="{{ $rm_profile['heading'] }}" required></label>
<h3 class="rmcp-section-title">입력 항목</h3><p class="rm-form-note">끄면 입력 화면에서 숨겨집니다. 오른쪽에는 화면에 표시될 이름을 적습니다.</p>
@foreach (['date'=>'일시','environment'=>'설명','notes'=>'메모'] as $rmcp_field => $rmcp_label)
<div class="rmcp-name-row"><label><input type="checkbox" name="display_fields[]" value="{{ $rmcp_field }}" @checked($rm_profile['fields'][$rmcp_field]) aria-label="{{ $rmcp_label }} 항목 표시">{{ $rmcp_label }}</label><label><span class="rmcp-sr">{{ $rmcp_label }} 항목 이름</span><input name="label_{{ $rmcp_field }}" maxlength="60" value="{{ $rm_profile[$rmcp_field] }}" required></label></div>
@endforeach
<p class="rm-form-note">주소와 기록 위치는 모든 용도에서 필수입니다.</p></div>
<fieldset class="rmcp-fields"><legend>함께 표시할 항목</legend><div class="rm-checks">
@foreach (['title'=>'기록명','photos'=>'사진','equipment'=>'사용 장비','media'=>'파일 링크','original'=>'Original recording file','tags'=>'텍스트 태그'] as $rmcp_field => $rmcp_label)
<label><input type="checkbox" name="display_fields[]" value="{{ $rmcp_field }}" @checked($rm_profile['fields'][$rmcp_field])>{{ $rmcp_label }}</label>
@endforeach
</div></fieldset>
<input type="hidden" name="equipment_kinds_form" value="Y">
<fieldset class="rmcp-equipment"><legend>장비 분류</legend><div class="rm-checks">@foreach (\Rhymix\Modules\Map_archive\Models\Profile::kinds() as $kind => $kind_name)<label><input type="checkbox" name="equipment_kinds[]" value="{{ $kind }}" @checked(isset($rm_profile['kinds'][$kind]))>{{ $kind_name }}</label>@endforeach</div></fieldset>
</div><aside class="rmcp-common"><h4>모든 용도 공통</h4>@php $rm_filter_menu = \Rhymix\Modules\Map_archive\Models\Profile::filterMenu((int)$rm_map->module_srl); @endphp
<fieldset class="rmcp-fields"><legend>지도 왼쪽 메뉴</legend>
<input type="hidden" name="usage_filter_form" value="Y">
<div class="rm-checks"><label><input type="checkbox" name="usage_filter_enabled" value="Y" @checked($rm_filter_menu['enabled'])>사이드 메뉴 표시</label></div>
<div class="rm-checks">@foreach ($rm_presets as $rm_filter_key => $rm_filter_profile)<label><input type="checkbox" name="usage_filter_items[]" value="{{ $rm_filter_key }}" @checked(in_array($rm_filter_key,$rm_filter_menu['items'],true))>{{ $rm_filter_profile['name'] }}</label>@endforeach</div>
</fieldset>
@php $rm_search = \Rhymix\Modules\Map_archive\Models\Search::config((int)$rm_map->module_srl); @endphp
<fieldset class="rmcp-fields"><legend>기록 검색</legend><input type="hidden" name="search_form" value="Y">
<div class="rm-checks"><label><input type="checkbox" name="search_enabled" value="Y" @checked($rm_search['enabled'])><span><b>검색 기능 표시</b><small>제목, 주소, 설명, 장비를 대상으로 검색합니다.</small></span></label><label><input type="checkbox" name="search_auto" value="Y" @checked($rm_search['auto'])><span><b>검색 결과 자동 흐름</b><small>목록을 한 항목씩 강조합니다. 직접 조작하면 일시정지되고, 재생 버튼으로 다시 시작합니다.</small></span></label><label><input type="checkbox" name="search_follow" value="Y" @checked($rm_search['follow'])><span><b>자동 흐름에 맞춰 지도 이동</b><small>강조 중인 핀으로 이동하고 간편보기를 자동으로 엽니다.</small></span></label></div>
<h3 class="rmcp-section-title">목록 표시 개수</h3><p class="rm-form-note">한 번에 보이는 행 수입니다. 낮은 화면에서는 지도 높이에 맞춰 줄어들며 나머지는 스크롤로 확인합니다.</p><div class="rm-search-admin-grid"><label>컴퓨터 / 태블릿 표시 개수<input type="number" name="search_desktop" min="1" max="20" value="{{ $rm_search['desktop'] }}" required></label><label>휴대폰 표시 개수<input type="number" name="search_mobile" min="1" max="10" value="{{ $rm_search['mobile'] }}" required></label></div></fieldset>
</aside></div>
<div class="rmv-panel-actions"><span class="rm-form-note">선택한 용도를 저장합니다. 숨긴 항목의 기존 저장값은 유지됩니다.</span><button type="submit" class="x_btn x_btn-primary">용도 설정 저장</button></div>
</section></form>
<section class="rm-panel rmv-form-panel rmcp-registration">
<form method="post" action="./" rx-autoform="false" class="rm-form rmv-registration-form" data-rm-registration>
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminSaveRegistration"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}">
<div class="rmcp-registration-row"><div><h3>기록 등록 권한</h3><p class="rm-form-note">관리자는 항상 등록할 수 있습니다.</p></div>
<label><span class="rmcp-sr">등록할 수 있는 사용자</span><select name="registration_mode" aria-controls="rm-registration-groups"><option value="admin" @selected($rm_registration['mode'] === 'admin')>관리자만 (기본)</option><option value="member" @selected($rm_registration['mode'] === 'member')>로그인한 사용자</option><option value="group" @selected($rm_registration['mode'] === 'group')>선택한 그룹과 관리자</option></select></label>
<button type="submit" class="x_btn x_btn-primary">등록 권한 저장</button></div>
<fieldset id="rm-registration-groups" @if ($rm_registration['mode'] !== 'group') hidden @endif><legend>등록 허용 그룹</legend><div class="rm-checks">
@forelse ($rm_groups as $group)<label><input type="checkbox" name="registration_groups[]" value="{{ $group->group_srl }}" @checked(in_array((int)$group->group_srl, $rm_registration['groups'], true))>{{ $group->title }}</label>@empty<p>등록된 그룹이 없습니다.</p>@endforelse
</div></fieldset>
</form></section>
</div></div>
