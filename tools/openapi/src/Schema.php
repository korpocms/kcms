<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * One JSON Schema of the bundled spec, limited to the keywords ADR 029
 * supports. Parsing fails for every other keyword, so the generator never
 * ignores a constraint silently.
 */
final readonly class Schema
{
    public const array TYPES = ['string', 'integer', 'number', 'boolean', 'array', 'object'];

    public const array FORMATS = ['date', 'date-time', 'email'];

    private const array KEYWORDS = [
        'type', 'properties', 'required', 'additionalProperties', 'items', 'enum',
        'minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'exclusiveMinimum',
        'exclusiveMaximum', 'minItems', 'maxItems', 'format', '$ref',
        'title', 'description', 'deprecated', 'examples',
        'x-enum-varnames', 'x-kcms-visitor-grantable',
    ];

    private const array ANNOTATIONS = ['title', 'description', 'deprecated', 'examples'];

    /**
     * @param string                           $pointer          where the schema is in the bundled spec
     * @param null|string                      $reference        the component name a $ref points to
     * @param array<string, Schema>            $properties
     * @param list<string>                     $required
     * @param null|list<bool|float|int|string> $enum
     * @param list<string>                     $enumVarNames     x-enum-varnames
     * @param list<string>                     $visitorGrantable x-kcms-visitor-grantable
     */
    public function __construct(
        public string $pointer,
        public ?string $reference = null,
        public ?string $type = null,
        public bool $nullable = false,
        public array $properties = [],
        public array $required = [],
        public ?Schema $items = null,
        public ?array $enum = null,
        public ?int $minLength = null,
        public ?int $maxLength = null,
        public ?string $pattern = null,
        public float|int|null $minimum = null,
        public float|int|null $maximum = null,
        public float|int|null $exclusiveMinimum = null,
        public float|int|null $exclusiveMaximum = null,
        public ?int $minItems = null,
        public ?int $maxItems = null,
        public ?string $format = null,
        public array $enumVarNames = [],
        public array $visitorGrantable = [],
    ) {}

    public static function parse(mixed $node, string $pointer): self
    {
        if (!is_array($node) || (array_is_list($node) && [] !== $node)) {
            throw new GenerationFailed("{$pointer} is not a schema object.");
        }
        foreach (array_keys($node) as $key) {
            if (!in_array($key, self::KEYWORDS, true)) {
                throw new GenerationFailed(sprintf('%s/%s is not supported by the generator (ADR 029).', $pointer, $key));
            }
        }

        if (array_key_exists('$ref', $node)) {
            return self::parseReference($node, $pointer);
        }

        [$type, $nullable] = self::parseType($node['type'] ?? null, $pointer);
        if (null === $type && array_key_exists('properties', $node)) {
            $type = 'object';
        }

        if (array_key_exists('additionalProperties', $node) && false !== $node['additionalProperties']) {
            throw new GenerationFailed("{$pointer}/additionalProperties must be false (ADR 029).");
        }
        if ('object' === $type && !array_key_exists('additionalProperties', $node)) {
            throw new GenerationFailed("{$pointer} is an object schema without additionalProperties: false (ADR 029).");
        }

        $properties = [];
        if (array_key_exists('properties', $node)) {
            if (!is_array($node['properties'])) {
                throw new GenerationFailed("{$pointer}/properties must be an object.");
            }
            foreach ($node['properties'] as $name => $property) {
                $name = (string) $name;
                if (1 !== preg_match('/^[a-z][a-zA-Z0-9]*$/D', $name)) {
                    throw new GenerationFailed("{$pointer}/properties/{$name} must be named in lower camel case.");
                }
                $properties[$name] = self::parse($property, "{$pointer}/properties/{$name}");
            }
        }

        $required = self::stringList($node, 'required', $pointer) ?? [];
        foreach ($required as $name) {
            if (!array_key_exists($name, $properties)) {
                throw new GenerationFailed("{$pointer}/required lists \"{$name}\", which is not a property.");
            }
        }

        $items = array_key_exists('items', $node) ? self::parse($node['items'], "{$pointer}/items") : null;
        if ('array' === $type && null === $items) {
            throw new GenerationFailed("{$pointer} is an array schema without items.");
        }

        $format = self::string($node, 'format', $pointer);
        if (null !== $format && !in_array($format, self::FORMATS, true)) {
            throw new GenerationFailed("{$pointer}/format \"{$format}\" is not supported (ADR 029).");
        }

        $pattern = self::string($node, 'pattern', $pointer);
        if (null !== $pattern && false === @preg_match(self::regex($pattern), '')) {
            throw new GenerationFailed("{$pointer}/pattern is not a valid regular expression.");
        }

        $schema = new self(
            pointer: $pointer,
            type: $type,
            nullable: $nullable,
            properties: $properties,
            required: $required,
            items: $items,
            enum: self::enum($node, $pointer),
            minLength: self::integer($node, 'minLength', $pointer),
            maxLength: self::integer($node, 'maxLength', $pointer),
            pattern: $pattern,
            minimum: self::number($node, 'minimum', $pointer),
            maximum: self::number($node, 'maximum', $pointer),
            exclusiveMinimum: self::number($node, 'exclusiveMinimum', $pointer),
            exclusiveMaximum: self::number($node, 'exclusiveMaximum', $pointer),
            minItems: self::integer($node, 'minItems', $pointer),
            maxItems: self::integer($node, 'maxItems', $pointer),
            format: $format,
            enumVarNames: self::stringList($node, 'x-enum-varnames', $pointer) ?? [],
            visitorGrantable: self::stringList($node, 'x-kcms-visitor-grantable', $pointer) ?? [],
        );
        $schema->checkKeywordsFitType();

        return $schema;
    }

    public function isObject(): bool
    {
        return 'object' === $this->type;
    }

    /**
     * The PCRE form of an ECMA-262 pattern, unanchored like JSON Schema.
     */
    public static function regex(string $pattern): string
    {
        return '/'.preg_replace('#(?<!\\\)/#', '\/', $pattern).'/u';
    }

    /**
     * @param array<mixed> $node
     */
    private static function parseReference(array $node, string $pointer): self
    {
        foreach (array_keys($node) as $key) {
            if ('$ref' !== $key && !in_array($key, self::ANNOTATIONS, true)) {
                throw new GenerationFailed("{$pointer}/{$key} next to \$ref is not supported; only annotations may accompany a reference.");
            }
        }
        $reference = $node['$ref'];
        if (!is_string($reference) || 1 !== preg_match('~^#/components/schemas/([A-Z][A-Za-z0-9]*)$~D', $reference, $match)) {
            throw new GenerationFailed("{$pointer}/\$ref must point to #/components/schemas/<Name> with a PascalCase name.");
        }

        return new self(pointer: $pointer, reference: $match[1]);
    }

    /**
     * @return array{?string, bool}
     */
    private static function parseType(mixed $type, string $pointer): array
    {
        if (null === $type) {
            return [null, false];
        }
        if (is_string($type) && in_array($type, self::TYPES, true)) {
            return [$type, false];
        }
        if (is_array($type) && 2 === count($type) && isset($type[0], $type[1])
            && is_string($type[0]) && in_array($type[0], self::TYPES, true) && 'null' === $type[1]) {
            return [$type[0], true];
        }

        throw new GenerationFailed("{$pointer}/type must be a single type or [<type>, \"null\"] (ADR 029).");
    }

    private function checkKeywordsFitType(): void
    {
        $byType = [
            'string' => [$this->minLength, $this->maxLength, $this->pattern, $this->format],
            'number' => [$this->minimum, $this->maximum, $this->exclusiveMinimum, $this->exclusiveMaximum],
            'array' => [$this->items, $this->minItems, $this->maxItems],
            'object' => [] === $this->properties ? [] : [true],
        ];
        $byType['integer'] = $byType['number'];
        if (null === $this->type) {
            throw new GenerationFailed("{$this->pointer} has no type.");
        }
        foreach ($byType as $type => $keywords) {
            if ($type === $this->type || ('integer' === $type && 'number' === $this->type) || ('number' === $type && 'integer' === $this->type)) {
                continue;
            }
            foreach ($keywords as $keyword) {
                if (null !== $keyword) {
                    throw new GenerationFailed("{$this->pointer} uses a keyword that does not apply to type {$this->type}.");
                }
            }
        }
        if (null !== $this->enum && !in_array($this->type, ['string', 'integer'], true)) {
            throw new GenerationFailed("{$this->pointer}/enum is supported only for strings and integers.");
        }
        foreach ($this->enum ?? [] as $value) {
            if (('string' === $this->type && !is_string($value)) || ('integer' === $this->type && !is_int($value))) {
                throw new GenerationFailed("{$this->pointer}/enum has a value that is not of type {$this->type}.");
            }
        }
    }

    /**
     * @param array<mixed> $node
     *
     * @return null|list<bool|float|int|string>
     */
    private static function enum(array $node, string $pointer): ?array
    {
        if (!array_key_exists('enum', $node)) {
            return null;
        }
        $enum = $node['enum'];
        if (!is_array($enum) || !array_is_list($enum) || [] === $enum) {
            throw new GenerationFailed("{$pointer}/enum must be a non-empty list.");
        }
        $values = [];
        foreach ($enum as $value) {
            if (!is_scalar($value)) {
                throw new GenerationFailed("{$pointer}/enum must list scalar values.");
            }
            $values[] = $value;
        }

        return $values;
    }

    /**
     * @param array<mixed> $node
     *
     * @return null|list<string>
     */
    private static function stringList(array $node, string $key, string $pointer): ?array
    {
        if (!array_key_exists($key, $node)) {
            return null;
        }
        $list = $node[$key];
        if (!is_array($list) || !array_is_list($list)) {
            throw new GenerationFailed("{$pointer}/{$key} must be a list of strings.");
        }
        $strings = [];
        foreach ($list as $value) {
            if (!is_string($value)) {
                throw new GenerationFailed("{$pointer}/{$key} must be a list of strings.");
            }
            $strings[] = $value;
        }

        return $strings;
    }

    /**
     * @param array<mixed> $node
     */
    private static function string(array $node, string $key, string $pointer): ?string
    {
        if (!array_key_exists($key, $node)) {
            return null;
        }
        if (!is_string($node[$key])) {
            throw new GenerationFailed("{$pointer}/{$key} must be a string.");
        }

        return $node[$key];
    }

    /**
     * @param array<mixed> $node
     */
    private static function integer(array $node, string $key, string $pointer): ?int
    {
        if (!array_key_exists($key, $node)) {
            return null;
        }
        if (!is_int($node[$key]) || $node[$key] < 0) {
            throw new GenerationFailed("{$pointer}/{$key} must be a non-negative integer.");
        }

        return $node[$key];
    }

    /**
     * @param array<mixed> $node
     */
    private static function number(array $node, string $key, string $pointer): float|int|null
    {
        if (!array_key_exists($key, $node)) {
            return null;
        }
        if (!is_int($node[$key]) && !is_float($node[$key])) {
            throw new GenerationFailed("{$pointer}/{$key} must be a number.");
        }

        return $node[$key];
    }
}
