<?php
namespace Rhymix\Modules\Map_archive\Models;

class BackupArchive
{
    public const VERSION = 1;
    public const MAX_BYTES = 67108864;
    public const MAX_RECORDS = 100;

    public static function ready(): bool { return class_exists('ZipArchive'); }

    public static function uploadLimit(): int
    {
        $sizes = [self::MAX_BYTES];
        foreach (['upload_max_filesize','post_max_size'] as $key) {
            $value = trim((string)ini_get($key));
            $number = (float)$value;
            $unit = strtolower(substr($value,-1));
            $bytes = (int)($number * (['g'=>1073741824,'m'=>1048576,'k'=>1024][$unit] ?? 1));
            if ($bytes > 0) $sizes[] = max(1,$bytes - 1048576);
        }
        return min($sizes);
    }

    public static function root(): string
    {
        if (!self::ready()) throw new \InvalidArgumentException('서버 PHP ZIP 확장이 필요합니다.');
        $root = rtrim(sys_get_temp_dir(),'/\\') . '/map-archive-transfer-' . substr(hash('sha256',RX_BASEDIR),0,20);
        if (is_link($root) || (!is_dir($root) && !mkdir($root,0700,true))) throw new \RuntimeException('백업 임시 폴더를 만들지 못했습니다.');
        foreach (new \DirectoryIterator($root) as $item) {
            if ($item->isDot() || $item->isLink() || !$item->isDir() || !preg_match('/^[a-f0-9]{48}$/D',$item->getFilename())) continue;
            if ($item->getMTime() < time()-7200) self::remove($item->getPathname());
        }
        return $root;
    }

    public static function createJob(): array
    {
        $key = bin2hex(random_bytes(24)); $dir=self::root().'/'.$key;
        if (!mkdir($dir,0700)) throw new \RuntimeException('백업 작업을 준비하지 못했습니다.');
        return [$key,$dir];
    }

    public static function remove(string $dir): void
    {
        $root=rtrim(sys_get_temp_dir(),'/\\').'/map-archive-transfer-'.substr(hash('sha256',RX_BASEDIR),0,20);
        if (dirname($dir)!==$root || !preg_match('/^[a-f0-9]{48}$/D',basename($dir)) || is_link($dir)) throw new \RuntimeException('임시 경로를 확인해 주세요.');
        if (!is_dir($dir)) return;
        foreach (new \DirectoryIterator($dir) as $entry) if (!$entry->isDot() && $entry->isFile() && !$entry->isLink()) @unlink($entry->getPathname());
        @rmdir($dir);
    }

    public static function plan(int $map, array $ids): array
    {
        $parts=[]; $part=[]; $size=0; $limit=self::uploadLimit()-524288;
        foreach ($ids as $id) {
            $record=Repository::record($map,$id);
            if (!$record) throw new \InvalidArgumentException('백업할 기록이 변경되었습니다. 다시 선택해 주세요.');
            $bytes=strlen(json_encode($record,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR))+2048;
            foreach (Photos::decode($record->photos) as $photo) {
                $file=Photos::path($photo['id']);
                if (!$file || !is_file($file)) throw new \InvalidArgumentException('첨부 사진이 누락되었습니다: '.$record->title);
                $bytes+=filesize($file)+1024;
            }
            if ($bytes>$limit) throw new \InvalidArgumentException('한 기록의 사진 용량이 가져오기 한도를 초과합니다. 사진 용량을 줄여 주세요.');
            if ($part && ($size+$bytes>$limit || count($part)>=self::MAX_RECORDS)) {$parts[]=['ids'=>$part,'bytes'=>$size];$part=[];$size=0;}
            $part[]=$id;$size+=$bytes;
        }
        if ($part) $parts[]=['ids'=>$part,'bytes'=>$size];
        return $parts;
    }

    public static function equipmentKey(array $row): string
    {
        $values=[];
        foreach (['kind','name','manufacturer','model'] as $key) $values[]=mb_strtolower(trim((string)($row[$key] ?? '')));
        return hash('sha256',json_encode($values,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR));
    }

