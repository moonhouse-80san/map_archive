<?php
namespace Rhymix\Modules\Map_archive\Models;

class StorageMigration
{
	public const TABLES = ['records','equipment','usage','api_usage','photos','trash'];


	public static function exists(string $table): bool
	{
		$db=Repository::db();
		$stmt=$db->query('SHOW TABLES LIKE '.$db->getHandle()->quote($db->prefix.$table));
		if (!$stmt) throw new \RuntimeException('테이블 상태를 확인하지 못했습니다.');
		$exists=$stmt->fetchColumn()!==false;
		$stmt->closeCursor();
		return $exists;
	}

	public static function sql(string $sql): string
	{
		return $sql;
	}

	public static function prefix(): string
	{
		return 'map_archive_';
	}

	public static function pending(): bool
	{
		if (self::exists('map_archive_records')) return false;
		return self::exists('recording_map_records');
	}

	public static function report(): array
	{
		$db = Repository::db();
		$result = ['tables'=>[], 'old_modules'=>(int)$db->query('SELECT COUNT(*) FROM modules WHERE module = ?', 'recording_map')->fetchColumn()];
		foreach (self::TABLES as $name)
		{
			$table = (self::exists('map_archive_'.$name) ? 'map_archive_' : 'recording_map_').$name;
			$rows = $db->query('SELECT * FROM '.$table)->fetchAll(\PDO::FETCH_ASSOC);
			$encoded = array_map(static fn($row)=>json_encode($row, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), $rows);
			sort($encoded, SORT_STRING);
			$result['tables'][$name] = ['count'=>count($rows),'sha256'=>hash('sha256',implode("\n",$encoded))];
		}
		$result['old_file_paths'] = (int)$db->query('SELECT COUNT(*) FROM files WHERE module_srl IN (SELECT module_srl FROM modules WHERE module = ?) AND uploaded_filename LIKE ?', 'map_archive', '%files/attach/recording_map/%')->fetchColumn();
		return $result;
	}

