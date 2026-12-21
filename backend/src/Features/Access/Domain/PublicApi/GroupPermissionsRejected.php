<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * A group reference or a permission name that cannot be granted.
 */
final class GroupPermissionsRejected extends \RuntimeException {}
