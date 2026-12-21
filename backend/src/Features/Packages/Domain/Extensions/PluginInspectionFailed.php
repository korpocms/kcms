<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Extensions;

/**
 * A plugin directory cannot be used. The message says why, for
 * administrators.
 */
final class PluginInspectionFailed extends \RuntimeException {}
