<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Models;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\MessageRule;
use Kcms\Tools\Architecture\PhpStan\Violation;
use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\InClassNode;

/**
 * A PHPStan rule that runs during `composer analyse`. It checks the
 * internal model in a feature's Domain/Model and the external model in its
 * Domain/PublicApi, where every class except the facade is a model.
 *
 * @extends MessageRule<InClassNode>
 */
final readonly class DomainModelsAreReadonly extends MessageRule
{
    private const array MODEL_UNITS = [
        'feature:domain.model' => 'internal model',
        'feature:domain.public-api' => 'external model',
    ];

    public function matrixId(): string
    {
        return 'ARCH-08';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Every class in a feature\'s Domain/Model (internal model) and every class except the facade in its Domain/PublicApi (external model) is declared final readonly. Enums, interfaces, and exceptions are exempt.',
            why: 'Models are values that cross layers and, for the external model, the feature seam. If one could change after it was created, a caller could alter what the facade or the domain logic relies on, and state would change in places nobody sees. Read-only models make every change an explicit new value.',
            howToFix: 'Declare the class "final readonly". To change a model, add a method that returns a new instance with the changed values, such as withName(). If the class holds behavior or mutable state, it is not a model: move it to Domain/Internal.',
            bad: <<<'PHP'
                namespace Kcms\Features\Members\Domain\Model;

                class Member
                {
                    public function __construct(public string $name) {}
                }
                PHP,
            good: <<<'PHP'
                namespace Kcms\Features\Members\Domain\Model;

                final readonly class Member
                {
                    public function __construct(public string $name) {}

                    public function withName(string $name): self
                    {
                        return new self($name);
                    }
                }
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return InClassNode::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        $class = $node->getClassReflection();
        $unit = $this->sourceTree->unitOf($scope->getFile());
        if (null === $unit || !isset(self::MODEL_UNITS[$unit->unitId])) {
            return [];
        }
        if (!$class->isClass() || $class->isAnonymous() || $class->implementsInterface(\Throwable::class)) {
            return [];
        }
        if ('feature:domain.public-api' === $unit->unitId && str_ends_with($class->getName(), 'Facade')) {
            return [];
        }

        $missing = array_keys(array_filter(['final' => !$class->isFinalByKeyword(), 'readonly' => !$class->isReadOnly()]));
        if ([] === $missing) {
            return [];
        }

        return [new Violation(
            sprintf('Model class %s must be final readonly.', $class->getName()),
            sprintf('%s is part of the %s of feature %s and is not declared %s.', $class->getName(), self::MODEL_UNITS[$unit->unitId], $unit->feature ?? '', implode(' or ', $missing)),
        )];
    }
}
