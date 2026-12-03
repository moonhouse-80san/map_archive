@include ('header')
@load ('backup.css')
<div class="rm-admin ma-transfer"><div class="rmv-pagehead"><div><h2>기록 백업</h2><p>기록 내용과 사진 원본, 장비 정보, 용도별 항목과 핀 설정을 ZIP으로 저장합니다.</p></div><a class="x_btn" href="{{ getUrl('', 'module', 'admin', 'act', 'dispMap_archiveAdminRecords', 'map_srl', $rm_map->module_srl) }}">기록 목록</a></div><section class="rm-panel"><h3>총 {{ number_format($ma_backup['count']) }}건 / {{ count($ma_backup['parts']) }}개 ZIP</h3><p class="rm-notice">분할된 ZIP은 각각 독립적으로 가져올 수 있습니다. 외부 파일 링크는 주소만 포함하며 실제 외부 파일은 포함하지 않습니다.</p><p class="rm-notice">비공개 기록과 위치 정보도 포함됩니다. 백업 파일을 안전하게 보관해 주세요.</p><div class="ma-backup-parts">
@foreach ($ma_backup['parts'] as $ma_part => $ma_chunk)
<form method="post" action="./" rx-autoform="false" data-rm-export>
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminDownloadBackup"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="backup_key" value="{{ $ma_backup_key }}"><input type="hidden" name="part" value="{{ $ma_part }}">
<button type="submit" class="x_btn x_btn-primary">ZIP {{ $ma_part + 1 }} 다운로드 / {{ count($ma_chunk['ids']) }}건</button><small>예상 {{ number_format($ma_chunk['bytes'] / 1048576, 1) }}MB</small>
</form>
@endforeach
</div></section></div>
