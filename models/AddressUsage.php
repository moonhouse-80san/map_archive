<?php
namespace Rhymix\Modules\Map_archive\Models;

class AddressUsage
{
	public static function limits(object $config, string $provider, string $service): array
	{
		if (!in_array($provider, ['naver','kakao','google'], true) || !in_array($service, ['geo','rev','car','search','trn','wlk','bik'], true)) throw new \InvalidArgumentException('주소 API를 확인해 주세요.');
		$default = $service==='search' ? ($provider==='naver' ? [24000,720000] : ($provider==='google' ? [90,2900] : [95000,2900000])) : (in_array($service,['car','trn','wlk','bik'],true) ? ($provider==='kakao'?($service==='car'?[9900,290000]:[900,27000]):[1900,59000]) : ($provider === 'google' ? [90, 2900] : [95000, 2900000]));
		$value = ((array)($config->address_limits ?? []))[$provider . '_' . $service] ?? $default;
		return [Config::limit($value[0]), Config::limit($value[1])];
	}

	public static function totals(string $provider, string $service): array
	{
		[$day,$month] = ApiUsage::calendar($provider);
		$row = Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT COALESCE(SUM(CASE WHEN usage_day = ? THEN load_count ELSE 0 END),0) AS daily, COALESCE(SUM(load_count),0) AS monthly, MIN(first_seen) AS first_seen, MAX(updated_at) AS updated_at FROM map_archive_api_usage WHERE provider = ? AND usage_day >= ? AND usage_day <= ?'), $day, $provider . '_' . $service, $month . '01', $month . '31')->fetch(\PDO::FETCH_OBJ);
		return (array)$row;
	}

	public static function reserve(object $config, string $service): bool
	{
		$provider = $config->provider;
		[$dailyLimit,$monthlyLimit] = self::limits($config,$provider,$service);
		if (!ApiUsage::ready()) throw new \RuntimeException('API 사용량 집계 테이블을 확인하지 못했습니다. 관리자에게 문의해 주세요.');
		[$day,$month] = ApiUsage::calendar($provider);
		$code = $provider . '_' . $service;
		$db = Repository::db();
		$lock = hash('sha256',$code . ':lock:' . $month);
		$id = hash('sha256',$code . ':' . $day);
		$time = gmdate('YmdHis');
		$db->begin();
		try
		{
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_api_usage (usage_id,provider,credential_hash,usage_day,load_count,first_seen,updated_at) VALUES (?,?,?,?,0,?,?) ON DUPLICATE KEY UPDATE usage_id = usage_id'), $lock,$code,hash('sha256',$code),$month . '00',$time,$time);
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT usage_id FROM map_archive_api_usage WHERE usage_id = ? FOR UPDATE'),$lock)->fetchColumn();
			$rows = $db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT usage_day,load_count FROM map_archive_api_usage WHERE provider = ? AND usage_day >= ? AND usage_day <= ? FOR UPDATE'),$code,$month . '01',$month . '31')->fetchAll(\PDO::FETCH_OBJ);
			$daily = $monthly = 0;
			foreach ($rows as $row) { $monthly += (int)$row->load_count; if ($row->usage_day === $day) $daily += (int)$row->load_count; }
			if ($daily >= $dailyLimit || $monthly >= $monthlyLimit) { $db->commit(); return false; }
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_api_usage (usage_id,provider,credential_hash,usage_day,load_count,first_seen,updated_at) VALUES (?,?,?,?,1,?,?) ON DUPLICATE KEY UPDATE load_count = load_count + 1, updated_at = VALUES(updated_at)'), $id,$code,hash('sha256',$code),$day,$time,$time);
			$db->commit();
			return true;
		}
		catch (\Throwable $e) { $db->rollback(); throw $e; }
	}
}
