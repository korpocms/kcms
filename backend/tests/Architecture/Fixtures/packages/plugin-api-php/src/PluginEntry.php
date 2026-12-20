<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

// Allowed: a package uses its own classes and PHP classes.
interface PluginEntry
{
    public function register(PluginContext $context, \DateTimeImmutable $now): void;
}
