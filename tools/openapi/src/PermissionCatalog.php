<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * The permissions of one feature from its catalog
 * Features/<Feature>/Domain/permissions.yaml (ADR 027): case names mapped
 * to <feature>.<action> names, and the cases the Visitor role may hold
 * (ADR 030).
 */
final readonly class PermissionCatalog
{
    /**
     * @param array<string, string> $cases            permission names by case name, in catalog order
     * @param list<string>          $visitorGrantable the case names marked visitorGrantable
     */
    private function __construct(
        public string $source,
        public array $cases,
        public array $visitorGrantable,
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
        foreach ($permissions as $case => $permission) {
            $case = (string) $case;
            if (1 !== preg_match('/^[A-Z][A-Za-z0-9]*$/D', $case)) {
                throw new GenerationFailed("{$source}: the case name \"{$case}\" must be PascalCase.");
            }
            if (!is_array($permission) || [] !== array_diff(array_keys($permission), ['name', 'visitorGrantable'])) {
                throw new GenerationFailed("{$source}: {$case} may contain only name and visitorGrantable.");
            }
            $name = $permission['name'] ?? null;
            if (!is_string($name) || !str_starts_with($name, $feature->name.'.')) {
                throw new GenerationFailed("{$source}: the name of {$case} must start with \"{$feature->name}.\" (ADR 027).");
            }
            if (in_array($name, $cases, true)) {
                throw new GenerationFailed("{$source}: the name {$name} is used twice.");
            }
            $visitorGrantable = $permission['visitorGrantable'] ?? false;
            if (!is_bool($visitorGrantable)) {
                throw new GenerationFailed("{$source}: visitorGrantable of {$case} must be true or false.");
            }
            $cases[$case] = $name;
            if ($visitorGrantable) {
                $grantable[] = $case;
            }
        }

        return new self($source, $cases, $grantable);
    }
}
