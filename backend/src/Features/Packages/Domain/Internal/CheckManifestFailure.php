<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the manifest of a package does not match its signed index entry.
 *
 * @phpstan-sealed ManifestMismatch|ManifestFieldMismatch
 */
interface CheckManifestFailure extends Failure {}
