<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Tooling;

use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\PhpStanTip;
use Kcms\Tools\Architecture\PhpStan\UnitSelectors;
use PHPat\Test\Attributes\TestRule;
use PHPat\Test\Builder\BuildStep;
use PHPat\Test\PHPat;

/**
 * A PHPat test that PHPStan runs during `composer analyse`. It checks the
 * classes in the source root; tests in backend/tests may use tools.
 */
final readonly class ApplicationDoesNotUseTools implements ArchitectureRule
{
    public const string TOOLS_NAMESPACE = 'Kcms\Tools';

    public function __construct(
        private string $sourceRoot,
    ) {}

    public function matrixId(): string
    {
        return 'ARCH-14';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Application code in backend/src never references classes in the Kcms\Tools namespace, the code in tools/.',
            why: 'tools/ holds publisher tooling that builds and checks release packages. It is never part of a release package (ADR 014), so application code that uses it fails on every installation.',
            howToFix: 'Move the code the application needs into a core module or a feature. Only tests in backend/tests may use the tools.',
            bad: <<<'PHP'
                namespace Kcms\App\Composition;

                use Kcms\Tools\Release\PackageIndex;
                PHP,
            good: <<<'PHP'
                namespace Kcms\Tests\Release;

                use Kcms\Tools\Release\PackageIndex;
                PHP,
        );
    }

    #[TestRule]
    public function applicationDoesNotUseTools(): BuildStep
    {
        return PHPat::rule()
            ->classes(UnitSelectors::sourceFiles($this->sourceRoot))
            ->shouldNot()
            ->dependOn()
            ->classes(UnitSelectors::namespaces(self::TOOLS_NAMESPACE))
            ->because(PhpStanTip::fromMessage($this->message()->format(self::ruleName(), $this->matrixId())))
        ;
    }

    private static function ruleName(): string
    {
        return new \ReflectionClass(self::class)->getShortName();
    }
}
