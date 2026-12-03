<?php
namespace Rhymix\Modules\Map_archive\Models;

class Usage
{
	public static function totals(?\DateTimeImmutable $now = null): array
	{
		[$day, $month] = ApiUsage::calendar('google', $now);
		$row = Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT COALESCE(SUM(CASE WHEN usage_day = ? THEN load_count ELSE 0 END), 0) AS daily, COALESCE(SUM(load_count), 0) AS monthly FROM map_archive_usage WHERE usage_day >= ? AND usage_day <= ?'), $day, $month . '01', $month . '31')->fetch(\PDO::FETCH_OBJ);
		return ['daily' => (int)$row->daily, 'monthly' => (int)$row->monthly];
	}

	public static function reserve(?object $config = null, ?\DateTimeImmutable $now = null): bool
	{
		$config ??= Config::get();
		$daily = Config::limit($config->google_daily_limit ?? 300);
		$monthly = Config::limit($config->google_monthly_limit ?? 10000);
		[$day, $month] = ApiUsage::calendar('google', $now);
		$db = Repository::db();
		$db->begin();
		try
		{
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_usage (usage_day, load_count) VALUES (?, 0) ON DUPLICATE KEY UPDATE load_count = load_count'), $month . '00');
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT load_count FROM map_archive_usage WHERE usage_day = ? FOR UPDATE'), $month . '00')->fetch(\PDO::FETCH_OBJ);
			$rows = $db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT usage_day, load_count FROM map_archive_usage WHERE usage_day >= ? AND usage_day <= ? FOR UPDATE'), $month . '01', $month . '31')->fetchAll(\PDO::FETCH_OBJ);
			$usedDay = $usedMonth = 0;
			foreach ($rows as $row)
			{
				$usedMonth += (int)$row->load_count;
				if ($row->usage_day === $day) $usedDay = (int)$row->load_count;
			}
			if ($usedDay >= $daily || $usedMonth >= $monthly)
			{
				$db->commit();
				return false;
			}
			$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_usage (usage_day, load_count) VALUES (?, 1) ON DUPLICATE KEY UPDATE load_count = load_count + 1'), $day);
			$db->commit();
			return true;
		}
		catch (\Throwable $e)
		{
			$db->rollback();
			throw $e;
		}
	}
}
