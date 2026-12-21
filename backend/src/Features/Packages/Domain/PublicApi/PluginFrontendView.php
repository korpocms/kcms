<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * What the app needs to load the frontend bundle of a plugin (ADR 012).
 */
final readonly class PluginFrontendView
{
    /**
     * @param null|string                $entryUrl   the URL of its frontend entry module, if it has a frontend
     * @param list<PluginNavigationView> $navigation the navigation entries the caller may see
     */
    public function __construct(
        public string $id,
        public string $version,
        public string $contract,
        public ?string $entryUrl,
        public array $navigation,
    ) {}
}
