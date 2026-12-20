<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\DataAccess;

final readonly class FeedReader
{
    public function read(string $url): int
    {
        // Forbidden: network functions outside Network/Internal.
        $handle = curl_init($url);
        fsockopen('example.org', 80);
        // Forbidden: mail functions outside Mail/Internal.
        mail('member@example.org', 'Subject', 'Body');

        // Allowed: functions that open no connection.
        return strlen($url);
    }
}
