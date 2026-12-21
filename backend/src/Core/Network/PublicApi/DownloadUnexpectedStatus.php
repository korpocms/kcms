<?php

declare(strict_types=1);

namespace Kcms\Core\Network\PublicApi;

/**
 * The target answered with a status other than 200, or with a redirect
 * without a location.
 */
final readonly class DownloadUnexpectedStatus implements DownloadFailure
{
    public function __construct(public int $status) {}
}
