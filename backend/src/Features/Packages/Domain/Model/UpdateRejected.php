<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * A step of an update failed: a download, a check of the package, a
 * migration, or the switch. The message explains it for the log and never
 * contains secrets.
 */
final class UpdateRejected extends \RuntimeException {}
