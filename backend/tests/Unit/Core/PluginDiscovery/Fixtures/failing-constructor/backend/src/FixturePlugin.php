<?php

declare(strict_types=1);

namespace KcmsPlugin\FailingConstructor;

use Kcms\PluginApi\Plugin;
use Kcms\PluginApi\PluginContext;
use Kcms\PluginApi\Registrar;

final class FixturePlugin implements Plugin
{
    public function __construct()
    {
        throw new \RuntimeException('Broken on purpose.');
    }

    public function register(Registrar $registrar, PluginContext $context): void {}
}
