<?php
namespace Rhymix\Modules\Map_archive\Models;

/** Portable position and time exports for independent archive records. */
class RecordExport
{
	public static function hasLocation(object $record): bool
	{
		return is_numeric($record->latitude ?? null) && is_numeric($record->longitude ?? null)
			&& is_finite((float)$record->latitude) && is_finite((float)$record->longitude)
			&& abs((float)$record->latitude) <= 90 && abs((float)$record->longitude) <= 180;
	}

	/** Legacy record dates contain local wall time without an offset. */
	public static function time(string $value, \DateTimeZone $zone): ?\DateTimeImmutable
	{
		if ($value === '') return null;
		$format = strlen($value) === 16 ? 'Y-m-d H:i' : 'Y-m-d H:i:s';
		$date = \DateTimeImmutable::createFromFormat('!' . $format, $value, $zone);
		if (!$date || $date->format($format) !== $value) throw new \InvalidArgumentException('기록 일시를 확인해 주세요.');
		return $date;
	}

	/** PHP 7.4 fputcsv() has no eol argument, so the record terminator is swapped to CRLF here. */
	private static function _putCsv($stream, array $row)
	{
		$buffer = fopen('php://temp', 'r+');
		if (fputcsv($buffer, $row, ',', '"', '') === false) { fclose($buffer); return false; }
		rewind($buffer);
		$line = stream_get_contents($buffer);
		fclose($buffer);
		return fwrite($stream, substr($line, 0, -1) . "\r\n");
	}

	public static function write($stream, iterable $records, string $format, \DateTimeZone $zone): int
	{
		if (!in_array($format, ['gpx', 'csv'], true)) throw new \InvalidArgumentException('내보내기 형식을 확인해 주세요.');
		$count = 0;
		$xml = null;
		if ($format === 'csv')
		{
			fwrite($stream, "\xEF\xBB\xBF");
			self::_putCsv($stream, ['record_id','title','recorded_at','timezone','latitude','longitude','address','visibility','media_url','environment','notes']);
		}
		else
		{
			$xml = new \XMLWriter();
			$xml->openMemory();
			$xml->startDocument('1.0', 'UTF-8');
			$xml->startElementNS(null, 'gpx', 'http://www.topografix.com/GPX/1/1');
			$xml->writeAttribute('version', '1.1');
			$xml->writeAttribute('creator', 'Map Archive');
			fwrite($stream, $xml->flush());
		}
		foreach ($records as $record)
		{
			$located = self::hasLocation($record);
			if ($format === 'gpx' && !$located) continue;
			$date = self::time((string)$record->recorded_at, $zone);
			if ($format === 'csv')
			{
				$row = [$record->record_id, $record->title, $date ? $date->format(DATE_ATOM) : '', $zone->getName(),
					$located ? $record->latitude : '', $located ? $record->longitude : '', $record->address ?? '',
					$record->visibility, $record->media_url ?? '', $record->environment ?? '', $record->notes ?? ''];
				// Spreadsheet applications must treat user text as text, not formulas.
				$row = array_map(static function ($value) {
					$text = (string)$value;
					return preg_match('/^[\s\x00-\x20]*[=+@-]/u', $text) && !is_numeric($text) ? "'" . $text : $text;
				}, $row);
				if (self::_putCsv($stream, $row) === false) throw new \RuntimeException('CSV 저장에 실패했습니다.');
			}
			else
			{
				$xml->startElement('wpt');
				$xml->writeAttribute('lat', number_format((float)$record->latitude, 8, '.', ''));
				$longitude = (float)$record->longitude === 180.0 ? -180.0 : (float)$record->longitude;
				$xml->writeAttribute('lon', number_format($longitude, 8, '.', ''));
				if ($date) $xml->writeElement('time', $date->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z'));
				$xml->writeElement('name', $record->title);
				$xml->writeElement('cmt', $record->record_id);
				$xml->writeElement('desc', trim(($record->address ?? '') . "\n" . ($record->notes ?? '')));
				if (!empty($record->media_url))
				{
					$xml->startElement('link');
					$xml->writeAttribute('href', $record->media_url);
					$xml->endElement();
				}
				$xml->endElement();
				if (fwrite($stream, $xml->flush()) === false) throw new \RuntimeException('GPX 저장에 실패했습니다.');
			}
			$count++;
		}
		if ($xml)
		{
			$xml->endElement();
			$xml->endDocument();
			fwrite($stream, $xml->flush());
		}
		if (!$count) throw new \InvalidArgumentException($format === 'gpx' ? 'GPS 좌표가 있는 기록이 없습니다.' : '내보낼 기록이 없습니다.');
		return $count;
	}
}
