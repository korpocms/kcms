<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * An installed or linked plugin as administrators see it.
 */
final readonly class PluginView
{
    /**
     * @param bool        $linked  whether it is a directory linked in the development release
     * @param null|string $problem why it failed or cannot be enabled, if it did
     */
    public function __construct(
        public string $id,
        public string $version,
        public PluginStatus $status,
        public bool $linked,
        public ?string $problem,
    ) {}
}
