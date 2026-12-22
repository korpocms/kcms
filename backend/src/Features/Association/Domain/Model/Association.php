<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Model;

/**
 * The general information about the association: its name and the
 * addresses under which members reach this installation.
 */
final readonly class Association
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
