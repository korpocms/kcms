<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Layering;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\AllowList\CycleFinder;
use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\Testing\ArchitectureTestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class AllowListHasNoCycles extends ArchitectureTestCase
{
    private const string ALLOW_LIST = 'docs/architecture/dependencies.json';

    public function matrixId(): string
    {
        return 'ARCH-09';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'The dependencies declared in dependencies.json must not form a cycle, neither between modules nor between the units of a module.',
            why: 'Units in a cycle can no longer be understood, tested, or changed in isolation: a change to one can break every other unit in the cycle. A cycle also means the layers no longer point downward only.',
            howToFix: 'Remove one edge of the cycle in docs/architecture/dependencies.json. Move the code both units need down into a lower unit, such as Model, or invert the dependency through a port that the lower unit declares and the higher unit implements.',
            bad: <<<'JSON'
                "feature:domain.internal": ["feature:data-access"],
                "feature:data-access": ["feature:domain.internal"]
                JSON,
            good: <<<'JSON'
                "feature:domain.internal": ["feature:domain.ports", "feature:domain.model"],
                "feature:data-access": ["feature:domain.ports", "feature:domain.model"]
                JSON,
        );
    }

    public function testDeclaredDependenciesHaveNoCycle(): void
    {
        $allowList = AllowList::fromFile(self::repositoryPath(self::ALLOW_LIST));

        $this->assertNoViolations(self::cycles($allowList, AllowList::RUNTIMES), 'Checked: '.self::ALLOW_LIST);
    }

    public function testFixtureWithCycleIsReported(): void
    {
        $allowList = AllowList::fromFile(__DIR__.'/../../Fixtures/allow-lists/cyclic.json');

        $this->assertViolationsFound(self::cycles($allowList, ['php']));
    }

    public function testFixtureWithCycleBetweenPackageLayersIsReported(): void
    {
        $allowList = AllowList::fromFile(__DIR__.'/../../Fixtures/allow-lists/cyclic-layers.json');

        $this->assertViolationsFound(self::cycles($allowList, ['typescript']));
    }

    /**
     * @param list<string> $runtimes
     *
     * @return list<string>
     */
    private static function cycles(AllowList $allowList, array $runtimes): array
    {
        $violations = [];
        foreach ($runtimes as $runtime) {
            $cycle = CycleFinder::find($allowList->graph($runtime)->expandedEdges());
            if (null !== $cycle) {
                $violations[] = sprintf('%s: %s', $runtime, implode(' → ', $cycle));
            }
        }

        return $violations;
    }
}
