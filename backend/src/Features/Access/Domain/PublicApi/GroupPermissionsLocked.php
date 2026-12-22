<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * The group's permissions can no longer be changed, such as those of an
 * archived position.
 */
final class GroupPermissionsLocked extends \RuntimeException {}
