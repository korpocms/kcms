<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\AllowList\CoreModule;
use Kcms\Tools\Architecture\AllowList\Graph;
use Kcms\Tools\Architecture\AllowList\PackageDefinition;
use Kcms\Tools\Architecture\AllowList\PackageLayer;

/**
 * Renders the summary tables of ADR 026 from the allow-list: for each
 * runtime the units with what they may use, for each layered package its
 * layers with what they may use, and the core modules with their layer
 * and what they use.
 */
final class TableRenderer
{
    public const string BLOCK = 'dependency-tables';

    public const string ADR = 'docs/architecture/adr/026_source_layout.md';

    public const string ALLOW_LIST = 'docs/architecture/dependencies.json';

    /**
     * Regenerates the tables from the repository root. The php service
     * mounts docs/ read-only, so the command mounts the repository again.
     */
    public const string COMMAND = 'docker compose run --rm --no-deps -v "$PWD:/repo" -w /repo php php tools/architecture/bin/render-tables.php';

    private const array RUNTIME_NAMES = ['php' => 'PHP', 'typescript' => 'TypeScript'];

    /**
     * Core layers in table order; unknown layers follow in the order of
     * the allow-list.
     */
    private const array LAYER_ORDER = ['cross-cutting', 'data-access', 'presentation'];

    private function __construct() {}

    public static function block(): GeneratedBlock
    {
        return new GeneratedBlock(self::BLOCK);
    }

    public static function render(AllowList $allowList): string
    {
        $sections = [];
        foreach (AllowList::RUNTIMES as $runtime) {
            $sections[] = self::unitTable(self::RUNTIME_NAMES[$runtime], $allowList->graph($runtime));
        }
        foreach (AllowList::RUNTIMES as $runtime) {
            foreach ($allowList->graph($runtime)->packages() as $package) {
                if ([] !== $package->layers) {
                    $sections[] = self::layerTable(self::RUNTIME_NAMES[$runtime], $package);
                }
            }
        }
        foreach (AllowList::RUNTIMES as $runtime) {
            $sections[] = self::coreTable(self::RUNTIME_NAMES[$runtime], $allowList->graph($runtime));
        }

        return implode("\n\n", $sections)."\n";
    }

    private static function unitTable(string $runtimeName, Graph $graph): string
    {
        $rows = [];
        foreach ($graph->units() as $unit) {
            if (!$graph->hasAllowEntry($unit->id)) {
                continue;
            }
            $path = self::code($unit->pathPattern).($unit->direct ? ', files directly in it' : '');
            $rows[] = [self::code($unit->id), $path, self::list($graph->allowedSelectors($unit->id))];
        }

        return sprintf("**%s units** (root `%s`):\n\n", $runtimeName, $graph->root())
            .self::table(['Unit', 'Path', 'May use'], $rows);
    }

    private static function layerTable(string $runtimeName, PackageDefinition $package): string
    {
        $rows = array_map(static fn (PackageLayer $layer): array => [
            self::code($layer->id),
            self::code($layer->path),
            $layer->exported ? 'yes' : '',
            self::list(array_map(static fn (string $used): string => $package->id.'.'.$used, $layer->uses)),
        ], array_values($package->layers));

        return sprintf("**%s package `%s` layers** (path `%s`):\n\n", $runtimeName, $package->id, $package->path)
            .self::table(['Layer', 'Path', 'Exported', 'May use'], $rows);
    }

    private static function coreTable(string $runtimeName, Graph $graph): string
    {
        $modules = array_values($graph->coreModules());
        $rank = static function (CoreModule $module): int {
            $index = array_search($module->layer, self::LAYER_ORDER, true);

            return false === $index ? count(self::LAYER_ORDER) : $index;
        };
        // usort is stable: modules with the same rank keep the allow-list order.
        usort($modules, static fn (CoreModule $a, CoreModule $b): int => $rank($a) <=> $rank($b));

        $rows = array_map(static fn (CoreModule $module): array => [
            self::code($module->name),
            $module->layer,
            $module->restricted ? 'yes' : '',
            self::list([...$module->uses, ...$module->packages]),
        ], $modules);

        return sprintf("**%s core modules:**\n\n", $runtimeName)
            .self::table(['Module', 'Layer', 'Restricted', 'Uses'], $rows);
    }

    /**
     * @param list<string>       $header
     * @param list<list<string>> $rows
     */
    private static function table(array $header, array $rows): string
    {
        $lines = [
            self::row($header),
            self::row(array_fill(0, count($header), '---')),
            ...array_map(self::row(...), $rows),
        ];

        return implode("\n", $lines);
    }

    /**
     * @param list<string> $cells
     */
    private static function row(array $cells): string
    {
        $cells = array_map(static fn (string $cell): string => '' === $cell ? ' ' : ' '.str_replace('|', '\|', $cell).' ', $cells);

        return '|'.implode('|', $cells).'|';
    }

    /**
     * @param list<string> $items
     */
    private static function list(array $items): string
    {
        return [] === $items ? 'nothing' : implode(', ', array_map(self::code(...), $items));
    }

    private static function code(string $text): string
    {
        return '`'.$text.'`';
    }
}
