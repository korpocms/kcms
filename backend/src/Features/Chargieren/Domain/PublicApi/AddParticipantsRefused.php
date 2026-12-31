<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum AddParticipantsRefused implements AddParticipantsFailure
{
    /** No Chargiertermin has this ID. */
    case UnknownDate;

    /** One of the members does not exist, left, or died; nobody was added. */
    case UnknownMember;

    /** The Chargiertermin is cancelled, so nobody can be added. */
    case Cancelled;
}
