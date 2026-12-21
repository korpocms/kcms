<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a release could not be made active. The web root may hold some
 * files of the new release; the paths file still names the old one,
 * unless the paths file itself failed.
 *
 * @phpstan-sealed SwitchReleaseError|ReleaseFileFailed
 */
interface SwitchReleaseFailure extends Failure {}
