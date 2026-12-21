<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Extensions;

/**
 * What the lifecycle needs from a checked plugin manifest.
 */
final readonly class PluginDescription
{
    /**
     * @param null|string $migrationsNamespace the namespace of its migrations, if it has any
     * @param null|string $migrationsDirectory their absolute directory, if it has any
     */
    public function __construct(
        public string $id,
        public string $version,
        public ?string $migrationsNamespace,
        public ?string $migrationsDirectory,
    ) {}
}
