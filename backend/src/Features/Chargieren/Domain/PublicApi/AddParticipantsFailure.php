<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed AddParticipantsDenied|AddParticipantsRefused|AddParticipantsUnavailable */
interface AddParticipantsFailure extends Failure {}
