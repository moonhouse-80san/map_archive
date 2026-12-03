<?php
namespace Rhymix\Modules\Map_archive\Controllers;
use Rhymix\Modules\Map_archive\Models\{Config,AddressUsage};
class Search extends Index
{
 public function procMap_archiveSearch(): void
 {
  try {
   if (($_SERVER['REQUEST_METHOD'] ?? '')!=='POST' || !\Rhymix\Framework\Security::checkCSRF()) throw new \RuntimeException('페이지를 새로고침한 뒤 다시 시도해 주세요.');
   $map=$this->_map();
   if (!\ModuleModel::getGrant($map,\Context::get('logged_info'))->access) throw new \RuntimeException('지도 접근 권한이 없습니다.');
   $config=Config::forMap((int)$map->module_srl);
   $provider=(string)$config->provider;
   $ready=false;
   if ($provider==='naver') $ready=$config->naver_search_enabled==='Y' && $config->naver_search_id!=='' && $config->naver_search_secret!=='';
   elseif ($provider==='kakao') $ready=$config->kakao_search_enabled==='Y' && $config->kakao_key!=='';
   elseif ($provider==='google') $ready=$config->google_search_enabled==='Y' && $config->api_key!=='';
   if (!$ready) throw new \RuntimeException('장소 검색이 설정되지 않았습니다.');
   $query=trim((string)preg_replace('/\s+/u',' ',(string)\Context::get('search_query')));
   if ($query==='' || mb_strlen($query)>80) throw new \RuntimeException('검색어를 1~80자로 입력해 주세요.');
   $mode=\Context::get('search_mode')==='geo'?'geo':($provider==='naver'?'place':'reserve');
   $throttle='ma_search_time_'.$mode;
   if (time()-(int)($_SESSION[$throttle] ?? 0)<1) throw new \RuntimeException('잠시 후 다시 검색해 주세요.');
   $_SESSION[$throttle]=time();
   if (session_status()===PHP_SESSION_ACTIVE) session_write_close();
   if ($mode==='geo') {
    if ($provider!=='kakao' && ($config->{$provider.'_address_enabled'} ?? 'N')!=='Y') throw new \RuntimeException('주소 검색이 설정되지 않았습니다.');
    if (!AddressUsage::reserve($config,'geo')) throw new \RuntimeException('주소 검색 사용 한도에 도달했습니다.');
    $this->_json(['allowed'=>true]);
   }
   if ($mode==='reserve') {
    if (!AddressUsage::reserve($config,'search')) throw new \RuntimeException('장소 검색 사용 한도에 도달했습니다. 잠시 후 다시 이용해 주세요.');
    $this->_json(['allowed'=>true]);
   }
   if (!function_exists('curl_init')) throw new \RuntimeException('서버의 cURL 확장이 필요합니다.');
   if (!AddressUsage::reserve($config,'search')) throw new \RuntimeException('장소 검색 사용 한도에 도달했습니다. 잠시 후 다시 이용해 주세요.');
   $ch=curl_init('https://naverapihub.apigw.ntruss.com/search/v1/local?'.http_build_query(['query'=>$query,'display'=>5,'start'=>1,'sort'=>'random','format'=>'json']));
   curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>10,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_HTTPHEADER=>['X-NCP-APIGW-API-KEY-ID: '.$config->naver_search_id,'X-NCP-APIGW-API-KEY: '.$config->naver_search_secret]]);
   $raw=curl_exec($ch);$code=curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
   if ($code===401 || $code===403) throw new \RuntimeException('NAVER API HUB 인증에 실패했습니다. 관리자 설정의 Client ID, Secret과 Application의 ‘지역’ API 등록을 확인해 주세요.');
   if ($code===429) throw new \RuntimeException('NAVER API HUB 호출 한도를 초과했습니다. 잠시 후 다시 이용해 주세요.');
   if ($raw===false || $code!==200) throw new \RuntimeException('장소 검색에 실패했습니다. 잠시 후 다시 시도해 주세요.');
   $items=[];
   foreach ((array)(json_decode($raw,true)['items'] ?? []) as $row) {
    $x=(float)($row['mapx'] ?? 0);$y=(float)($row['mapy'] ?? 0);
    $lng=abs($x)>1000?$x/10000000:$x;$lat=abs($y)>1000?$y/10000000:$y;
    $title=trim(html_entity_decode(strip_tags((string)($row['title'] ?? '')),ENT_QUOTES|ENT_HTML5,'UTF-8'));
    if ($title==='' || $lat<33 || $lat>39.5 || $lng<124 || $lng>132) continue;
    $items[]=['title'=>$title,'category'=>trim((string)($row['category'] ?? '')),'address'=>trim((string)(($row['roadAddress'] ?? '')!==''?$row['roadAddress']:($row['address'] ?? ''))),'lat'=>round($lat,7),'lng'=>round($lng,7)];
   }
   $this->_json(['items'=>$items]);
  } catch (\Throwable $e) { $this->_json(['error'=>get_class($e)==='RuntimeException'?$e->getMessage():'장소 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.']); }
 }
}
