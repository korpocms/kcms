<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MembersFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\StatusesFailure;
use Kcms\Features\DistributionLists\Domain\Internal\CountedList;
use Kcms\Features\DistributionLists\Domain\Internal\DetailsFailure;
use Kcms\Features\DistributionLists\Domain\Internal\DistributionLists;
use Kcms\Features\DistributionLists\Domain\Internal\ListDetails;
use Kcms\Features\DistributionLists\Domain\Internal\MemberRefsFailure;
use Kcms\Features\DistributionLists\Domain\Internal\OverviewFailure;
use Kcms\Features\DistributionLists\Domain\Internal\SaveFailure;
use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\ListDraft;
use Kcms\Features\DistributionLists\Domain\Model\Rule;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\Snapshot;
use Kcms\Features\DistributionLists\Domain\Model\SubjectRule;
use Kcms\Features\DistributionLists\Domain\Ports\SaveListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SnapshotFailure;
use Kcms\Tests\Unit\Features\DistributionLists\Fakes\FakeListStore;
use Kcms\Tests\Unit\Features\DistributionLists\Fakes\FakeMemberFacts;
use PHPUnit\Framework\TestCase;

/**
 * Reading and saving Verteiler with a fake store: the numbers of members,
 * which rules are stored, and every refusal.
 *
 * @internal
 *
 * @coversNothing
 */
final class DistributionListsTest extends TestCase
{
    public function testTheOverviewCountsTheMembersOfEachList(): void
    {
        $lists = new DistributionLists(new FakeListStore(self::snapshot()), self::facts());

        $overview = $lists->overview();

        self::assertIsArray($overview);
        self::assertSame([['Aktivenpost', 3], ['Hannover', 1]], array_map(static fn (CountedList $counted): array => [$counted->list->name, $counted->memberCount], $overview));
    }

    public function testTheMembersOfAListAreThoseItCounts(): void
    {
        $lists = new DistributionLists(new FakeListStore(self::snapshot()), self::facts());

        $overview = $lists->overview();

        self::assertIsArray($overview);
        foreach ($overview as $counted) {
            $refs = $lists->memberRefs($counted->list->id);
            self::assertIsArray($refs);
            self::assertCount($counted->memberCount, $refs);
            self::assertSame($refs, array_values(array_unique($refs)));
        }
        self::assertSame(MemberRefsFailure::UnknownList, $lists->memberRefs('l-9'));
    }

    public function testANewListIsStoredWithTheRulesWorthKeeping(): void
    {
        $store = new FakeListStore(self::snapshot());

        $saved = new DistributionLists($store, self::facts())->save(null, new ListDraft('  Füchse ', '  ', true, [
            new SubjectRule(RuleSubject::status('fux'), Rule::ByHand),
            new SubjectRule(RuleSubject::status('bursch'), Rule::Never),
            new SubjectRule(RuleSubject::status('gone'), Rule::Always),
            new SubjectRule(RuleSubject::status('fux'), Rule::Always),
        ]));

        self::assertInstanceOf(ListDetails::class, $saved);
        self::assertTrue($store->savedAsNew);
        self::assertEquals(new DistributionList($saved->counted->list->id, 'Füchse', null, true, [new SubjectRule(RuleSubject::status('fux'), Rule::Always)]), $store->saved);
        self::assertSame(36, strlen($saved->counted->list->id));
        self::assertSame(1, $saved->counted->memberCount);
    }

    public function testAChangedListKeepsItsIdAndCountsTheKeptChoices(): void
    {
        $store = new FakeListStore(self::snapshot());

        $saved = new DistributionLists($store, self::facts())->save('l-2', new ListDraft('Region Hannover', 'Alle im Norden.', false, [new SubjectRule(RuleSubject::status('bursch'), Rule::OptIn)]));

        self::assertInstanceOf(ListDetails::class, $saved);
        self::assertFalse($store->savedAsNew);
        self::assertSame(['l-2', 'Region Hannover', 'Alle im Norden.', 1], [$saved->counted->list->id, $saved->counted->list->name, $saved->counted->list->description, $saved->counted->memberCount]);
    }

    public function testRefusedListsAreNotStored(): void
    {
        $store = new FakeListStore(self::snapshot());
        $lists = new DistributionLists($store, self::facts());

        self::assertSame(SaveFailure::NameEmpty, $lists->save(null, new ListDraft(' ', null, false, [])));
        self::assertSame(SaveFailure::UnknownList, $lists->save('l-9', new ListDraft('Füchse', null, false, [])));
        self::assertNull($store->saved);
        self::assertSame(DetailsFailure::UnknownList, $lists->details('l-9'));
    }

    public function testFailuresOfTheStoreAndTheMembersAreMapped(): void
    {
        $draft = new ListDraft('Füchse', null, false, []);
        $broken = new DistributionLists(new FakeListStore(SnapshotFailure::DatabaseFailed), self::facts());
        self::assertSame(OverviewFailure::DatabaseFailed, $broken->overview());
        self::assertSame(DetailsFailure::DatabaseFailed, $broken->details('l-1'));
        self::assertSame(MemberRefsFailure::DatabaseFailed, $broken->memberRefs('l-1'));
        self::assertSame(SaveFailure::DatabaseFailed, $broken->save(null, $draft));

        foreach ([SaveListFailure::NameTaken, SaveListFailure::DatabaseFailed] as $failure) {
            $saved = new DistributionLists(new FakeListStore(self::snapshot(), $failure), self::facts())->save(null, $draft);
            self::assertInstanceOf(SaveFailure::class, $saved);
            self::assertSame($failure->name, $saved->name);
        }

        $store = new FakeListStore(self::snapshot());
        $withoutMembers = new DistributionLists($store, new FakeMemberFacts(MembersFailure::Failed));
        self::assertSame(OverviewFailure::MembersUnavailable, $withoutMembers->overview());
        self::assertSame(MemberRefsFailure::MembersUnavailable, $withoutMembers->memberRefs('l-1'));
        self::assertSame(SaveFailure::MembersUnavailable, $withoutMembers->save(null, $draft));
        $withoutStatuses = new DistributionLists($store, new FakeMemberFacts([], StatusesFailure::Failed));
        self::assertSame(DetailsFailure::MembersUnavailable, $withoutStatuses->details('l-1'));
        self::assertSame(SaveFailure::MembersUnavailable, $withoutStatuses->save(null, $draft));
        self::assertNull($store->saved, 'Nothing is stored when the answer could not be given.');
    }

    /**
     * "Aktivenpost" for Füchse and Burschen, and "Hannover", which m-2
     * joined.
     */
    private static function snapshot(): Snapshot
    {
        return new Snapshot(
            [
                new DistributionList('l-1', 'Aktivenpost', null, false, [new SubjectRule(RuleSubject::status('fux'), Rule::Always), new SubjectRule(RuleSubject::status('bursch'), Rule::Always)]),
                new DistributionList('l-2', 'Hannover', null, false, [new SubjectRule(RuleSubject::status('bursch'), Rule::OptIn)]),
            ],
            ['l-2' => ['m-2' => true]],
            [],
        );
    }

    private static function facts(): FakeMemberFacts
    {
        return new FakeMemberFacts(
            [new ListMember('m-1', 'fux'), new ListMember('m-2', 'bursch'), new ListMember('m-3', 'bursch'), new ListMember('m-4', null)],
            [new ListStatus('fux', 'Fux'), new ListStatus('bursch', 'Bursch')],
        );
    }
}
