<?php
namespace Rhymix\Modules\Map_archive\Models;
class KakaoRoute
{
 public static function request(string $key,string $mode,array $start,array $end): array
 {
  $names=['car'=>'directions','trn'=>'publictraffic','wlk'=>'walk','bik'=>'bicycle'];
  if(!isset($names[$mode])) throw new \RuntimeException('이동수단을 확인해 주세요.');
  $params=$mode==='car'?['origin'=>implode(',',$start),'destination'=>implode(',',$end),'summary'=>'false','alternatives'=>'false','priority'=>'RECOMMEND']:['start_x'=>$start[0],'start_y'=>$start[1],'end_x'=>$end[0],'end_y'=>$end[1]];
  $url=($mode==='car'?'https://apis-navi.kakaomobility.com/v1/':'https://dapi.kakao.com/v2/routing/').$names[$mode].'?'.http_build_query($params);
  $ch=curl_init($url);curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>15,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_HTTPHEADER=>['Authorization: KakaoAK '.$key]]);
  $raw=curl_exec($ch);$code=curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
  if($raw===false||$code!==200) throw new \RuntimeException('카카오 경로 조회에 실패했습니다. REST API 키와 API 사용 권한·쿼터를 확인해 주세요.');
  return self::normalize(json_decode($raw,true) ?? [],$mode);
 }
 public static function normalize(array $data,string $mode): array
 {
  $segments=[];$distance=$seconds=null;
  if($mode==='car'){
   $route=$data['routes'][0] ?? [];
   if(($route['result_code'] ?? -1)!==0) throw new \RuntimeException('이 위치까지 이동할 수 있는 경로를 찾지 못했습니다.');
   $distance=$route['summary']['distance']??null;$seconds=$route['summary']['duration']??null;
   foreach($route['sections']??[] as $section)foreach($section['roads']??[] as $road){$points=[];$vertices=$road['vertexes']??[];for($i=0;$i+1<count($vertices);$i+=2)$points[]=[$vertices[$i],$vertices[$i+1]];$segments[]=$points;}
  }else{
   $route=$mode==='trn'?($data['routes'][0]??[]):($data['route']??[]);
   $distance=$route['properties']['totalDistance']??null;$seconds=$route['properties']['totalTime']??null;
   $steps=$mode==='trn'?($route['steps']??[]):array_merge([], ...array_map(static function($leg){return $leg['steps']??[];},$route['legs']??[]));
   foreach($steps as $step)$segments[]=$step['path']['points']??[];
  }
  $paths=[];$path=[];
  foreach($segments as $segment){$points=[];foreach($segment as $point){if(!is_array($point)||count($point)!==2||!is_numeric($point[0])||!is_numeric($point[1])||!is_finite((float)$point[0])||!is_finite((float)$point[1])||abs((float)$point[0])>180||abs((float)$point[1])>90)throw new \RuntimeException('올바른 경로 좌표를 받지 못했습니다.');$points[]=[(float)$point[0],(float)$point[1]];}if(count($points)>=2){$paths[]=$points;array_push($path,...$points);}}
  if(count($path)<2||!is_numeric($distance)||!is_numeric($seconds)||$distance<0||$seconds<0)throw new \RuntimeException('이 위치까지 이동할 수 있는 경로를 찾지 못했습니다.');
  return ['path'=>$path,'paths'=>$paths,'distance'=>(float)$distance,'duration'=>(float)$seconds*1000,'mode'=>$mode];
 }
}
