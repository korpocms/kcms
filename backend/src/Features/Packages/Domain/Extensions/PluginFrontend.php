<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Extensions;

/**
 * A plugin that registered in this request.
 */
final readonly class PluginFrontend
{
    /**
     * @param string                      $contract   the contract constraint of its manifest
     * @param null|string                 $entryUrl   the URL of its frontend entry module, if it has a frontend
     * @param list<PluginNavigationEntry> $navigation its navigation entries
     */
    public function __construct(
        public string $id,
        public string $version,
        public string $contract,
        public ?string $entryUrl,
        public array $navigation,
    ) {}
}
