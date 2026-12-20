<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * The result of one generator run.
 */
final readonly class GeneratedOutput
{
    /**
     * @param array<string, string> $files         committed generated files by absolute path
     * @param array<string, string> $intermediates gitignored inputs of openapi-typescript by absolute path
     */
    public function __construct(
        public array $files,
        public array $intermediates,
    ) {}
}
