<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

/**
 * The name of the association, or null while none is set.
 */
final readonly class AssociationNameLookup
{
    public function __construct(public ?string $name) {}
}
