@include ('header')
<div class="rm-admin"><section class="rm-panel"><h2>인쇄 / PDF 저장</h2><p class="rm-notice">총 {{ number_format($rm_export_count) }}건 / 기록마다 새 페이지 시작</p>
@foreach ($rm_export_parts as $part => $ids)
<form method="post" action="./" rx-autoform="false" class="rm-actions" target="_blank">
@csrf
<input type="hidden" name="module" value="admin"><input type="hidden" name="act" value="procMap_archiveAdminExportPdf"><input type="hidden" name="map_srl" value="{{ $rm_map->module_srl }}"><input type="hidden" name="export_key" value="{{ $rm_export_key }}"><input type="hidden" name="part" value="{{ $part }}">
<button type="submit" class="x_btn x_btn-primary">{{ $part * 10 + 1 }}~{{ $part * 10 + count($ids) }}번 기록 인쇄 / PDF 저장</button></form>
@endforeach
</section></div>
