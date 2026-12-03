<?php
namespace Rhymix\Modules\Map_archive\Models;

class Registration
{
	public static function get(int $map): array
	{
		$config = Config::get();
		$stored = (array)(((array)($config->registration ?? []))[(string)$map] ?? []);
		$mode = in_array($stored['mode'] ?? '', ['admin', 'member', 'group'], true) ? $stored['mode'] : 'admin';
		return ['mode' => $mode, 'groups' => array_values(array_filter(array_unique(array_map('intval', (array)($stored['groups'] ?? []))), static fn($id) => $id > 0))];
	}

	public static function allowed(object $map, ?object $user): bool
	{
		if ($map->module !== 'map_archive' || empty(\ModuleModel::getGrant($map, $user)->access)) return false;
		if (($user->is_admin ?? 'N') === 'Y') return true;
		$member = (int)($user->member_srl ?? 0);
		if ($member < 1) return false;
		$setting = self::get((int)$map->module_srl);
		if ($setting['mode'] === 'member') return true;
		return $setting['mode'] === 'group' && (bool)array_intersect($setting['groups'], array_map('intval', array_keys((array)\MemberModel::getMemberGroups($member))));
	}

	public static function owner(?object $record, ?object $user): bool
	{
		$member=(int)($user->member_srl ?? 0);
		return $record !== null && $member > 0 && (int)($record->member_srl ?? 0)===$member;
	}

	public static function editable(object $map, ?object $user, ?object $record): bool
	{
		if (!$record || (int)($record->module_srl ?? 0)!==(int)$map->module_srl || !self::allowed($map,$user)) return false;
		return ($user->is_admin ?? 'N')==='Y' || self::owner($record,$user);
	}

	public static function authorNickname(object $record, ?object $viewer): string
	{
		if (($viewer->is_admin ?? 'N')!=='Y' || (int)($record->member_srl ?? 0)<1) return '';
		$author=\MemberModel::getMemberInfoByMemberSrl((int)$record->member_srl);
		if (!$author || ($author->is_admin ?? 'N')==='Y') return '';
		return (string)($author->nick_name ?? '');
	}

	public static function save(int $map, object $vars): object
	{
		$mode = (string)($vars->registration_mode ?? '');
		if (!in_array($mode, ['admin', 'member', 'group'], true)) throw new \InvalidArgumentException('기록 등록 권한을 선택해 주세요.');
		$selected = array_values(array_unique(array_map('intval', (array)($vars->registration_groups ?? []))));
		$groups = array_values(array_intersect($selected, array_map('intval', array_keys((array)\MemberModel::getGroups()))));
		if ($mode === 'group' && (!$groups || array_diff($selected, $groups))) throw new \InvalidArgumentException('등록을 허용할 그룹을 선택해 주세요.');
		$config = (object)(array)\ModuleModel::getModuleConfig('map_archive');
		$config->registration = (array)($config->registration ?? []);
		$config->registration[(string)$map] = ['mode' => $mode, 'groups' => $mode === 'group' ? $groups : []];
		return \ModuleController::getInstance()->insertModuleConfig('map_archive', $config);
	}
}
