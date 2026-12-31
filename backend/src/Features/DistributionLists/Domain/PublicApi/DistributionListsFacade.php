<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListPosition;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Internal\Assembly\DistributionListsAssembly;
use Kcms\Features\DistributionLists\Domain\Internal\CountedList;
use Kcms\Features\DistributionLists\Domain\Internal\DeleteFailure as ServiceDeleteFailure;
use Kcms\Features\DistributionLists\Domain\Internal\DetailsFailure;
use Kcms\Features\DistributionLists\Domain\Internal\ForgetMemberFailure as ServiceForgetMemberFailure;
use Kcms\Features\DistributionLists\Domain\Internal\ForgetStatusFailure as ServiceForgetStatusFailure;
use Kcms\Features\DistributionLists\Domain\Internal\ListDetails;
use Kcms\Features\DistributionLists\Domain\Internal\ListedMember;
use Kcms\Features\DistributionLists\Domain\Internal\ListStanding;
use Kcms\Features\DistributionLists\Domain\Internal\MemberRefsFailure as ServiceMemberRefsFailure;
use Kcms\Features\DistributionLists\Domain\Internal\OverviewFailure;
use Kcms\Features\DistributionLists\Domain\Internal\OwnMember;
use Kcms\Features\DistributionLists\Domain\Internal\ProfileFailure as ServiceProfileFailure;
use Kcms\Features\DistributionLists\Domain\Internal\SaveChoiceFailure as ServiceSaveChoiceFailure;
use Kcms\Features\DistributionLists\Domain\Internal\SaveEntryFailure;
use Kcms\Features\DistributionLists\Domain\Internal\SaveFailure as ServiceSaveFailure;
use Kcms\Features\DistributionLists\Domain\Model\ListDraft;
use Kcms\Features\DistributionLists\Domain\Model\Reason;
use Kcms\Features\DistributionLists\Domain\Model\Rule;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\SubjectKind;
use Kcms\Features\DistributionLists\Domain\Model\SubjectRule;
use Psr\Log\LoggerInterface;

/**
 * The Verteiler: named lists of people whose members follow from a rule
 * per status and position (PRD 014). Seeing them needs
 * distributionLists.view, changing them distributionLists.manage, and
 * adding members by hand distributionLists.members.manage, as does seeing
 * the lists on the profiles of others. On the own profile everyone sees
 * their lists and chooses with distributionLists.own.manage. Members,
 * statuses, and positions are references to the features that own them.
 */
