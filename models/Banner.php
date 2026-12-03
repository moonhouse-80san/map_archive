<?php
namespace Rhymix\Modules\Map_archive\Models;

class Banner
{
	public static function get(int $map): array
	{
		$all=(array)(Config::get()->map_banners ?? []);
		return array_merge(['enabled'=>false,'mode'=>'text','design'=>'classic','eyebrow'=>'','accent_text'=>'','title'=>'','dates'=>'','description'=>'','opacity'=>80,'cloth'=>true,'image'=>'','poster'=>'','list_enabled'=>false,'list_title'=>'참여 장소','list_speed'=>'normal','list_desktop_count'=>9,'list_mobile_count'=>4,'list_ids'=>[]],(array)($all[(string)$map] ?? []));
	}

	public static function normalize(object $vars): array
	{
		$mode=$vars->banner_mode ?? 'text';
		if(!in_array($mode,['text','image'],true))throw new \InvalidArgumentException('배너 표시 방식을 확인해 주세요.');
		$design=$vars->banner_design ?? 'classic';
		if(!in_array($design,['classic','glass','typography','gallery'],true))throw new \InvalidArgumentException('배너 디자인을 확인해 주세요.');
		$opacity=filter_var($vars->banner_opacity ?? 80,FILTER_VALIDATE_INT);
		if($opacity===false || $opacity<20 || $opacity>100)throw new \InvalidArgumentException('불투명도는 20~100%로 설정해 주세요.');
		$ids=$vars->banner_list_ids ?? [];$speed=$vars->banner_list_speed ?? 'normal';
		if(!is_array($ids) || count($ids)>100 || count(Validation::ids($ids))!==count($ids))throw new \InvalidArgumentException('참여 장소는 최대 100개까지 선택해 주세요.');
		if(!in_array($speed,['slow','normal','fast'],true))throw new \InvalidArgumentException('목록 이동 속도를 확인해 주세요.');
		$desktop=filter_var($vars->banner_list_desktop_count ?? 9,FILTER_VALIDATE_INT);$mobile=filter_var($vars->banner_list_mobile_count ?? 4,FILTER_VALIDATE_INT);
		if($desktop===false || $mobile===false || $desktop<1 || $desktop>20 || $mobile<1 || $mobile>20)throw new \InvalidArgumentException('표시 개수는 컴퓨터·모바일 각각 1~20개로 설정해 주세요.');
		return ['enabled'=>($vars->banner_enabled ?? '')==='Y','mode'=>$mode,'design'=>$design,'eyebrow'=>Validation::text($vars->banner_eyebrow ?? '',80),'accent_text'=>Validation::text($vars->banner_accent_text ?? '',16),'title'=>Validation::text($vars->banner_title ?? '',80),'dates'=>Validation::text($vars->banner_dates ?? '',80),'description'=>Validation::text($vars->banner_description ?? '',180),'opacity'=>$opacity,'cloth'=>($vars->banner_cloth ?? '')==='Y','list_enabled'=>($vars->banner_list_enabled ?? '')==='Y','list_title'=>Validation::text($vars->banner_list_title ?? '',30) ?: '참여 장소','list_speed'=>$speed,'list_desktop_count'=>$desktop,'list_mobile_count'=>$mobile,'list_ids'=>$ids];
	}

	public static function directory(int $map): string
	{
		return Photos::directory().'banners/'.$map.'/';
	}

