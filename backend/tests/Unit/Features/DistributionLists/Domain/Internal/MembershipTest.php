<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Internal\Membership;
use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\Person;
use Kcms\Features\DistributionLists\Domain\Model\Reason;
use Kcms\Features\DistributionLists\Domain\Model\Rule;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\Snapshot;
use Kcms\Features\DistributionLists\Domain\Model\Standing;
use Kcms\Features\DistributionLists\Domain\Model\SubjectRule;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Who is on a Verteiler (PRD 014): each rule with and without the
 * member's choice and an entry by hand, and which rule counts for a
 * member with several.
 *
 * @internal
 *
 * @coversNothing
 */
final class MembershipTest extends TestCase
{
    #[DataProvider('rules')]
    public function testTheRuleDecidesWhichChangeCounts(Rule $rule, ?bool $choice, bool $isEntered, bool $isOnList, Reason $reason): void
    {
        $list = self::list([new SubjectRule(RuleSubject::status('bursch'), $rule)]);
        $membership = new Membership($list, null === $choice ? [] : ['m-1' => $choice], $isEntered ? ['m-1' => true] : []);

        $standing = $membership->standing(new Person('m-1', 'bursch', []));

        self::assertSame([$rule, $isOnList, $reason], [$standing->rule, $standing->isOnList, $standing->reason]);
    }

    /**
     * @return iterable<string, array{Rule, ?bool, bool, bool, Reason}>
     */
    public static function rules(): iterable
    {
        yield 'Immer' => [Rule::Always, null, false, true, Reason::StatusRule];

        yield 'Immer, left' => [Rule::Always, false, false, true, Reason::StatusRule];

        yield 'Immer, joined' => [Rule::Always, true, false, true, Reason::StatusRule];

        yield 'Immer, added by hand' => [Rule::Always, null, true, true, Reason::StatusRule];

        yield 'Abmeldbar' => [Rule::OptOut, null, false, true, Reason::StatusRule];

        yield 'Abmeldbar, left' => [Rule::OptOut, false, false, false, Reason::OwnChoice];

        yield 'Abmeldbar, joined' => [Rule::OptOut, true, false, true, Reason::OwnChoice];

        yield 'Abmeldbar, left and added by hand' => [Rule::OptOut, false, true, false, Reason::OwnChoice];

        yield 'Anmeldbar' => [Rule::OptIn, null, false, false, Reason::StatusRule];

        yield 'Anmeldbar, left' => [Rule::OptIn, false, false, false, Reason::OwnChoice];

        yield 'Anmeldbar, joined' => [Rule::OptIn, true, false, true, Reason::OwnChoice];

        yield 'Anmeldbar, added by hand' => [Rule::OptIn, null, true, false, Reason::StatusRule];

        yield 'Von Hand' => [Rule::ByHand, null, false, false, Reason::StatusRule];

        yield 'Von Hand, joined' => [Rule::ByHand, true, false, false, Reason::StatusRule];

        yield 'Von Hand, added by hand' => [Rule::ByHand, null, true, true, Reason::ByHand];

        yield 'Von Hand, left and added by hand' => [Rule::ByHand, false, true, true, Reason::ByHand];

        yield 'Nie' => [Rule::Never, null, false, false, Reason::NoRule];

        yield 'Nie, joined' => [Rule::Never, true, false, false, Reason::NoRule];

        yield 'Nie, added by hand' => [Rule::Never, null, true, false, Reason::NoRule];
    }

