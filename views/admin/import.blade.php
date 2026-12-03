@include ('header')
@load ('backup.css')
<div class="rm-admin ma-transfer"><div class="rmv-pagehead"><div><h2>기록 가져오기</h2><p>지도 아카이브 ZIP 백업을 확인한 뒤 이 지도에 기록을 등록합니다.</p></div><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminRecords', 'map_srl', $rm_map->module_srl) }}">기록 목록</a></div>
@if ($ma_import_result)
<p class="rm-notice" role="status">가져오기 종료 / 등록 {{ $ma_import_result['imported'] }}건, 중복 건너뛰기 {{ $ma_import_result['skipped'] }}건. 등록된 기록은 유지됩니다.</p>
@endif
<section class="rm-panel"><h3>백업 파일 선택</h3><form method="post" action="./" enctype="multipart/form-data" rx-autoform="false">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminPreviewImport"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}">
<label class="ma-transfer-file">지도 아카이브 백업 ZIP<input type="file" name="backup_file" accept=".zip,application/zip" required></label><p class="rm-notice">한 파일 최대 {{ number_format($ma_upload_limit / 1048576, 1) }}MB. 분할 백업은 ZIP별로 가져와 주세요. 파일 선택 후 무결성과 중복을 확인하며, 미리보기 단계에서는 기록을 등록하지 않습니다.</p><p class="rm-notice">대상 지도: {{ $rm_map->browser_title }}. 지도 기본 설정과 API 키는 변경하지 않습니다.</p><div class="rm-actions"><button type="submit" class="x_btn x_btn-primary">파일 확인 / 미리보기</button></div>
</form></section></div>
