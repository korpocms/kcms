<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * Who the installation's mail comes from: the name of the association
 * (ADR 031). App/Composition implements it with the feature that keeps
 * the name, which the mail module does not know.
 */
interface SenderIdentity
{
    /**
     * The sender's display name, or null while none is set: then mails
     * have no display name and the layout names KCMS.
     */
    public function name(): ?string;
}
