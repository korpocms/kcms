<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * Searching the Dateiablage needs a session (ADR 040); the principal is
 * anonymous when it is true. A logged-in principal is never denied: it
 * finds only what it may read.
 */
final readonly class SearchFilesDenied implements SearchFilesFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
