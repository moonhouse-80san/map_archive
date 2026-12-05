<?php
namespace Rhymix\Modules\Map_archive\Models;

class Photos
{
	public static function directory(): string
	{
		return RX_BASEDIR . 'files/attach/map_archive/';
	}

	public static function legacy(string $id, bool $thumb = false): string
	{
		if (!preg_match('/^[a-f0-9]{32}$/D', $id)) throw new \InvalidArgumentException('사진 정보를 확인해 주세요.');
		return dirname(rtrim(RX_BASEDIR, '/\\')) . '/map_archive_media/' . $id . ($thumb ? '_thumb' : '') . '.jpg';
	}

	public static function protect(): void
	{
		FileProtection::prepare(self::directory());
	}

	public static function ready(): bool
	{
		$dir = self::directory();
		while (!is_dir($dir)) $dir = dirname(rtrim($dir, '/'));
		return function_exists('imagecreatetruecolor') && is_writable($dir);
	}

	public static function attachment(string $id): ?object
	{
		if (!preg_match('/^[a-f0-9]{32}$/D', $id)) throw new \InvalidArgumentException('사진 정보를 확인해 주세요.');
		return Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_photos WHERE photo_id = ?'), $id)->fetch(\PDO::FETCH_OBJ) ?: null;
	}

	public static function path(string $id, bool $thumb = false): string
	{
		$link = self::attachment($id);
		if (!$link) return self::legacy($id, $thumb);
		$file = \FileModel::getFile((int)$link->file_srl);
		if (!$file) return '';
		$path = \FileHandler::getRealPath($file->uploaded_filename);
		if (strpos(str_replace('\\', '/', $path), str_replace('\\', '/', self::directory())) !== 0) throw new \RuntimeException('사진 저장 경로를 확인해 주세요.');
		$small = dirname($path) . '/thumb.jpg';
		return $thumb && is_file($small) ? $small : $path;
	}

	public static function decode($value): array
	{
		$rows = json_decode((string)$value, true);
		return is_array($rows) ? array_values(array_filter($rows, static fn($row)=>is_array($row) && preg_match('/^[a-f0-9]{32}$/D', (string)($row['id'] ?? '')))) : [];
	}

	public static function cleanup(array $rows): void
	{
		foreach ($rows as $row) foreach (['_path', '_thumb'] as $key) if (!empty($row[$key]) && strpos($row[$key], self::directory()) === 0 && is_file($row[$key])) @unlink($row[$key]);
	}

