<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Affiliations\Domain\Extensions\DirectoryColour;
use Kcms\Features\Affiliations\Domain\Extensions\DirectoryColours;
use Kcms\Features\Affiliations\Domain\Extensions\DirectoryOrganization;
use Kcms\Features\Affiliations\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Affiliations\Domain\Extensions\MemberDirectory;
use Kcms\Features\Affiliations\Domain\Extensions\MembersFailure;
use Kcms\Features\Affiliations\Domain\Extensions\OrganizationDirectory;
use Kcms\Features\Affiliations\Domain\Extensions\OrganizationsFailure;
use Kcms\Features\Affiliations\Domain\Internal\AffiliationsInFailure;
use Kcms\Features\Affiliations\Domain\Internal\AffiliationsOfFailure;
use Kcms\Features\Affiliations\Domain\Internal\Assembly\AffiliationsAssembly;
use Kcms\Features\Affiliations\Domain\Internal\ForgetFailure;
use Kcms\Features\Affiliations\Domain\Internal\OwnMember;
use Kcms\Features\Affiliations\Domain\Internal\RefersToFailure as ServiceRefersToFailure;
use Kcms\Features\Affiliations\Domain\Internal\RemoveFailure as ServiceRemoveFailure;
use Kcms\Features\Affiliations\Domain\Internal\SaveFailure as ServiceSaveFailure;
use Kcms\Features\Affiliations\Domain\Model\Affiliation;
use Kcms\Features\Affiliations\Domain\Model\ParseSemesterFailure;
use Kcms\Features\Affiliations\Domain\Model\ParseStepFailure;
use Kcms\Features\Affiliations\Domain\Model\Semester;
use Kcms\Features\Affiliations\Domain\Model\Step;
use Psr\Log\LoggerInterface;

/**
 * The memberships of members in other associations (PRD 017). Members and
 * organizations are references to the features that own them, which name
 * them through the directories. Reading needs affiliations.all.view,
 * changing affiliations.all.manage; for the caller's own member,
 * affiliations.own.view and affiliations.own.manage suffice. A member the
 * caller may not see answers as unknown (ADR 039).
 */
