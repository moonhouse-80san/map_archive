<?php
namespace Rhymix\Modules\Map_archive\Models;

class NaverUsage
{
	public static function totals(?\DateTimeImmutable $now = null): array
	{
		[$day,$month]=ApiUsage::calendar('naver',$now);
		$row=Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT COALESCE(SUM(CASE WHEN usage_day = ? THEN load_count ELSE 0 END),0) AS daily, COALESCE(SUM(load_count),0) AS monthly FROM map_archive_api_usage WHERE provider = ? AND usage_day >= ? AND usage_day <= ?'), $day,'naver',$month.'01',$month.'31')->fetch(\PDO::FETCH_OBJ);
		return ['daily'=>(int)$row->daily,'monthly'=>(int)$row->monthly];
	}

	public static function reserve(object $config, ?\DateTimeImmutable $now = null): bool
	{
		if(!ApiUsage::ready()) return false;
		[$day,$month]=ApiUsage::calendar('naver',$now);
		$db=Repository::db();$lock=hash('sha256','naver:lock:'.$month);$credential=ApiUsage::identity('naver',$config->naver_client_id);$id=hash('sha256',$credential.':'.$day);$time=gmdate('YmdHis');
		$db->begin();
		try
		{
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_api_usage (usage_id,provider,credential_hash,usage_day,load_count,first_seen,updated_at) VALUES (?,?,?,?,0,?,?) ON DUPLICATE KEY UPDATE usage_id = usage_id'),$lock,'naver',hash('sha256','naver:lock'),$month.'00',$time,$time);
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT usage_id FROM map_archive_api_usage WHERE usage_id = ? FOR UPDATE'),$lock)->fetchColumn();
			$rows=$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT usage_day,load_count FROM map_archive_api_usage WHERE provider = ? AND usage_day >= ? AND usage_day <= ? FOR UPDATE'),'naver',$month.'01',$month.'31')->fetchAll(\PDO::FETCH_OBJ);$daily=$monthly=0;
			foreach($rows as $row){$monthly+=(int)$row->load_count;if($row->usage_day===$day)$daily+=(int)$row->load_count;}
			if($daily>=Config::limit($config->naver_daily_limit) || $monthly>=Config::limit($config->naver_monthly_limit)){$db->commit();return false;}
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_api_usage (usage_id,provider,credential_hash,usage_day,load_count,first_seen,updated_at) VALUES (?,?,?,?,1,?,?) ON DUPLICATE KEY UPDATE load_count = load_count + 1, updated_at = VALUES(updated_at)'),$id,'naver',$credential,$day,$time,$time);
			$db->commit();return true;
		}
		catch(\Throwable $e){$db->rollback();throw $e;}
	}
}
