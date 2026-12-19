@include ('header')
@load ('effects.css')
@load ('../../skins/default/stream-life.css')
@load ('../../skins/default/stream-data.js', 'body')
@load ('../../skins/default/stream-geometry.js', 'body')
@load ('../../skins/default/stream-life.js', 'body')
@load ('../../skins/default/airport-effects.css')
@load ('../../skins/default/airport-data.js', 'body')
@load ('../../skins/default/airport-motion.js', 'body')
@load ('../../skins/default/airport-effects.js', 'body')
@load ('../../skins/default/rider.css')
@load ('../../skins/default/rider-data.js', 'body')
@load ('../../skins/default/rider.js', 'body')
@load ('../../skins/default/effects.css')
@load ('../../skins/default/flight.js', 'body')
@load ('../../skins/default/effects.js', 'body')
@load ('effects.js', 'body')
@load ('admin-redesign.css')
@load ('map-panels-redesign.css')
<div class="rm-admin rmv ma-effects-settings rm-admin-redesign rm-panel-redesign">
<div class="rmv-breadcrumb">모듈 관리 <span>›</span> 지도 관리 <span>›</span> 화면 효과</div>
<div class="rmv-pagehead"><div><h2>화면 효과</h2><p>{{ $rm_map->browser_title }} 지도에 표시할 장식과 저장 효과를 설정합니다.</p></div><div class="rmv-pageactions"><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminMaps') }}">지도 관리</a></div></div>
<div class="ma-effects-grid">
<form method="post" action="./" rx-autoform="false" class="rm-panel rm-form" data-ma-effects-form>
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminSaveEffects"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}">
<div class="rmrd-card-heading"><h2>표시 설정</h2></div><div class="rmrd-card-body"><section class="rmrd-section"><h3>지도 위 장식</h3><div class="ma-effects-option"><label><input type="checkbox" name="effect_balloon" value="Y" @checked($rm_effects['balloon'])><span data-ma-effect-icon="balloon" aria-hidden="true"></span>열기구</label><label class="ma-effects-count">개수<select name="effect_balloon_count">@foreach ([1,2,3] as $ma_count)<option value="{{ $ma_count }}" @selected($rm_effects['balloon_count'] === $ma_count)>{{ $ma_count }}개</option>@endforeach</select></label></div>
<div class="ma-effects-option"><label><input type="checkbox" name="effect_plane" value="Y" @checked($rm_effects['plane'])><span data-ma-effect-icon="plane" aria-hidden="true"></span>프로펠러 비행기</label><label class="ma-effects-count">개수<select name="effect_plane_count">@foreach ([1,2,3] as $ma_count)<option value="{{ $ma_count }}" @selected($rm_effects['plane_count'] === $ma_count)>{{ $ma_count }}개</option>@endforeach</select></label></div>
<div class="ma-effects-option"><label>이동 속도<select name="effect_speed"><option value="slow" @selected($rm_effects['speed'] === 'slow')>느림</option><option value="normal" @selected($rm_effects['speed'] === 'normal')>보통</option><option value="fast" @selected($rm_effects['speed'] === 'fast')>빠름</option></select></label></div></section><section class="rmrd-section"><h3>지역 효과</h3><div class="ma-effects-option"><label><input type="checkbox" name="effect_stream" value="Y" @checked($rm_effects['stream'])>청계천 생태 애니메이션</label></div>
<div class="ma-effects-option"><label><input type="checkbox" name="effect_airport_incheon" value="Y" @checked($rm_effects['airport_incheon'])>인천국제공항 여객기</label></div>
<div class="ma-effects-option"><label><input type="checkbox" name="effect_airport_gimpo" value="Y" @checked($rm_effects['airport_gimpo'])>김포국제공항 여객기</label></div>
<div class="ma-effects-option"><label><input type="checkbox" name="effect_rider" value="Y" @checked($rm_effects['rider'])>라이더</label></div></section><section class="rmrd-section"><h3>저장 효과</h3><div class="ma-effects-option"><label><input type="checkbox" name="effect_fireworks" value="Y" @checked($rm_effects['fireworks'])>새 기록 저장 시 작은 폭죽</label></div></section><section class="rmrd-section"><h3>표시 환경</h3><div class="ma-effects-option"><label><input type="checkbox" name="effect_mobile" value="Y" @checked($rm_effects['mobile'])>휴대폰·태블릿에서도 효과 표시</label></div></section></div><div class="ma-effects-save"><span>선택한 효과를 저장하면 지도에 적용됩니다.</span><button type="submit" class="x_btn x_btn-primary">화면 효과 저장</button></div>
</form>
<section class="rm-panel rmrd-effects-preview"><div class="rmrd-card-heading"><h2>미리보기</h2></div><div class="rmrd-card-body"><label class="ma-airport-preview-picker">공항 미리보기<select data-ma-airport-preview aria-label="미리보기 공항"><option value="incheon">인천국제공항</option><option value="gimpo">김포국제공항</option></select></label><div class="recording-map ma-effects-preview" data-ma-effects-preview><div class="rm-canvas"><span class="ma-preview-label">효과 미리보기</span><span class="ma-preview-pin" data-rm-effect-record="preview" style="left:55%;top:64%"></span><span class="ma-preview-pin ma-preview-pin-alt" data-rm-effect-record="preview-alt" style="left:28%;top:72%"></span></div></div><div class="ma-effects-preview-tools"><p data-ma-effects-note role="status"></p><button type="button" class="x_btn" data-ma-effects-burst>폭죽 미리보기</button></div><p class="rm-form-note">선택한 효과를 저장 전에 확인할 수 있습니다. 공항 미리보기는 지상 이동 시간을 줄여 재생합니다. 모바일 표시 설정과 별도로 동작하며 실제 기록을 등록하지 않습니다.</p></div></section>
</div>
</div>
<p class="rm-form-note ma-stream-source">청계천·공항 지리 데이터 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> / <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a></p>
