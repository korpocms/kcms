<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum RemoveParticipantRefused implements RemoveParticipantFailure
{
    /** No Chargiertermin has this ID. */
    case UnknownDate;
}
