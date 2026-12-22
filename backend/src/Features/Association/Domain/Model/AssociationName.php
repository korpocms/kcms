<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Model;

/**
 * The name of the association, or null while none is set.
 */
final readonly class AssociationName
{
    public function __construct(public ?string $value) {}
}
