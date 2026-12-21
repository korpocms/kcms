<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration;

use Kcms\Core\Http\PublicApi\Response;
use Opis\JsonSchema\Errors\ErrorFormatter;
use Opis\JsonSchema\Validator;
use PHPUnit\Framework\Assert;

/**
 * Checks API responses against the bundled OpenAPI spec (ADR 029): the
 * status code and the content type must be documented for the operation,
 * and the body must match the documented schema. Bundle the spec first
 * with `npm run api:bundle` in frontend/.
 */
final class ApiSpecification
{
    private const string BASE = 'https://spec.kcms.test/openapi.json';

    private static ?self $instance = null;

    private function __construct(
        private readonly \stdClass $document,
        private readonly Validator $validator,
    ) {}

    public static function bundled(): self
    {
        if (null === self::$instance) {
            $path = dirname(__DIR__, 3).'/tools/openapi/dist/openapi.json';
            if (!is_file($path)) {
                Assert::fail('The bundled spec is missing: run `npm run api:bundle` in frontend/ first.');
            }
            $json = (string) file_get_contents($path);
            $document = json_decode($json, false, 512, JSON_THROW_ON_ERROR);
            if (!$document instanceof \stdClass) {
                Assert::fail('The bundled spec is no JSON object.');
            }
            $validator = new Validator();
            $validator->setMaxErrors(10);
            $validator->resolver()?->registerRaw($json, self::BASE);
            self::$instance = new self($document, $validator);
        }

        return self::$instance;
    }

    /**
     * Fails the test unless the response is documented for the operation.
     */
    public function assertResponseMatches(string $operationId, Response $response): void
    {
        $path = '/'.$operationId;
        $responses = $this->resolve('#/paths/'.self::escape($path).'/post')->responses ?? null;
        Assert::assertInstanceOf(\stdClass::class, $responses, "The operation {$operationId} is not in the spec.");
        $status = (string) $response->status;
        $documented = $responses->{$status} ?? null;
        Assert::assertInstanceOf(\stdClass::class, $documented, "The spec documents no status {$status} for {$operationId}.");
        $pointer = '#/paths/'.self::escape($path).'/post/responses/'.$status;
        if (isset($documented->{'$ref'}) && is_string($documented->{'$ref'})) {
            $pointer = $documented->{'$ref'};
            $documented = $this->resolve($pointer);
        }

        $contentType = trim(explode(';', $response->header('Content-Type') ?? '')[0]);
        Assert::assertTrue(isset($documented->content->{$contentType}), "The spec documents no {$contentType} body for {$operationId} with status {$status}.");

        $result = $this->validator->validate(
            json_decode($response->body, false, 512, JSON_THROW_ON_ERROR),
            self::BASE.$pointer.'/content/'.self::escape($contentType).'/schema',
        );
        $error = $result->error();
        Assert::assertNull($error, sprintf(
            "The %s response of %s does not match the spec:\n%s",
            $status,
            $operationId,
            null === $error ? '' : json_encode(new ErrorFormatter()->format($error), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
        ));
    }

    private function resolve(string $pointer): \stdClass
    {
        $value = $this->document;
        foreach (array_slice(explode('/', $pointer), 1) as $segment) {
            $value = is_object($value) ? ($value->{str_replace(['~1', '~0'], ['/', '~'], $segment)} ?? null) : null;
        }
        Assert::assertInstanceOf(\stdClass::class, $value, "The spec has nothing at {$pointer}.");

        return $value;
    }

    private static function escape(string $segment): string
    {
        return str_replace(['~', '/'], ['~0', '~1'], $segment);
    }
}