	public static function upload(int $map, array $file): string
	{
		if(($file['error'] ?? UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'] ?? '') || ($file['size'] ?? 0)>5*1024*1024)throw new \InvalidArgumentException('5MB 이하의 이미지 파일을 선택해 주세요.');
		$info=@getimagesize($file['tmp_name']);
		if(!$info || !in_array($info[2],[IMAGETYPE_JPEG,IMAGETYPE_PNG,IMAGETYPE_WEBP],true) || $info[0]*$info[1]>16000000)throw new \InvalidArgumentException('JPEG, PNG, WebP 이미지(최대 1,600만 화소)를 선택해 주세요.');
		FileProtection::requireProtected();
		$image=@imagecreatefromstring(file_get_contents($file['tmp_name']));
		if(!$image)throw new \InvalidArgumentException('이미지를 읽지 못했습니다.');
		$scale=min(1,1800/$info[0],1800/$info[1]);$w=max(1,(int)round($info[0]*$scale));$h=max(1,(int)round($info[1]*$scale));
		$canvas=imagecreatetruecolor($w,$h);imagealphablending($canvas,false);imagesavealpha($canvas,true);imagefill($canvas,0,0,imagecolorallocatealpha($canvas,0,0,0,127));imagecopyresampled($canvas,$image,0,0,0,0,$w,$h,$info[0],$info[1]);
		$dir=self::directory($map);if(!is_dir($dir)&&!mkdir($dir,0755,true))throw new \RuntimeException('배너 저장 폴더를 만들지 못했습니다.');
		$name=bin2hex(random_bytes(16)).'.png';
		try{if(!imagepng($canvas,$dir.$name,6))throw new \RuntimeException('배너 이미지를 저장하지 못했습니다.');}finally{imagedestroy($canvas);imagedestroy($image);}
		return $name;
	}

	public static function save(int $map, object $vars, array $files): object
	{
		$value=self::normalize($vars);$old=self::get($map);$created=[];
		if(($vars->banner_list_form ?? '')!=='Y')foreach(['list_enabled','list_title','list_speed','list_desktop_count','list_mobile_count','list_ids'] as $key)$value[$key]=$old[$key];
		if($value['list_ids'] && count(self::candidates($map,'',$value['list_ids']))!==count($value['list_ids']))throw new \InvalidArgumentException('선택한 참여 장소가 이 지도에 있는지 확인해 주세요.');
		try{
			foreach(['image','poster'] as $kind){
				$value[$kind]=($vars->{'banner_remove_'.$kind} ?? '')==='Y' ? '' : $old[$kind];
				$file=$files['banner_'.$kind] ?? [];
				if(($file['error'] ?? UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_NO_FILE){$value[$kind]=self::upload($map,$file);$created[]=$value[$kind];}
			}
			if($value['enabled'] && (($value['mode']==='image' && !$value['image']) || ($value['mode']==='text' && !$value['title'])))throw new \InvalidArgumentException('이미지형은 배너 이미지, 텍스트형은 행사명을 입력해 주세요.');
			$config=(object)(array)\ModuleModel::getModuleConfig('map_archive');$config->map_banners=(array)($config->map_banners ?? []);$config->map_banners[(string)$map]=$value;
			$output=\ModuleController::getInstance()->insertModuleConfig('map_archive',$config);
			if(!$output->toBool())throw new \RuntimeException($output->getMessage());
			return $output;
		}catch(\Throwable $e){foreach($created as $name)@unlink(self::directory($map).$name);throw $e;}
	}

	public static function display(object $map, bool $admin = false): array
	{
		$value=self::get((int)$map->module_srl);
		foreach(['image','poster'] as $kind)$value[$kind]=$value[$kind] ? getNotEncodedUrl('','mid',$map->mid,'act','dispMap_archiveBannerImage','map_srl',$map->module_srl,'banner_kind',$kind) : '';
		if(!$admin)unset($value['list_ids']);
		return $value;
	}

	public static function candidates(int $map, string $keyword = '', ?array $ids = null, array $access = ['1=1',[]], int $limit = 50): array
	{
		if($ids===[])return [];
		$where='module_srl = ? AND '.$access[0];$params=array_merge([$map],$access[1]);
		if($ids!==null){$where.=' AND record_id IN ('.implode(',',array_fill(0,count($ids),'?')).')';$params=array_merge($params,$ids);}
		if($keyword!==''){$where.=' AND title LIKE ?';$params[]='%'.$keyword.'%';}
		$rows=Repository::db()->query(StorageMigration::sql('SELECT record_id,module_srl,title,latitude,longitude,pin_style,pin_color,profile_snapshot FROM map_archive_records WHERE ').$where.' ORDER BY title,record_id'.($ids===null?' LIMIT '.max(1,min(101,$limit)):''),$params)->fetchAll(\PDO::FETCH_OBJ);
		return array_map(static function($row){$profile=Profile::forRecord($row);return array_merge(['record_id'=>$row->record_id,'title'=>$row->title,'latitude'=>(float)$row->latitude,'longitude'=>(float)$row->longitude,'text_tags'=>($profile['fields']['tags'] ?? true)?($profile['text_tags'] ?? ''):'','preset'=>$profile['preset']],Profile::recordPin($row));},$rows);
	}

	public static function entries(int $map, array $access): array
	{
		$value=self::get($map);if(!$value['list_enabled'] || !$value['list_ids'])return [];
		$rows=self::candidates($map,'',$value['list_ids'],$access);$menu=Profile::filterMenu($map);
		if($menu['enabled'])$rows=array_values(array_filter($rows,static fn($row)=>in_array($row['preset'],$menu['items'],true)));
		$order=array_flip($value['list_ids']);usort($rows,static fn($a,$b)=>$order[$a['record_id']]<=>$order[$b['record_id']]);return $rows;
	}

	public static function cleanup(int $map, array $previous): void
	{
		$value=self::get($map);$keep=[$value['image'],$value['poster']];
		foreach($previous as $name){if(!is_string($name) || !preg_match('/^[a-f0-9]{32}\.png$/D',$name) || in_array($name,$keep,true))continue;$path=self::directory($map).$name;if(!is_link($path))@unlink($path);}
	}
}
