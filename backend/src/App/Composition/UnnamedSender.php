<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\Core\Mail\PublicApi\SenderIdentity;

/**
 * Temporary: the sender of the installation's mail has no name yet, so
 * mails carry no display name and their layout names KCMS (ADR 031).
 * The Association feature, which keeps the association's name, replaces
 * it with an adapter on its facade.
 *
 * It lives in Composition, not Workflows: Workflows may use only
 * cross-cutting core modules, and Mail is a data access module
 * (docs/architecture/dependencies.json).
 */
final readonly class UnnamedSender implements SenderIdentity
{
    public function name(): ?string
    {
        return null;
    }
}
