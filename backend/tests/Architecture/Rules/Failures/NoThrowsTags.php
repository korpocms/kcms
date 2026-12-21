<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Failures;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\ApplicationCodeRule;
use Kcms\Tools\Architecture\PhpStan\Violation;
use PhpParser\Node;
use PhpParser\Node\FunctionLike;
use PHPStan\Analyser\Scope;

/**
 * A PHPStan rule that runs during `composer analyse`. It reads the PHPDoc
 * of every function, method, closure, and property hook in the
 * application code. With PHPStan's checked exceptions (phpstan.neon),
 * it makes every checked exception that escapes a function an error.
 *
 * @extends ApplicationCodeRule<FunctionLike>
 */
final readonly class NoThrowsTags extends ApplicationCodeRule
{
    private const string THROWS_TAG = '/@(?:phpstan-|psalm-)?throws\b/';

    public function matrixId(): string
    {
        return 'ARCH-33';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Application code has no @throws tags. PHPStan checks exceptions: every exception except Unrecoverable and \Error is checked, so a checked exception that escapes a function is reported.',
            why: 'A function reports what a caller can react to as a typed failure, never as an exception (ADR 037). Without @throws, PHPStan\'s checked exceptions report every PHP or library exception that a function lets escape, which forces it to be caught at the call site and turned into a failure. A @throws tag would document the escape instead and pass it on to every caller.',
            howToFix: 'Remove the @throws tag. Catch the exception where the call happens, by its specific type, and return a failure; if only a bug can cause it, rethrow it as Unrecoverable with the exception as previous.',
            bad: <<<'PHP'
                /** @throws \JsonException */
                public function decode(string $json): array
                {
                    return json_decode($json, true, 512, JSON_THROW_ON_ERROR);
                }
                PHP,
            good: <<<'PHP'
                #[\NoDiscard]
                public function decode(string $json): array|DecodeFailure
                {
                    try {
                        return json_decode($json, true, 512, JSON_THROW_ON_ERROR);
                    } catch (\JsonException) {
                        return DecodeFailure::NotJson;
                    }
                }
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return FunctionLike::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        $doc = $node->getDocComment()?->getText() ?? '';
        if (1 !== preg_match(self::THROWS_TAG, $doc)) {
            return [];
        }

        return [new Violation('The PHPDoc has a @throws tag; application code catches exceptions instead of declaring them.')];
    }
}