    public static function write(int $map, array $ids, string $path): array
    {
        $zip=new \ZipArchive();
        if ($zip->open($path,\ZipArchive::CREATE|\ZipArchive::OVERWRITE)!==true) throw new \RuntimeException('ZIP 백업을 만들지 못했습니다.');
        $info=\ModuleModel::getModuleInfoByModuleSrl($map);
        $registered=[];foreach(Repository::equipment($map) as $item)$registered[$item->equipment_id]=(array)$item;
        $manifest=['format'=>'map_archive_backup','version'=>self::VERSION,'created_at'=>date(DATE_ATOM),'source'=>['origin'=>hash('sha256',\Context::getDefaultUrl().':'.$map),'name'=>$info->browser_title,'mid'=>$info->mid],'equipment'=>[],'records'=>[]];
        $photos=0;$total=0;
        if(!count($ids)||count($ids)>self::MAX_RECORDS){$zip->close();@unlink($path);throw new \InvalidArgumentException('백업 분할 범위를 다시 선택해 주세요.');}
        try {
            foreach($ids as $id){
                $record=Repository::record($map,$id);if(!$record)throw new \InvalidArgumentException('백업할 기록을 찾을 수 없습니다.');
                $data=(array)$record;
                unset($data['module_srl'],$data['revision'],$data['member_srl']);
                $data['profile_snapshot']=Profile::forRecord($record);
                if($data['profile_snapshot']['pin_size']==='')$data['profile_snapshot']['pin_size']=Config::get()->pin_size;
                $data=array_replace($data,Profile::recordPin($record));
                $data['equipment']=[];
                foreach(json_decode($record->equipment,true) ?: [] as $item){
                    $base=$registered[$item['equipment_id'] ?? ''] ?? [];
                    if(($base['name'] ?? '')!==($item['name'] ?? '') || ($base['kind'] ?? '')!==($item['kind'] ?? ''))$base=[];
                    $entry=self::equipment(array_merge($base,$item));$key=self::equipmentKey($entry);
                    $manifest['equipment'][$key]=$entry;
                    $data['equipment'][]=['key'=>$key,'kind'=>$item['kind'],'name'=>$item['name']];
                }
                $data['photos']=[];
                foreach(Photos::decode($record->photos) as $index=>$photo){
                    $file=Photos::path($photo['id']);if(!$file || !is_file($file))throw new \InvalidArgumentException('백업 사진이 누락되었습니다.');
                    $total+=filesize($file)+1024;
                    if($total>self::uploadLimit()-524288)throw new \InvalidArgumentException('사진 용량이 변경되어 백업 한도를 초과했습니다. 백업할 기록을 나눠 선택해 주세요.');
                    $size=getimagesize($file);$ext=[IMAGETYPE_JPEG=>'jpg',IMAGETYPE_PNG=>'png',IMAGETYPE_WEBP=>'webp'][$size[2] ?? 0] ?? null;
                    if(!$ext)throw new \InvalidArgumentException('지원하지 않는 사진 형식입니다.');
                    $name='photos/'.$id.'/'.$index.'.'.$ext;
                    if(!$zip->addFile($file,$name))throw new \RuntimeException('사진을 ZIP에 추가하지 못했습니다.');
                    $zip->setCompressionName($name,\ZipArchive::CM_STORE);
                    $data['photos'][]=['path'=>$name,'name'=>$photo['name'] ?? ('사진.'.$ext),'size'=>filesize($file),'sha256'=>hash_file('sha256',$file)];$photos++;
                }
                $manifest['records'][]=$data;
            }
            $json=json_encode($manifest,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
            if(strlen($json)>4194304)throw new \InvalidArgumentException('백업 목록이 너무 큽니다. 기록을 나눠 선택해 주세요.');
            if(!$zip->addFromString('manifest.json',$json))throw new \RuntimeException('백업 목록을 저장하지 못했습니다.');
        } catch(\Throwable $e){$zip->close();@unlink($path);throw $e;}
        if(!$zip->close())throw new \RuntimeException('ZIP 백업 저장에 실패했습니다.');
        if(filesize($path)>self::uploadLimit()){@unlink($path);throw new \InvalidArgumentException('백업 용량이 한도를 초과했습니다. 기록을 나눠 선택해 주세요.');}
        return ['records'=>count($ids),'photos'=>$photos,'bytes'=>filesize($path)];
    }

    public static function equipment(array $row): array
    {
        $kind=Validation::text($row['kind'] ?? '',16,true);
        if(!isset(Profile::kinds()[$kind]))throw new \InvalidArgumentException('장비 분류를 확인해 주세요.');
        return ['kind'=>$kind,'name'=>Validation::text($row['name'] ?? '',150,true),'manufacturer'=>Validation::text($row['manufacturer'] ?? '',100),'model'=>Validation::text($row['model'] ?? '',100),'memo'=>Validation::text($row['memo'] ?? '',2000),'active'=>($row['active'] ?? 'Y')==='N'?'N':'Y'];
    }

    public static function normalize(array $row): array
    {
        if (!preg_match('/^[a-f0-9]{32}$/D',(string)($row['record_id'] ?? ''))) throw new \InvalidArgumentException('기록 식별자가 올바르지 않습니다.');
        if(!is_array($row['profile_snapshot'] ?? null)||!is_array($row['equipment'] ?? null)||!is_array($row['photos'] ?? null))throw new \InvalidArgumentException('기록 구성 정보를 확인해 주세요.');
        $profile=Profile::freeze($row['profile_snapshot']);
        $equipment=[];$selected=[];
        if(count($row['equipment'])>100 || count($row['photos'])>5)throw new \InvalidArgumentException('기록의 장비 또는 사진 수를 확인해 주세요.');
        foreach($row['equipment'] as $item){
            if(!is_array($item)||!preg_match('/^[a-f0-9]{64}$/D',(string)($item['key'] ?? ''))||!isset(Profile::kinds()[$item['kind'] ?? '']))throw new \InvalidArgumentException('장비 연결 정보가 올바르지 않습니다.');
            $key=substr($item['key'],0,32);$equipment[$key]=['equipment_id'=>$key,'kind'=>$item['kind'],'name'=>Validation::text($item['name'] ?? '',150,true)];$selected[]=$key;
        }
        $vars=(object)$row;$vars->equipment_ids=$selected;$vars->group_ids=[];
        $visibility=(string)($row['visibility'] ?? 'private');
        if(!in_array($visibility,['public','member','group','admin','private'],true))throw new \InvalidArgumentException('백업 공개 범위가 올바르지 않습니다.');
        $vars->visibility='private';
        $data=Validation::record($vars,$equipment,[],$profile);
        $data['address']=Validation::text($row['address'] ?? '',250);
        $data['profile_snapshot']=json_encode($profile,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
        foreach(['regdate','updated_at'] as $key){
            $value=(string)($row[$key] ?? '');$date=\DateTimeImmutable::createFromFormat('!YmdHis',$value);
            if(!$date||$date->format('YmdHis')!==$value)throw new \InvalidArgumentException('기록 저장 일시가 올바르지 않습니다.');
            $data[$key]=$value;
        }
        return $data;
    }

    public static function inspect(string $path, string $dir): array
    {
        $zip=new \ZipArchive();if($zip->open($path)!==true)throw new \InvalidArgumentException('ZIP 파일을 읽지 못했습니다.');
        try {
            if($zip->numFiles<1 || $zip->numFiles>501)throw new \InvalidArgumentException('백업 파일 수를 확인해 주세요.');
            $entries=[];$total=0;
            for($i=0;$i<$zip->numFiles;$i++){
                $stat=$zip->statIndex($i);$name=$stat['name'];$ops=0;$attr=0;$zip->getExternalAttributesIndex($i,$ops,$attr);
                if(isset($entries[$name]) || ($name!=='manifest.json' && !preg_match('~^photos/[a-f0-9]{32}/[0-4]\.(jpg|png|webp)$~D',$name)) || (($attr>>16)&0170000)===0120000 || ($stat['encryption_method'] ?? 0)!==0)throw new \InvalidArgumentException('허용되지 않는 ZIP 경로 또는 암호화 파일입니다.');
                if($stat['size']>26214400 || $stat['size']<1)throw new \InvalidArgumentException('백업 내부 파일 크기를 확인해 주세요.');
                $total+=$stat['size'];if($total>self::MAX_BYTES)throw new \InvalidArgumentException('압축 해제 용량이 64MB를 초과합니다.');
                $entries[$name]=$stat;
            }
            if(!isset($entries['manifest.json']) || $entries['manifest.json']['size']>4194304)throw new \InvalidArgumentException('백업 목록이 없거나 너무 큽니다.');
            $manifest=json_decode($zip->getFromName('manifest.json'),true,128,JSON_THROW_ON_ERROR);
            if(($manifest['format'] ?? '')!=='map_archive_backup'||($manifest['version'] ?? 0)!==self::VERSION)throw new \InvalidArgumentException('지원하지 않는 지도 아카이브 백업 버전입니다.');
            if(!is_array($manifest['source'] ?? null)||!preg_match('/^[a-f0-9]{64}$/D',(string)($manifest['source']['origin'] ?? '')) || !is_array($manifest['records'] ?? null) || !is_array($manifest['equipment'] ?? null) || !count($manifest['records']) || count($manifest['records'])>self::MAX_RECORDS || count($manifest['equipment'])>1000)throw new \InvalidArgumentException('백업 구성 정보를 확인해 주세요.');
            $manifest['source']['name']=Validation::text($manifest['source']['name'] ?? '',150,true);
            foreach($manifest['equipment'] as $key=>$row)if(!is_array($row) || !preg_match('/^[a-f0-9]{64}$/D',(string)$key) || self::equipmentKey(self::equipment($row))!==$key)throw new \InvalidArgumentException('백업 장비 정보가 올바르지 않습니다.');
            $used=['manifest.json'=>true];$ids=[];$count=0;
            foreach($manifest['records'] as $row){
                if(!is_array($row))throw new \InvalidArgumentException('기록 형식을 확인해 주세요.');
                self::normalize($row);
                if(isset($ids[$row['record_id']]))throw new \InvalidArgumentException('백업 내부에 중복 기록이 있습니다.');$ids[$row['record_id']]=true;
                foreach($row['equipment'] as $item)if(!isset($manifest['equipment'][$item['key']]) || $manifest['equipment'][$item['key']]['kind']!==$item['kind'])throw new \InvalidArgumentException('백업 장비가 누락되었습니다.');
                foreach($row['photos'] as $photo){
                    $name=$photo['path'] ?? '';
                    if(!is_string($name)||strpos($name,'photos/'.$row['record_id'].'/')!==0||!isset($entries[$name])||isset($used[$name])||($photo['size'] ?? 0)!==$entries[$name]['size']||!preg_match('/^[a-f0-9]{64}$/D',(string)($photo['sha256'] ?? '')))throw new \InvalidArgumentException('사진 목록이 누락되었거나 일치하지 않습니다.');
                    Validation::text($photo['name'] ?? '',150,true);
                    $out=$dir.'/image-check';$stream=$zip->getStream($name);$target=fopen($out,'wb');
                    if(!$stream||!$target)throw new \RuntimeException('사진 검증 파일을 만들지 못했습니다.');
                    try{$copied=stream_copy_to_stream($stream,$target,26214401);}finally{fclose($stream);fclose($target);}
                    $size=@getimagesize($out);
                    $type=[IMAGETYPE_JPEG=>'jpg',IMAGETYPE_PNG=>'png',IMAGETYPE_WEBP=>'webp'][$size[2] ?? 0] ?? '';
                    if($copied!==$photo['size']||hash_file('sha256',$out)!==$photo['sha256']||!$size||$size[0]*$size[1]>24000000||$type!==pathinfo($name,PATHINFO_EXTENSION))throw new \InvalidArgumentException('사진이 손상되었거나 지원하지 않는 이미지입니다.');
                    unlink($out);$used[$name]=true;$count++;
                }
            }
            if(count($used)!==count($entries))throw new \InvalidArgumentException('백업 목록에 없는 파일이 포함되어 있습니다.');
            $manifest['photo_count']=$count;
            return $manifest;
        } finally {$zip->close();@unlink($dir.'/image-check');}
    }

    public static function importId(array $manifest, array $row, int $map, string $salt=''): string
    {
        return substr(hash('sha256','map_archive:'.$manifest['source']['origin'].':'.$row['record_id'].':'.$map.':'.$salt),0,32);
    }

    public static function duplicate(array $manifest, array $row, int $map): bool
    {
        if(Repository::record($map,$row['record_id']) || Repository::record($map,self::importId($manifest,$row,$map)))return true;
        return (bool)Repository::db()->query('SELECT record_id FROM map_archive_trash WHERE module_srl=? AND record_id IN (?,?)',$map,$row['record_id'],self::importId($manifest,$row,$map))->fetchColumn();
    }

    public static function equipmentPlan(array $manifest, int $map): array
    {
        $existing=Repository::equipment($map);$result=[];
        foreach($manifest['equipment'] as $key=>$entry){
            $matches=[];$similar=[];
            foreach($existing as $item){
                if(self::equipmentKey((array)$item)===$key)$matches[]=$item->equipment_id;
                elseif($item->kind===$entry['kind'] && mb_strtolower(trim($item->name))===mb_strtolower(trim($entry['name'])))$similar[]=$item->equipment_id;
            }
            $result[$key]=['entry'=>$entry,'choice'=>count($matches)===1 ? $matches[0] : (($matches||$similar)?'':'new'),'status'=>count($matches)===1?'기존 장비 연결':(($matches||$similar)?'확인 필요':'새 장비 등록')];
        }
        return $result;
    }

    public static function importRecord(array $manifest, array $row, int $map, string $jobKey, string $mode, string $visibility, array $choices, string $dir): string
    {
        $id=self::importId($manifest,$row,$map,$mode==='new'?$jobKey:'');
        if(Repository::record($map,$id) || Repository::db()->query('SELECT record_id FROM map_archive_trash WHERE module_srl=? AND record_id=?',$map,$id)->fetchColumn())return 'skipped';
        if($mode==='skip' && self::duplicate($manifest,$row,$map))return 'skipped';
        $data=self::normalize($row);$data['visibility']=$visibility==='preserve' && $row['visibility']!=='group'?$row['visibility']:'private';$data['group_ids']='';
        $db=Repository::db();$created=[];$db->query('SELECT 1')->fetchAll();$db->begin();
        try {
            if(!$db->getHandle()->inTransaction())throw new \RuntimeException('가져오기 트랜잭션을 시작하지 못했습니다.');
            $exists=$db->query('SELECT module_srl FROM modules WHERE module_srl=? AND module=? FOR UPDATE',$map,'map_archive')->fetchColumn();
            if(!$exists)throw new \InvalidArgumentException('대상 지도가 삭제되었습니다.');
            if(Repository::record($map,$id) || ($mode==='skip' && self::duplicate($manifest,$row,$map))){$db->query('SELECT 1')->fetchAll();$db->rollback();return 'skipped';}
            $snapshots=[];
            foreach($row['equipment'] as $item){
                $entry=self::equipment($manifest['equipment'][$item['key']]);$choice=$choices[$item['key']] ?? '';
                if($choice==='new'){
                    $equipmentId=substr(hash('sha256','equipment:'.$map.':'.$item['key']),0,32);
                    $found=$db->query('SELECT * FROM map_archive_equipment WHERE module_srl=? AND equipment_id=?',$map,$equipmentId)->fetch(\PDO::FETCH_ASSOC);
                    if($found && self::equipmentKey($found)!==$item['key'])throw new \InvalidArgumentException('장비 정보가 변경되었습니다. 다시 미리보기를 진행해 주세요.');
                    if(!$found){
                        $values=$entry+['module_srl'=>$map,'equipment_id'=>$equipmentId];
                        $db->query('INSERT INTO map_archive_equipment ('.implode(',',array_keys($values)).') VALUES ('.implode(',',array_fill(0,count($values),'?')).')',array_values($values));
                    }
                }else{
                    $found=$db->query('SELECT equipment_id,kind FROM map_archive_equipment WHERE module_srl=? AND equipment_id=?',$map,$choice)->fetch(\PDO::FETCH_ASSOC);
                    if(!$found || $found['kind']!==$item['kind'])throw new \InvalidArgumentException('연결할 장비를 다시 선택해 주세요.');
                    $equipmentId=$found['equipment_id'];
                }
                $snapshots[]=['equipment_id'=>$equipmentId,'kind'=>$item['kind'],'name'=>$item['name']];
            }
            $data['equipment']=json_encode($snapshots,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
            $zip=new \ZipArchive();if($zip->open($dir.'/archive.zip')!==true)throw new \RuntimeException('가져오기 파일을 읽지 못했습니다.');
            try{
                foreach($row['photos'] as $index=>$photo){
                    $tmp=$dir.'/photo-'.$index.'.'.pathinfo($photo['path'],PATHINFO_EXTENSION);$in=$zip->getStream($photo['path']);$out=fopen($tmp,'wb');
                    if(!$in||!$out)throw new \RuntimeException('사진 복원에 실패했습니다.');
                    try{$bytes=stream_copy_to_stream($in,$out,26214401);}finally{fclose($in);fclose($out);}
                    if($bytes!==$photo['size']||hash_file('sha256',$tmp)!==$photo['sha256'])throw new \InvalidArgumentException('사진 무결성 확인에 실패했습니다.');
                    $name=pathinfo(str_replace('\\','/',$photo['name']),PATHINFO_FILENAME).'.'.pathinfo($photo['path'],PATHINFO_EXTENSION);
                    $file=['tmp_name'=>$tmp,'name'=>$name,'size'=>$bytes,'error'=>UPLOAD_ERR_OK];
                    $created[]=Photos::register($file,$map,bin2hex(random_bytes(16)),true,(int)($created[0]['file_srl'] ?? 0));
                    if(hash_file('sha256',$created[array_key_last($created)]['_path'])!==$photo['sha256'])throw new \InvalidArgumentException('첨부 처리 중 원본 파일이 변경되어 가져오기를 중단했습니다.');
                    unlink($tmp);
                }
            }finally{$zip->close();}
            $photos=array_map(static fn($item)=>array_intersect_key($item,array_flip(['id','name','file_srl'])),$created);
            $data['photos']=json_encode($photos,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
            $data+=['record_id'=>$id,'module_srl'=>$map,'revision'=>bin2hex(random_bytes(16))];
            $db->query('INSERT INTO map_archive_records ('.implode(',',array_keys($data)).') VALUES ('.implode(',',array_fill(0,count($data),'?')).')',array_values($data));
            Photos::bind($map,$id,$photos);
            $db->query('SELECT 1')->fetchAll();$db->commit();
            return 'imported';
        }catch(\Throwable $e){$db->query('SELECT 1')->fetchAll();$db->rollback();Photos::cleanup($created);throw $e;}
        finally{foreach(glob($dir.'/photo-*') ?: [] as $tmp)if(is_file($tmp))@unlink($tmp);}
    }
}
