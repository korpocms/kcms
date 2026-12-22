<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\PublicApi;

enum ProfileRefused implements ProfileFailure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;
}
