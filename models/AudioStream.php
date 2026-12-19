<?php
namespace Rhymix\Modules\Map_archive\Models;

class AudioStream
{
	public static function range(string $header): array
	{
		if ($header === '') return [0, 4194303];
		if (!preg_match('/^bytes=(\d{1,12})-(\d{0,12})$/D', $header, $match)) throw new \InvalidArgumentException('지원하지 않는 음원 구간입니다.');
		$start = (int)$match[1];
		$end = $match[2] === '' ? $start + 4194303 : min((int)$match[2], $start + 4194303);
		if ($end < $start) throw new \InvalidArgumentException('음원 구간이 올바르지 않습니다.');
		return [$start, $end];
	}

	public static function send(string $url): void
	{
		if (strpos($url, 'https://drive.usercontent.google.com/download?') !== 0 || !function_exists('curl_init'))
		{
			http_response_code(502); exit;
		}
		try { [$start, $end] = self::range((string)($_SERVER['HTTP_RANGE'] ?? '')); }
		catch (\InvalidArgumentException $e) { http_response_code(416); exit; }
		if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
		while (ob_get_level()) ob_end_clean();
		$headers = []; $status = 0; $sent = false; $bytes = 0;
		$handle = curl_init($url);
		curl_setopt_array($handle, [
			CURLOPT_FOLLOWLOCATION => false,
			CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
			CURLOPT_CONNECTTIMEOUT => 10,
			CURLOPT_TIMEOUT => 90,
			CURLOPT_RANGE => $start . '-' . $end,
			CURLOPT_USERAGENT => 'RecordingMap/0.4.0',
			CURLOPT_HEADERFUNCTION => static function ($curl, string $line) use (&$headers, &$status): int {
				if (preg_match('~^HTTP/\S+ (\d+)~', $line, $match)) { $status = (int)$match[1]; $headers = []; }
				elseif (strpos($line, ':') !== false) { [$name, $value] = explode(':', $line, 2); $headers[strtolower(trim($name))] = trim($value); }
				return strlen($line);
			},
			CURLOPT_WRITEFUNCTION => static function ($curl, string $chunk) use (&$headers, &$status, &$sent, &$bytes, $start, $end): int {
				if (!$sent)
				{
					$type = strtolower(explode(';', $headers['content-type'] ?? '')[0]);
					if ($status !== 206 || !in_array($type, ['audio/mpeg', 'audio/mp3', 'audio/x-mpeg'], true) || !preg_match('~^bytes (\d+)-(\d+)/(\d+)$~', $headers['content-range'] ?? '', $range) || (int)$range[1] !== $start || (int)$range[2] > $end || (int)$range[3] <= (int)$range[2]) return 0;
					http_response_code(206);
					header('Content-Type: audio/mpeg');
					header('Content-Disposition: inline');
					header('Accept-Ranges: bytes');
					header('Content-Range: ' . $headers['content-range']);
					header('Content-Length: ' . ((int)$range[2] - (int)$range[1] + 1));
					header('Cache-Control: private, no-store');
					header('X-Content-Type-Options: nosniff');
					header('X-Accel-Buffering: no');
					$sent = true;
				}
				$length = strlen($chunk);
				if ($bytes + $length > $end - $start + 1 || connection_aborted()) return 0;
				$bytes += $length; echo $chunk; flush(); return $length;
			},
		]);
		curl_exec($handle); curl_close($handle);
		if (!$sent) { http_response_code($status === 416 ? 416 : 502); header('Cache-Control: private, no-store'); }
		exit;
	}
}
