<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

use PhpParser\Node\FunctionLike;
use PhpParser\Node\Name;
use PhpParser\Node\Stmt\ClassMethod;
use PhpParser\Node\Stmt\Function_;
use PHPStan\Analyser\Scope;
use PHPStan\Reflection\ExtendedMethodReflection;
use PHPStan\Reflection\FunctionReflection;
use PHPStan\Reflection\ParametersAcceptorSelector;
use PHPStan\Reflection\ReflectionProvider;
use PHPStan\Type\Generic\TemplateType;
use PHPStan\Type\ObjectType;
use PHPStan\Type\Type;
use PHPStan\Type\UnionType;

/**
 * The types of ADR 037 that the failure rules look for: the marker
 * interface every failure implements, and the error that marks bugs.
 */
final readonly class FailureTypes
{
    /**
     * @param string $failure       the marker interface of failures
     * @param string $unrecoverable the error class thrown for bugs
     */
    public function __construct(
        public string $failure,
        public string $unrecoverable,
    ) {}

    /**
     * Whether a type is a failure: an object type that implements the
     * marker interface. "never" and "mixed" are no failures.
     */
    public function isFailure(Type $type): bool
    {
        return $type->isObject()->yes() && new ObjectType($this->failure)->isSuperTypeOf($type)->yes();
    }

    /**
     * The members of a union type, or the type itself. A template type
     * stands for one type, even if its bound is a union.
     *
     * @return list<Type>
     */
    public static function members(Type $type): array
    {
        return $type instanceof UnionType && !$type instanceof TemplateType ? $type->getTypes() : [$type];
    }

    /**
     * The failure members of a return type.
     *
     * @return list<Type>
     */
    public function failuresIn(Type $type): array
    {
        return array_values(array_filter(self::members($type), $this->isFailure(...)));
    }

    /**
     * The reflection of a declared method or named function, or null for
     * closures, arrow functions, and property hooks. The scope is the one
     * PHPStan passes with the declaration node: the class or file scope.
     */
    public static function declared(FunctionLike $node, Scope $scope, ReflectionProvider $reflectionProvider): ExtendedMethodReflection|FunctionReflection|null
    {
        if ($node instanceof ClassMethod) {
            $class = $scope->getClassReflection();

            return null !== $class && $class->hasNativeMethod($node->name->toString()) ? $class->getNativeMethod($node->name->toString()) : null;
        }
        if ($node instanceof Function_ && null !== $node->namespacedName) {
            $name = new Name\FullyQualified($node->namespacedName->toString());

            return $reflectionProvider->hasFunction($name, $scope) ? $reflectionProvider->getFunction($name, $scope) : null;
        }

        return null;
    }

    /**
     * A name for messages, such as "Kcms\Core\Log::open()" or "load()".
     */
    public static function describe(ExtendedMethodReflection|FunctionReflection $function): string
    {
        return $function instanceof ExtendedMethodReflection
            ? $function->getDeclaringClass()->getName().'::'.$function->getName().'()'
            : $function->getName().'()';
    }

    /**
     * The return type of a function or method, PHPDoc included.
     */
    public static function returnType(ExtendedMethodReflection|FunctionReflection $function): Type
    {
        return ParametersAcceptorSelector::combineAcceptors($function->getVariants())->getReturnType();
    }

    /**
     * Whether a function declaration carries the attribute of the given
     * fully qualified name.
     */
    public static function hasAttribute(FunctionLike $function, string $attribute): bool
    {
        foreach ($function->getAttrGroups() as $group) {
            foreach ($group->attrs as $attr) {
                if (ltrim($attr->name->toString(), '\\') === ltrim($attribute, '\\')) {
                    return true;
                }
            }
        }

        return false;
    }
}
