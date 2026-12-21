<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * A set of people that a feature defines, such as the holders of an
 * office in the current semester (ADR 036). Other features grant it
 * access to their objects by storing its reference, without knowing what
 * it stands for.
 */
interface Group
{
    /**
     * The stable reference in the form <feature>.<kind>:<id>.
     */
    public function groupReference(): string;
}