	public static function discard(array $rows): void
	{
		foreach ($rows as $row)
		{
			$link = self::attachment($row['id']);
			if ($link)
			{
				$thumb = self::path($row['id'], true);
				$output = \FileController::getInstance()->deleteFile([(int)$link->file_srl]);
				if (!$output->toBool()) throw new \RuntimeException('첨부 사진을 삭제하지 못했습니다.');
				if ($thumb && is_file($thumb)) @unlink($thumb);
				Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('DELETE FROM map_archive_photos WHERE photo_id = ?'), $row['id']);
			}
			else foreach ([false, true] as $small) { $path=self::legacy($row['id'], $small); if (is_file($path)) @unlink($path); }
		}
		self::cleanup($rows);
	}

	public static function register(array $file, int $map, string $id, bool $legacy = false, int $target = 0): array
	{
		FileProtection::requireProtected();
		Repository::db()->query('SELECT 1')->fetchAll();
		$upload = PhotoUpload::getInstance();
		$result = $upload->insertFile($file, $map, $target, 0, $legacy);
		if (!$result->toBool()) throw new \InvalidArgumentException($result->getMessage());
		$srl = (int)$result->get('file_srl');
		$stored = \FileModel::getFile($srl);
		$path = \FileHandler::getRealPath($stored->uploaded_filename);
		$row = ['id'=>$id, 'name'=>$file['name'], 'file_srl'=>$srl, '_path'=>$path, '_thumb'=>dirname($path).'/thumb.jpg'];
		try
		{
			Repository::db()->query("UPDATE files SET direct_download = 'N', upload_target_type = 'map_archive', isvalid = 'Y', upload_target_srl = ? WHERE file_srl = ?", $target ?: $srl, $srl);
			Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_photos (photo_id, file_srl, module_srl, record_id) VALUES (?, ?, ?, ?)'), $id, $srl, $map, '');
			if (PhotoUpload::stack($path))
			{
				$size=getimagesize($path);$ratio=min(1,240/max($size[0],$size[1]));$w=max(1,(int)round($size[0]*$ratio));$h=max(1,(int)round($size[1]*$ratio));
				$method=new \ReflectionMethod(\Rhymix\Modules\Stack_image\Models\Processor::class,'create');$args=[$path,$row['_thumb'],$w,$h,'jpg','ratio',85];
				foreach (array_slice($method->getParameters(),count($args)) as $parameter) { if ($parameter->getName()==='normalizeOutput') { $args[]=true; break; } $args[]=$parameter->getDefaultValue(); }
				if ($method->invokeArgs(null,$args) !== true) throw new \RuntimeException('사진 미리보기를 저장하지 못했습니다.');
				return $row;
			}
			$image = @imagecreatefromstring(file_get_contents($path));
			if (!$image)
			{
				if (class_exists('Imagick'))
				{
					try { $thumbnail = new \Imagick($path); $thumbnail->thumbnailImage(240, 240, true); $thumbnail->setImageFormat('jpeg'); $thumbnail->setImageCompressionQuality(85); $thumbnail->writeImage($row['_thumb']); $thumbnail->clear(); return $row; }
					catch (\Throwable $ignored) { if (is_file($row['_thumb'])) @unlink($row['_thumb']); }
				}
				$info = is_file($path) ? @getimagesize($path) : false;
				throw new \InvalidArgumentException('사진 파일을 읽지 못했습니다. (저장 파일 ' . (is_file($path) ? filesize($path) . 'B' : '없음') . ', 형식 ' . ($info['mime'] ?? '알 수 없음') . ', GD WebP ' . (function_exists('gd_info') && !empty(gd_info()['WebP Support']) ? '지원' : '미지원') . ', Imagick ' . (class_exists('Imagick') ? '있음' : '없음') . ')');
			}
			try
			{
				$ratio=min(1,240/max(imagesx($image),imagesy($image)));$w=max(1,(int)round(imagesx($image)*$ratio));$h=max(1,(int)round(imagesy($image)*$ratio));
				$canvas=imagecreatetruecolor($w,$h);imagefill($canvas,0,0,imagecolorallocate($canvas,255,255,255));imagecopyresampled($canvas,$image,0,0,0,0,$w,$h,imagesx($image),imagesy($image));
				if (!imagejpeg($canvas,$row['_thumb'],85)) throw new \RuntimeException('사진 미리보기를 저장하지 못했습니다.');
				imagedestroy($canvas);
			}
			finally { imagedestroy($image); }
			return $row;
		}
		catch (\Throwable $e) { self::discard([$row]); throw $e; }
	}

	public static function bind(int $map, string $record, array $photos): void
	{
		$target = (int)($photos[0]['file_srl'] ?? 0);
		foreach ($photos as $photo)
		{
			if (empty($photo['file_srl'])) continue;
			Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('UPDATE map_archive_photos SET record_id = ? WHERE photo_id = ? AND module_srl = ?'), $record, $photo['id'], $map);
			Repository::db()->query("UPDATE files SET upload_target_srl = ? WHERE file_srl = ? AND module_srl = ? AND upload_target_type = 'map_archive'", $target, (int)$photo['file_srl'], $map);
		}
	}

	public static function prepare(array $old, array $keep, array $upload, int $map = 0, array $order = []): array
	{
		$ids=array_column($old,'id');
		if (array_diff($keep,$ids)) throw new \InvalidArgumentException('기존 사진 선택을 확인해 주세요.');
		$byId=[];foreach($old as $row)$byId[$row['id']]=$row;$retained=[];foreach(array_unique($keep) as $keptId)if(isset($byId[$keptId]))$retained[]=$byId[$keptId];
		$removed=array_values(array_filter($old,static fn($row)=>!in_array($row['id'],$keep,true)));
		$errors=$upload['error'] ?? [];if (!is_array($errors)) throw new \InvalidArgumentException('사진 업로드 형식이 올바르지 않습니다.');
		$pending=array_filter(array_keys($errors),static fn($key)=>$errors[$key] !== UPLOAD_ERR_NO_FILE);
		if (count($retained)+count($pending)>5) throw new \InvalidArgumentException('사진은 기록마다 최대 5장까지 등록할 수 있습니다.');
		$created=[];
		try
		{
			foreach ($pending as $key)
			{
				if ($errors[$key] !== UPLOAD_ERR_OK) throw new \InvalidArgumentException('사진 업로드에 실패했습니다. 파일 크기를 확인해 주세요.');
				$tmp=(string)($upload['tmp_name'][$key] ?? '');
				if ($map<1 || !is_uploaded_file($tmp) || filesize($tmp)>25*1024*1024) throw new \InvalidArgumentException('사진은 한 장당 25MB 이하여야 합니다.');
				$info=@getimagesize($tmp);
				if (!$info || !in_array($info[2],[IMAGETYPE_JPEG,IMAGETYPE_PNG,IMAGETYPE_WEBP],true) || $info[0]*$info[1]>24000000) throw new \InvalidArgumentException('JPEG, PNG, WebP 사진만 사용할 수 있습니다. 최대 2,400만 화소입니다.');
				$file=['tmp_name'=>$tmp,'name'=>mb_substr(trim((string)preg_replace('/[\x00-\x1F\x7F\\\\\/:*?"<>|]+/u','_',(string)preg_replace('/\.[^.]*$/u','',(string)($upload['name'][$key] ?? ''))),'. _') ?: '사진',0,100).'.'.[IMAGETYPE_JPEG=>'jpg',IMAGETYPE_PNG=>'png',IMAGETYPE_WEBP=>'webp'][$info[2]],'size'=>filesize($tmp),'error'=>UPLOAD_ERR_OK];
				$target=(int)($retained[0]['file_srl'] ?? $created[0]['file_srl'] ?? 0);
				$created[]=self::register($file,$map,bin2hex(random_bytes(16)),false,$target);
			}
		}
		catch (\Throwable $e) { self::discard($created); throw $e; }
		$createdRows=array_map(static fn($row)=>array_intersect_key($row,array_flip(['id','name','file_srl'])),$created);
		$rows=array_merge($retained,$createdRows);
		if ($order)
		{
			$slots=[];foreach($retained as $row)$slots['o:'.$row['id']]=$row;
			$pendingKeys=array_values($pending);foreach($createdRows as $index=>$row)$slots['n:'.$pendingKeys[$index]]=$row;
			$rows=[];foreach(array_unique($order) as $token)if(isset($slots[$token])){$rows[]=$slots[$token];unset($slots[$token]);}
			$rows=array_merge($rows,array_values($slots));
		}
		return compact('rows','created','removed');
	}

	public static function deleted(object $file): void
	{
		$link=Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_photos WHERE file_srl = ?'), (int)$file->file_srl)->fetch(\PDO::FETCH_OBJ);
		if (!$link) return;
		$row=Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT photos FROM map_archive_records WHERE record_id = ? FOR UPDATE'),$link->record_id)->fetch(\PDO::FETCH_OBJ);
		if ($row)
		{
			$photos=array_values(array_filter(self::decode($row->photos),static fn($photo)=>$photo['id']!==$link->photo_id));
			Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('UPDATE map_archive_records SET photos = ?, revision = ?, updated_at = ? WHERE record_id = ?'),json_encode($photos,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),bin2hex(random_bytes(16)),date('YmdHis'),$link->record_id);
		}
		$thumb=dirname(\FileHandler::getRealPath($file->uploaded_filename)).'/thumb.jpg';
		if (is_file($thumb)) @unlink($thumb);
		Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('DELETE FROM map_archive_photos WHERE file_srl = ?'), (int)$file->file_srl);
	}

	public static function downloadable(object $file): bool
	{
		if (!in_array($file->upload_target_type ?? '', ['map_archive','recording_map'], true)) return true;
		$info=\Context::get('logged_info');
		if (($info->is_admin ?? 'N') === 'Y') return true;
		$link=Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_photos WHERE file_srl = ?'), (int)$file->file_srl)->fetch(\PDO::FETCH_OBJ);
		if (!$link || !$link->record_id) return false;
		$map=\ModuleModel::getModuleInfoByModuleSrl((int)$link->module_srl);
		if (!$map || empty(\ModuleModel::getGrant($map,$info)->access)) return false;
		$member=(int)($info->member_srl ?? 0);
		$groups=$member ? array_keys((array)\MemberModel::getMemberGroups($member)) : [];
		return (bool)Repository::record((int)$link->module_srl,$link->record_id,Repository::access(false,$member,$groups));
	}

	public static function migrate(): void
	{
		$db=Repository::db();
		foreach ($db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql("SELECT module_srl, record_id FROM map_archive_records WHERE photos <> '' AND photos <> '[]'"))->fetchAll(\PDO::FETCH_OBJ) as $key)
		{
			$created=[];$legacy=[];$db->begin();
			try
			{
				$db->query('SELECT module_srl FROM modules WHERE module_srl = ? FOR UPDATE',(int)$key->module_srl)->fetchAll();
				$record=$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT * FROM map_archive_records WHERE record_id = ? FOR UPDATE'),$key->record_id)->fetch(\PDO::FETCH_OBJ);
				if (!$record) { $db->commit(); continue; }
				$photos=self::decode($record->photos);
				foreach ($photos as &$photo)
				{
					if (!empty($photo['file_srl'])) continue;
					$link=self::attachment($photo['id']);
					if ($link) { $photo['file_srl']=(int)$link->file_srl; continue; }
					$path=self::legacy($photo['id']);
					if (!is_file($path)) throw new \RuntimeException('이전할 기존 사진 파일을 찾지 못했습니다.');
					$added=self::register(['name'=>$photo['name'],'tmp_name'=>$path,'size'=>filesize($path),'error'=>UPLOAD_ERR_OK],(int)$record->module_srl,$photo['id'],true);
					$created[]=$added;$legacy[]=$photo;$photo['file_srl']=$added['file_srl'];
				}
				unset($photo);
				self::bind((int)$record->module_srl,$record->record_id,$photos);
				$db->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('UPDATE map_archive_records SET photos = ? WHERE record_id = ?'),json_encode($photos,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$record->record_id);
				$db->commit();
			}
			catch (\Throwable $e) { $db->rollback(); self::cleanup($created); throw $e; }
			foreach ($legacy as $photo) foreach ([false,true] as $small) { $path=self::legacy($photo['id'],$small); if (is_file($path)) @unlink($path); }
		}
	}

	public static function urls(object $row, string $mid): array
	{
		return array_map(static fn($photo)=>['id'=>$photo['id'],'name'=>$photo['name'],'src'=>getNotEncodedUrl('','mid',$mid,'act','dispMap_archivePhoto','record_id',$row->record_id,'photo_id',$photo['id']),'thumb'=>getNotEncodedUrl('','mid',$mid,'act','dispMap_archivePhoto','record_id',$row->record_id,'photo_id',$photo['id'],'size','thumb')],self::decode($row->photos ?? ''));
	}
}
