<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Extensions;

/**
 * The first administrator was not created. The message says why, for
 * people.
 */
final class FirstAdministratorRejected extends \RuntimeException {}
