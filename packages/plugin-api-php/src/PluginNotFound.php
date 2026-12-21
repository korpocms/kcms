<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

/**
 * A record the request names does not exist: 404.
 */
final class PluginNotFound extends PluginError
{
    public function __construct(string $detail = 'The requested record does not exist.')
    {
        parent::__construct(404, $detail);
    }
}
