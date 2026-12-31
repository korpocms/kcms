<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed RemoveParticipantDenied|RemoveParticipantRefused|RemoveParticipantUnavailable */
interface RemoveParticipantFailure extends Failure {}
