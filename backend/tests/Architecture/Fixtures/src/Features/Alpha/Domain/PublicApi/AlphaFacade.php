<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Domain\PublicApi;

use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Alpha\Domain\Internal\MemberService;

// Allowed: the facade is not a model and need not be readonly.
final class AlphaFacade
{
    // Allowed: PublicApi → own Internal.
    public function __construct(
        public MemberService $service,
        private readonly Security $security,
    ) {}

    // Allowed: the method checks its permission.
    public function member(string $name): MemberView
    {
        $this->security->require(AlphaPermission::View);

        return new MemberView($name);
    }

    // Allowed: the method is marked as public to everyone.
    #[Unprotected]
    public function memberCount(): int
    {
        return 0;
    }

    // Forbidden: no permission check.
    public function rename(string $name): MemberView
    {
        return new MemberView($name);
    }

    // Forbidden: a check in a private helper does not count.
    public function delete(string $name): void
    {
        $this->requireEdit();
    }

    private function requireEdit(): void
    {
        $this->security->require(AlphaPermission::Edit);
    }
}
