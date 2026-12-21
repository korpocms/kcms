<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * What an administrator may read about the installation, by group.
 */
final readonly class SystemInfo
{
    public function __construct(public KcmsInfo $kcms) {}
}
