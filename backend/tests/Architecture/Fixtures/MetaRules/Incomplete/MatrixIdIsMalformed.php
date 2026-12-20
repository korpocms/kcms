<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Fixtures\MetaRules\Incomplete;

use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;

// Forbidden: a matrix ID without two digits.
final readonly class MatrixIdIsMalformed implements ArchitectureRule
{
    public function matrixId(): string
    {
        return 'ARCH-1';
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
