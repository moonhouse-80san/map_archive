<?php
namespace Rhymix\Modules\Map_archive\Models;

class Validation
{
	public static function pin($value, string $field, bool $inherit = true): string
	{
		if (!is_string($value)) throw new \InvalidArgumentException('핀 설정을 확인해 주세요.');
		$allowed = $field === 'style' ? ['original','drop','slim','wave','microphone','binaural','record','headphones','outline','dot','video','play_outline','camera','photo','photo_outline','photo_square','photo_circle','calendar_pin','palette_pin','shopping_pin','movie_pin','coffee_pin','mic_pin','dining_pin'] : ['coral','blue','green','amber','purple','pink','mint'];
		if (($value === '' && $inherit) || in_array($value, $allowed, true)) return $value;
		throw new \InvalidArgumentException('핀 디자인과 색상을 확인해 주세요.');
	}

	public static function coordinate($value, int $limit): float
	{
		if (!is_scalar($value) || !preg_match('/^-?\d+(?:\.\d+)?$/D', trim((string)$value)) || !is_finite((float)$value) || abs((float)$value) > $limit)
		{
			throw new \InvalidArgumentException('위도 또는 경도의 범위를 확인해 주세요.');
		}
		return round((float)$value, 8);
	}

	public static function text($value, int $max, bool $required = false): string
	{
		if (!is_scalar($value)) throw new \InvalidArgumentException('입력 형식을 확인해 주세요.');
		$text = trim(str_replace(["\r\n", "\r"], "\n", (string)$value));
		if (($required && $text === '') || mb_strlen($text) > $max) throw new \InvalidArgumentException('필수 항목과 입력 길이를 확인해 주세요.');
		return $text;
	}

	public static function ids($value): array
	{
		if (!is_array($value)) return [];
		return array_values(array_unique(array_filter($value, static fn($id) => is_string($id) && preg_match('/^[a-f0-9]{32}$/D', $id))));
	}

	public static function record(object $vars, array $equipment, array $groups, array $profile = [], bool $defaultDate = false): array
	{
		$visibility = (string)($vars->visibility ?? 'private');
		if (!in_array($visibility, ['public', 'member', 'group', 'admin', 'private'], true)) throw new \InvalidArgumentException('공개 범위를 확인해 주세요.');
		$selected = array_values(array_unique(array_map('intval', (array)($vars->group_ids ?? []))));
		$selected = array_values(array_intersect($selected, array_map('intval', array_keys($groups))));
		if ($visibility === 'group' && !$selected) throw new \InvalidArgumentException('공개할 그룹을 선택해 주세요.');
		$omit=$vars->record_date_omitted ?? '';
        if(!is_string($omit)||!in_array($omit,['','Y','N'],true)) throw new \InvalidArgumentException('일시 기록 선택을 확인해 주세요.');
        $date = $omit==='Y' ? '' : self::text($vars->recorded_at ?? '', 19);
		if ($date === '' && $defaultDate && $omit!=='Y') $date = date('Y-m-d H:i');
		if ($date !== '')
		{
			$date = str_replace('T', ' ', $date);
			$parsed = \DateTimeImmutable::createFromFormat('!Y-m-d H:i', $date);
			if (!$parsed || $parsed->format('Y-m-d H:i') !== $date) throw new \InvalidArgumentException('일시 형식을 확인해 주세요.');
		}
		$title = self::text($vars->title ?? '', 150, ($profile['preset'] ?? '') !== 'photo');
		if ($title === '') $title = '사진 기록' . ($date !== '' ? ' ' . $date : '');
		$chosen = self::ids($vars->equipment_ids ?? []);
		$snapshot = [];
		foreach ($chosen as $id)
		{
			if (!isset($equipment[$id])) throw new \InvalidArgumentException('선택한 장비를 확인해 주세요.');
			$snapshot[] = $equipment[$id];
		}
		$extra = $vars->photo_equipment ?? [];
		if (!is_array($extra)) throw new \InvalidArgumentException('사진 장비 정보를 확인해 주세요.');
		if ($extra && ($profile['preset'] ?? '') === 'photo' && !empty($profile['equipment']))
		{
			foreach ($extra as $kind => $name)
			{
				if (!in_array($kind, ['camera', 'lens'], true) || !isset($profile['kinds'][$kind])) throw new \InvalidArgumentException('사진 장비 분류를 확인해 주세요.');
				$name = self::text($name, 150, true);
				$duplicate = false;
				foreach ($snapshot as $item) if ($item['kind'] === $kind && mb_strtolower(trim($item['name'])) === mb_strtolower($name)) $duplicate = true;
				if (!$duplicate) $snapshot[] = ['equipment_id'=>md5('photo:' . $kind . ':' . $name), 'kind'=>$kind, 'name'=>$name, 'origin'=>'photo'];
			}
		}
		$media = self::text($vars->media_url ?? '', 2048);
		AudioSource::parse($media);
		return [
			'pin_style' => self::pin($vars->pin_style ?? '', 'style'),
			'pin_color' => self::pin($vars->pin_color ?? '', 'color'),
			'media_url' => $media,
			'media_public' => $media !== '' && ($vars->media_public ?? 'N') === 'Y' ? 'Y' : 'N',
			'title' => $title,
			'latitude' => self::coordinate($vars->latitude ?? '', 90),
			'longitude' => self::coordinate($vars->longitude ?? '', 180),
			'recorded_at' => $date,
			'environment' => self::text($vars->environment ?? '', 500),
			'notes' => self::text($vars->notes ?? '', 2000),
			'equipment' => json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
			'visibility' => $visibility,
			'group_ids' => $visibility === 'group' ? '|' . implode('|', $selected) . '|' : '',
		];
	}
}
