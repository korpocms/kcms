<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Network;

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
final readonly class OnlyMailUsesPhpMailer implements ArchitectureRule
{
    public const string PHPMAILER_NAMESPACE = 'PHPMailer';

    public function __construct(
        private string $sourceRoot,
        private string $allowListPath,
    ) {}

    public function matrixId(): string
    {
        return 'ARCH-12';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'PHPMailer may be used only in the Internal unit of the core Mail module.',
            why: 'Mail is the only module besides Network that opens outgoing connections, and only for SMTP (ADR 031). Keeping PHPMailer inside Mail/Internal keeps that exception small: nothing else can open an SMTP connection, and headers are set only through the mail module.',
            howToFix: 'Send mail through the PublicApi of the core Mail module. If it lacks an option you need, add it to Mail rather than using PHPMailer directly.',
            bad: <<<'PHP'
                namespace Kcms\Features\Members\Domain\Internal;

                use PHPMailer\PHPMailer\PHPMailer;
                PHP,
            good: <<<'PHP'
                namespace Kcms\Features\Members\Domain\Internal;

                use Kcms\Core\Mail\PublicApi\Mailer;
                PHP,
        );
    }

    #[TestRule]
    public function onlyMailUsesPhpMailer(): BuildStep
    {
        $graph = AllowList::fromFile($this->allowListPath)->graph('php');

        return PHPat::rule()
            ->classes(Selector::AllOf(
                UnitSelectors::sourceFiles($this->sourceRoot),
                Selector::NOT(UnitSelectors::unit($graph, 'core:internal', 'Mail')),
            ))
            ->shouldNot()
            ->dependOn()
            ->classes(UnitSelectors::namespaces(self::PHPMAILER_NAMESPACE))
            ->because(PhpStanTip::fromMessage($this->message()->format(self::ruleName(), $this->matrixId())))
        ;
    }

    private static function ruleName(): string
    {
        return new \ReflectionClass(self::class)->getShortName();
    }
}
