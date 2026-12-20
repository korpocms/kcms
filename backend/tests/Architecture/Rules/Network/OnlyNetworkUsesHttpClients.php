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
 * A PHPat test that PHPStan runs during `composer analyse`. Network
 * functions such as curl_* are checked by a separate rule.
 */
final readonly class OnlyNetworkUsesHttpClients implements ArchitectureRule
{
    /**
     * Namespaces of HTTP client libraries and of the PSR-18 and HTTPlug
     * client abstractions.
     */
    public const array HTTP_CLIENT_NAMESPACES = [
        'GuzzleHttp',
        'Symfony\Component\HttpClient',
        'Symfony\Contracts\HttpClient',
        'Psr\Http\Client',
        'Http\Client',
        'Buzz',
        'WpOrg\Requests',
    ];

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
            rule: 'HTTP client libraries may be used only in the Internal unit of the core Network module.',
            why: 'The Network module is the only place that sends outgoing requests. It refuses requests to the instance itself and to loopback or private addresses, and marks every request so that a loop is detected (ADR 024). A client used anywhere else bypasses these guards.',
            howToFix: 'Depend on the PublicApi of the core Network module and let it send the request. If it lacks an operation you need, add it to Network rather than using a client library directly.',
            bad: <<<'PHP'
                namespace Kcms\Features\Members\Domain\Internal;

                use GuzzleHttp\Client;
                PHP,
            good: <<<'PHP'
                namespace Kcms\Features\Members\DataAccess;

                use Kcms\Core\Network\PublicApi\HttpClient;
                PHP,
        );
    }

    #[TestRule]
    public function onlyNetworkUsesHttpClients(): BuildStep
    {
        $graph = AllowList::fromFile($this->allowListPath)->graph('php');
        $facts = 'HTTP client namespaces: '.implode(', ', self::HTTP_CLIENT_NAMESPACES).'.';

        return PHPat::rule()
            ->classes(Selector::AllOf(
                UnitSelectors::sourceFiles($this->sourceRoot),
                Selector::NOT(UnitSelectors::unit($graph, 'core:internal', 'Network')),
            ))
            ->shouldNot()
            ->dependOn()
            ->classes(UnitSelectors::namespaces(...self::HTTP_CLIENT_NAMESPACES))
            ->because(PhpStanTip::fromMessage($this->message()->format(self::ruleName(), $this->matrixId(), $facts)))
        ;
    }

    private static function ruleName(): string
    {
        return new \ReflectionClass(self::class)->getShortName();
    }
}
