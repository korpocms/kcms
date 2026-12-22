<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * The bundled OpenAPI document, read with json_decode (ADR 029). Internal
 * references to #/components/schemas/ are resolved here, so the
 * referenced names stay available as class names.
 */
final class Specification
{
    private const string OPERATION_PATH = '~^/v([1-9]\d*)/([a-z][a-zA-Z0-9]*)((?:\.[a-z][a-zA-Z0-9]*)+)$~D';

    /** @var array<string, Schema> */
    private array $schemas = [];

    /** @var list<Operation> */
    private array $operations = [];

    /**
     * @param array<mixed> $document the document with objects as arrays
     * @param \stdClass    $objects  the same document with objects as stdClass, to write it back as JSON
     */
    private function __construct(
        array $document,
        private readonly \stdClass $objects,
    ) {
        $components = $document['components'] ?? [];
        $schemas = is_array($components) ? ($components['schemas'] ?? []) : [];
        if (!is_array($schemas)) {
            throw new GenerationFailed('#/components/schemas must be an object.');
        }
        foreach ($schemas as $name => $schema) {
            $name = (string) $name;
            if (1 !== preg_match('/^[A-Z][A-Za-z0-9]*$/D', $name)) {
                throw new GenerationFailed("#/components/schemas/{$name} must have a PascalCase name, because it becomes a class name.");
            }
            $this->schemas[$name] = Schema::parse($schema, "#/components/schemas/{$name}");
        }

        $paths = $document['paths'] ?? [];
        if (!is_array($paths)) {
            throw new GenerationFailed('#/paths must be an object.');
        }
        foreach ($paths as $path => $item) {
            $this->operations[] = $this->parseOperation((string) $path, $item);
        }
    }

    public static function fromJson(string $json, string $source): self
    {
        try {
            $document = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
            $objects = json_decode($json, false, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $exception) {
            throw new GenerationFailed("{$source} is not valid JSON: {$exception->getMessage()}", 0, $exception);
        }
        if (!is_array($document) || !$objects instanceof \stdClass || !is_string($document['openapi'] ?? null) || !str_starts_with($document['openapi'], '3.1')) {
            throw new GenerationFailed("{$source} is not a bundled OpenAPI 3.1 document.");
        }

        return new self($document, $objects);
    }

    /**
     * The document with JSON objects as stdClass, so empty objects stay objects.
     */
    public function document(): \stdClass
    {
        return $this->objects;
    }

    /**
     * @return array<string, Schema>
     */
    public function schemas(): array
    {
        return $this->schemas;
    }

    /**
     * @return list<Operation>
     */
    public function operations(): array
    {
        return $this->operations;
    }

    public function schema(string $name): Schema
    {
        return $this->schemas[$name] ?? throw new GenerationFailed("#/components/schemas/{$name} is referenced but not defined.");
    }

    /**
     * Follows references until a schema with a type.
     */
    public function resolve(Schema $schema): Schema
    {
        $seen = [];
        while (null !== $schema->reference) {
            if (isset($seen[$schema->reference])) {
                throw new GenerationFailed("{$schema->pointer} is a reference cycle.");
            }
            $seen[$schema->reference] = true;
            $schema = $this->schema($schema->reference);
        }

        return $schema;
    }

    private function parseOperation(string $path, mixed $item): Operation
    {
        $pointer = '#/paths/'.str_replace(['~', '/'], ['~0', '~1'], $path);
        if (1 !== preg_match(self::OPERATION_PATH, $path, $match)) {
            throw new GenerationFailed("{$pointer} does not match /v<n>/<feature>.<operation> (ADR 032).");
        }
        $operation = is_array($item) ? ($item['post'] ?? null) : null;
        if (!is_array($operation)) {
            throw new GenerationFailed("{$pointer} has no post operation (ADR 032).");
        }

        return new Operation(
            path: $path,
            version: (int) $match[1],
            feature: $match[2],
            nameParts: explode('.', substr($match[3], 1)),
            request: $this->requestSchema($operation['requestBody'] ?? null, "{$pointer}/post/requestBody"),
            response: $this->bodySchema(is_array($operation['responses'] ?? null) ? ($operation['responses']['200'] ?? null) : null, "{$pointer}/post/responses/200"),
        );
    }

    /**
     * The schema of the request object: the JSON body, or for an upload
     * (ADR 032) the part meta of its multipart/form-data body. The part
     * file carries the bytes, which no hydrator reads.
     */
    private function requestSchema(mixed $body, string $pointer): Schema
    {
        $content = is_array($body) ? ($body['content'] ?? null) : null;
        $multipart = is_array($content) ? ($content['multipart/form-data'] ?? null) : null;
        if (null === $multipart) {
            return $this->bodySchema($body, $pointer);
        }
        if (array_key_exists('application/json', $content)) {
            throw new GenerationFailed("{$pointer} has both an application/json and a multipart/form-data body; an upload takes only multipart/form-data (ADR 032).");
        }
        $schema = is_array($multipart) ? ($multipart['schema'] ?? null) : null;
        $properties = is_array($schema) ? ($schema['properties'] ?? null) : null;
        if (!is_array($properties) || !array_key_exists('meta', $properties) || !array_key_exists('file', $properties) || 2 !== count($properties)) {
            throw new GenerationFailed("{$pointer}/content/multipart~1form-data/schema must have exactly the properties meta and file (ADR 032).");
        }

        return Schema::parse($properties['meta'], "{$pointer}/content/multipart~1form-data/schema/properties/meta");
    }

    private function bodySchema(mixed $body, string $pointer): Schema
    {
        $content = is_array($body) ? ($body['content'] ?? null) : null;
        $json = is_array($content) ? ($content['application/json'] ?? null) : null;
        if (!is_array($json) || !array_key_exists('schema', $json)) {
            throw new GenerationFailed("{$pointer} has no application/json schema; every operation has a request and a response object (ADR 032).");
        }

        return Schema::parse($json['schema'], "{$pointer}/content/application~1json/schema");
    }
}
