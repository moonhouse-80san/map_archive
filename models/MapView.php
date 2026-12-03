<?php
namespace Rhymix\Modules\Map_archive\Models;

class MapView
{
	public const KEYS=['latitude','longitude','height','zoom','naver_zoom','kakao_level'];

	public static function freeze(object $config): object
	{
		$config->map_views=(array)($config->map_views ?? []);
		foreach(Repository::maps() as $map){$key=(string)$map->module_srl;if(!isset($config->map_views[$key]))$config->map_views[$key]=array_intersect_key((array)$config,array_flip(self::KEYS));}
		return $config;
	}

	public static function normalize(object $vars, string $provider): array
	{
		$height=filter_var($vars->height ?? null,FILTER_VALIDATE_INT);$zoom=filter_var($vars->view_zoom ?? null,FILTER_VALIDATE_INT);
		[$min,$max]=$provider==='naver'?[6,20]:($provider==='kakao'?[5,18]:[2,21]);
		if($height===false || $height<320 || $height>1600 || $zoom===false || $zoom<$min || $zoom>$max)throw new \InvalidArgumentException('지도 높이와 확대 수준의 범위를 확인해 주세요.');
		return ['latitude'=>Validation::coordinate($vars->latitude ?? '',90),'longitude'=>Validation::coordinate($vars->longitude ?? '',180),'height'=>$height,'zoom'=>$zoom,'naver_zoom'=>max(6,min(20,$zoom)),'kakao_level'=>max(1,min(14,19-$zoom))];
	}

	public static function save(int $map, object $vars): object
	{
		$current=Config::forMap($map);$value=self::normalize($vars,$current->provider);
		$config=self::freeze(Config::get());$config->map_views[(string)$map]=$value;
		return \ModuleController::getInstance()->insertModuleConfig('map_archive',$config);
	}
}
