<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

use GuzzleHttp\Client;

// Allowed: the Network Internal unit uses an HTTP client library.
final readonly class CurlTransport
{
    public function __construct(public Client $client) {}
}
