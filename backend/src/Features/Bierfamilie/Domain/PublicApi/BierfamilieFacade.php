<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Bierfamilie\Domain\Extensions\DirectoryMember;
use Kcms\Features\Bierfamilie\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Bierfamilie\Domain\Extensions\MemberDirectory;
use Kcms\Features\Bierfamilie\Domain\Extensions\MembersDenied;
use Kcms\Features\Bierfamilie\Domain\Extensions\MembersFailure;
use Kcms\Features\Bierfamilie\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Bierfamilie\Domain\Internal\Assembly\BierfamilieAssembly;
use Kcms\Features\Bierfamilie\Domain\Internal\FamilyOfFailure;
use Kcms\Features\Bierfamilie\Domain\Internal\ForgetFailure;
use Kcms\Features\Bierfamilie\Domain\Internal\LinkFailure;
use Kcms\Features\Bierfamilie\Domain\Internal\LinksBetweenFailure as ServiceLinksBetweenFailure;
use Kcms\Features\Bierfamilie\Domain\Internal\OwnMember;
use Psr\Log\LoggerInterface;

/**
 * The Bierfamilie of members: each member's Leibbursch, and the
 * Leibfüchse who named the member as theirs. Members are references to
 * the feature that owns them, which names them through the member
 * directory. Reading needs bierfamilie.all.view, changing the Leibbursch
 * bierfamilie.all.manage; for the caller's own member, bierfamilie.own.view
 * and bierfamilie.own.manage suffice. Links to members the directory
 * does not name are left out, like missing ones (ADR 039).
 */
