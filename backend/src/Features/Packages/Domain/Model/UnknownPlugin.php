<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * No plugin with the requested ID is installed or linked.
 */
final class UnknownPlugin extends \RuntimeException {}
