<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Members\Domain\PublicApi\MemberName;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Registration\Domain\Extensions\CreationProblem;
use Kcms\Features\Registration\Domain\Extensions\CreationRejected;
use Kcms\Features\Registration\Domain\Extensions\MemberChoice;
use Kcms\Features\Registration\Domain\Extensions\Memberships;

/**
 * The member of a registration request in the Members feature: listing
 * needs members.view, creating members.create, and linking an existing
 * member changes it, so it needs members.manage.
 */
final readonly class MembersRegistrationMemberships implements Memberships
{
    public function __construct(private MembersFacade $members) {}

    public function members(): array
    {
        return array_values(array_map(
            static fn (MemberName $member): MemberChoice => new MemberChoice($member->id, $member->name),
            array_filter($this->members->memberNames(), static fn (MemberName $member): bool => !$member->hasAccount),
        ));
    }

    public function createMember(string $firstName, string $lastName, string $accountId): void
    {
        try {
            $this->members->createMember($firstName, $lastName, $accountId);
        } catch (MembersFailed $failed) {
            throw new CreationRejected($failed->getMessage(), CreationProblem::Refused, $failed);
        }
    }

    public function linkMember(string $memberId, string $accountId): void
    {
        try {
            // linkAccount() would move the member's link, so a member with an account is refused here.
            if (null !== $this->members->member($memberId)->accountId) {
                throw new CreationRejected('The member has an account already.', CreationProblem::MemberHasAccount);
            }
            $this->members->linkAccount($memberId, $accountId);
        } catch (MembersFailed $failed) {
            throw new CreationRejected($failed->getMessage(), CreationProblem::Refused, $failed);
        }
    }
}