final class AffiliationsFacade
{
    private ?AffiliationsAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly MemberDirectory $members,
        private readonly OrganizationDirectory $organizations,
    ) {}

    /**
     * The section of the member's profile, with whether the caller may
     * change it.
     */
    #[\NoDiscard]
    public function profile(string $memberId): AffiliationsView|ProfileFailure
    {
        $denied = $this->security->require(OwnMember::required($this->security->principal(), $memberId, AffiliationsPermission::OwnView, AffiliationsPermission::AllView));
        if (null !== $denied) {
            return new ProfileDenied($denied->principalIsAnonymous);
        }
        $visible = $this->members->isVisible($memberId);
        if (true !== $visible) {
            return $visible instanceof IsVisibleFailure ? ProfileUnavailable::MembersUnavailable : ProfileRefused::UnknownMember;
        }
        $organizations = $this->organizations->organizations();
        if ($organizations instanceof OrganizationsFailure) {
            return ProfileUnavailable::OrganizationsUnavailable;
        }
        $view = $this->view($memberId, $organizations);

        return $view instanceof AffiliationsOfFailure ? ProfileUnavailable::DatabaseFailed : $view;
    }

    /**
     * Records that the member belongs to the organization, with the steps
     * of the membership in any order, and returns the section with it. id
     * names the member's membership to change, or is null for a new one;
     * endedIn is null while the membership lasts.
     *
     * @param list<StepView> $steps
     */
    #[\NoDiscard]
    public function save(?string $id, string $memberId, string $organizationId, ?string $endedIn, array $steps): AffiliationsView|SaveFailure
    {
        $denied = $this->security->require(OwnMember::required($this->security->principal(), $memberId, AffiliationsPermission::OwnManage, AffiliationsPermission::AllManage));
        if (null !== $denied) {
            return new SaveDenied($denied->principalIsAnonymous);
        }
        $visible = $this->members->isVisible($memberId);
        if (true !== $visible) {
            return $visible instanceof IsVisibleFailure ? SaveUnavailable::MembersUnavailable : SaveRefused::UnknownMember;
        }
        $organizations = $this->organizations->organizations();
        if ($organizations instanceof OrganizationsFailure) {
            return SaveUnavailable::OrganizationsUnavailable;
        }
        if (!array_any($organizations, static fn (DirectoryOrganization $organization): bool => $organization->id === $organizationId)) {
            return SaveRefused::UnknownOrganization;
        }
        $parsedEnd = null === $endedIn ? null : Semester::parse($endedIn);
        if ($parsedEnd instanceof ParseSemesterFailure) {
            return SaveRefused::EndInvalid;
        }
        $parsedSteps = self::parseSteps($steps);
        if ($parsedSteps instanceof StepRefused) {
            return $parsedSteps;
        }
        $refused = $this->assembly()->affiliations()->save($id, $memberId, $organizationId, $parsedEnd, $parsedSteps);
        if (null !== $refused) {
            return match ($refused) {
                ServiceSaveFailure::UnknownAffiliation => SaveRefused::UnknownAffiliation,
                ServiceSaveFailure::AlreadyAffiliated => SaveRefused::AlreadyAffiliated,
                ServiceSaveFailure::TooManySteps => SaveRefused::TooManySteps,
                ServiceSaveFailure::StepAfterEnd => SaveRefused::StepAfterEnd,
                ServiceSaveFailure::DatabaseFailed => SaveUnavailable::DatabaseFailed,
                ServiceSaveFailure::RandomnessFailed => SaveUnavailable::RandomnessFailed,
            };
        }
        $view = $this->view($memberId, $organizations);

        return $view instanceof AffiliationsOfFailure ? SaveUnavailable::DatabaseFailed : $view;
    }

    /**
     * Deletes the member's membership with its steps and returns the
     * section without it.
     */
    #[\NoDiscard]
    public function remove(string $memberId, string $id): AffiliationsView|RemoveFailure
    {
        $denied = $this->security->require(OwnMember::required($this->security->principal(), $memberId, AffiliationsPermission::OwnManage, AffiliationsPermission::AllManage));
        if (null !== $denied) {
            return new RemoveDenied($denied->principalIsAnonymous);
        }
        $visible = $this->members->isVisible($memberId);
        if (true !== $visible) {
            return $visible instanceof IsVisibleFailure ? RemoveUnavailable::MembersUnavailable : RemoveRefused::UnknownMember;
        }
        $organizations = $this->organizations->organizations();
        if ($organizations instanceof OrganizationsFailure) {
            return RemoveUnavailable::OrganizationsUnavailable;
        }
        $refused = $this->assembly()->affiliations()->remove($memberId, $id);
        if (null !== $refused) {
            return match ($refused) {
                ServiceRemoveFailure::UnknownAffiliation => RemoveRefused::UnknownAffiliation,
                ServiceRemoveFailure::DatabaseFailed => RemoveUnavailable::DatabaseFailed,
            };
        }
        $view = $this->view($memberId, $organizations);

        return $view instanceof AffiliationsOfFailure ? RemoveUnavailable::DatabaseFailed : $view;
    }

    /**
     * The organizations a member can belong to. Needs
     * affiliations.own.manage, which affiliations.all.manage includes.
     *
     * @return ChoicesFailure|list<OrganizationView>
     */
    #[\NoDiscard]
    public function choices(): array|ChoicesFailure
    {
        $denied = $this->security->require(AffiliationsPermission::OwnManage);
        if (null !== $denied) {
            return new ChoicesDenied($denied->principalIsAnonymous);
        }
        $organizations = $this->organizations->organizations();

        return $organizations instanceof OrganizationsFailure ? ChoicesUnavailable::OrganizationsUnavailable : array_map(self::organization(...), $organizations);
    }

    /**
     * The members who belong to the organization, then those who belonged
     * to it, each by name; none for an unknown organization. Members the
     * directory does not name are left out, such as those who left or
     * died for a caller who may not see them. Needs affiliations.all.view.
     *
     * @return list<OrganizationMemberView>|MembersOfFailure
     */
    #[\NoDiscard]
    public function membersOf(string $organizationId): array|MembersOfFailure
    {
        $denied = $this->security->require(AffiliationsPermission::AllView);
        if (null !== $denied) {
            return new MembersOfDenied($denied->principalIsAnonymous);
        }
        $members = $this->members->members();
        if ($members instanceof MembersFailure) {
            return MembersOfUnavailable::MembersUnavailable;
        }
        $affiliations = $this->assembly()->affiliations()->affiliationsIn($organizationId);
        if ($affiliations instanceof AffiliationsInFailure) {
            return MembersOfUnavailable::DatabaseFailed;
        }
        $byMember = array_column($affiliations, null, 'memberId');
        $current = [];
        $ended = [];
        foreach ($members as $member) {
            $affiliation = $byMember[$member->id] ?? null;
            if (null === $affiliation) {
                continue;
            }
            $view = new OrganizationMemberView($member->id, $member->name, self::steps($affiliation), $affiliation->endedIn?->value);
            if (null === $affiliation->endedIn) {
                $current[] = $view;
            } else {
                $ended[] = $view;
            }
        }

        return [...$current, ...$ended];
    }

    /**
     * Deletes every affiliation of a deleted member. Needs
     * affiliations.all.manage.
     */
    #[\NoDiscard]
    public function forgetMember(string $memberId): ?ForgetMemberFailure
    {
        $denied = $this->security->require(AffiliationsPermission::AllManage);
        if (null !== $denied) {
            return new ForgetMemberDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->affiliations()->forget($memberId)) {
            null => null,
            ForgetFailure::DatabaseFailed => ForgetMemberUnavailable::DatabaseFailed,
        };
    }

    /**
     * Whether any member belongs to the organization, so the register
     * keeps it. The app lends affiliations.all.view for this question to
     * those who delete organizations.
     */
    #[\NoDiscard]
    public function refersTo(string $organizationId): bool|RefersToFailure
    {
        $denied = $this->security->require(AffiliationsPermission::AllView);
        if (null !== $denied) {
            return new RefersToDenied($denied->principalIsAnonymous);
        }
        $refers = $this->assembly()->affiliations()->refersTo($organizationId);

        return $refers instanceof ServiceRefersToFailure ? RefersToUnavailable::DatabaseFailed : $refers;
    }

    /**
     * The member's section with the organizations of the directory, in
     * their order, for the public methods, which map the failure to their
     * own. An organization the directory does not name is left out.
     *
     * @param list<DirectoryOrganization> $organizations
     */
    #[\NoDiscard]
    private function view(string $memberId, array $organizations): AffiliationsOfFailure|AffiliationsView
    {
        $affiliations = $this->assembly()->affiliations()->affiliationsOf($memberId);
        if ($affiliations instanceof AffiliationsOfFailure) {
            return $affiliations;
        }
        $byOrganization = array_column($affiliations, null, 'organizationId');
        $views = [];
        foreach ($organizations as $organization) {
            $affiliation = $byOrganization[$organization->id] ?? null;
            if (null !== $affiliation) {
                $views[] = new AffiliationView($affiliation->id, self::organization($organization), $affiliation->endedIn?->value, self::steps($affiliation));
            }
        }
        $principal = $this->security->principal();

        return new AffiliationsView(
            $views,
            $principal->holds(OwnMember::required($principal, $memberId, AffiliationsPermission::OwnManage, AffiliationsPermission::AllManage)),
        );
    }

    /**
     * The steps for save(), or the first one that breaks the rules.
     *
     * @param list<StepView> $steps
     *
     * @return list<Step>|StepRefused
     */
    #[\NoDiscard]
    private static function parseSteps(array $steps): array|StepRefused
    {
        $parsed = [];
        foreach ($steps as $index => $view) {
            $step = Step::parse($view->semester, $view->title, $view->note);
            if ($step instanceof ParseStepFailure) {
                return new StepRefused($index, match ($step) {
                    ParseStepFailure::SemesterInvalid => StepRejection::SemesterInvalid,
                    ParseStepFailure::TitleMissing, ParseStepFailure::TitleTooLong => StepRejection::TitleInvalid,
                    ParseStepFailure::NoteTooLong => StepRejection::NoteTooLong,
                });
            }
            $parsed[] = $step;
        }

        return $parsed;
    }

    /**
     * @return list<StepView>
     */
    private static function steps(Affiliation $affiliation): array
    {
        return array_map(static fn (Step $step): StepView => new StepView($step->semester->value, $step->title, $step->note), $affiliation->steps);
    }

    private static function organization(DirectoryOrganization $organization): OrganizationView
    {
        return new OrganizationView($organization->id, $organization->name, null === $organization->colours ? null : self::colours($organization->colours));
    }

    private static function colours(DirectoryColours $colours): ColoursView
    {
        return new ColoursView(
            array_map(self::colour(...), $colours->stripes),
            null === $colours->ground ? null : self::colour($colours->ground),
            null === $colours->percussionTop ? null : self::colour($colours->percussionTop),
            null === $colours->percussionBottom ? null : self::colour($colours->percussionBottom),
        );
    }

    private static function colour(DirectoryColour $colour): ColourView
    {
        return new ColourView($colour->id, $colour->name, $colour->adjective, $colour->invariable, $colour->drawing);
    }

    private function assembly(): AffiliationsAssembly
    {
        return $this->assembly ??= new AffiliationsAssembly($this->persistence, $this->logger);
    }
}