    /**
     * @param ?Rule      $status    the rule of the member's status
     * @param list<Rule> $positions the rules of the positions p-0, p-1, … the member holds
     */
    #[DataProvider('severalRules')]
    public function testTheFirmestRuleCounts(?Rule $status, array $positions, Rule $rule, ?RuleSubject $subject, Reason $reason): void
    {
        $rules = null === $status ? [] : [new SubjectRule(RuleSubject::status('bursch'), $status)];
        $positionIds = [];
        foreach ($positions as $index => $positionRule) {
            $positionIds[] = 'p-'.$index;
            $rules[] = new SubjectRule(RuleSubject::position('p-'.$index), $positionRule);
        }

        $standing = new Membership(self::list($rules), [], [])->standing(new Person('m-1', 'bursch', $positionIds));

        self::assertEquals(new Standing($rule, $subject, $standing->isOnList, $reason), $standing);
    }

    /**
     * @return iterable<string, array{?Rule, list<Rule>, Rule, ?RuleSubject, Reason}>
     */
    public static function severalRules(): iterable
    {
        $status = RuleSubject::status('bursch');
        $first = RuleSubject::position('p-0');

        yield 'Immer before Abmeldbar' => [Rule::OptOut, [Rule::Always], Rule::Always, $first, Reason::PositionRule];

        yield 'Abmeldbar before Anmeldbar' => [Rule::OptIn, [Rule::OptOut], Rule::OptOut, $first, Reason::PositionRule];

        yield 'Anmeldbar before Von Hand' => [Rule::ByHand, [Rule::OptIn], Rule::OptIn, $first, Reason::PositionRule];

        yield 'Von Hand before Nie' => [Rule::Never, [Rule::ByHand], Rule::ByHand, $first, Reason::PositionRule];

        yield 'the status with the firmer rule' => [Rule::Always, [Rule::ByHand], Rule::Always, $status, Reason::StatusRule];

        yield 'the status with the same rule' => [Rule::OptIn, [Rule::OptIn], Rule::OptIn, $status, Reason::StatusRule];

        yield 'the firmest of several positions' => [null, [Rule::ByHand, Rule::Always, Rule::OptIn], Rule::Always, RuleSubject::position('p-1'), Reason::PositionRule];

        yield 'no rule' => [null, [], Rule::Never, null, Reason::NoRule];
    }

    public function testRulesForOtherStatusesAndPositionsHaveNoEffect(): void
    {
        $list = self::list([
            new SubjectRule(RuleSubject::status('gone'), Rule::Always),
            new SubjectRule(RuleSubject::position('gone'), Rule::Always),
            // The ID of the member's status, but as a position.
            new SubjectRule(RuleSubject::position('bursch'), Rule::Always),
        ]);
        $membership = new Membership($list, [], []);

        foreach ([new Person('m-1', 'bursch', ['p-0']), new Person('m-2', null, [])] as $person) {
            self::assertEquals(new Standing(Rule::Never, null, false, Reason::NoRule), $membership->standing($person));
        }
    }

    public function testAMemberWithoutAStatusIsOnTheListThroughAPosition(): void
    {
        $membership = new Membership(self::list([new SubjectRule(RuleSubject::position('fm'), Rule::Always)]), [], []);

        self::assertTrue($membership->standing(new Person('m-1', null, ['fm']))->isOnList);
    }

    public function testOnlyChoicesAndEntriesOfTheListAndTheMemberCount(): void
    {
        $list = self::list([new SubjectRule(RuleSubject::status('ah'), Rule::OptIn), new SubjectRule(RuleSubject::status('bursch'), Rule::ByHand)]);
        $snapshot = new Snapshot([$list], ['l-1' => ['m-1' => true], 'l-2' => ['m-2' => true]], ['l-1' => ['m-3' => true], 'l-2' => ['m-4' => true]]);

        $count = Membership::of($list, $snapshot)->count([
            new Person('m-1', 'ah', []),
            new Person('m-2', 'ah', []),
            new Person('m-3', 'bursch', []),
            new Person('m-4', 'bursch', []),
        ]);

        self::assertSame(2, $count);
    }

    /**
     * @param list<SubjectRule> $rules
     */
    private static function list(array $rules): DistributionList
    {
        return new DistributionList('l-1', 'Aktivenpost', null, false, $rules);
    }
}
