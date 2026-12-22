<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * The id, type, or version of the manifest differs from the index entry.
 */
final readonly class ManifestFieldMismatch implements CheckManifestFailure
{
    public function __construct(public string $field) {}
}
