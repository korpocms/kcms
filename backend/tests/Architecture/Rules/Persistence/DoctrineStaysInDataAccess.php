<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Persistence;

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
 * A PHPat test that PHPStan runs during `composer analyse`.
 */
final readonly class DoctrineStaysInDataAccess implements ArchitectureRule
{
    public const array DOCTRINE_NAMESPACES = [
        'Doctrine\ORM',
        'Doctrine\DBAL',
        'Doctrine\Migrations',
    ];

    public function __construct(
        private string $sourceRoot,
        private string $allowListPath,
    ) {}

    public function matrixId(): string
    {
        return 'ARCH-19';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Doctrine classes (Doctrine\ORM, Doctrine\DBAL, Doctrine\Migrations) may be used only in feature DataAccess layers and the core Database module.',
            why: 'The domain stays independent of how data is stored (ADR 006). It names its storage needs as ports with domain types, and only DataAccess adapters implement them with Doctrine. Doctrine types anywhere else couple business code, presentation, or other core modules to the ORM and let entities leak out of DataAccess.',
            howToFix: 'Declare a port in your feature\'s Domain/Ports that speaks in domain types, implement it in the feature\'s DataAccess with Doctrine, and let the Assembly wire the adapter. Assemblies pass the Database module\'s own handle and never reference Doctrine classes.',
            bad: <<<'PHP'
                namespace Kcms\Features\Members\Domain\Internal;

                use Doctrine\ORM\EntityManagerInterface;
                PHP,
            good: <<<'PHP'
                namespace Kcms\Features\Members\DataAccess;

                use Doctrine\ORM\EntityManagerInterface;
                use Kcms\Features\Members\Domain\Ports\MemberRepository;
                PHP,
        );
    }

    #[TestRule]
    public function doctrineStaysInDataAccess(): BuildStep
    {
        $graph = AllowList::fromFile($this->allowListPath)->graph('php');

        return PHPat::rule()
            ->classes(Selector::AllOf(
                UnitSelectors::sourceFiles($this->sourceRoot),
                Selector::NoneOf(
                    UnitSelectors::unit($graph, 'feature:data-access'),
                    UnitSelectors::coreModule($graph, 'Database'),
                ),
            ))
            ->shouldNot()
            ->dependOn()
            ->classes(UnitSelectors::namespaces(...self::DOCTRINE_NAMESPACES))
            ->because(PhpStanTip::fromMessage($this->message()->format(self::ruleName(), $this->matrixId())))
        ;
    }

    private static function ruleName(): string
    {
        return new \ReflectionClass(self::class)->getShortName();
    }
}
