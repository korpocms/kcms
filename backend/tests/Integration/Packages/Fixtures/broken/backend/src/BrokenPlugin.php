<?php

declare(strict_types=1);

namespace KcmsPlugin\BrokenFixture;

use Kcms\PluginApi\Plugin;
use Kcms\PluginApi\PluginContext;
use Kcms\PluginApi\Registrar;

/**
 * A plugin whose registration fails, for the failure isolation of
 * ADR 011.
 */
final class BrokenPlugin implements Plugin
{
    public function register(Registrar $registrar, PluginContext $context): void
    {
        $registrar->permission('broken-fixture.use', 'Use', 'Never registered.');

        throw new \RuntimeException('Broken on purpose.');
    }
}
