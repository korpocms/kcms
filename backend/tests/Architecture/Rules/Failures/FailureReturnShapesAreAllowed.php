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
use PhpParser\Node\FunctionLike;
use PHPStan\Analyser\Scope;
use PHPStan\Reflection\ReflectionProvider;
use PHPStan\Type\VerbosityLevel;

/**
 * A PHPStan rule that runs during `composer analyse`. It checks the
 * return type, PHPDoc included, of every method and named function in
 * the application code whose return type contains a failure (ADR 037).
 * Closures, arrow functions, and property hooks are not checked.
 *
 * @extends ApplicationCodeRule<FunctionLike>
 */
final readonly class FailureReturnShapesAreAllowed extends ApplicationCodeRule
{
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
        return 'ARCH-34';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'A return type that contains a failure has one of three shapes: XFailure, ?XFailure (null means success), or T|XFailure with exactly one failure type and exactly one success type that is not null.',
            why: 'Callers tell success from failure with one instanceof check, and PHPStan checks that they handle every case of the one failure type (ADR 037). A second failure type splits that handling, and null next to a success type makes "nothing found" look like a third outcome that every caller must remember.',
            howToFix: 'Give the function one failure type, a sealed interface if the cases carry different data. If "nothing" is a valid success, return a success type that says so, such as UserLookup, instead of null next to the success type.',
            bad: <<<'PHP'
                #[\NoDiscard]
                public function find(UserId $id): User|null|FindUserFailure
                PHP,
            good: <<<'PHP'
                #[\NoDiscard]
                public function find(UserId $id): UserLookup|FindUserFailure
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return FunctionLike::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        $function = FailureTypes::declared($node, $scope, $this->reflectionProvider);
        if (null === $function) {
            return [];
        }
        $returnType = FailureTypes::returnType($function);
        $members = FailureTypes::members($returnType);
        $failures = $this->failureTypes->failuresIn($returnType);
        if ([] === $failures || (1 === count($failures) && count($members) <= 2)) {
            return [];
        }

        return [new Violation(
            sprintf('%s returns %s; a return type with a failure is XFailure, ?XFailure, or T|XFailure.', FailureTypes::describe($function), $returnType->describe(VerbosityLevel::typeOnly())),
            sprintf('It has %d failure type(s) and %d other type(s).', count($failures), count($members) - count($failures)),
        )];
    }
}
