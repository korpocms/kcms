<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Extensions;

/**
 * The organizations that can host a Chargiertermin. App implements it
 * with the feature that owns the register of Korporationen, which this
 * feature does not know (ADR 001).
 */
interface HostDirectory
{
    /**
     * @return HostsFailure|list<DirectoryHost> ordered for display
     */
    #[\NoDiscard]
    public function hosts(): array|HostsFailure;
}