final class BierfamilieFacade
{
    private ?BierfamilieAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly MemberDirectory $members,
    ) {}

    /**
     * The member's Bierfamilie section on the profile page, with whether
     * the caller may change the Leibbursch. A member the caller may not
     * see answers as unknown (ADR 039).
     */
    #[\NoDiscard]
    public function profile(string $memberRef): BierfamilieView|ProfileFailure
    {
        $denied = $this->security->require(OwnMember::required($this->security->principal(), $memberRef, BierfamiliePermission::OwnView, BierfamiliePermission::AllView));
        if (null !== $denied) {
            return new ProfileDenied($denied->principalIsAnonymous);
        }
        $visible = $this->members->isVisible($memberRef);
        if (true !== $visible) {
            return $visible instanceof IsVisibleFailure ? ProfileUnavailable::MembersUnavailable : ProfileRefused::UnknownMember;
        }
        $members = $this->members->members();
        if ($members instanceof MembersFailure) {
            return match (true) {
                $members instanceof MembersDenied => new ProfileDenied($members->principalIsAnonymous),
                $members instanceof MembersUnavailable => ProfileUnavailable::MembersUnavailable,
            };
        }
        $view = $this->view($memberRef, $members);

        return $view instanceof FamilyOfFailure ? ProfileUnavailable::DatabaseFailed : $view;
    }

    /**
     * Links the member to the Leibbursch since the day of the form
     * YYYY-MM-DD, or removes the link when leibburschRef is null. Nobody
     * sets Leibfüchse: they name their Leibbursch themselves. A member
     * the caller may not see answers as unknown (ADR 039).
     */
    #[\NoDiscard]
    public function setLeibbursch(string $memberRef, ?string $leibburschRef, ?string $since): BierfamilieView|SetLeibburschFailure
    {
        $denied = $this->security->require(OwnMember::required($this->security->principal(), $memberRef, BierfamiliePermission::OwnManage, BierfamiliePermission::AllManage));
        if (null !== $denied) {
            return new SetLeibburschDenied($denied->principalIsAnonymous);
        }
        $visible = $this->members->isVisible($memberRef);
        if (true !== $visible) {
            return $visible instanceof IsVisibleFailure ? SetLeibburschRefused::MembersUnavailable : SetLeibburschRefused::UnknownMember;
        }
        $choosable = $this->members->members(onlyChoosable: true);
        if ($choosable instanceof MembersFailure) {
            return match (true) {
                $choosable instanceof MembersDenied => new SetLeibburschDenied($choosable->principalIsAnonymous),
                $choosable instanceof MembersUnavailable => SetLeibburschRefused::MembersUnavailable,
            };
        }
        $refused = $this->assembly()->families()->link(
            $memberRef,
            $leibburschRef,
            $since,
            array_map(static fn (DirectoryMember $member): string => $member->id, $choosable),
        );
        if (null !== $refused) {
            return match ($refused) {
                LinkFailure::UnknownMember => SetLeibburschRefused::UnknownMember,
                LinkFailure::SelfAsLeibbursch => SetLeibburschRefused::SelfAsLeibbursch,
                LinkFailure::LeibfuxAsLeibbursch => SetLeibburschRefused::LeibfuxAsLeibbursch,
                LinkFailure::MissingSince => SetLeibburschRefused::MissingSince,
                LinkFailure::DatabaseFailed => SetLeibburschRefused::DatabaseFailed,
            };
        }
        $members = $this->members->members();
        if ($members instanceof MembersFailure) {
            return match (true) {
                $members instanceof MembersDenied => new SetLeibburschDenied($members->principalIsAnonymous),
                $members instanceof MembersUnavailable => SetLeibburschRefused::MembersUnavailable,
            };
        }
        $view = $this->view($memberRef, $members);

        return $view instanceof FamilyOfFailure ? SetLeibburschRefused::DatabaseFailed : $view;
    }

    /**
     * The members that can be chosen as Leibbursch. Needs
     * bierfamilie.own.manage, which bierfamilie.all.manage includes, and
     * whatever the member directory needs.
     *
     * @return ChoicesFailure|list<LeibburschChoice>
     */
    #[\NoDiscard]
    public function choices(): array|ChoicesFailure
    {
        $denied = $this->security->require(BierfamiliePermission::OwnManage);
        if (null !== $denied) {
            return new ChoicesDenied($denied->principalIsAnonymous);
        }
        $members = $this->members->members(onlyChoosable: true);
        if ($members instanceof MembersFailure) {
            return match (true) {
                $members instanceof MembersDenied => new ChoicesDenied($members->principalIsAnonymous),
                $members instanceof MembersUnavailable => ChoicesUnavailable::MembersUnavailable,
            };
        }

        return array_map(
            static fn (DirectoryMember $member): LeibburschChoice => new LeibburschChoice($member->id, $member->name),
            $members,
        );
    }

    /**
     * The links that began from from to before to, each YYYY-MM-DD,
     * oldest first, such as for a timeline of the association. Needs
     * bierfamilie.all.view. Links to members the directory does not name are
     * left out (ADR 039).
     *
     * @return LinksBetweenFailure|list<LinkView>
     */
    #[\NoDiscard]
    public function linksBetween(string $from, string $to): array|LinksBetweenFailure
    {
        $denied = $this->security->require(BierfamiliePermission::AllView);
        if (null !== $denied) {
            return new LinksBetweenDenied($denied->principalIsAnonymous);
        }
        $members = $this->members->members();
        if ($members instanceof MembersFailure) {
            return match (true) {
                $members instanceof MembersDenied => new LinksBetweenDenied($members->principalIsAnonymous),
                $members instanceof MembersUnavailable => LinksBetweenUnavailable::MembersUnavailable,
            };
        }
        $links = $this->assembly()->families()->linksBetween($from, $to);
        if ($links instanceof ServiceLinksBetweenFailure) {
            return LinksBetweenUnavailable::DatabaseFailed;
        }
        $names = [];
        foreach ($members as $member) {
            $names[$member->id] = $member->name;
        }
        $views = [];
        foreach ($links as $link) {
            if (isset($names[$link->memberRef], $names[$link->leibburschRef])) {
                $views[] = new LinkView($link->memberRef, $names[$link->memberRef], $link->leibburschRef, $names[$link->leibburschRef], $link->since);
            }
        }

        return $views;
    }

    /**
     * The open tasks of the caller's own Bierfamilie: a missing
     * Leibbursch. It reveals only the caller's own member and lists tasks
     * only to those who may set their own Leibbursch
     * (bierfamilie.own.manage), so the statuses granting it decide who is
     * expected to have one; for others, and without an own member, the
     * list is empty.
     *
     * @return list<BierfamilieTask>|TasksFailure
     */
    #[Unprotected]
    #[\NoDiscard]
    public function tasks(): array|TasksFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $denied = $this->security->require(BierfamiliePermission::OwnManage);
            if (null !== $denied) {
                return new TasksDenied($denied->principalIsAnonymous);
            }
        }
        $own = OwnMember::of($principal);
        if (null === $own || !$principal->holds(BierfamiliePermission::OwnManage)) {
            return [];
        }
        $family = $this->assembly()->families()->familyOf($own);
        if ($family instanceof FamilyOfFailure) {
            return TasksUnavailable::DatabaseFailed;
        }

        return null === $family->leibbursch ? [BierfamilieTask::LeibburschMissing] : [];
    }

    /**
     * Removes a deleted member from every Bierfamilie: their Leibfüchse
     * then have no Leibbursch. Needs bierfamilie.all.manage.
     */
    #[\NoDiscard]
    public function forgetMember(string $memberRef): ?ForgetMemberFailure
    {
        $denied = $this->security->require(BierfamiliePermission::AllManage);
        if (null !== $denied) {
            return new ForgetMemberDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->families()->forget($memberRef)) {
            null => null,
            ForgetFailure::DatabaseFailed => ForgetMemberUnavailable::DatabaseFailed,
        };
    }

    /**
     * The member's section with the names of the directory, for the
     * public methods, which map the failure to their own.
     *
     * @param list<DirectoryMember> $members
     */
    #[\NoDiscard]
    private function view(string $memberRef, array $members): BierfamilieView|FamilyOfFailure
    {
        $family = $this->assembly()->families()->familyOf($memberRef);
        if ($family instanceof FamilyOfFailure) {
            return $family;
        }
        $names = [];
        foreach ($members as $member) {
            $names[$member->id] = $member->name;
        }
        $link = $family->leibbursch;
        $leibbursch = null !== $link && isset($names[$link->leibburschRef]) ? new RelativeView($link->leibburschRef, $names[$link->leibburschRef], $link->since) : null;
        $leibfuechse = [];
        foreach ($family->leibfuechse as $link) {
            if (isset($names[$link->memberRef])) {
                $leibfuechse[] = new RelativeView($link->memberRef, $names[$link->memberRef], $link->since);
            }
        }
        $principal = $this->security->principal();

        return new BierfamilieView(
            $leibbursch,
            $leibfuechse,
            $principal->holds(OwnMember::required($principal, $memberRef, BierfamiliePermission::OwnManage, BierfamiliePermission::AllManage)),
        );
    }

    private function assembly(): BierfamilieAssembly
    {
        return $this->assembly ??= new BierfamilieAssembly($this->persistence, $this->logger);
    }
}
