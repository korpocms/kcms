<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\DisplayNamesFailure;
use Kcms\Features\Files\Domain\Extensions\NamesOfFailure;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Members\Domain\PublicApi\AccountMember;
use Kcms\Features\Members\Domain\PublicApi\AccountMemberFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Psr\Log\LoggerInterface;

/**
 * The names of the accounts that created and changed nodes of the
 * Dateiablage: the name of the member linked to the account, otherwise
 * the account's display name, and "Unbekannt" for an account that no
 * longer exists. Every logged-in user may read them.
 */
final readonly class FilesPersonNames implements PersonNames
{
    public const string UNKNOWN = 'Unbekannt';

    public function __construct(
        private MembersFacade $members,
        private AccessFacade $access,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function namesOf(array $userRefs): array|NamesOfFailure
    {
        $names = [];
        $unlinked = [];
        foreach ($userRefs as $userRef) {
            // The account's own member needs no permission to read.
            $member = $this->members->accountMember($userRef);
            if ($member instanceof AccountMember) {
                $names[$userRef] = $member->name;
            } elseif (AccountMemberFailure::NotLinked === $member) {
                $unlinked[] = $userRef;
            } else {
                $this->logger->error('Member names for the Dateiablage not read', ['failure' => $member]);

                return NamesOfFailure::Failed;
            }
        }
        $displayNames = $this->access->displayNames($unlinked);
        if ($displayNames instanceof DisplayNamesFailure) {
            $this->logger->error('Account names for the Dateiablage not read', ['failure' => $displayNames]);

            return NamesOfFailure::Failed;
        }
        foreach ($unlinked as $userRef) {
            $names[$userRef] = $displayNames[$userRef] ?? self::UNKNOWN;
        }

        return $names;
    }
}
