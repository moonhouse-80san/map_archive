<?php
namespace Rhymix\Modules\Map_archive\Models;

class PrintDocument
{
	public static function render(array $records, string $path): string
	{
		$escape = static fn($value) => htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
		$body = '';
		foreach ($records as $record) $body .= self::section($record);
		return '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>지도 아카이브 인쇄</title><link rel="stylesheet" href="' . $escape($path . 'assets/print.css') . '"><script src="' . $escape($path . 'assets/print.js') . '" defer></script></head><body><header class="ma-print-toolbar"><strong>인쇄 / PDF 저장</strong><span>총 ' . count($records) . '건</span><button type="button" data-ma-print>인쇄 / PDF 저장</button><p>인쇄 창에서 프린터 또는 PDF 저장을 선택해 주세요.</p><p data-ma-print-status role="status"></p></header><main>' . $body . '</main></body></html>';
	}

	public static function section(object $record): string
	{
		$escape = static fn($value) => htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
		$profile = Profile::forRecord($record);
		$fields = [];
		if ($profile['fields']['date']) $fields[$profile['date']] = $record->recorded_at;
		$fields['주소'] = $record->address ?? '';
		$fields['GPS'] = $record->latitude . ', ' . $record->longitude;
		if ($profile['fields']['environment']) $fields[$profile['environment']] = $record->environment;
		$equipment = json_decode($record->equipment, true) ?: [];
		foreach ($profile['equipment'] ? $profile['kinds'] : [] as $key => $label)
		{
			$fields[$label] = implode(', ', array_column(array_filter($equipment, static fn($item) => $item['kind'] === $key), 'name'));
		}
		if ($profile['fields']['notes']) $fields[$profile['notes']] = $record->notes;
		$fields['공개 범위'] = ['public'=>'전체 공개', 'member'=>'로그인 사용자 공개', 'group'=>'선택 그룹 공개', 'admin'=>'관리자 공개', 'private'=>'비공개'][$record->visibility] ?? '';
		$html = '<article class="ma-print-record"><div class="ma-print-heading">' . $escape($profile['heading']) . '</div>';
		if ($profile['fields']['title']) $html .= '<h1>' . $escape($record->title) . '</h1>';
		$images = '';
		foreach ($profile['fields']['photos'] ? Photos::decode($record->photos ?? '') : [] as $photo)
		{
			$file = Photos::path($photo['id'], true);
			if (!is_file($file)) continue;
			$type = getimagesize($file)['mime'] ?? '';
			if (!in_array($type, ['image/jpeg','image/png','image/webp','image/gif'], true)) continue;
			$bytes = file_get_contents($file);
			if ($bytes !== false) $images .= '<img alt="기록 사진" src="data:' . $type . ';base64,' . base64_encode($bytes) . '">';
		}
		if ($images !== '') $html .= '<div class="ma-print-photos">' . $images . '</div>';
		foreach ($fields as $label => $value)
		{
			if ((string)$value === '') continue;
			$html .= '<section class="ma-print-field"><h2>' . $escape($label) . '</h2><p>' . $escape($value) . '</p></section>';
		}
		return $html . '</article>';
	}
}
