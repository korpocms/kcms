<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Internal\Assembly\DistributionListsAssembly;
use Kcms\Features\DistributionLists\Domain\Internal\CountedList;
use Kcms\Features\DistributionLists\Domain\Internal\DeleteFailure as ServiceDeleteFailure;
use Kcms\Features\DistributionLists\Domain\Internal\DetailsFailure;
use Kcms\Features\DistributionLists\Domain\Internal\ForgetStatusFailure as ServiceForgetStatusFailure;
use Kcms\Features\DistributionLists\Domain\Internal\ListDetails;
use Kcms\Features\DistributionLists\Domain\Internal\MemberRefsFailure as ServiceMemberRefsFailure;
use Kcms\Features\DistributionLists\Domain\Internal\OverviewFailure;
use Kcms\Features\DistributionLists\Domain\Internal\SaveFailure as ServiceSaveFailure;
use Kcms\Features\DistributionLists\Domain\Model\ListDraft;
use Kcms\Features\DistributionLists\Domain\Model\Rule;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\SubjectRule;
use Psr\Log\LoggerInterface;

/**
 * The Verteiler: named lists of people whose members follow from a rule
 * per status (PRD 014). Seeing them needs distributionLists.view, changing
 * them distributionLists.manage. Members and statuses are references to
 * the feature that owns them.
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
     * The Verteiler with its rule for every status.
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

        return self::view($details);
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
        $saved = $this->assembly()->lists()->save($id, new ListDraft($input->name, $input->description, $input->hidden, array_map(
            static fn (StatusRuleInput $rule): SubjectRule => new SubjectRule(RuleSubject::status($rule->statusId), self::rule($rule->rule)),
            $input->statusRules,
        )));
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

        return self::view($saved);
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

    private static function summary(CountedList $counted): ListSummary
    {
        $list = $counted->list;

        return new ListSummary($list->id, $list->name, $list->description, $list->hidden, $counted->memberCount);
    }

    private static function view(ListDetails $details): ListView
    {
        $list = $details->counted->list;

        return new ListView(
            self::summary($details->counted),
            array_map(static fn (ListStatus $status): StatusRuleView => new StatusRuleView($status->id, $status->name, self::listRule($list->ruleFor(RuleSubject::status($status->id)))), $details->statuses),
        );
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
