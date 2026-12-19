@load ('driving.js', 'body')
@load ('driving.css')
@load ('mobile-map.css')
@load ('mobile-map.js', 'body')
@load ('usage-filter.css')
@load ('usage-filter.js', 'body')
@load ('search.css')
@load ('search.js', 'body')
@load ('stream-life.css')
@load ('stream-data.js', 'body')
@load ('stream-geometry.js', 'body')
@load ('stream-life.js', 'body')
@load ('airport-effects.css')
@load ('airport-data.js', 'body')
@load ('airport-motion.js', 'body')
@load ('airport-effects.js', 'body')
@load ('rider.css')
@load ('rider-data.js', 'body')
@load ('rider.js', 'body')
@load ('effects.css')
@load ('flight.js', 'body')
@load ('effects.js', 'body')
@load ('fullscreen.css')
@load ('fullscreen.js', 'body')
@load ('overlay.js', 'body')
@load ('extras.css')
@load ('extras.js', 'body')
@load ('pins.css')
@load ('pins.js', 'body')
@load ('tag-layer.js', 'body')
@load ('occluded-pins.js', 'body')
@load ('map.css')
@load ('naver-dark.css')
@load ('naver-dark.css')
@load ('media.css')
@load ('media.js', 'body')
@load ('ipad-pinch.js', 'body')
@load ('providers.js', 'body')
@load ('datetime.css')
@load ('datetime.js', 'body')
@load ('mobile-input.css')
@load ('mobile-input.js', 'body')
@load ('editor.js', 'body')
@load ('location.js', 'body')
@load('map-search.css')
@load('map-search.js', 'body')
@load ('manage.js', 'body')
@load ('record-card.css')
@load ('record-card.js', 'body')
@load ('map.js', 'body')
@load ('glass-controls.css')
@load ('banner.css')
@load ('banner.js', 'body')
@load ('participants.css')
@load ('participants.js', 'body')
<form hidden data-driving-token>@csrf</form><section data-focus-record="{{ $rm_focus->record_id ?? '' }}" data-focus-lat="{{ $rm_focus->latitude ?? '' }}" data-focus-lng="{{ $rm_focus->longitude ?? '' }}" class="recording-map" style="--rm-compact-opacity:{{ $rm_config->popup_compact_opacity / 100 }};--rm-detail-opacity:{{ $rm_config->popup_detail_opacity / 100 }};--rm-youtube-opacity:{{ $rm_config->youtube_opacity / 100 }};--rm-sound-opacity:{{ $rm_config->sound_opacity / 100 }};--rm-pin-scale:{{ \Rhymix\Modules\Map_archive\Models\Config::markerScale($rm_config->pin_size) }};--rm-cluster-scale:{{ \Rhymix\Modules\Map_archive\Models\Config::markerScale($rm_config->cluster_size) }}" data-admin-editor="{{ isset($rm_admin_editor_id) ? 'Y' : 'N' }}" data-admin-record-id="{{ $rm_admin_editor_id ?? '' }}" data-rm-filter-menu="{{ json_encode(\Rhymix\Modules\Map_archive\Models\Profile::filterMenu((int)$rm_map->module_srl)) }}" data-rm-search="{{ json_encode(\Rhymix\Modules\Map_archive\Models\Search::config((int)$rm_map->module_srl)) }}" data-rm-map data-driving-enabled="{{ (($rm_config->provider === 'naver' && $rm_config->driving_enabled === 'Y' && $rm_config->driving_secret !== '') || ($rm_config->provider === 'kakao' && $rm_config->kakao_route_enabled === 'Y' && $rm_config->kakao_route_key !== '' && count($rm_config->kakao_route_modes))) ? 'Y' : 'N' }}" data-route-modes="{{ json_encode($rm_config->provider === 'kakao' ? $rm_config->kakao_route_modes : ['car']) }}" data-driving-url="{{ getNotEncodedUrl('', 'mid', $rm_map->mid, 'act', 'procMap_archiveDriving') }}" data-driving-map="{{ $rm_map->module_srl }}" data-ma-participants="{{ json_encode($rm_participants ?? []) }}" data-rm-effects="{{ json_encode(\Rhymix\Modules\Map_archive\Models\Effects::get((int)$rm_map->module_srl)) }}" data-pin-style="{{ $rm_config->pin_style }}" data-pin-color="{{ $rm_config->pin_color }}" data-available="{{ $rm_available ? 'Y' : 'N' }}" data-provider="{{ $rm_config->provider }}" data-api-key="{{ $rm_config->provider === 'naver' ? $rm_config->naver_client_id : ($rm_config->provider === 'kakao' ? $rm_config->kakao_key : $rm_config->api_key) }}" data-naver-gray-style="{{ $rm_config->naver_gray_style }}" data-naver-dark-style="{{ $rm_config->naver_dark_style }}" data-naver-reserve="{{ getNotEncodedUrl('', 'mid', $rm_map->mid, 'act', 'dispMap_archiveIndex', 'rm_naver_reserve', 'Y') }}" data-naver-zoom="{{ $rm_config->naver_zoom }}" data-kakao-level="{{ $rm_config->kakao_level }}" data-map-id="{{ $rm_config->map_id }}" data-latitude="{{ $rm_config->latitude }}" data-longitude="{{ $rm_config->longitude }}" data-zoom="{{ $rm_config->zoom }}" data-height="{{ $rm_config->height }}" data-endpoint="{{ getNotEncodedUrl('', 'mid', $rm_map->mid, 'act', 'dispMap_archivePoints') }}" data-detail="{{ getNotEncodedUrl('', 'mid', $rm_map->mid, 'act', 'dispMap_archiveDetail') }}">
@if ($rm_can_create || $rm_admin)
<div class="rm-toolbar">@if ($rm_admin && isset($rm_settings_url) && !isset($rm_admin_editor_id))<a class="rm-admin-settings" href="{{ $rm_settings_url }}" data-rm-settings aria-haspopup="dialog" aria-label="관리자 설정" title="관리자 설정"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6.5a5 5 0 0 0-6.6 6.6L3 18a2.1 2.1 0 0 0 3 3l4.9-4.9a5 5 0 0 0 6.6-6.6l-3 3-3-3z"/></svg></a>@endif@if ($rm_can_create)<button type="button" data-rm-create>기록 등록</button>@endif @if ($rm_admin)<a href="{{ $rm_manage_url }}" data-rm-manage aria-haspopup="dialog">기록 관리</a>@endif</div>
@endif
@if (\Rhymix\Modules\Map_archive\Models\Effects::get((int)$rm_map->module_srl)['stream'] || \Rhymix\Modules\Map_archive\Models\Effects::get((int)$rm_map->module_srl)['airport_incheon'] || \Rhymix\Modules\Map_archive\Models\Effects::get((int)$rm_map->module_srl)['airport_gimpo'] || \Rhymix\Modules\Map_archive\Models\Effects::get((int)$rm_map->module_srl)['rider'])
<a class="ma-stream-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" aria-label="지리 데이터 OpenStreetMap 기여자, ODbL">지리 데이터 © OpenStreetMap / ODbL</a>
@endif
@if ($rm_can_create)
@include ('editor')
@endif
<button type="button" class="rm-fullscreen-control" data-rm-fullscreen aria-label="지도 전체 화면" title="지도 전체 화면" aria-pressed="false"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path class="rm-fullscreen-enter" d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/><path class="rm-fullscreen-exit" d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/></svg></button>
<div class="rm-canvas" aria-label="위치 기록 지도"></div>
@if (!isset($rm_admin_editor_id))<div class="ma-banner-host" data-ma-banner="{{ json_encode(\Rhymix\Modules\Map_archive\Models\Banner::display($rm_map)) }}"></div>@endif
<button type="button" class="rm-location-control" data-rm-locate aria-label="현재 위치 표시" title="현재 위치 표시" aria-pressed="false" hidden><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 1v6m0 10v6M1 12h6m10 0h6"></path><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"></circle></svg></button>
@php $rm_search_ready = $rm_config->provider === 'naver' ? ($rm_config->naver_search_enabled === 'Y' && $rm_config->naver_search_id !== '' && $rm_config->naver_search_secret !== '') : ($rm_config->provider === 'kakao' ? ($rm_config->kakao_search_enabled === 'Y' && $rm_config->kakao_key !== '') : ($rm_config->provider === 'google' && $rm_config->google_search_enabled === 'Y' && $rm_config->api_key !== '')); @endphp
@php $rm_search_geo = $rm_config->provider === 'kakao' || ($rm_config->provider === 'naver' && $rm_config->naver_address_enabled === 'Y') || ($rm_config->provider === 'google' && $rm_config->google_address_enabled === 'Y'); @endphp
@if ($rm_search_ready)
<div class="rm-psearch" data-rm-psearch data-search-url="{{ getNotEncodedUrl('', 'mid', $rm_map->mid, 'act', 'procMap_archiveSearch') }}" data-search-map="{{ $rm_map->module_srl }}" data-search-geo="{{ $rm_search_geo ? 'Y' : 'N' }}" data-search-provider="{{ $rm_config->provider }}" hidden>
<ul class="rm-psearch-results" data-rm-psearch-results hidden></ul>
<p class="rm-psearch-note" data-rm-psearch-note role="status" hidden></p>
<form class="rm-psearch-panel" data-rm-psearch-form role="search" hidden><input type="search" name="rm_search_text" maxlength="80" placeholder="장소·주소 검색" aria-label="장소 또는 주소 검색" autocomplete="off" enterkeyhint="search"><button type="submit" class="rm-psearch-go" aria-label="검색"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg></button><button type="button" class="rm-psearch-close" data-rm-psearch-close aria-label="검색 닫기" title="검색 닫기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></form>
<button type="button" class="rm-psearch-toggle" data-rm-psearch-toggle aria-label="장소 검색" title="장소 검색" aria-expanded="false"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg></button>
</div>
@endif
<p class="rm-status" role="status" hidden></p>
</section>

