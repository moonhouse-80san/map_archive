<?php
namespace Rhymix\Modules\Map_archive\Models;

class MapLifecycle
{
	public static function snapshot(int $source): array
	{
		$hash = hash_init('sha256');
		$counts = [];
		foreach (['records' => 'record_id', 'equipment' => 'equipment_id'] as $kind => $key)
		{
			$counts[$kind] = 0;
			$stmt = Repository::db()->query('SELECT * FROM map_archive_' . $kind . ' WHERE module_srl = ? ORDER BY ' . $key, $source);
			while ($row = $stmt->fetch(\PDO::FETCH_ASSOC))
			{
				hash_update($hash, $kind . json_encode($row, JSON_THROW_ON_ERROR));
				$counts[$kind]++;
			}
		}
		$trash = Trash::rows($source);
		$counts['trash'] = count($trash);
		hash_update($hash, Trash::fingerprint($trash));
		return $counts + ['fingerprint' => hash_final($hash)];
	}

	public static function remove(int $source, int $target, string $mid, string $fingerprint, callable $delete): array
	{
		if ($source < 1 || $target < 0 || $source === $target) throw new \InvalidArgumentException('이전 대상 지도를 확인해 주세요.');
		$db = Repository::db();
		$db->query('SELECT 1')->fetchAll();
		$db->begin();
		try
		{
			if (!$db->getHandle()->inTransaction()) throw new \RuntimeException('데이터베이스 트랜잭션을 시작하지 못했습니다.');
			$maps = $db->query('SELECT * FROM modules WHERE module_srl IN (?, ?) ORDER BY module_srl FOR UPDATE', $source, $target)->fetchAll(\PDO::FETCH_OBJ);
			$byId = [];
			foreach ($maps as $map) $byId[(int)$map->module_srl] = $map;
			$from = $byId[$source] ?? null;
			$to = $byId[$target] ?? null;
			if (!$from || $from->module !== 'map_archive' || $from->mid !== $mid) throw new \InvalidArgumentException('삭제할 지도 ID를 정확하게 입력해 주세요.');
			if ($target && (!$to || $to->module !== 'map_archive' || (int)$to->site_srl !== (int)$from->site_srl)) throw new \InvalidArgumentException('같은 사이트의 다른 지도를 선택해 주세요.');
			$state = self::snapshot($source);
			if ($state['trash'] > 0) throw new \InvalidArgumentException('휴지통에 보관 중인 기록이 있습니다. 먼저 복구하거나 수동으로 휴지통을 비운 후 지도를 삭제해 주세요.');
			$photoRows=[];if(!$target){foreach($db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT photos FROM map_archive_records WHERE module_srl = ?'),$source)->fetchAll(\PDO::FETCH_COLUMN) as $value)$photoRows=array_merge($photoRows,Photos::decode($value));}
			if (!hash_equals($state['fingerprint'], $fingerprint)) throw new \InvalidArgumentException('등록 정보가 변경되었습니다. 삭제 화면을 다시 열어 확인해 주세요.');
			foreach (['records', 'equipment'] as $kind)
			{
				if ($target)
				{
					$db->query('UPDATE map_archive_' . $kind . ' SET module_srl = ? WHERE module_srl = ?', $target, $source);
				}
				else
				{
					$db->query('DELETE FROM map_archive_' . $kind . ' WHERE module_srl = ?', $source);
				}
			}
			if ($target)
			{
				$db->query("UPDATE files SET module_srl = ?, upload_target_srl = ? WHERE module_srl = ? AND upload_target_type = 'map_archive'", $target, $target, $source);
				$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('UPDATE map_archive_photos SET module_srl = ? WHERE module_srl = ?'), $target, $source);
			}
			$output = $delete($source);
			$remaining = $db->query('SELECT module_srl FROM modules WHERE module_srl = ?', $source)->fetchAll(\PDO::FETCH_COLUMN);
			if (!$output->toBool() || $remaining) throw new \InvalidArgumentException('지도를 삭제하지 못했습니다. 연결된 하위 메뉴나 시작 페이지 설정을 확인해 주세요.');
			$db->commit();
			Photos::discard($photoRows);
			return $state;
		}
		catch (\Throwable $e)
		{
			$db->query('SELECT 1')->fetchAll();
			$db->rollback();
			throw $e;
		}
	}
}
