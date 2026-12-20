<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Security;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\MessageRule;
use Kcms\Tools\Architecture\PhpStan\SourceTree;
use Kcms\Tools\Architecture\PhpStan\Violation;
use PhpParser\Node;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Identifier;
use PhpParser\NodeFinder;
use PHPStan\Analyser\Scope;
use PHPStan\Node\InClassMethodNode;
use PHPStan\Reflection\AttributeReflection;
use PHPStan\Type\ObjectType;

/**
 * A PHPStan rule that runs during `composer analyse`. It checks the
 * facades, the classes named *Facade in a feature's Domain/PublicApi.
 *
 * A method counts as checked if its own body calls the permission check
 * on a value of the check's type, such as $this->security->require(...).
 * A call in a private helper method does not count, so the check stays
 * visible in the method it protects.
 *
 * @extends MessageRule<InClassMethodNode>
 */
final readonly class FacadeMethodsCheckPermissions extends MessageRule
{
    /**
     * @param string $checkClass           the core Security class with the permission check
     * @param string $checkMethod          the method of that class that checks a permission
     * @param string $unprotectedAttribute the attribute that marks a method without a check
     */
    public function __construct(
        SourceTree $sourceTree,
        private string $checkClass,
        private string $checkMethod,
        private string $unprotectedAttribute,
    ) {
        parent::__construct($sourceTree);
    }

    public function matrixId(): string
    {
        return 'ARCH-17';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: sprintf(
                'Every public method of a feature facade, except the constructor, calls %s::%s() directly in its own body, or carries the #[%s] attribute.',
                $this->checkClass,
                $this->checkMethod,
                $this->unprotectedAttribute,
            ),
            why: 'The facade is the only way into a feature, for the JSON API, HTML pages, and workflows alike, so the permission check there protects every delivery path (ADR 027). A method without a check exposes protected data or changes as soon as any path calls it. Hiding a button is never access control.',
            howToFix: sprintf(
                'Call %s() with the feature\'s permission before the method reads protected data or changes data. Keep the call in the method itself; a call in a private helper does not count. If the method really is public to everyone, such as data every visitor may read, mark it with #[%s] so that a reviewer sees the decision.',
                $this->checkMethod,
                self::shortName($this->unprotectedAttribute),
            ),
            bad: <<<'PHP'
                public function deleteMember(string $id): void
                {
                    $this->members()->delete($id);
                }
                PHP,
            good: <<<'PHP'
                public function deleteMember(string $id): void
                {
                    $this->security->require(MembersPermission::Delete);
                    $this->members()->delete($id);
                }

                #[Unprotected]
                public function publicProfile(string $id): Profile { ... }
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return InClassMethodNode::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        $class = $node->getClassReflection();
        $method = $node->getMethodReflection();
        if (
            'feature:domain.public-api' !== $this->sourceTree->unitOf($scope->getFile())?->unitId
            || !$class->isClass()
            || !str_ends_with($class->getName(), 'Facade')
            || !$method->isPublic()
            || '__construct' === strtolower($method->getName())
            || $this->isUnprotected($method->getAttributes())
            || $this->callsCheck($node, $scope)
        ) {
            return [];
        }

        return [new Violation(
            sprintf('Facade method %s::%s() must check a permission.', $class->getName(), $method->getName()),
            sprintf('It neither calls %s() on a %s nor carries #[%s].', $this->checkMethod, $this->checkClass, $this->unprotectedAttribute),
        )];
    }

    /**
     * @param list<AttributeReflection> $attributes
     */
    private function isUnprotected(array $attributes): bool
    {
        foreach ($attributes as $attribute) {
            if (strtolower(ltrim($attribute->getName(), '\\')) === strtolower(ltrim($this->unprotectedAttribute, '\\'))) {
                return true;
            }
        }

        return false;
    }

    private function callsCheck(InClassMethodNode $node, Scope $scope): bool
    {
        $checkType = new ObjectType($this->checkClass);
        $calls = new NodeFinder()->findInstanceOf($node->getOriginalNode()->stmts ?? [], MethodCall::class);
        foreach ($calls as $call) {
            if (
                $call->name instanceof Identifier
                && $call->name->toLowerString() === strtolower($this->checkMethod)
                && $checkType->isSuperTypeOf($scope->getType($call->var))->yes()
            ) {
                return true;
            }
        }

        return false;
    }

    private static function shortName(string $class): string
    {
        $position = strrpos($class, '\\');

        return false === $position ? $class : substr($class, $position + 1);
    }
}
