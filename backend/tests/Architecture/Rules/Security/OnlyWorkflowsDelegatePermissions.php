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
use PHPStan\Analyser\Scope;
use PHPStan\Type\ObjectType;

/**
 * A PHPStan rule that runs during `composer analyse`. It finds every call
 * of the delegation method on a value of the core Security type.
 *
 * @extends MessageRule<MethodCall>
 */
final readonly class OnlyWorkflowsDelegatePermissions extends MessageRule
{
    /**
     * @param string $checkClass     the core Security class
     * @param string $delegateMethod the method of that class that lends permissions
     */
    public function __construct(
        SourceTree $sourceTree,
        private string $checkClass,
        private string $delegateMethod,
    ) {
        parent::__construct($sourceTree);
    }

    public function matrixId(): string
    {
        return 'ARCH-29';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Only the app workflows in App/Workflows call Security::delegate() of Core/Security/PublicApi.',
            why: 'Delegation lends a caller permissions for the steps of one use case in other features (ADR 027). Only app may know several features, so only app can judge that a step belongs to the use case. A feature or plugin that delegated could lend itself any permission and so bypass the checks of other facades.',
            howToFix: 'Move the cross-feature use case into a workflow in App/Workflows and delegate there. Inside a feature, check the feature\'s own permission with Security::require() instead.',
            bad: <<<'PHP'
                namespace Kcms\Features\Registration\Domain\Internal;

                $this->security->delegate(RegistrationPermission::Manage, [MembersPermission::Create], $create);
                PHP,
            good: <<<'PHP'
                namespace Kcms\App\Workflows;

                $this->security->delegate(RegistrationPermission::Manage, [MembersPermission::Create], $create);
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return MethodCall::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        if (
            !$node->name instanceof Identifier
            || $node->name->toLowerString() !== strtolower($this->delegateMethod)
            || !new ObjectType($this->checkClass)->isSuperTypeOf($scope->getType($node->var))->yes()
            || 'app:workflows' === $this->sourceTree->unitOf($scope->getFile())?->unitId
        ) {
            return [];
        }

        return [new Violation(
            sprintf('%s::%s() is called outside App/Workflows.', $this->checkClass, $this->delegateMethod),
            'Only app workflows may lend permissions.',
        )];
    }
}
