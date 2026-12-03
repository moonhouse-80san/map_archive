<?php
namespace Rhymix\Modules\Map_archive\Controllers;

use Rhymix\Modules\Map_archive\Models\BackupArchive;
use Rhymix\Modules\Map_archive\Models\Repository;
use Rhymix\Modules\Map_archive\Models\Validation;

class Backup extends Admin
{
    public function dispMap_archiveAdminImport(): void
    {
        BackupArchive::root();
        $map=(int)$this->_map()->module_srl;
        \Context::set('ma_upload_limit',BackupArchive::uploadLimit());
        \Context::set('ma_import_result',$_SESSION['map_archive_import_result'][$map] ?? null);
        unset($_SESSION['map_archive_import_result'][$map]);
        $this->_view('import');
    }

    public function procMap_archiveAdminPrepareBackup(): object
    {
        return $this->_write(function(){
            $map=(int)$this->_map()->module_srl;BackupArchive::root();
            if(\Context::get('export_scope')==='all')$ids=Repository::db()->query('SELECT record_id FROM map_archive_records WHERE module_srl=? ORDER BY regdate,record_id',$map)->fetchAll(\PDO::FETCH_COLUMN);
            else $ids=Validation::ids(\Context::get('record_ids'));
            if(!$ids)throw new \InvalidArgumentException('백업할 기록을 선택해 주세요.');
            $parts=BackupArchive::plan($map,$ids);$key=bin2hex(random_bytes(24));
            foreach($_SESSION['map_archive_backups'] ?? [] as $old=>$job)if($job['expires']<time())unset($_SESSION['map_archive_backups'][$old]);
            if(count($_SESSION['map_archive_backups'] ?? [])>=5)array_shift($_SESSION['map_archive_backups']);
            $_SESSION['map_archive_backups'][$key]=['map'=>$map,'member'=>(int)\Context::get('logged_info')->member_srl,'expires'=>time()+3600,'parts'=>$parts,'count'=>count($ids)];
            $this->setRedirectUrl($this->_url('dispMap_archiveAdminBackup',$map,['backup_key'=>$key]));
        },false);
    }

    protected function backupPlan(): array
    {
        $key=(string)\Context::get('backup_key');$job=$_SESSION['map_archive_backups'][$key] ?? null;
        if(!$job||$job['expires']<time()||$job['member']!==(int)\Context::get('logged_info')->member_srl||$job['map']!==(int)$this->_map()->module_srl)throw new \InvalidArgumentException('백업 요청이 만료되었습니다. 다시 선택해 주세요.');
        return $job;
    }

    public function dispMap_archiveAdminBackup(): void
    {
        $job=$this->backupPlan();\Context::set('ma_backup',$job);\Context::set('ma_backup_key',(string)\Context::get('backup_key'));$this->_view('backup');
    }

    public function procMap_archiveAdminDownloadBackup(): object
    {
        return $this->_write(function(){
            $job=$this->backupPlan();$part=filter_var(\Context::get('part'),FILTER_VALIDATE_INT);
            if($part===false||!isset($job['parts'][$part]))throw new \InvalidArgumentException('백업 범위를 확인해 주세요.');
            [$key,$dir]=BackupArchive::createJob();$file=$dir.'/archive.zip';
            try{
                BackupArchive::write($job['map'],$job['parts'][$part]['ids'],$file);
                header('Content-Type: application/zip');header('Content-Disposition: attachment; filename="map-archive-'.date('Ymd').'-'.($part+1).'.zip"');header('Content-Length: '.filesize($file));header('Cache-Control: private, no-store');header('X-Content-Type-Options: nosniff');header('Referrer-Policy: no-referrer');
                readfile($file);
            }finally{BackupArchive::remove($dir);}
            exit;
        },false);
    }

