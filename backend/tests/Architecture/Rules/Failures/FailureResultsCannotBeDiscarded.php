<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Failures;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\ApplicationCode;
use Kcms\Tools\Architecture\PhpStan\ApplicationCodeRule;
use Kcms\Tools\Architecture\PhpStan\FailureTypes;
use Kcms\Tools\Architecture\PhpStan\SourceTree;
use Kcms\Tools\Architecture\PhpStan\Violation;
use PhpParser\Node;
use PhpParser\Node\Expr\Cast\Void_;
use PhpParser\Node\FunctionLike;
use PHPStan\Analyser\Scope;
use PHPStan\Reflection\ReflectionProvider;

/**
 * A PHPStan rule that runs during `composer analyse`. It checks every
 * method and named function in the application code whose return type,
 * PHPDoc included, contains a failure, and every (void) cast (ADR 037).
 * PHPStan itself then reports every call whose result is discarded.
 *
 * @extends ApplicationCodeRule<Node>
 */
final readonly class FailureResultsCannotBeDiscarded extends ApplicationCodeRule
{
    private const string NO_DISCARD = 'NoDiscard';

    public function __construct(
        SourceTree $sourceTree,
        ApplicationCode $applicationCode,
        private FailureTypes $failureTypes,
        private ReflectionProvider $reflectionProvider,
    ) {
        parent::__construct($sourceTree, $applicationCode);
    }

    public function matrixId(): string
    {
        return 'ARCH-36';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Every method and function whose return type contains a failure carries #[\NoDiscard], private ones included. Application code has no (void) casts.',
            why: 'A failure that nobody reads is an error that silently disappears (ADR 037). With #[\NoDiscard], PHP warns and PHPStan reports every call that ignores the result, so each caller handles the failure. A (void) cast would switch that check off; only tests may use it.',
            howToFix: 'Add #[\NoDiscard] to the declaration, also to the interface method it implements. Handle the result at every call: return or map the failure, or log it where it happens. Replace a (void) cast by handling the result.',
            bad: <<<'PHP'
                public function revoke(SessionId $id): ?RevokeSessionFailure

                (void) $this->sessions->revoke($id);
                PHP,
            good: <<<'PHP'
                #[\NoDiscard]
                public function revoke(SessionId $id): ?RevokeSessionFailure

                $failure = $this->sessions->revoke($id);
                if (null !== $failure) {
                    return LogoutFailure::SessionStoreUnavailable;
                }
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return Node::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        if ($node instanceof Void_) {
            return [new Violation('A (void) cast discards a result; application code handles it instead.')];
        }
        if (!$node instanceof FunctionLike || FailureTypes::hasAttribute($node, self::NO_DISCARD)) {
            return [];
        }
        $function = FailureTypes::declared($node, $scope, $this->reflectionProvider);
        if (null === $function || [] === $this->failureTypes->failuresIn(FailureTypes::returnType($function))) {
            return [];
        }

        return [new Violation(sprintf('%s returns a failure but has no #[\NoDiscard].', FailureTypes::describe($function)))];
    }
}
