<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Model;

/**
 * The general information about the association: its name, the
 * addresses under which members reach this installation, and the version
 * of its favicon.
 */
final readonly class Association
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
    ) {}
}
