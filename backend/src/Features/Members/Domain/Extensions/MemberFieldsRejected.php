<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * A feature refused values of its fields. The message says why.
 */
final class MemberFieldsRejected extends \RuntimeException {}