    public function procMap_archiveAdminPreviewImport(): object
    {
        return $this->_write(function(){
            $map=(int)$this->_map()->module_srl;$upload=$_FILES['backup_file'] ?? [];
            if(($upload['error'] ?? UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_OK||!is_uploaded_file($upload['tmp_name'] ?? '')||filesize($upload['tmp_name'])>BackupArchive::uploadLimit())throw new \InvalidArgumentException('ZIP 업로드에 실패했습니다. 파일과 서버 업로드 한도를 확인해 주세요.');
            [$key,$dir]=BackupArchive::createJob();
            try{
                if(!move_uploaded_file($upload['tmp_name'],$dir.'/archive.zip'))throw new \RuntimeException('백업 업로드를 보관하지 못했습니다.');
                $manifest=BackupArchive::inspect($dir.'/archive.zip',$dir);
                if(file_put_contents($dir.'/manifest.json',json_encode($manifest,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),LOCK_EX)===false)throw new \RuntimeException('가져오기 미리보기를 저장하지 못했습니다.');
                foreach($_SESSION['map_archive_imports'] ?? [] as $old=>$job)if($job['expires']<time()){BackupArchive::remove(BackupArchive::root().'/'.$old);unset($_SESSION['map_archive_imports'][$old]);}
                if(count($_SESSION['map_archive_imports'] ?? [])>=3)throw new \InvalidArgumentException('진행 중인 가져오기를 완료하거나 종료한 뒤 다시 올려 주세요.');
                $_SESSION['map_archive_imports'][$key]=['map'=>$map,'member'=>(int)\Context::get('logged_info')->member_srl,'expires'=>time()+7200,'cursor'=>0,'imported'=>0,'skipped'=>0,'started'=>false,'complete'=>false];
                $this->setRedirectUrl($this->_url('dispMap_archiveAdminImportPreview',$map,['import_key'=>$key]));
            }catch(\Throwable $e){BackupArchive::remove($dir);throw $e;}
        },false);
    }

    protected function importJob(): array
    {
        $key=(string)\Context::get('import_key');$job=$_SESSION['map_archive_imports'][$key] ?? null;
        if(!preg_match('/^[a-f0-9]{48}$/D',$key)||!$job||$job['expires']<time()||$job['member']!==(int)\Context::get('logged_info')->member_srl||$job['map']!==(int)$this->_map()->module_srl)throw new \InvalidArgumentException('가져오기 요청이 만료되었습니다. ZIP 파일을 다시 선택해 주세요.');
        $dir=BackupArchive::root().'/'.$key;
        if(!is_file($dir.'/manifest.json'))throw new \InvalidArgumentException('임시 백업 파일이 만료되었습니다. 다시 올려 주세요.');
        $manifest=json_decode(file_get_contents($dir.'/manifest.json'),true,128,JSON_THROW_ON_ERROR);
        return [$key,$job,$manifest,$dir];
    }

    public function dispMap_archiveAdminImportPreview(): void
    {
        [$key,$job,$manifest]=$this->importJob();$map=$job['map'];$duplicates=0;
        foreach($manifest['records'] as $row)if(BackupArchive::duplicate($manifest,$row,$map))$duplicates++;
        \Context::set('ma_import_key',$key);\Context::set('ma_job',$job);\Context::set('ma_manifest',$manifest);\Context::set('ma_duplicates',$duplicates);
        \Context::set('ma_equipment_plan',BackupArchive::equipmentPlan($manifest,$map));\Context::set('ma_existing_equipment',Repository::equipment($map));
        $this->_view('import_preview');
    }

    public function procMap_archiveAdminStartImport(): object
    {
        return $this->_write(function(){
            [$key,$job,$manifest]=$this->importJob();
            if(!$job['started']){
                $mode=(string)\Context::get('duplicate_mode');$visibility=(string)\Context::get('import_visibility');$choices=\Context::get('equipment_choices') ?? [];
                if(!in_array($mode,['skip','new'],true)||!in_array($visibility,['private','preserve'],true)||!is_array($choices))throw new \InvalidArgumentException('가져오기 옵션을 확인해 주세요.');
                $existing=[];foreach(Repository::equipment($job['map']) as $item)$existing[$item->equipment_id]=$item;
                foreach($manifest['equipment'] as $id=>$entry){$choice=$choices[$id] ?? '';if($choice!=='new'&&(!isset($existing[$choice])||$existing[$choice]->kind!==$entry['kind']))throw new \InvalidArgumentException('모든 장비의 연결 방법을 선택해 주세요.');}
                $job+=['mode'=>$mode,'visibility'=>$visibility,'choices'=>array_intersect_key($choices,$manifest['equipment'])];$job['started']=true;
                $_SESSION['map_archive_imports'][$key]=$job;
            }
            $this->setRedirectUrl($this->_url('dispMap_archiveAdminImportPreview',$job['map'],['import_key'=>$key]));
        },false);
    }

    public function procMap_archiveAdminImportStep(): void
    {
        $this->_requireAdmin(true);
        try{
            [$key,$job,$manifest,$dir]=$this->importJob();
            if(!$job['started'])throw new \InvalidArgumentException('가져오기 옵션을 먼저 확인해 주세요.');
            $start=microtime(true);$processed=0;
            while(!$job['complete']&&$job['cursor']<count($manifest['records'])&&$processed<3){
                $result=BackupArchive::importRecord($manifest,$manifest['records'][$job['cursor']],$job['map'],$key,$job['mode'],$job['visibility'],$job['choices'],$dir);
                $job[$result]++;$job['cursor']++;$job['expires']=time()+7200;$_SESSION['map_archive_imports'][$key]=$job;touch($dir);$processed++;
                if(microtime(true)-$start>8)break;
            }
            if($job['cursor']>=count($manifest['records'])){$job['complete']=true;@unlink($dir.'/archive.zip');$_SESSION['map_archive_imports'][$key]=$job;}
            $this->_json(['ok'=>true,'done'=>$job['complete'],'processed'=>$job['cursor'],'total'=>count($manifest['records']),'imported'=>$job['imported'],'skipped'=>$job['skipped']]);
        }catch(\Throwable $e){$this->_json(['ok'=>false,'message'=>$e instanceof \InvalidArgumentException?$e->getMessage():'가져오기를 중단했습니다. 완료된 기록은 보존됩니다. 다시 시도하거나 서버 로그를 확인해 주세요.']);}
    }

    public function procMap_archiveAdminCloseImport(): object
    {
        return $this->_write(function(){
            [$key,$job,,$dir]=$this->importJob();BackupArchive::remove($dir);unset($_SESSION['map_archive_imports'][$key]);
            $_SESSION['map_archive_import_result'][$job['map']]=['imported'=>$job['imported'],'skipped'=>$job['skipped']];
            $this->setRedirectUrl($this->_url('dispMap_archiveAdminImport',$job['map']));
        },false);
    }
}
