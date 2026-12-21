<?php

declare(strict_types=1);

namespace Kcms\Core\PluginDiscovery\PublicApi;

/**
 * A plugin cannot be loaded: its manifest is invalid, a requirement is not
 * met, or its entry class is missing or fails. The message is for
 * administrators and names no internal paths.
 */
final class PluginRejected extends \RuntimeException {}
