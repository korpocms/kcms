<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

final readonly class CurlClient
{
    public function open(string $url): void
    {
        // Allowed: network functions in Network/Internal.
        $handle = curl_init($url);
        curl_close($handle);
    }
}
