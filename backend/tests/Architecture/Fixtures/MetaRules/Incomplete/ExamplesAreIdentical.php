<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Fixtures\MetaRules\Incomplete;

use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;

// Forbidden: the bad example shows the fix.
final readonly class ExamplesAreIdentical implements ArchitectureRule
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
            bad: '$this->http->get($url);',
            good: '$this->http->get($url);',
        );
    }
}
