<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The target redirected more often than the client follows.
 */
final readonly class DownloadPackageTooManyRedirects implements DownloadPackageFailure
{
    public function __construct(public int $maxRedirects) {}
}
