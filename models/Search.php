<?php
namespace Rhymix\Modules\Map_archive\Models;

class Search
{
	public static function config(int $map): array
	{
		$value=(array)(((array)(Config::get()->record_search ?? []))[(string)$map] ?? []);
		return ['enabled'=>($value['enabled'] ?? true)===true,'desktop'=>max(1,min(20,(int)($value['desktop'] ?? 10))),'mobile'=>max(1,min(10,(int)($value['mobile'] ?? 5))),'auto'=>($value['auto'] ?? false)===true,'follow'=>($value['follow'] ?? false)===true];
	}

	public static function keyword($value): string
	{
		if ($value===null) return '';
		if (!is_string($value) || mb_strlen($value)>80) throw new \InvalidArgumentException('검색어는 80자 이내로 입력해 주세요.');
		return trim($value);
	}

	public static function where(string $keyword): array
	{
		if ($keyword==='') return ['',[]];
		$like='%'.str_replace(['!','%','_'],['!!','!%','!_'],$keyword).'%';
		return [" AND (title LIKE ? ESCAPE '!' OR address LIKE ? ESCAPE '!' OR environment LIKE ? ESCAPE '!' OR notes LIKE ? ESCAPE '!' OR equipment LIKE ? ESCAPE '!')",array_fill(0,5,$like)];
	}

	public static function results(object $map, string $keyword, array $access, $filter, int $page): array
	{
		[$match,$args]=self::where($keyword);[$usage,$usageArgs]=Profile::filterWhere((int)$map->module_srl,$filter);
		$where='module_srl = ? AND '.$access[0].$usage.$match;
		$params=array_merge([$map->module_srl],$access[1],$usageArgs,$args);
		$db=Repository::db();
		$summary=$db->query(StorageMigration::sql('SELECT COUNT(*) AS total, MIN(latitude) AS south, MAX(latitude) AS north, MIN(longitude) AS west, MAX(longitude) AS east FROM map_archive_records WHERE ').$where,$params)->fetch(\PDO::FETCH_ASSOC);
		$total=(int)$summary['total'];$page=max(1,min(max(1,(int)ceil($total/100)),$page));
		$rows=$db->query(StorageMigration::sql('SELECT * FROM map_archive_records WHERE ').$where.' ORDER BY recorded_at DESC, record_id LIMIT 100 OFFSET '.(($page-1)*100),$params)->fetchAll(\PDO::FETCH_OBJ);
		$records=[];
		foreach($rows as $row) {
			$profile=Profile::forRecord($row);$photos=($profile['fields']['photos'] ?? true)?Photos::urls($row,$map->mid):[];
			$records[]=array_merge(['record_id'=>$row->record_id,'title'=>$row->title,'address'=>$row->address,'recorded_at'=>$row->recorded_at,'latitude'=>(float)$row->latitude,'longitude'=>(float)$row->longitude,'thumbnail'=>$photos[0]['thumb'] ?? ''],Profile::recordPin($row));
		}
		return ['records'=>$records,'total'=>$total,'page'=>$page,'more'=>$page*100<$total,'bounds'=>$total?array_map('floatval',array_intersect_key($summary,array_flip(['south','north','west','east']))):null];
	}
}
