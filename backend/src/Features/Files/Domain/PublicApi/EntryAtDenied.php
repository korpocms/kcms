<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The principal does not hold files.webdav (ADR 052).
 */
final readonly class EntryAtDenied implements EntryAtFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
