<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;

// Allowed: a subclass of Unrecoverable may be thrown.
final class WiringBroken extends Unrecoverable {}
