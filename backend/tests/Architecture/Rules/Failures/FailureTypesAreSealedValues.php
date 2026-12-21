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
use PHPStan\Analyser\Scope;
use PHPStan\Node\InClassNode;
use PHPStan\Type\Type;
use PHPStan\Type\VerbosityLevel;

/**
 * A PHPStan rule that runs during `composer analyse`. It checks every
 * class, enum, and interface in the application code that implements or
 * extends the Failure marker interface (ADR 037).
 *
 * @extends ApplicationCodeRule<InClassNode>
 */
final readonly class FailureTypesAreSealedValues extends ApplicationCodeRule
{
    /**
     * Property names that hold free text.
     */
    private const array FREE_TEXT_NAMES = ['message', 'detail', 'details', 'reason'];

    public function __construct(
        SourceTree $sourceTree,
        ApplicationCode $applicationCode,
        private FailureTypes $failureTypes,
    ) {
        parent::__construct($sourceTree, $applicationCode);
    }

    public function matrixId(): string
    {
        return 'ARCH-35';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'A failure is a sealed value: an enum, a final readonly class, or an interface marked @phpstan-sealed, each implementing or extending Failure. A failure has no string property named message, detail, details, or reason, and no property whose type is or contains a failure.',
            why: 'PHPStan checks that callers handle every case only if the set of cases is closed: a sealed interface, enum cases, or a final class (ADR 037). Failures are data that every layer maps; free text would have to be parsed and could carry personal data into logs, and a failure nested in another would hand one layer\'s or module\'s errors to the next unmapped.',
            howToFix: 'Declare a failure class final readonly, and list the variants of a failure interface in /** @phpstan-sealed A|B */. Replace a message by an enum case or typed fields; produce text only when presenting or logging. Instead of nesting a failure, lift the detail the caller needs into a case or field of its own failure, or log the detailed failure where it happens and return a coarser one.',
            bad: <<<'PHP'
                class ImportFailed implements ImportFailure
                {
                    public function __construct(public string $message, public Failure $cause) {}
                }
                PHP,
            good: <<<'PHP'
                final readonly class ImportRejected implements ImportFailure
                {
                    public function __construct(public int $line, public ImportDefect $defect) {}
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
        if ($class->getName() === $this->failureTypes->failure || !$class->implementsInterface($this->failureTypes->failure)) {
            return [];
        }

        $violations = [];
        if ($class->isInterface() && [] === ($class->getResolvedPhpDoc()?->getSealedTags() ?? [])) {
            $violations[] = new Violation(sprintf('Failure interface %s is not marked @phpstan-sealed.', $class->getName()));
        }
        if ($class->isClass() && (!$class->isFinalByKeyword() || !$class->isReadOnly())) {
            $violations[] = new Violation(sprintf('Failure class %s is not final readonly.', $class->getName()));
        }

        foreach ($class->getNativeReflection()->getProperties() as $property) {
            if ($property->getDeclaringClass()->getName() !== $class->getName() || !$class->hasNativeProperty($property->getName())) {
                continue;
            }
            $type = $class->getNativeProperty($property->getName())->getReadableType();
            if (in_array(strtolower($property->getName()), self::FREE_TEXT_NAMES, true) && !$type->isString()->no()) {
                $violations[] = new Violation(sprintf('Failure %s holds free text in $%s.', $class->getName(), $property->getName()));
            }
            if ($this->holdsFailure($type)) {
                $violations[] = new Violation(
                    sprintf('Failure %s nests a failure in $%s.', $class->getName(), $property->getName()),
                    sprintf('$%s is of type %s.', $property->getName(), $type->describe(VerbosityLevel::typeOnly())),
                );
            }
        }

        return $violations;
    }

    /**
     * Whether a type is a failure, or a union or array that contains one.
     */
    private function holdsFailure(Type $type): bool
    {
        foreach (FailureTypes::members($type) as $member) {
            if ($this->failureTypes->isFailure($member)) {
                return true;
            }
            if ($member->isIterable()->yes() && $this->holdsFailure($member->getIterableValueType())) {
                return true;
            }
        }

        return false;
    }
}
