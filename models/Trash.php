<?php
namespace Rhymix\Modules\Map_archive\Models;

/** Retains deleted records and their attachments until an administrator empties the trash. */
class Trash
{
	/** Creates only the new trash table; existing records are not migrated or changed. */
	public static function ensure(): void
	{
		$db = Repository::db();
		if (StorageMigration::exists('map_archive_trash')) return;
		$created = $db->createTable(dirname(__DIR__) . '/schemas/map_archive_trash.xml');
		if (!$created->toBool()) throw new \RuntimeException('휴지통을 준비하지 못했습니다. (' . $created->getMessage() . ')');
	}

	/** Returns retained rows for one map. */
	public static function rows(int $map): array
	{
		if (!StorageMigration::exists('map_archive_trash')) return [];
		return Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_trash WHERE module_srl = ? ORDER BY deleted_at DESC, record_id'), $map)->fetchAll(\PDO::FETCH_OBJ);
	}

	/** Captures an exact trash state to reject stale empty requests. */
	public static function fingerprint(array $rows): string
	{
		$state = array_values(array_map(static fn($row) => [(string)$row->record_id, (string)$row->revision, (string)$row->purging], $rows));
		usort($state, static fn($left, $right) => strcmp($left[0], $right[0]));
		return hash('sha256', json_encode($state, JSON_THROW_ON_ERROR));
	}

	/** Moves a version-checked record into the trash inside the caller's map transaction. */
	public static function move(int $map, string $id, string $revision, int $member): void
	{
		$db = Repository::db();
		$row = $db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_records WHERE module_srl = ? AND record_id = ? AND revision = ? FOR UPDATE'), $map, $id, $revision)->fetch(\PDO::FETCH_ASSOC);
		if (!$row) throw new \InvalidArgumentException('기록이 변경되었거나 삭제되었습니다. 화면을 다시 열어 주세요.');
		$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_trash (record_id, module_srl, snapshot, deleted_at, deleted_by, revision, purging) VALUES (?, ?, ?, ?, ?, ?, ?)'), $id, $map, json_encode($row, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), date('YmdHis'), $member, bin2hex(random_bytes(16)), 'N');
		$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('DELETE FROM map_archive_records WHERE module_srl = ? AND record_id = ? AND revision = ?'), $map, $id, $revision);
	}

	/** Restores the original ID, dates, profile and photo associations. */
	public static function restore(int $map, string $id, string $revision): void
	{
		$db = Repository::db();
		$item = $db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_trash WHERE module_srl = ? AND record_id = ? AND revision = ? FOR UPDATE'), $map, $id, $revision)->fetch(\PDO::FETCH_OBJ);
		if (!$item || $item->purging !== 'N') throw new \InvalidArgumentException('복구할 수 없는 상태입니다. 휴지통을 새로 확인해 주세요.');
		$row = json_decode($item->snapshot, true, 512, JSON_THROW_ON_ERROR);
		$allowed = ['member_srl','record_id','module_srl','title','latitude','longitude','recorded_at','environment','notes','equipment','visibility','group_ids','revision','regdate','updated_at','media_url','media_public','pin_style','pin_color','address','photos','profile_snapshot'];
		$row = array_intersect_key($row, array_flip($allowed));
		if (!array_key_exists('title', $row) || !array_key_exists('photos', $row)) throw new \InvalidArgumentException('보관된 기록 정보를 확인하지 못했습니다. 휴지통 항목은 유지됩니다.');
		$row['record_id'] = $id; $row['module_srl'] = $map; $row['revision'] = bin2hex(random_bytes(16));
		$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_records (') . implode(', ', array_keys($row)) . ') VALUES (' . implode(', ', array_fill(0, count($row), '?')) . ')', array_values($row));
		$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('DELETE FROM map_archive_trash WHERE module_srl = ? AND record_id = ?'), $map, $id);
	}

	/** Locks the exact displayed trash contents before permanent deletion. */
	public static function prepareEmpty(int $map, string $fingerprint): array
	{
		$rows = Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_trash WHERE module_srl = ? ORDER BY record_id FOR UPDATE'), $map)->fetchAll(\PDO::FETCH_OBJ);
		if (!hash_equals(self::fingerprint($rows), $fingerprint)) throw new \InvalidArgumentException('휴지통 내용이 변경되었습니다. 다시 확인해 주세요.');
		Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql("UPDATE map_archive_trash SET purging = 'Y' WHERE module_srl = ?"), $map);
		return array_map(static fn($row) => [$map, $row->record_id], $rows);
	}

	/** Deletes attachments after the pending state commits; failed cleanup can be retried. */
	public static function purge(int $map, string $id): void
	{
		$db = Repository::db();
		$row = $db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql("SELECT snapshot FROM map_archive_trash WHERE module_srl = ? AND record_id = ? AND purging = 'Y'"), $map, $id)->fetchColumn();
		if (!$row) return;
		$record = json_decode($row, true, 512, JSON_THROW_ON_ERROR);
		try { Photos::discard(Photos::decode($record['photos'] ?? '')); }
		catch (\Throwable $e) { throw new \InvalidArgumentException('첨부 파일을 모두 삭제하지 못했습니다. 휴지통 비우기를 다시 실행해 주세요.'); }
		$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql("DELETE FROM map_archive_trash WHERE module_srl = ? AND record_id = ? AND purging = 'Y'"), $map, $id);
	}
}
