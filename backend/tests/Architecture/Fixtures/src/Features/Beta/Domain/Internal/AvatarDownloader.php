<?php

declare(strict_types=1);

namespace Kcms\Features\Beta\Domain\Internal;

use GuzzleHttp\Client;

// Forbidden: an HTTP client library outside the Network module (ARCH-12).
final readonly class AvatarDownloader
{
    public function __construct(public Client $client) {}
}
