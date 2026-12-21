<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Failures;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\ApplicationCode;
use Kcms\Tools\Architecture\PhpStan\ApplicationCodeRule;
use Kcms\Tools\Architecture\PhpStan\SourceTree;
use Kcms\Tools\Architecture\PhpStan\Violation;
use PhpParser\Node;
use PhpParser\Node\Stmt\Catch_;
use PHPStan\Analyser\Scope;

/**
 * A PHPStan rule that runs during `composer analyse`. It checks the types
 * of every catch clause in the application code (ADR 037).
 *
 * @extends ApplicationCodeRule<Catch_>
 */
final readonly class CatchOnlyVendorExceptions extends ApplicationCodeRule
{
    /**
     * The roots of the PHP exception hierarchy, which catch bugs too.
     */
    private const array ROOTS = ['Throwable', 'Exception', 'Error'];

    /**
     * The namespace of KCMS's own types.
     */
    private const string OWN_NAMESPACE = 'Kcms\\';

    /**
     * @param string $crashHandlerClass  the class of the crash handler
     * @param string $crashHandlerMethod its method that alone catches everything
     */
    public function __construct(
        SourceTree $sourceTree,
        ApplicationCode $applicationCode,
        private string $crashHandlerClass,
        private string $crashHandlerMethod,
    ) {
        parent::__construct($sourceTree, $applicationCode);
    }

    public function matrixId(): string
    {
        return 'ARCH-32';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Application code catches only specific exception types of PHP and of libraries, such as \JsonException, Random\RandomException, or Doctrine\DBAL\Exception. It never catches \Throwable, \Exception, \Error, or a KCMS type such as Unrecoverable. Only the crash handler Kernel::guard in App/Composition catches everything.',
            why: 'Catching a root type or Unrecoverable also catches bugs and treats them as expected failures, so they no longer crash loudly in one place (ADR 037). KCMS\'s own code throws nothing but Unrecoverable, so catching a KCMS type is either catching a bug or dead code.',
            howToFix: 'Catch the specific exception that the library or PHP function declares, at the call site, and return a failure. If only a bug can cause it, rethrow it as Unrecoverable with the exception as previous. Leave every other error to the crash handler.',
            bad: <<<'PHP'
                try {
                    $rows = $this->connection->fetchAllAssociative($sql);
                } catch (\Throwable) {
                    return ListMembersFailure::DatabaseFailed;
                }
                PHP,
            good: <<<'PHP'
                try {
                    $rows = $this->connection->fetchAllAssociative($sql);
                } catch (DbalException) {
                    return ListMembersFailure::DatabaseFailed;
                }
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return Catch_::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        if ($scope->getClassReflection()?->getName() === $this->crashHandlerClass && $scope->getFunctionName() === $this->crashHandlerMethod) {
            return [];
        }

        $violations = [];
        foreach ($node->types as $type) {
            $name = ltrim($scope->resolveName($type), '\\');
            if (in_array($name, self::ROOTS, true) || str_starts_with($name, self::OWN_NAMESPACE)) {
                $violations[] = new Violation(
                    sprintf('Catches %s; only specific exceptions of PHP and libraries may be caught outside %s::%s().', $name, $this->crashHandlerClass, $this->crashHandlerMethod),
                );
            }
        }

        return $violations;
    }
}
