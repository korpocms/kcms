<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * One operation version, POST /v<n>/<feature>.<operation> (ADR 032).
 */
final readonly class Operation
{
    /**
     * @param list<string> $nameParts the operation name split at its dots, e.g. ['applications', 'accept']
     */
    public function __construct(
        public string $path,
        public int $version,
        public string $feature,
        public array $nameParts,
        public Schema $request,
        public Schema $response,
    ) {}

    public function operationId(): string
    {
        return ltrim($this->path, '/');
    }

    /**
     * The base of the class names of inline request and response schemas,
     * e.g. ApplicationsAccept for v1 and ApplicationsAcceptV2 for v2.
     */
    public function className(): string
    {
        $name = implode('', array_map(ucfirst(...), $this->nameParts));

        return 1 === $this->version ? $name : $name.'V'.$this->version;
    }
}
