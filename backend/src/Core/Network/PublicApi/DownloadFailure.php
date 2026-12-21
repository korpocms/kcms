<?php

declare(strict_types=1);

namespace Kcms\Core\Network\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why download() wrote no file.
 *
 * @phpstan-sealed DownloadError|DownloadUnexpectedStatus
 */
interface DownloadFailure extends Failure {}
