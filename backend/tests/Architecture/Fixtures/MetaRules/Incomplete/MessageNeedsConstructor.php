<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Fixtures\MetaRules\Incomplete;

use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;

// Forbidden: a message built from a constructor argument.
final readonly class MessageNeedsConstructor implements ArchitectureRule
{
    public function __construct(private string $subject) {}

    public function matrixId(): string
    {
        return 'ARCH-01';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: sprintf('%s is called only in Core/Network/Internal.', $this->subject),
            why: 'The Network module guards against loopback requests.',
            howToFix: 'Send requests through the PublicApi of the core Network module.',
            bad: 'curl_init($url);',
            good: '$this->http->get($url);',
        );
    }
}
