<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Fixtures\MetaRules\Complete;

use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;

// Allowed: a rule that explains itself.
final readonly class CurlStaysInNetwork implements ArchitectureRule
{
    public function matrixId(): string
    {
        return 'ARCH-01';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'cURL is called only in Core/Network/Internal.',
            why: 'The Network module guards against loopback requests.',
            howToFix: 'Send requests through the PublicApi of the core Network module.',
            bad: 'curl_init($url);',
            good: '$this->http->get($url);',
        );
    }
}
