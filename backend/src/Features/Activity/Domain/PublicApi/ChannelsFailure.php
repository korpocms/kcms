<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ChannelsDenied|ChannelsUnavailable */
interface ChannelsFailure extends Failure {}
