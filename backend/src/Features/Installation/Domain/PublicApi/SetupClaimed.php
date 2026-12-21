<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

/**
 * A successful claim: the token for the claim cookie and the setup as the
 * new claimant sees it.
 */
final readonly class SetupClaimed
{
    public function __construct(
        #[\SensitiveParameter]
        public string $claimToken,
        public SetupStatus $status,
    ) {}
}
