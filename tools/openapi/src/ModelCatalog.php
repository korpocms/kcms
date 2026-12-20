<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * The model classes of one feature: every object schema reachable from
 * the request and response schemas of its operations. A referenced
 * schema is named after its component; an inline object schema after its
 * parent class and property, e.g. MemberAddress, or after its operation,
 * e.g. ApplicationsAcceptRequest.
 */
final class ModelCatalog
{
    /** @var array<string, Schema> */
    private array $classes = [];

    /** @var array<string, true> */
    private array $requestClasses = [];

    /** @var array<string, string> */
    private array $classByPointer = [];

    /**
     * @param array<string, string> $enumOwners the feature of every permission and error code schema, by schema name
     */
    public function __construct(
        private readonly Specification $specification,
        private readonly Feature $feature,
        private readonly array $enumOwners,
    ) {}

    public function addOperation(Operation $operation): void
    {
        foreach ([[$operation->request, 'Request', true], [$operation->response, 'Response', false]] as [$schema, $suffix, $request]) {
            if (!$this->specification->resolve($schema)->isObject()) {
                throw new GenerationFailed("{$schema->pointer} must be an object schema (ADR 032).");
            }
            $this->walk($schema, $operation->className().$suffix, $request);
        }
    }

    /**
     * @return array<string, Schema> the object schemas by class name, sorted by name
     */
    public function classes(): array
    {
        $classes = $this->classes;
        ksort($classes);

        return $classes;
    }

    /**
     * Whether a class is part of a request and needs a hydrator.
     */
    public function isRequestClass(string $name): bool
    {
        return isset($this->requestClasses[$name]);
    }

    /**
     * The model class of an object schema or a reference to one.
     */
    public function classOf(Schema $schema): ?string
    {
        if (null !== $schema->reference) {
            return isset($this->classes[$schema->reference]) ? $schema->reference : null;
        }

        return $this->classByPointer[$schema->pointer] ?? null;
    }

    /**
     * The enum of a reference to the feature's permission or error code schema.
     */
    public function enumOf(Schema $schema): ?string
    {
        return null !== $schema->reference && isset($this->enumOwners[$schema->reference]) ? $schema->reference : null;
    }

    private function walk(Schema $schema, string $name, bool $request): void
    {
        if (null !== $schema->reference) {
            $reference = $schema->reference;
            $owner = $this->enumOwners[$reference] ?? null;
            if (null !== $owner) {
                if ($owner !== $this->feature->name) {
                    throw new GenerationFailed("{$schema->pointer} references {$reference} of feature {$owner}; features never use another feature's schemas (ARCH-04).");
                }

                return;
            }
            $target = $this->specification->schema($reference);
            if (null !== $target->reference) {
                throw new GenerationFailed("#/components/schemas/{$reference} is only a reference; reference its target directly.");
            }
            if ($target->isObject()) {
                $this->addClass($reference, $target, $request);
            } else {
                $this->walk($target, $reference, $request);
            }

            return;
        }
        if ($schema->isObject()) {
            $this->addClass($name, $schema, $request);
        } elseif (null !== $schema->items) {
            $this->walk($schema->items, $name.'Item', $request);
        }
    }

    private function addClass(string $name, Schema $schema, bool $request): void
    {
        if (str_ends_with($name, 'Hydrator')) {
            throw new GenerationFailed("{$schema->pointer} would become the class {$name}, which collides with the hydrator naming.");
        }
        if (isset($this->classes[$name])) {
            if ($this->classes[$name]->pointer !== $schema->pointer) {
                throw new GenerationFailed("{$schema->pointer} and {$this->classes[$name]->pointer} would both become the class {$name}; rename one or make it a component.");
            }
            if (!$request || isset($this->requestClasses[$name])) {
                return;
            }
        }
        $this->classes[$name] = $schema;
        $this->classByPointer[$schema->pointer] = $name;
        if ($request) {
            $this->requestClasses[$name] = true;
        }
        foreach ($schema->properties as $property => $propertySchema) {
            $this->walk($propertySchema, $name.ucfirst($property), $request);
        }
    }
}
