<?php
namespace Rhymix\Modules\Map_archive\Models;

class Effects
{
	public static function defaults(): array
	{
		return ['balloon' => false, 'plane' => false, 'fireworks' => false, 'stream' => false, 'airport_incheon' => false, 'airport_gimpo' => false, 'rider' => false, 'mobile' => false, 'balloon_count' => 1, 'plane_count' => 1, 'speed' => 'slow'];
	}

	public static function get(int $map): array
	{
		$settings = (array)(Config::get()->map_effects ?? []);
		$stored = (array)($settings[(string)$map] ?? []);
		$result = self::defaults();
		foreach (['balloon', 'plane', 'fireworks', 'stream', 'airport_incheon', 'airport_gimpo', 'rider', 'mobile'] as $key) $result[$key] = ($stored[$key] ?? false) === true;
		foreach (['balloon_count', 'plane_count'] as $key) if (in_array($stored[$key] ?? null, [1, 2, 3], true)) $result[$key] = $stored[$key];
		if (in_array($stored['speed'] ?? '', ['slow', 'normal', 'fast'], true)) $result['speed'] = $stored['speed'];
		return $result;
	}

	public static function normalize(object $vars): array
	{
		$result = self::defaults();
		foreach (['balloon', 'plane', 'fireworks', 'stream', 'airport_incheon', 'airport_gimpo', 'rider', 'mobile'] as $key)
		{
			$value = $vars->{'effect_' . $key} ?? '';
			if (!in_array($value, ['', 'Y'], true)) throw new \InvalidArgumentException('효과 사용 설정을 확인해 주세요.');
			$result[$key] = $value === 'Y';
		}
		foreach (['balloon_count', 'plane_count'] as $key)
		{
			$value = $vars->{'effect_' . $key} ?? '';
			if (!in_array($value, ['1', '2', '3', 1, 2, 3], true)) throw new \InvalidArgumentException('비행 장식은 종류별로 1~3개를 선택해 주세요.');
			$result[$key] = (int)$value;
		}
		$result['speed'] = $vars->effect_speed ?? '';
		if (!in_array($result['speed'], ['slow', 'normal', 'fast'], true)) throw new \InvalidArgumentException('이동 속도를 선택해 주세요.');
		return $result;
	}

	public static function save(int $map, object $vars): object
	{
		$value = self::normalize($vars);
		$config = (object)(array)\ModuleModel::getModuleConfig('map_archive');
		$config->map_effects = (array)($config->map_effects ?? []);
		$config->map_effects[(string)$map] = $value;
		return \ModuleController::getInstance()->insertModuleConfig('map_archive', $config);
	}
}
