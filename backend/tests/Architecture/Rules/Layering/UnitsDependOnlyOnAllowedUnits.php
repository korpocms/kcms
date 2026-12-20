<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Layering;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\AlsoEnforces;
use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\UnitDependencyRules;
use PHPat\Test\Attributes\TestRule;
use PHPat\Test\Builder\BuildStep;

/**
 * A PHPat test that PHPStan runs during `composer analyse`. It builds one
 * rule per unit from the allow-list at analysis time.
 */
#[AlsoEnforces('ARCH-02', 'ARCH-03', 'ARCH-04', 'ARCH-05', 'ARCH-06', 'ARCH-07', 'ARCH-11', 'ARCH-16')]
final readonly class UnitsDependOnlyOnAllowedUnits implements ArchitectureRule
{
    public function __construct(
        private string $sourceRoot,
        private string $allowListPath,
    ) {}

    public function matrixId(): string
    {
        return 'ARCH-15';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'A class may depend only on classes of its own unit, the units that docs/architecture/dependencies.json allows for its unit, and classes outside the Kcms namespace. This also enforces the layer direction (ARCH-02, ARCH-03, ARCH-07), feature isolation (ARCH-04, ARCH-05, ARCH-06), the plugin contract boundary (ARCH-11), and the package boundary (ARCH-16).',
            why: 'Layers and module boundaries keep each feature replaceable and testable on its own: Presentation reaches business behavior only through the facade, the domain knows its storage only through ports, features never reach into each other, and only the app composes them. A single shortcut couples units that the design keeps apart.',
            howToFix: 'Depend on the facade or the PublicApi of the unit you need, or declare a port in your own domain and let a lower unit implement it. If the code belongs elsewhere, move it down into a unit you may use, such as Model, or into app when it spans features. If the design itself must change, change docs/architecture/dependencies.json through an ADR change; never add an exception to make the check pass.',
            bad: <<<'PHP'
                namespace Kcms\Features\Members\Domain\Internal;

                use Kcms\Features\Members\DataAccess\MemberTable;
                use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
                PHP,
            good: <<<'PHP'
                namespace Kcms\Features\Members\Domain\Internal;

                use Kcms\Features\Members\Domain\Ports\MemberRepository;
                use Kcms\Core\Logging\PublicApi\Logger;
                PHP,
        );
    }

    /**
     * @return iterable<string, BuildStep>
     */
    #[TestRule]
    public function unitsDependOnlyOnAllowedUnits(): iterable
    {
        $graph = AllowList::fromFile($this->allowListPath)->graph('php');
        $ruleName = new \ReflectionClass($this)->getShortName();

        return UnitDependencyRules::build(
            $graph,
            $this->sourceRoot,
            fn (string $facts): string => $this->message()->format($ruleName, $this->matrixId(), $facts),
        );
    }
}
