<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Packages;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\PhpStanTip;
use Kcms\Tools\Architecture\PhpStan\UnitSelectors;
use PHPat\Selector\Selector;
use PHPat\Test\Attributes\TestRule;
use PHPat\Test\Builder\BuildStep;
use PHPat\Test\PHPat;

/**
 * A PHPat test that PHPStan runs during `composer analyse`. The packages
 * are the PHP packages of dependencies.json, identified by namespace.
 */
final readonly class PackagesDoNotUseApplicationCode implements ArchitectureRule
{
    public function __construct(
        private string $allowListPath,
    ) {}

    public function matrixId(): string
    {
        return 'ARCH-16';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Code in packages/ never references first-party code outside the packages: no class in the Kcms namespace except the packages\' own namespaces.',
            why: 'Packages such as the plugin contract are published and versioned on their own (ADR 011). Plugins install them without the application, so a reference into backend/src breaks them and ties the contract to internals that change freely.',
            howToFix: 'Define what the package needs inside the package, as an interface or a value type, and let app adapt the application code to it.',
            bad: <<<'PHP'
                namespace Kcms\PluginApi;

                use Kcms\Core\Logging\PublicApi\Logger;
                PHP,
            good: <<<'PHP'
                namespace Kcms\PluginApi;

                use Kcms\PluginApi\PluginLogger;
                PHP,
        );
    }

    #[TestRule]
    public function packagesDoNotUseApplicationCode(): BuildStep
    {
        $graph = AllowList::fromFile($this->allowListPath)->graph('php');
        $facts = 'Package namespaces: '.implode(', ', UnitSelectors::packageNamespaces($graph)).'.';

        return PHPat::rule()
            ->classes(UnitSelectors::packages($graph))
            ->shouldNot()
            ->dependOn()
            ->classes(Selector::AllOf(
                UnitSelectors::namespaces(UnitSelectors::projectNamespace($graph)),
                Selector::NOT(UnitSelectors::packages($graph)),
            ))
            ->because(PhpStanTip::fromMessage($this->message()->format(self::ruleName(), $this->matrixId(), $facts)))
        ;
    }

    private static function ruleName(): string
    {
        return new \ReflectionClass(self::class)->getShortName();
    }
}
