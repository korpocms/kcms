<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the archive of a package could not be downloaded.
 *
 * @phpstan-sealed DownloadPackageError|DownloadPackageTooManyRedirects|DownloadPackageUnexpectedStatus
 */
interface DownloadPackageFailure extends Failure {}
