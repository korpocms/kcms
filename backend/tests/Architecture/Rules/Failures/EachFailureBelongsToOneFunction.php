<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Failures;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\FailureOwners;
use Kcms\Tools\Architecture\PhpStan\MessageRule;
use Kcms\Tools\Architecture\PhpStan\Violation;
use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\CollectedDataNode;

/**
 * A PHPStan rule that runs during `composer analyse`. It reads what
 * FailureOwners collected over the application code and reports every
 * declaration of a failure type, or of a variant of a sealed one, that
 * more than one function returns (ADR 037).
 *
 * @extends MessageRule<CollectedDataNode>
 */
final readonly class EachFailureBelongsToOneFunction extends MessageRule
{
    public function matrixId(): string
    {
        return 'ARCH-37';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Each failure type, and each variant of a sealed failure interface, is returned by one public or protected function only. A method that implements or overrides another counts as that function. Private methods may return the failure, or a variant of it, of the method they serve.',
            why: 'A failure names the ways one function can fail (ADR 037). If two functions share it, a new case for one shows up as a case every caller of the other must handle, and the failures of one layer or module leak into another instead of being mapped. A variant shared by two sealed interfaces ties their functions together the same way.',
            howToFix: 'Give the function its own failure, named <Function>Failure in the namespace of its class, and map the failure it receives into it. A private helper may return the failure of the public method it serves.',
            bad: <<<'PHP'
                public function login(Credentials $credentials): Session|AccessFailure
                public function logout(SessionId $id): ?AccessFailure
                PHP,
            good: <<<'PHP'
                public function login(Credentials $credentials): Session|LoginFailure
                public function logout(SessionId $id): ?LogoutFailure
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return CollectedDataNode::class;
    }

    protected function checks(string $file): bool
    {
        return true;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        $declarations = [];
        foreach ($node->get(FailureOwners::class) as $file => $entries) {
            foreach ($entries as $entry) {
                foreach ($entry['failures'] as $failure) {
                    $declarations[$failure][] = ['file' => $file] + $entry;
                }
            }
        }
        ksort($declarations);

        $violations = [];
        foreach ($declarations as $failure => $owners) {
            $functions = array_values(array_unique(array_column($owners, 'function')));
            if (count($functions) < 2) {
                continue;
            }
            sort($functions);
            foreach ($owners as $owner) {
                $violations[] = new Violation(
                    sprintf('%s returns %s, which other functions return too.', $owner['label'], $failure),
                    sprintf('%s is returned by %s.', $failure, implode(', ', $functions)),
                    $owner['file'],
                    $owner['line'],
                );
            }
        }

        return $violations;
    }
}
