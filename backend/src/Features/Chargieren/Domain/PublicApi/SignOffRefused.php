<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

enum SignOffRefused implements SignOffFailure
{
    /** No Chargiertermin has this ID, or the caller may not see it (ADR 039). */
    case UnknownDate;

    /** The caller's account is linked to no member. */
    case NoMember;
}
