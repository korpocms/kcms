<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Chargieren\Domain\Extensions\DirectoryMember;
use Kcms\Features\Chargieren\Domain\Extensions\MemberDirectory;
use Kcms\Features\Chargieren\Domain\Extensions\NamesFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenPermission;
use Kcms\Features\Members\Domain\PublicApi\MemberName;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;

/**
 * The members of the Members feature for the Chargieren feature. Whoever
 * sees a Chargiertermin sees the names of its participants (PRD 016), so
 * chargieren.view, which chargieren.manage includes, lends members.view for
 * reading the names.
 */
final readonly class MembersChargierenDirectory implements MemberDirectory
{
    public function __construct(
        private MembersFacade $members,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function names(): array|NamesFailure
    {
        $names = $this->security->delegate(ChargierenPermission::View, [MembersPermission::View], fn (): array|MemberNamesFailure => $this->members->memberNames());
        if ($names instanceof DelegateFailure || $names instanceof MemberNamesFailure) {
            return NamesFailure::Failed;
        }

        return array_map(
            static fn (MemberName $member): DirectoryMember => new DirectoryMember($member->id, $member->name, $member->isFormer),
            $names,
        );
    }
}
