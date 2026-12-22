<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

/**
 * The general settings of the association.
 */
final readonly class AssociationSettings
{
    /**
     * @param null|string  $name      the name of the association, or null while none is set
     * @param list<string> $addresses the origins of the installation; the first is the main address
     */
    public function __construct(
        public ?string $name,
        public array $addresses,
    ) {}
}
