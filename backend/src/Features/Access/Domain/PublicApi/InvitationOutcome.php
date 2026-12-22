<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * The outcome of sending an invitation, the activation link of an
 * account without a password.
 *
 * The link itself is set only when it was not mailed and the caller may
 * see links: one who holds access.passwordLinks.issue, and for an
 * administrator's account also access.users.administer. It is shown this
 * once. The expiry is set whenever a link was mailed or is shown.
 */
final readonly class InvitationOutcome
{
    /**
     * @param null|LinkMailProblem $problem why it was not mailed, null with the status Sent
     */
    public function __construct(
        public InvitationStatus $status,
        public ?LinkMailProblem $problem,
        #[\SensitiveParameter]
        public ?string $url,
        public ?\DateTimeImmutable $expiresAt,
    ) {}
}
