<?php
namespace Rhymix\Modules\Map_archive\Models;

class Repository
{
	public static function db(): \Rhymix\Framework\DB
	{
		return \Rhymix\Framework\DB::getInstance('master');
	}

	public static function maps(): array
	{
		return self::db()->query('SELECT module_srl, site_srl, mid, browser_title FROM modules WHERE module = ? ORDER BY module_srl', 'map_archive')->fetchAll(\PDO::FETCH_OBJ);
	}

	public static function access(bool $admin, int $member, array $groups): array
	{
		if ($admin) return ['1=1', []];
		$sql = "visibility = 'public'";
		$params = [];
		if ($member > 0)
		{
			$sql .= " OR visibility = 'member' OR (member_srl = ? AND visibility <> 'admin')";
			$params[]=$member;
			$parts = [];
			foreach (array_unique(array_map('intval', $groups)) as $id)
			{
				if ($id < 1) continue;
				$parts[] = 'group_ids LIKE ?';
				$params[] = '%|' . $id . '|%';
			}
			if ($parts) $sql .= " OR (visibility = 'group' AND (" . implode(' OR ', $parts) . '))';
		}
		return ['(' . $sql . ')', $params];
	}

	public static function record(int $map, string $id, array $access = ['1=1', []]): ?object
	{
		return self::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_records WHERE module_srl = ? AND record_id = ? AND ') . $access[0], array_merge([$map, $id], $access[1]))->fetch(\PDO::FETCH_OBJ) ?: null;
	}

	public static function moveTargets($current): array
	{
		$rows = array_filter(self::maps(), static fn($map) => (int)$map->module_srl !== (int)$current);
		return array_values(array_map(static fn($map) => ['id' => (int)$map->module_srl, 'title' => $map->browser_title ?: $map->mid], $rows));
	}

	public static function equipment(int $map): array
	{
		return self::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_equipment WHERE module_srl = ? ORDER BY kind, name, equipment_id'), $map)->fetchAll(\PDO::FETCH_OBJ);
	}

	public static function list(int $map, int $page, string $keyword, string $visibility, string $target = 'content', int $author = 0, string $purpose = ''): array
	{
		$where = 'module_srl = ?';
		$params = [$map];
		if ($purpose !== '') {
			if (!array_key_exists($purpose, Profile::presets())) throw new \InvalidArgumentException('기록 용도를 확인해 주세요.');
			[$filter,$filterParams]=Profile::filterWhere($map,$purpose);
			$where.=$filter; $params=array_merge($params,$filterParams);
		}
		if ($keyword !== '')
		{
			if (in_array($target, ['nickname','user_id'], true))
			{
				$column = $target === 'nickname' ? 'nick_name' : 'user_id';
				$where .= ' AND member_srl IN (SELECT member_srl FROM member WHERE ' . $column . ' LIKE ?)';
				$params[] = '%' . $keyword . '%';
			}
			else
			{
				$where .= ' AND (title LIKE ? OR notes LIKE ?)';
				$params[] = '%' . $keyword . '%';
				$params[] = '%' . $keyword . '%';
			}
		}
		if (in_array($visibility, ['public', 'member', 'group', 'admin', 'private'], true))
		{
			$where .= ' AND visibility = ?';
			$params[] = $visibility;
		}
		if ($author > 0) { $where .= ' AND member_srl = ?'; $params[] = $author; }
		$count = (int)self::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT COUNT(*) FROM map_archive_records WHERE ') . $where, $params)->fetchColumn();
		$pages = max(1, (int)ceil($count / 25));
		$page = max(1, min($pages, $page));
		$offset = ($page - 1) * 25;
		$rows = self::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_records WHERE ') . $where . ' ORDER BY recorded_at DESC, regdate DESC, record_id DESC LIMIT 25 OFFSET ' . $offset, $params)->fetchAll(\PDO::FETCH_OBJ);
		$ids = array_values(array_unique(array_filter(array_map(static fn($row)=>(int)($row->member_srl ?? 0), $rows))));
		$authors = [];
		if ($ids)
		{
			foreach (self::db()->query('SELECT member_srl, nick_name, user_id, is_admin FROM member WHERE member_srl IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', $ids)->fetchAll(\PDO::FETCH_OBJ) as $member) $authors[(int)$member->member_srl] = $member;
		}
		foreach ($rows as $row)
		{
			$member = $authors[(int)($row->member_srl ?? 0)] ?? null;
			$row->author_name = $member ? $member->nick_name : ((int)($row->member_srl ?? 0) > 0 ? '탈퇴 회원' : '기존 기록');
			$row->author_title = $member ? $member->nick_name . ' (' . $member->user_id . ')' . ($member->is_admin === 'Y' ? ' / 관리자' : '') : $row->author_name;
			$row->author_admin = $member && $member->is_admin === 'Y';
		}
		$start = max(1, min($page - 3, $pages - 6));
		$end = min($pages, $start + 6);
		$links = range($start, $end);
		if ($start > 1) $links = array_merge([1], $start > 2 ? [null] : [], $links);
		if ($end < $pages) $links = array_merge($links, $end < $pages - 1 ? [null] : [], [$pages]);
		return compact('count', 'pages', 'page', 'rows', 'links');
	}

	public static function save(int $map, string $id, array $data, string $revision): string
	{
		if (!array_key_exists('profile_snapshot',$data)) $data['profile_snapshot']=json_encode(Profile::forRecord(($id!=='' ? self::record($map,$id) : null) ?? (object)['module_srl'=>$map]),JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
		$data['revision'] = bin2hex(random_bytes(16));
		$data['updated_at'] = date('YmdHis');
		if ($id !== '')
		{
			$columns = implode(', ', array_map(static fn($key) => $key . ' = ?', array_keys($data)));
			$stmt = self::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('UPDATE map_archive_records SET ') . $columns . ' WHERE module_srl = ? AND record_id = ? AND revision = ?', array_merge(array_values($data), [$map, $id, $revision]));
			if ($stmt->rowCount() !== 1) throw new \InvalidArgumentException('기록이 변경되었거나 삭제되었습니다. 화면을 다시 열어 주세요.');
		}
		else
		{
			$id = bin2hex(random_bytes(16));
			$data = array_merge(['record_id' => $id, 'module_srl' => $map], $data, ['regdate' => date('YmdHis')]);
			self::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_records (') . implode(', ', array_keys($data)) . ') VALUES (' . implode(', ', array_fill(0, count($data), '?')) . ')', array_values($data));
		}
		return $id;
	}
}
