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
use PhpParser\Node\Expr\Throw_;
use PHPStan\Analyser\Scope;
use PHPStan\Type\ObjectType;
use PHPStan\Type\VerbosityLevel;

/**
 * A PHPStan rule that runs during `composer analyse`. It checks the type
 * of every throw expression in the application code (ADR 037).
 *
 * @extends ApplicationCodeRule<Throw_>
 */
final readonly class ThrowOnlyUnrecoverable extends ApplicationCodeRule
{
    public function __construct(
        SourceTree $sourceTree,
        ApplicationCode $applicationCode,
        private FailureTypes $failureTypes,
    ) {
        parent::__construct($sourceTree, $applicationCode);
    }

    public function matrixId(): string
    {
        return 'ARCH-31';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Application code throws only Unrecoverable from Core/Result/PublicApi or a subclass of it. This includes rethrowing a caught exception.',
            why: 'A throw is reserved for bugs in KCMS\'s own code (ADR 037). Everything a caller could react to, such as invalid input, a missing record, or an unreachable database, is returned as a typed failure, so the signature shows it and PHPStan checks that callers handle every case. Any other exception would cross layers unseen and end as a 500.',
            howToFix: 'If a correct program can reach the error, return a failure instead: an enum case or a final readonly class that implements Failure, named after the function. If only a bug can cause it, throw new Unrecoverable(\'<the invariant that does not hold>\'), passing a caught exception as previous.',
            bad: <<<'PHP'
                if (null === $user) {
                    throw new \RuntimeException('User not found');
                }
                PHP,
            good: <<<'PHP'
                if (null === $user) {
                    return FindUserFailure::NotFound;
                }

                // Only a bug can reach this:
                throw new Unrecoverable('the router passes only registered operations');
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return Throw_::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        $type = $scope->getType($node->expr);
        if (new ObjectType($this->failureTypes->unrecoverable)->isSuperTypeOf($type)->yes()) {
            return [];
        }

        return [new Violation(
            sprintf('Throws %s; only %s may be thrown.', $type->describe(VerbosityLevel::typeOnly()), $this->failureTypes->unrecoverable),
        )];
    }
}
