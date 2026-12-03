<?php
namespace Rhymix\Modules\Map_archive\Controllers;
use Rhymix\Modules\Map_archive\Models\{Config,Repository,AddressUsage};
class Driving extends Index
{
 public function procMap_archiveDriving(): void
 {
  try {
   if (($_SERVER['REQUEST_METHOD'] ?? '')!=='POST' || !\Rhymix\Framework\Security::checkCSRF()) throw new \RuntimeException('페이지를 새로고침한 뒤 다시 시도해 주세요.');
   $map=$this->_map();
   if (!\ModuleModel::getGrant($map,\Context::get('logged_info'))->access) throw new \RuntimeException('지도 접근 권한이 없습니다.');
   $row=Repository::record((int)$map->module_srl,(string)\Context::get('record_id'),$this->_access());
   if (!$row) throw new \RuntimeException('기록을 볼 수 없습니다.');
   $config=Config::forMap((int)$map->module_srl);
   $mode=(string)(\Context::get('route_mode') ?? 'car');
   if($config->provider==='kakao'){
    if($config->kakao_route_enabled!=='Y'||!$config->kakao_route_key||!in_array($mode,(array)$config->kakao_route_modes,true)||!in_array($mode,['car','trn','wlk','bik'],true)) throw new \RuntimeException('선택한 카카오 길찾기가 설정되지 않았습니다.');
   } elseif ($mode!=='car'||$config->provider!=='naver' || $config->driving_enabled!=='Y' || !$config->driving_secret || !$config->naver_client_id) throw new \RuntimeException('자동차 길찾기가 설정되지 않았습니다.');
   $lat=filter_var(\Context::get('start_lat'),FILTER_VALIDATE_FLOAT);$lng=filter_var(\Context::get('start_lng'),FILTER_VALIDATE_FLOAT);
   if ($lat===false || $lng===false || $lat<33 || $lat>39.5 || $lng<124 || $lng>132) throw new \RuntimeException('국내 현재 위치를 확인해 주세요.');
   if (time()-(int)($_SESSION['ma_driving_time'] ?? 0)<5) throw new \RuntimeException('잠시 후 다시 조회해 주세요.');
   $_SESSION['ma_driving_time']=time();
   if (session_status()===PHP_SESSION_ACTIVE) session_write_close();
   if (!function_exists('curl_init')) throw new \RuntimeException('서버의 cURL 확장이 필요합니다.');
   if($config->provider==='kakao'){
    if(!AddressUsage::reserve($config,$mode)) throw new \RuntimeException('선택한 이동수단의 길찾기 사용 한도에 도달했습니다.');
    $this->_json(\Rhymix\Modules\Map_archive\Models\KakaoRoute::request($config->kakao_route_key,$mode,[$lng,$lat],[(float)$row->longitude,(float)$row->latitude]));
   }
   if (!AddressUsage::reserve($config,'car')) throw new \RuntimeException('자동차 길찾기 사용 한도에 도달했습니다.');
   $url='https://maps.apigw.ntruss.com/map-direction/v1/driving?'.http_build_query(['start'=>$lng.','.$lat,'goal'=>$row->longitude.','.$row->latitude,'option'=>'traoptimal']);
   $ch=curl_init($url);curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>15,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_HTTPHEADER=>['x-ncp-apigw-api-key-id: '.$config->naver_client_id,'x-ncp-apigw-api-key: '.$config->driving_secret]]);
   $raw=curl_exec($ch);$code=curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
   if ($raw===false || $code!==200) throw new \RuntimeException('경로 조회에 실패했습니다. Directions 5 인증 정보와 API 사용 상태를 확인해 주세요.');
   $data=json_decode($raw,true);$route=$data['route']['traoptimal'][0] ?? null;
   if (($data['code'] ?? -1)!==0 || !$route || count($route['path'] ?? [])<2) throw new \RuntimeException('이 위치까지 자동차로 이동할 수 있는 경로를 찾지 못했습니다.');
   $this->_json(['path'=>$route['path'],'distance'=>$route['summary']['distance'],'duration'=>$route['summary']['duration']]);
  } catch (\Throwable $e) { $this->_json(['error'=>get_class($e)==='RuntimeException'?$e->getMessage():'경로 조회 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.']); }
 }
}
