<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The directory already has a node with this name, without regard to
 * letter case (ADR 040).
 */
final readonly class CreateDirectoryNameTaken implements CreateDirectoryFailure
{
    public function __construct(public string $existingId) {}
}
