<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Extensions;

/**
 * The e-mail address and name of the user who calls the current
 * request, for the test mail. App implements it with the feature that
 * owns users, which this feature does not know (ADR 001).
 */
interface CallerContact
{
    /**
     * The caller's address and name.
     */
    #[\NoDiscard]
    public function current(): ContactAddress|CurrentContactFailure;
}
