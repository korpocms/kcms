<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * A core module with its layer, the core modules it uses, and the packages
 * it may use. A restricted module is not part of "core:layer:" selectors.
 */
final readonly class CoreModule
{
    /**
     * @param list<string> $uses
     * @param list<string> $packages
     */
    public function __construct(
        public string $name,
        public string $layer,
        public bool $restricted,
        public array $uses,
        public array $packages,
    ) {
        if ('' === $name || '' === $layer) {
            throw new \InvalidArgumentException('Core module name and layer must not be empty.');
        }
    }
}
