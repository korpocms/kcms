<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * The permissions of one feature from its catalog
 * Features/<Feature>/Domain/permissions.yaml (ADR 027): case names mapped
 * to <feature>.<action> names with their labels and descriptions, the
 * cases every principal holds, and the cases reserved for administrators.
 */
final readonly class PermissionCatalog
{
    /**
     * @param array<string, string> $cases         permission names by case name, in catalog order
     * @param list<string>          $alwaysGranted the case names marked alwaysGranted
     * @param array<string, string> $labels        labels by case name
     * @param array<string, string> $descriptions  descriptions by case name
     * @param list<string>          $adminOnly     the case names marked adminOnly
     */
    private function __construct(
        public string $source,
        public array $cases,
        public array $alwaysGranted,
        public array $labels,
        public array $descriptions,
        public array $adminOnly,
    ) {}

    /**
     * @param mixed  $permissions the decoded catalog
     * @param string $source      the catalog path for messages and file headers
     */
    public static function parse(Feature $feature, mixed $permissions, string $source): self
    {
        if (!is_array($permissions) || [] === $permissions || array_is_list($permissions)) {
            throw new GenerationFailed("{$source} must map case names to permissions.");
        }
        $cases = [];
        $grantable = [];
        $labels = [];
        $descriptions = [];
        $adminOnly = [];
        foreach ($permissions as $case => $permission) {
            $case = (string) $case;
            if (1 !== preg_match('/^[A-Z][A-Za-z0-9]*$/D', $case)) {
                throw new GenerationFailed("{$source}: the case name \"{$case}\" must be PascalCase.");
            }
            if (!is_array($permission) || [] !== array_diff(array_keys($permission), ['name', 'label', 'description', 'alwaysGranted', 'adminOnly'])) {
                throw new GenerationFailed("{$source}: {$case} may contain only name, label, description, alwaysGranted, and adminOnly.");
            }
            $name = $permission['name'] ?? null;
            if (!is_string($name) || !str_starts_with($name, $feature->name.'.')) {
                throw new GenerationFailed("{$source}: the name of {$case} must start with \"{$feature->name}.\" (ADR 027).");
            }
            if (in_array($name, $cases, true)) {
                throw new GenerationFailed("{$source}: the name {$name} is used twice.");
            }
            $alwaysGranted = $permission['alwaysGranted'] ?? false;
            if (!is_bool($alwaysGranted)) {
                throw new GenerationFailed("{$source}: alwaysGranted of {$case} must be true or false.");
            }
            $label = self::text($permission, 'label', $case, $source);
            $description = self::text($permission, 'description', $case, $source);
            $isAdminOnly = $permission['adminOnly'] ?? false;
            if (!is_bool($isAdminOnly)) {
                throw new GenerationFailed("{$source}: adminOnly of {$case} must be true or false.");
            }
            if ($isAdminOnly && $alwaysGranted) {
                throw new GenerationFailed("{$source}: {$case} cannot be both alwaysGranted and adminOnly.");
            }
            $cases[$case] = $name;
            $labels[$case] = $label;
            $descriptions[$case] = $description;
            if ($alwaysGranted) {
                $grantable[] = $case;
            }
            if ($isAdminOnly) {
                $adminOnly[] = $case;
            }
        }

        return new self($source, $cases, $grantable, $labels, $descriptions, $adminOnly);
    }

    /**
     * @param array<mixed> $permission
     */
    private static function text(array $permission, string $key, string $case, string $source): string
    {
        $text = $permission[$key] ?? null;
        if (!is_string($text) || '' === trim($text)) {
            throw new GenerationFailed("{$source}: {$case} needs a {$key}.");
        }

        return $text;
    }
}
