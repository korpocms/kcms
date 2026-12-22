<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The Dateiablage needs a session (ADR 040); the principal is anonymous
 * when it is true. A logged-in principal is never denied here: what it
 * may not read answers like a missing one (ADR 039).
 */
final readonly class DownloadDenied implements DownloadFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
