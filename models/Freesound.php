<?php
namespace Rhymix\Modules\Map_archive\Models;

class Freesound
{
    public static function prune(string $directory): void
    {
        if (!is_dir($directory) || is_link(rtrim($directory,'/\\'))) return;
        $lock=@fopen($directory.'.cleanup.lock','c');
        if (!$lock) return;
        try {
            if (!flock($lock,LOCK_EX|LOCK_NB)) return;
            $files=[];$cutoff=time()-3600;
            foreach(new \DirectoryIterator($directory) as $item) {
                if ($item->isLink() || !$item->isFile() || !preg_match('/^[1-9][0-9]{0,11}(?:\.visual)?\.json$/D',$item->getFilename())) continue;
                $path=$item->getPathname();
                if ($item->getMTime()<=$cutoff || substr($item->getFilename(),-12)!=='.visual.json') @unlink($path);
                else $files[$path]=$item->getMTime();
            }
            arsort($files);
            foreach(array_slice(array_keys($files),255) as $path) @unlink($path);
        } finally { flock($lock,LOCK_UN);fclose($lock); }
    }

    public static function resolve(string $id): array
    {
        if (!preg_match('/^[1-9][0-9]{0,11}$/D',$id)) throw new \InvalidArgumentException('프리사운드 번호를 확인해 주세요.');
        $key=Config::get()->freesound_api_key;
        if ($key==='') throw new \RuntimeException('지도 설정 → 지도 연결에서 프리사운드 API 키를 등록해 주세요.');
        $directory=\RX_BASEDIR.'files/cache/map_archive_freesound/';$file=$directory.$id.'.visual.json';
        self::prune($directory);
        if (is_file($file) && filemtime($file)>time()-3600) {$cached=json_decode(file_get_contents($file),true);if(is_array($cached)&&isset($cached['src']))return $cached;}
        if (!function_exists('curl_init')) throw new \RuntimeException('서버의 cURL 확장이 필요합니다.');
        $handle=curl_init('https://freesound.org/apiv2/sounds/'.$id.'/?fields=id,name,username,url,license,previews,images');
        curl_setopt_array($handle,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>15,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_HTTPHEADER=>['Authorization: Token '.$key,'Accept: application/json']]);
        $raw=curl_exec($handle);$code=curl_getinfo($handle,CURLINFO_HTTP_CODE);curl_close($handle);
        if ($code!==200 || !is_string($raw)) throw new \RuntimeException($code===401||$code===403?'프리사운드 API 키와 이용 권한을 확인해 주세요.':($code===429?'프리사운드 API 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.':'프리사운드 음원을 불러오지 못했습니다.'));
        $data=json_decode($raw,true);$src=$data['previews']['preview-hq-mp3'] ?? ''; $parts=parse_url($src);
        if (($parts['scheme'] ?? '')!=='https' || !in_array($parts['host'] ?? '',['cdn.freesound.org','freesound.org','www.freesound.org'],true)) throw new \RuntimeException('프리사운드 미리듣기 주소를 확인하지 못했습니다.');
        $result=['type'=>'direct','src'=>$src,'playable'=>true,'locked'=>false,'name'=>(string)($data['name'] ?? ''),'author'=>(string)($data['username'] ?? ''),'page'=>'https://freesound.org/s/'.$id.'/','license'=>(string)($data['license'] ?? '')];
        $result['visuals']=[];
        foreach (['waveform'=>'waveform_l','spectrum'=>'spectral_l'] as $kind=>$field) {
            $image=(string)($data['images'][$field] ?? '');$imageParts=parse_url($image);
            if (($imageParts['scheme'] ?? '')==='https' && in_array($imageParts['host'] ?? '',['cdn.freesound.org','freesound.org','www.freesound.org'],true)) $result['visuals'][$kind]=$image;
        }
        if (is_dir($directory)||@mkdir($directory,0755,true)) @file_put_contents($file,json_encode($result,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),LOCK_EX);
        return $result;
    }
}
