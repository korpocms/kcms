<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Fixtures\MetaRules\Complete;

use Kcms\Tools\Architecture\AlsoEnforces;
use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;

// Forbidden: a rule that enforces rows the matrix does not list (ARCH-99,
// ARCH-98) or that do not name PHP (ARCH-03). It explains itself, though.
#[AlsoEnforces('ARCH-03', 'ARCH-98')]
final readonly class EnforcesUnlistedRules implements ArchitectureRule
{
    public function matrixId(): string
    {
        return 'ARCH-99';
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
