<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

/**
 * The entry class of a plugin, named by the "backend.entry" field of its
 * manifest (ADR 011). The core creates it without constructor arguments.
 */
interface Plugin
{
    /**
     * Records the plugin's contributions. The core calls it on every
     * request while the plugin is enabled, so it must be cheap: record
     * contributions and do no other work. If it throws, the plugin is
     * marked failed and the rest of the request goes on without it.
     */
    public function register(Registrar $registrar, PluginContext $context): void;
}
