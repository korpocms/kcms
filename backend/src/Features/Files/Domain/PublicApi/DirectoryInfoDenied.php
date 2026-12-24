<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The Dateiablage needs a session (ADR 040); the principal is anonymous
 * when it is true. What a logged-in principal may not read answers like
 * a missing directory (ADR 039).
 */
final readonly class DirectoryInfoDenied implements DirectoryInfoFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