final class DistributionListsFacade
{
    private ?DistributionListsAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly MemberFacts $facts,
    ) {}

    /**
     * Every Verteiler with its number of members, also hidden ones.
     *
     * @return list<ListSummary>|ListsFailure by name
     */
    #[\NoDiscard]
    public function lists(): array|ListsFailure
    {
        $denied = $this->security->require(DistributionListsPermission::View);
        if (null !== $denied) {
            return new ListsDenied($denied->principalIsAnonymous);
        }
        $lists = $this->assembly()->lists()->overview();
        if ($lists instanceof OverviewFailure) {
            return match ($lists) {
                OverviewFailure::DatabaseFailed => ListsUnavailable::DatabaseFailed,
                OverviewFailure::MembersUnavailable => ListsUnavailable::MembersUnavailable,
            };
        }

        return array_map(self::summary(...), $lists);
    }

    /**
     * The Verteiler with its rules, the current members on it, and, for
     * whoever may add them, those who can be added by hand.
     */
    #[\NoDiscard]
    public function list(string $id): ListFailure|ListView
    {
        $denied = $this->security->require(DistributionListsPermission::View);
        if (null !== $denied) {
            return new ListDenied($denied->principalIsAnonymous);
        }
        $details = $this->assembly()->lists()->details($id);
        if ($details instanceof DetailsFailure) {
            return match ($details) {
                DetailsFailure::UnknownList => ListRefused::UnknownList,
                DetailsFailure::DatabaseFailed => ListRefused::DatabaseFailed,
                DetailsFailure::MembersUnavailable => ListRefused::MembersUnavailable,
            };
        }

        return $this->view($details);
    }

    /**
     * The current members on the Verteiler, for whoever writes to them.
     *
     * @return list<string>|MemberRefsFailure
     */
    #[\NoDiscard]
    public function memberRefs(string $id): array|MemberRefsFailure
    {
        $denied = $this->security->require(DistributionListsPermission::View);
        if (null !== $denied) {
            return new MemberRefsDenied($denied->principalIsAnonymous);
        }
        $refs = $this->assembly()->lists()->memberRefs($id);
        if ($refs instanceof ServiceMemberRefsFailure) {
            return match ($refs) {
                ServiceMemberRefsFailure::UnknownList => MemberRefsRefused::UnknownList,
                ServiceMemberRefsFailure::DatabaseFailed => MemberRefsRefused::DatabaseFailed,
                ServiceMemberRefsFailure::MembersUnavailable => MemberRefsRefused::MembersUnavailable,
            };
        }

        return $refs;
    }

    /**
     * Creates a Verteiler when the ID is null, otherwise replaces its
     * fields and rules. The members' choices and those added by hand stay.
     */
    #[\NoDiscard]
    public function save(?string $id, ListInput $input): ListView|SaveFailure
    {
        $denied = $this->security->require(DistributionListsPermission::Manage);
        if (null !== $denied) {
            return new SaveDenied($denied->principalIsAnonymous);
        }
        $saved = $this->assembly()->lists()->save($id, new ListDraft($input->name, $input->description, $input->hidden, [
            ...array_map(static fn (StatusRuleInput $rule): SubjectRule => new SubjectRule(RuleSubject::status($rule->statusId), self::rule($rule->rule)), $input->statusRules),
            ...array_map(static fn (PositionRuleInput $rule): SubjectRule => new SubjectRule(RuleSubject::position($rule->positionId), self::rule($rule->rule)), $input->positionRules),
        ]));
        if ($saved instanceof ServiceSaveFailure) {
            return match ($saved) {
                ServiceSaveFailure::NameEmpty => SaveRefused::NameEmpty,
                ServiceSaveFailure::NameTaken => SaveRefused::NameTaken,
                ServiceSaveFailure::UnknownList => SaveRefused::UnknownList,
                ServiceSaveFailure::RandomnessFailed => SaveRefused::RandomnessFailed,
                ServiceSaveFailure::DatabaseFailed => SaveRefused::DatabaseFailed,
                ServiceSaveFailure::MembersUnavailable => SaveRefused::MembersUnavailable,
            };
        }

        return $this->view($saved);
    }

    /**
     * Deletes the Verteiler with its rules, the choices of its members,
     * and who was added by hand.
     */
    #[\NoDiscard]
    public function delete(string $id): ?DeleteFailure
    {
        $denied = $this->security->require(DistributionListsPermission::Manage);
        if (null !== $denied) {
            return new DeleteDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->lists()->delete($id)) {
            null => null,
            ServiceDeleteFailure::UnknownList => DeleteRefused::UnknownList,
            ServiceDeleteFailure::DatabaseFailed => DeleteRefused::DatabaseFailed,
        };
    }

    /**
     * Adds the member to the Verteiler by hand, if the member's rule is
     * "Von Hand" at this moment. Adding someone twice changes nothing.
     */
    #[\NoDiscard]
    public function addEntry(string $listId, string $memberRef): AddEntryFailure|ListView
    {
        $denied = $this->security->require(DistributionListsPermission::MembersManage);
        if (null !== $denied) {
            return new AddEntryDenied($denied->principalIsAnonymous);
        }
        $details = $this->assembly()->lists()->saveEntry($listId, $memberRef, true);
        if ($details instanceof SaveEntryFailure) {
            return match ($details) {
                SaveEntryFailure::UnknownMember => AddEntryRefused::UnknownMember,
                SaveEntryFailure::FormerMember => AddEntryRefused::FormerMember,
                SaveEntryFailure::UnknownList => AddEntryRefused::UnknownList,
                SaveEntryFailure::EntryNotAllowed => AddEntryRefused::EntryNotAllowed,
                SaveEntryFailure::DatabaseFailed => AddEntryRefused::DatabaseFailed,
                SaveEntryFailure::MembersUnavailable => AddEntryRefused::MembersUnavailable,
            };
        }

        return $this->view($details);
    }

    /**
     * Removes the member who was added by hand, if the member's rule is
     * "Von Hand" at this moment. Whoever was not added stays off the list.
     */
    #[\NoDiscard]
    public function removeEntry(string $listId, string $memberRef): ListView|RemoveEntryFailure
    {
        $denied = $this->security->require(DistributionListsPermission::MembersManage);
        if (null !== $denied) {
            return new RemoveEntryDenied($denied->principalIsAnonymous);
        }
        $details = $this->assembly()->lists()->saveEntry($listId, $memberRef, false);
        if ($details instanceof SaveEntryFailure) {
            return match ($details) {
                SaveEntryFailure::UnknownMember => RemoveEntryRefused::UnknownMember,
                SaveEntryFailure::FormerMember => RemoveEntryRefused::FormerMember,
                SaveEntryFailure::UnknownList => RemoveEntryRefused::UnknownList,
                SaveEntryFailure::EntryNotAllowed => RemoveEntryRefused::EntryNotAllowed,
                SaveEntryFailure::DatabaseFailed => RemoveEntryRefused::DatabaseFailed,
                SaveEntryFailure::MembersUnavailable => RemoveEntryRefused::MembersUnavailable,
            };
        }

        return $this->view($details);
    }

    /**
     * Removes the rules for a deleted status from every Verteiler. Needs
     * distributionLists.manage.
     */
    #[\NoDiscard]
    public function forgetStatus(string $statusId): ?ForgetStatusFailure
    {
        $denied = $this->security->require(DistributionListsPermission::Manage);
        if (null !== $denied) {
            return new ForgetStatusDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->lists()->forgetStatus($statusId)) {
            null => null,
            ServiceForgetStatusFailure::DatabaseFailed => ForgetStatusUnavailable::DatabaseFailed,
        };
    }

    /**
     * The section "Verteiler" of the member's profile: the lists they can
     * be on, without hidden ones.
     */
    #[\NoDiscard]
    public function profile(string $memberRef): ListsProfileView|ProfileFailure
    {
        $principal = $this->security->principal();
        $denied = $this->security->require(OwnMember::required($principal, $memberRef, DistributionListsPermission::OwnView, DistributionListsPermission::MembersManage));
        if (null !== $denied) {
            return new ProfileDenied($denied->principalIsAnonymous);
        }
        $lists = $this->assembly()->lists()->profile($memberRef);
        if ($lists instanceof ServiceProfileFailure) {
            return match ($lists) {
                ServiceProfileFailure::UnknownMember => ProfileRefused::UnknownMember,
                ServiceProfileFailure::DatabaseFailed => ProfileRefused::DatabaseFailed,
                ServiceProfileFailure::MembersUnavailable => ProfileRefused::MembersUnavailable,
            };
        }
        $isOwn = $principal->belongsTo(new OwnMember($memberRef));

        return self::profileView($lists, $isOwn, $isOwn && $principal->holds(DistributionListsPermission::OwnManage));
    }

    /**
     * The caller's own member joins or leaves the Verteiler, if the
     * member's rule allows it at this moment. Nobody chooses for others.
     */
    #[\NoDiscard]
    public function saveChoice(string $memberRef, string $listId, bool $onList): ListsProfileView|SaveChoiceFailure
    {
        $denied = $this->security->require(DistributionListsPermission::OwnManage);
        if (null !== $denied) {
            return new SaveChoiceDenied($denied->principalIsAnonymous);
        }
        $principal = $this->security->principal();
        if (!$principal->belongsTo(new OwnMember($memberRef))) {
            return new SaveChoiceDenied($principal->isAnonymous());
        }
        $lists = $this->assembly()->lists()->saveChoice($memberRef, $listId, $onList);
        if ($lists instanceof ServiceSaveChoiceFailure) {
            return match ($lists) {
                ServiceSaveChoiceFailure::UnknownMember => SaveChoiceRefused::UnknownMember,
                ServiceSaveChoiceFailure::UnknownList => SaveChoiceRefused::UnknownList,
                ServiceSaveChoiceFailure::ChoiceNotAllowed => SaveChoiceRefused::ChoiceNotAllowed,
                ServiceSaveChoiceFailure::DatabaseFailed => SaveChoiceRefused::DatabaseFailed,
                ServiceSaveChoiceFailure::MembersUnavailable => SaveChoiceRefused::MembersUnavailable,
            };
        }

        return self::profileView($lists, true, true);
    }

    /**
     * Removes the choices of a deleted member and where they were added by
     * hand. Needs distributionLists.members.manage.
     */
    #[\NoDiscard]
    public function forgetMember(string $memberRef): ?ForgetMemberFailure
    {
        $denied = $this->security->require(DistributionListsPermission::MembersManage);
        if (null !== $denied) {
            return new ForgetMemberDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->lists()->forgetMember($memberRef)) {
            null => null,
            ServiceForgetMemberFailure::DatabaseFailed => ForgetMemberUnavailable::DatabaseFailed,
        };
    }

    /**
     * @param list<ListStanding> $lists
     */
    private static function profileView(array $lists, bool $isOwn, bool $canEdit): ListsProfileView
    {
        return new ListsProfileView($isOwn, $canEdit, array_map(static fn (ListStanding $entry): ProfileListView => new ProfileListView(
            $entry->list->id,
            $entry->list->name,
            $entry->list->description,
            $entry->standing->isOnList,
            $entry->standing->rule->allowsChoice() ? ListControl::Switch : ListControl::Fixed,
            match (true) {
                Rule::ByHand === $entry->standing->rule => ProfileReason::ByHand,
                Reason::OwnChoice === $entry->standing->reason => ProfileReason::OwnChoice,
                default => ProfileReason::Rule,
            },
        ), $lists));
    }

    private static function summary(CountedList $counted): ListSummary
    {
        $list = $counted->list;

        return new ListSummary($list->id, $list->name, $list->description, $list->hidden, $counted->memberCount);
    }

    private function view(ListDetails $details): ListView
    {
        $list = $details->list;
        $positionRules = [];
        $choices = [];
        foreach ($details->positions as $position) {
            $rule = $list->ruleFor(RuleSubject::position($position->id));
            if (Rule::Never !== $rule) {
                $positionRules[] = new PositionRuleView($position->id, $position->name, self::listRule($rule));
            }
            if (Rule::Never !== $rule || !$position->isArchived) {
                $choices[] = new PositionChoice($position->id, $position->name);
            }
        }
        $statusNames = array_column(array_map(static fn (ListStatus $status): array => [$status->id, $status->name], $details->statuses), 1, 0);
        $positionNames = array_column(array_map(static fn (ListPosition $position): array => [$position->id, $position->name], $details->positions), 1, 0);

        return new ListView(
            self::summary(new CountedList($list, count($details->members))),
            array_map(static fn (ListStatus $status): StatusRuleView => new StatusRuleView($status->id, $status->name, self::listRule($list->ruleFor(RuleSubject::status($status->id)))), $details->statuses),
            $positionRules,
            $choices,
            array_map(static fn (ListedMember $listed): ListMemberView => self::memberView($listed, $statusNames, $positionNames), $details->members),
            $this->security->principal()->holds(DistributionListsPermission::MembersManage)
                ? array_map(static fn (ListMember $member): ListCandidateView => new ListCandidateView($member->memberRef, $member->name, self::statusName($member, $statusNames)), $details->candidates)
                : [],
        );
    }

    /**
     * @param array<string, string> $statusNames   by ID
     * @param array<string, string> $positionNames by ID
     */
    private static function memberView(ListedMember $listed, array $statusNames, array $positionNames): ListMemberView
    {
        $member = $listed->member;
        $subject = $listed->standing->subject;
        $subjectName = match ($subject?->kind) {
            SubjectKind::Status => $statusNames[$subject->ref] ?? null,
            SubjectKind::Position => $positionNames[$subject->ref] ?? null,
            null => null,
        };
        [$reason, $decidedBy] = match ($listed->standing->reason) {
            Reason::StatusRule => [MemberReason::Status, $subjectName],
            Reason::PositionRule => [MemberReason::Position, $subjectName],
            Reason::OwnChoice => [MemberReason::OwnChoice, null],
            Reason::ByHand => [MemberReason::ByHand, null],
            Reason::NoRule => throw new Unrecoverable('nobody is on a Verteiler without a rule'),
        };

        return new ListMemberView($member->memberRef, $member->name, self::statusName($member, $statusNames), $reason, $decidedBy);
    }

    /**
     * @param array<string, string> $statusNames by ID
     */
    private static function statusName(ListMember $member, array $statusNames): ?string
    {
        return null === $member->statusId ? null : $statusNames[$member->statusId] ?? null;
    }

    private static function rule(ListRule $rule): Rule
    {
        return match ($rule) {
            ListRule::Always => Rule::Always,
            ListRule::OptOut => Rule::OptOut,
            ListRule::OptIn => Rule::OptIn,
            ListRule::ByHand => Rule::ByHand,
            ListRule::Never => Rule::Never,
        };
    }

    private static function listRule(Rule $rule): ListRule
    {
        return match ($rule) {
            Rule::Always => ListRule::Always,
            Rule::OptOut => ListRule::OptOut,
            Rule::OptIn => ListRule::OptIn,
            Rule::ByHand => ListRule::ByHand,
            Rule::Never => ListRule::Never,
        };
    }

    private function assembly(): DistributionListsAssembly
    {
        return $this->assembly ??= new DistributionListsAssembly($this->persistence, $this->logger, $this->facts);
    }
}
