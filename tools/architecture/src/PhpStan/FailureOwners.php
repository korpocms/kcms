<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

use PhpParser\Node;
use PhpParser\Node\FunctionLike;
use PHPStan\Analyser\Scope;
use PHPStan\Collectors\Collector;
use PHPStan\Reflection\ClassReflection;
use PHPStan\Reflection\ExtendedMethodReflection;
use PHPStan\Reflection\FunctionReflection;
use PHPStan\Reflection\ReflectionProvider;

/**
 * Collects, for every public or protected method and every named
 * function in the application code, the failure types it returns and
 * the function it declares: the root of its prototype chain, so that a
 * method and the interface or parent method it implements or overrides
 * count as one function. A sealed failure interface brings its variants
 * along. EachFailureBelongsToOneFunction reads the collected data.
 *
 * @implements Collector<FunctionLike, array{function: string, label: string, line: int, failures: list<string>}>
 */
final readonly class FailureOwners implements Collector
{
    public function __construct(
        private ApplicationCode $applicationCode,
        private FailureTypes $failureTypes,
        private ReflectionProvider $reflectionProvider,
    ) {}

    public function getNodeType(): string
    {
        return FunctionLike::class;
    }

    public function processNode(Node $node, Scope $scope): ?array
    {
        if (!$this->applicationCode->contains($scope->getFile())) {
            return null;
        }
        $function = FailureTypes::declared($node, $scope, $this->reflectionProvider);
        if (null === $function || ($function instanceof ExtendedMethodReflection && $function->isPrivate())) {
            return null;
        }

        $failures = [];
        foreach ($this->failureTypes->failuresIn(FailureTypes::returnType($function)) as $failure) {
            foreach ($failure->getObjectClassNames() as $className) {
                $failures[] = $className;
                if (!$this->reflectionProvider->hasClass($className)) {
                    continue;
                }
                foreach ($this->reflectionProvider->getClass($className)->getAllowedSubTypes() ?? [] as $variant) {
                    array_push($failures, ...$variant->getObjectClassNames());
                }
            }
        }
        if ([] === $failures) {
            return null;
        }

        return [
            'function' => self::root($function),
            'label' => FailureTypes::describe($function),
            'line' => $node->getStartLine(),
            'failures' => array_values(array_unique($failures)),
        ];
    }

    /**
     * The function a declaration belongs to: for a method, the topmost
     * parent class or interface method that it implements or overrides,
     * or the method itself. Of two unrelated interfaces that declare the
     * method, the first by name is taken.
     */
    private static function root(ExtendedMethodReflection|FunctionReflection $function): string
    {
        if (!$function instanceof ExtendedMethodReflection) {
            return FailureTypes::describe($function);
        }
        $class = $function->getDeclaringClass();
        $name = $function->getName();
        $declaring = array_values(array_filter(
            [...$class->getParents(), ...array_values($class->getInterfaces())],
            static fn (ClassReflection $ancestor): bool => $ancestor->hasNativeMethod($name)
                && $ancestor->getNativeMethod($name)->getDeclaringClass()->getName() === $ancestor->getName(),
        ));
        $roots = array_filter(
            $declaring,
            static function (ClassReflection $candidate) use ($declaring): bool {
                foreach ($declaring as $other) {
                    if ($other !== $candidate && $candidate->isSubclassOfClass($other)) {
                        return false;
                    }
                }

                return true;
            },
        );
        $names = array_map(static fn (ClassReflection $root): string => $root->getName(), $roots);
        sort($names);

        return ($names[0] ?? $class->getName()).'::'.$name.'()';
    }
}
