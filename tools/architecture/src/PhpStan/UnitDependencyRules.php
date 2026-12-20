<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

use Kcms\Tools\Architecture\AllowList\ConcreteUnit;
use Kcms\Tools\Architecture\AllowList\ConcreteUnits;
use Kcms\Tools\Architecture\AllowList\Graph;
use PHPat\Selector\Selector;
use PHPat\Selector\SelectorInterface;
use PHPat\Test\Builder\BuildStep;
use PHPat\Test\PHPat;

/**
 * Builds one PHPat rule per concrete unit of a PHP graph: the classes of
 * the unit can only depend on the units the allow-list permits, on their
 * own unit, and on classes outside the project namespace.
 */
final class UnitDependencyRules
{
    /**
     * Code in tools/ is outside both module graphs. ARCH-14 reports any use
     * of it, so these rules ignore it instead of reporting it a second time.
     */
    private const string TOOLS_NAMESPACE = 'Kcms\Tools';

    private function __construct() {}

    /**
     * Rules are keyed by the readable unit name, such as
     * ".Members.domain.internal". PHPat appends the key to the test method
     * name in the error identifier; the leading dot keeps the two apart.
     *
     * @param \Closure(string): string $explain turns the facts about one
     *                                          unit into the tip a violation prints
     *
     * @return iterable<string, BuildStep>
     */
    public static function build(Graph $graph, string $sourceRoot, \Closure $explain): iterable
    {
        $project = trim($graph->namespace() ?? '', '\\');
        if ('' === $project) {
            throw new \InvalidArgumentException('Unit dependency rules need a graph with a namespace.');
        }
        $units = ConcreteUnits::discover($graph, $sourceRoot);

        foreach ($units->checked() as $unit) {
            $targets = $units->allowedTargets($unit);
            $selectors = [
                self::selector($unit, $units),
                ...array_map(static fn (ConcreteUnit $target): SelectorInterface => self::selector($target, $units), $targets),
                Selector::NOT(Selector::inNamespace($project)),
                Selector::inNamespace(self::TOOLS_NAMESPACE),
            ];

            yield '.'.$unit->name => PHPat::rule()
                ->classes(self::selector($unit, $units))
                ->canOnly()
                ->dependOn()
                ->classes(...$selectors)
                ->because(PhpStanTip::fromMessage($explain(self::facts($unit, $units->nestedIn($unit), $targets, $project))))
            ;
        }
    }

    /**
     * Selects the classes of a unit, leaving out the units nested inside it.
     */
    private static function selector(ConcreteUnit $unit, ConcreteUnits $units): SelectorInterface
    {
        $own = self::namespaceSelector($unit);
        $nested = $units->nestedIn($unit);
        if ([] === $nested) {
            return $own;
        }

        return Selector::AllOf($own, Selector::NoneOf(...array_map(self::namespaceSelector(...), $nested)));
    }

    private static function namespaceSelector(ConcreteUnit $unit): SelectorInterface
    {
        if ($unit->direct) {
            return Selector::inNamespace('/^'.preg_quote($unit->namespace, '/').'$/', true);
        }

        return Selector::inNamespace($unit->namespace);
    }

    /**
     * @param list<ConcreteUnit> $nested
     * @param list<ConcreteUnit> $targets
     */
    private static function facts(ConcreteUnit $unit, array $nested, array $targets, string $project): string
    {
        $lines = [
            sprintf(
                'Unit %s (%s) covers the classes %s %s%s.',
                $unit->name,
                $unit->node,
                $unit->direct ? 'directly in' : 'in',
                $unit->namespace,
                [] === $nested ? '' : ', except those of '.implode(', ', array_map(static fn (ConcreteUnit $other): string => $other->name, $nested)),
            ),
            'It may depend only on:',
            '- classes of its own unit',
        ];
        foreach ($targets as $target) {
            $lines[] = sprintf('- %s: %s%s', $target->name, $target->namespace, $target->direct ? ' (directly)' : '');
        }
        $lines[] = sprintf('- classes outside the %s namespace, such as PHP and library classes', $project);

        return implode("\n", $lines);
    }
}
