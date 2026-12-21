<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The installed KCMS.
 */
final readonly class KcmsInfo
{
    /**
     * @param string $version     the release ID of the active core release, "development" for the development release
     * @param bool   $development whether this is the development release, which no update replaces
     */
    public function __construct(
        public string $version,
        public bool $development,
    ) {}
}
