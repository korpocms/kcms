<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * What became of the invitation of an accepted request's account. The
 * link is set only when it was not mailed and the caller may see links:
 * one who holds access.passwordLinks.issue. It is shown this once. The
 * expiry is set whenever a link was mailed or is shown.
 */
final readonly class InvitationOutcome
{
    /**
     * @param null|InvitationProblem $problem why it was not mailed, null with the status Sent
     */
    public function __construct(
        public InvitationStatus $status,
        public ?InvitationProblem $problem,
        #[\SensitiveParameter]
        public ?string $link,
        public ?\DateTimeImmutable $expiresAt,
    ) {}
}