	public static function migrate(): array
	{
		$db = Repository::db();
		$db->getHandle()->setAttribute(\PDO::MYSQL_ATTR_USE_BUFFERED_QUERY,true);
		$lock = fopen(\RX_BASEDIR.'files/cache/map-archive-storage.lock','c');
		if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) throw new \RuntimeException('다른 이전 작업이 진행 중입니다.');
		try
		{
			$before = self::report();
			if (!self::pending()) return ['before'=>$before,'after'=>$before,'already'=>true];
			foreach (self::TABLES as $name) if (!self::exists('recording_map_'.$name) || self::exists('map_archive_'.$name)) throw new \RuntimeException('테이블 상태가 혼합되어 있습니다. 이전을 중단했습니다.');
			$backupDir = \RX_BASEDIR.'files/map_archive_migration/';
			if (!is_dir($backupDir) && !mkdir($backupDir,0700,true)) throw new \RuntimeException('이전 백업을 준비하지 못했습니다.');
			FileProtection::prepare($backupDir);
			FileProtection::requireProtected('migration');
			$backup = ['report'=>$before,'config'=>\ModuleModel::getModuleConfig('map_archive'),'old_config'=>\ModuleModel::getModuleConfig('recording_map'),'tables'=>[]];
			foreach (self::TABLES as $name) $backup['tables'][$name]=$db->query('SELECT * FROM recording_map_'.$name)->fetchAll(\PDO::FETCH_ASSOC);
			$backup['files']=$db->query('SELECT * FROM files WHERE module_srl IN (SELECT module_srl FROM modules WHERE module = ?)', 'map_archive')->fetchAll(\PDO::FETCH_ASSOC);
			$backupName='storage-before-'.date('YmdHis').'.json';
			if (file_put_contents($backupDir.$backupName,json_encode($backup,JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),LOCK_EX)===false) throw new \RuntimeException('데이터 백업에 실패했습니다.');
			$old=\RX_BASEDIR.'files/attach/recording_map'; $new=\RX_BASEDIR.'files/attach/map_archive';
			if (is_dir($old) && is_dir($new)) throw new \RuntimeException('사진 경로가 둘 다 존재합니다. 자동 병합하지 않습니다.');
			$filesBefore=self::files(is_dir($old)?$old:$new);
			$moved=false;
			if (is_dir($old)) { if (!rename($old,$new)) throw new \RuntimeException('사진 경로 이동에 실패했습니다.'); $moved=true; }
			if ($filesBefore!==self::files($new)) { if ($moved) rename($new,$old); throw new \RuntimeException('사진 파일 검증에 실패했습니다.'); }
			$db->begin();
			try
			{
				$db->query('SELECT module_srl FROM modules WHERE module = ? FOR UPDATE','map_archive')->fetchAll();
				$db->query('UPDATE files SET uploaded_filename = REPLACE(uploaded_filename, ?, ?) WHERE module_srl IN (SELECT module_srl FROM modules WHERE module = ?) AND uploaded_filename LIKE ?', 'files/attach/recording_map/','files/attach/map_archive/','map_archive','%files/attach/recording_map/%');
				$db->query('UPDATE files SET upload_target_type = ? WHERE module_srl IN (SELECT module_srl FROM modules WHERE module = ?) AND upload_target_type = ?', 'map_archive','map_archive','recording_map');
				$db->query('UPDATE admin_favorite SET module = ? WHERE module = ? AND NOT EXISTS (SELECT 1 FROM (SELECT module FROM admin_favorite WHERE module = ?) AS existing)', 'map_archive','recording_map','map_archive');
				$db->query('DELETE FROM admin_favorite WHERE module = ?','recording_map');
				$db->commit();
			}
			catch (\Throwable $e) { $db->rollback(); if ($moved) rename($new,$old); throw $e; }
			$prefix=$db->prefix;
			if (!preg_match('/^[a-zA-Z0-9_]*$/D',$prefix)) throw new \RuntimeException('DB 접두사를 확인해 주세요.');
			$renames=[];
			foreach(self::TABLES as $name) $renames[]='`'.$prefix.'recording_map_'.$name.'` TO `'.$prefix.'map_archive_'.$name.'`';
			$db->getHandle()->exec('RENAME TABLE '.implode(', ',$renames));
			$after=self::report();
			if ($before['tables']!==$after['tables'] || $after['old_file_paths']!==0 || $after['old_modules']!==0) throw new \RuntimeException('이전 후 검증에 실패했습니다. 백업을 보존했습니다.');
			$config=(object)(array)\ModuleModel::getModuleConfig('map_archive');
			$config->storage_migration=['completed'=>date('YmdHis'),'report'=>$after,'files'=>count($filesBefore),'backup'=>$backupName];
			$output=\ModuleController::getInstance()->insertModuleConfig('map_archive',$config);
			if (!$output->toBool()) throw new \RuntimeException('이전 검증 기록 저장에 실패했습니다.');
			$args=(object)['module'=>'recording_map'];
			$output=executeQuery('module.deleteModuleConfig',$args);
			if (!$output->toBool()) throw new \RuntimeException('이전 모듈 설정 정리에 실패했습니다.');
			unset($GLOBALS['__ModuleConfig__']['recording_map']);
			\Rhymix\Framework\Cache::clearGroup('site_and_module');
			return ['before'=>$before,'after'=>$after,'files'=>count($filesBefore),'backup'=>$backupName];
		}
		finally { flock($lock,LOCK_UN);fclose($lock); }
	}

	private static function files(string $directory): array
	{
		$result=[];
		if (!is_dir($directory)) return $result;
		foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory,\FilesystemIterator::SKIP_DOTS)) as $file)
		{
			if ($file->isLink()) throw new \RuntimeException('사진 폴더의 심볼릭 링크를 확인해 주세요.');
			if ($file->isFile()) $result[substr($file->getPathname(),strlen($directory))]=hash_file('sha256',$file->getPathname());
		}
		ksort($result);return $result;
	}
}
