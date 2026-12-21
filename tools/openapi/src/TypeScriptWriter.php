<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * Writes the TypeScript permission constants and union type of one
 * feature (ADR 027), formatted as Biome formats them.
 */
final readonly class TypeScriptWriter
{
    private const int LINE_WIDTH = 80;

    public function __construct(
        private Feature $feature,
        private string $header,
    ) {}

    public function permissions(PermissionCatalog $permissions): string
    {
        $name = $this->feature->permissionSchema();
        $lines = [
            '// '.$this->header,
            '',
            "/** The permissions of the {$this->feature->name} feature (ADR 027). */",
            "export const {$name} = {",
        ];
        foreach ($permissions->cases as $case => $value) {
            $lines[] = "  {$case}: ".self::string($value).',';
        }
        $lines[] = '} as const;';
        $lines[] = '';
        $lines = [...$lines, ...self::fit(
            "export type {$name} = (typeof {$name})[keyof typeof {$name}];",
            ["export type {$name} =", "  (typeof {$name})[keyof typeof {$name}];"],
        )];
        $lines[] = '';
        $lines[] = '/** Whether the Visitor role may hold a permission (ADR 030). */';
        $lines[] = 'export const '.lcfirst($name).'IsVisitorGrantable = {';
        foreach ($permissions->cases as $case => $value) {
            $grantable = in_array($case, $permissions->visitorGrantable, true) ? 'true' : 'false';
            $lines[] = '  '.self::string($value).": {$grantable},";
        }
        $lines = [...$lines, ...self::fit(
            "} as const satisfies Record<{$name}, boolean>;",
            ['} as const satisfies Record<', "  {$name},", '  boolean', '>;'],
        )];

        return implode("\n", $lines)."\n";
    }

    /**
     * Biome keeps a statement on one line when it fits the line width.
     *
     * @param list<string> $broken
     *
     * @return list<string>
     */
    private static function fit(string $line, array $broken): array
    {
        return strlen($line) <= self::LINE_WIDTH ? [$line] : $broken;
    }

    private static function string(string $value): string
    {
        return json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }
}
