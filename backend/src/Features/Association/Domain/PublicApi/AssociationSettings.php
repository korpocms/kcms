<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

/**
 * The general settings of the association.
 */
final readonly class AssociationSettings
{
    /**
     * @param null|string  $name           the name of the association, or null while none is set
     * @param list<string> $addresses      the origins of the installation; the first is the main address
     * @param null|string  $faviconVersion the hash of the favicon's content, or null while none is set
     */
    public function __construct(
        public ?string $name,
        public array $addresses,
        public ?string $faviconVersion,
        public AssociationTheme $theme,
    ) {}
}
