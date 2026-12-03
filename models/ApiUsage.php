<?php
namespace Rhymix\Modules\Map_archive\Models;

class ApiUsage
{
 public static function ready(): bool
 {
  return StorageMigration::exists('map_archive_api_usage');
 }

 public static function identity(string $provider, string $key): string
 {
  return hash('sha256', $provider . ':' . $key);
 }

 public static function calendar(string $provider, ?\DateTimeImmutable $now = null): array
 {
  if (!in_array($provider, ['google', 'kakao', 'naver'], true)) throw new \InvalidArgumentException('지도 제공자를 확인해 주세요.');
  $date = ($now ?? new \DateTimeImmutable())->setTimezone(new \DateTimeZone($provider === 'google' ? 'America/Los_Angeles' : 'Asia/Seoul'));
  return [$date->format('Ymd'), $date->format('Ym')];
 }

 public static function record(string $provider, string $key): void
 {
  if ($key === '' || !self::ready()) return;
  [$day] = self::calendar($provider);
  $credential = self::identity($provider, $key);
  $id = hash('sha256', $credential . ':' . $day);
  $time = gmdate('YmdHis');
  Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('INSERT INTO map_archive_api_usage (usage_id, provider, credential_hash, usage_day, load_count, first_seen, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?) ON DUPLICATE KEY UPDATE load_count = load_count + 1, updated_at = VALUES(updated_at)'), $id, $provider, $credential, $day, $time, $time);
 }

 public static function summary(object $config): array
 {
  $ready = self::ready();
  $rows = [];
  foreach (['google' => ['Google Maps', $config->api_key, $config->google_daily_limit, $config->google_monthly_limit], 'naver'=>['네이버 지도',$config->naver_client_id,$config->naver_daily_limit,$config->naver_monthly_limit], 'kakao' => ['카카오맵', $config->kakao_key, $config->kakao_daily_limit, $config->kakao_monthly_limit]] as $provider => [$name, $key, $daily, $monthly])
  {
   [$day, $month] = self::calendar($provider);
   $usage = null;
   if ($ready && $key !== '')
   {
    $usage = Repository::db()->query(\Rhymix\Modules\Map_archive\Models\StorageMigration::sql('SELECT COALESCE(SUM(CASE WHEN usage_day = ? THEN load_count ELSE 0 END), 0) AS daily, COALESCE(SUM(CASE WHEN usage_day LIKE ? THEN load_count ELSE 0 END), 0) AS monthly, MIN(first_seen) AS first_seen, MAX(updated_at) AS updated_at FROM map_archive_api_usage WHERE provider = ? AND credential_hash = ?'), $day, $month . '%', $provider, self::identity($provider, $key))->fetchAll(\PDO::FETCH_OBJ)[0] ?? null;
   }
   if ($provider === 'google' && $ready && $key !== '')
   {
    $totals = Usage::totals();
    $usage->daily = $totals['daily'];
    $usage->monthly = $totals['monthly'];
   }
   if ($provider==='naver' && $ready && $key!=='') { $totals=NaverUsage::totals(); $usage ??= new \stdClass(); $usage->daily=$totals['daily']; $usage->monthly=$totals['monthly']; }
   if ($provider==='kakao' && $ready && $key!=='') { $totals=KakaoUsage::totals(); $usage ??= new \stdClass(); $usage->daily=$totals['daily']; $usage->monthly=$totals['monthly']; }
   $rows[] = ['provider' => $provider, 'name' => $name, 'registered' => $key !== '', 'active' => $config->provider === $provider, 'ready' => $ready, 'daily' => $usage ? (int)$usage->daily : null, 'monthly' => $usage ? (int)$usage->monthly : null, 'daily_limit' => $daily, 'monthly_limit' => $monthly, 'first_seen' => self::displayTime($usage->first_seen ?? ''), 'updated_at' => self::displayTime($usage->updated_at ?? '')];
  }
  foreach (['google'=>['Google Maps',$config->api_key], 'naver'=>['네이버 지도',$config->naver_client_id], 'kakao'=>['카카오맵',$config->kakao_key]] as $provider=>[$name,$key])
  {
   foreach (['geo'=>'주소 검색 (Geocoding)','rev'=>'좌표→주소 (Reverse Geocoding)'] as $service=>$label)
   {
    $usage = $ready ? AddressUsage::totals($provider,$service) : [];
    [$daily,$monthly] = AddressUsage::limits($config,$provider,$service);
    $enabled = $provider === 'kakao' || ($config->{$provider . '_address_enabled'} ?? 'N') === 'Y';
    $rows[] = ['provider'=>$provider . '_' . $service, 'name'=>$name . ' / ' . $label, 'registered'=>$key !== '', 'active'=>$config->provider === $provider && $enabled, 'ready'=>$ready, 'daily'=>(int)($usage['daily'] ?? 0), 'monthly'=>(int)($usage['monthly'] ?? 0), 'daily_limit'=>$daily, 'monthly_limit'=>$monthly, 'first_seen'=>self::displayTime($usage['first_seen'] ?? ''), 'updated_at'=>self::displayTime($usage['updated_at'] ?? '')];
   }
  }
  $usage=$ready?AddressUsage::totals('naver','car'):[];[$daily,$monthly]=AddressUsage::limits($config,'naver','car');
  $rows[]=['provider'=>'naver_car','name'=>'네이버 지도 / 자동차 길찾기 (Directions 5)','registered'=>$config->naver_client_id!=='' && $config->driving_secret!=='','active'=>$config->provider==='naver' && $config->driving_enabled==='Y','ready'=>$ready,'daily'=>(int)($usage['daily']??0),'monthly'=>(int)($usage['monthly']??0),'daily_limit'=>$daily,'monthly_limit'=>$monthly,'first_seen'=>self::displayTime($usage['first_seen']??''),'updated_at'=>self::displayTime($usage['updated_at']??'')];
  $usage=$ready?AddressUsage::totals('naver','search'):[];[$daily,$monthly]=AddressUsage::limits($config,'naver','search');$rows[]=['provider'=>'naver_search','name'=>'NAVER API HUB 지역 검색 / 지도 장소 검색','registered'=>$config->naver_search_id!=='' && $config->naver_search_secret!=='','active'=>$config->provider==='naver' && $config->naver_search_enabled==='Y','ready'=>$ready,'daily'=>(int)($usage['daily']??0),'monthly'=>(int)($usage['monthly']??0),'daily_limit'=>$daily,'monthly_limit'=>$monthly,'first_seen'=>self::displayTime($usage['first_seen']??''),'updated_at'=>self::displayTime($usage['updated_at']??'')];
  foreach(['kakao'=>['카카오맵 / 장소·주소 검색 (Local)',$config->kakao_key!=='','kakao_search_enabled'],'google'=>['Google Maps / 장소 검색 (Places)',$config->api_key!=='','google_search_enabled']] as $sp=>$si){
   $usage=$ready?AddressUsage::totals($sp,'search'):[];[$daily,$monthly]=AddressUsage::limits($config,$sp,'search');
   $rows[]=['provider'=>$sp.'_search','name'=>$si[0],'registered'=>$si[1],'active'=>$config->provider===$sp && $config->{$si[2]}==='Y','ready'=>$ready,'daily'=>(int)($usage['daily']??0),'monthly'=>(int)($usage['monthly']??0),'daily_limit'=>$daily,'monthly_limit'=>$monthly,'first_seen'=>self::displayTime($usage['first_seen']??''),'updated_at'=>self::displayTime($usage['updated_at']??'')];
  }
  foreach(['car'=>'자동차','trn'=>'대중교통','wlk'=>'도보','bik'=>'자전거'] as $service=>$label){
   $usage=$ready?AddressUsage::totals('kakao',$service):[];[$daily,$monthly]=AddressUsage::limits($config,'kakao',$service);
   $rows[]=['provider'=>'kakao_'.$service,'name'=>'카카오맵 / '.$label.' 길찾기','registered'=>$config->kakao_route_key!=='','active'=>$config->provider==='kakao' && $config->kakao_route_enabled==='Y' && in_array($service,(array)$config->kakao_route_modes,true),'ready'=>$ready,'daily'=>(int)($usage['daily']??0),'monthly'=>(int)($usage['monthly']??0),'daily_limit'=>$daily,'monthly_limit'=>$monthly,'first_seen'=>self::displayTime($usage['first_seen']??''),'updated_at'=>self::displayTime($usage['updated_at']??'')];
  }
  return ['rows' => $rows, 'checked_at' => (new \DateTimeImmutable('now', new \DateTimeZone('Asia/Seoul')))->format('Y-m-d H:i:s')];
 }

 private static function displayTime(string $time): string
 {
  $date = $time !== '' ? \DateTimeImmutable::createFromFormat('!YmdHis', $time, new \DateTimeZone('UTC')) : false;
  return $date ? $date->setTimezone(new \DateTimeZone('Asia/Seoul'))->format('Y-m-d H:i:s') : '';
 }
}

