<?php

declare(strict_types=1);

namespace KcmsPlugin\LoadableFixture;

use Kcms\PluginApi\Plugin;
use Kcms\PluginApi\PluginContext;
use Kcms\PluginApi\Registrar;

final class FixturePlugin implements Plugin
{
    public function register(Registrar $registrar, PluginContext $context): void {}
}
