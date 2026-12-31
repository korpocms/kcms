<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\DistributionLists;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Performance\PublicApi\QueryTimer;
use Kcms\Features\DistributionLists\DataAccess\SqlListStore;
use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\Rule;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\Snapshot;
use Kcms\Features\DistributionLists\Domain\Model\SubjectRule;
use Kcms\Features\DistributionLists\Domain\Ports\DeleteListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SaveChoiceFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SaveEntryFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SaveListFailure;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Psr\Log\NullLogger;

/**
 * The distribution_list tables: saving and reading a Verteiler with its
 * rules, choices, and entries, the unique name, and what goes with a
 * deleted one. The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class SqlListStoreTest extends DatabaseTestCase
{
    /** The IDs of the test's lists all start with this. */
    private const string ID_PREFIX = 'd1500000-0000-4000-8000-';

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->removeTestLists();
    }

    protected function tearDown(): void
    {
        $this->removeTestLists();
        parent::tearDown();
    }

    public function testAListIsReadWithItsRulesChoicesAndEntries(): void
    {
        $list = self::list(1, 'Teststore Füchse', [
            new SubjectRule(RuleSubject::position('p-fm'), Rule::Always),
            new SubjectRule(RuleSubject::status('s-bursch'), Rule::OptIn),
            new SubjectRule(RuleSubject::status('s-fux'), Rule::ByHand),
        ]);
        $store = $this->store();

        self::assertNull($store->save($list, true));
        $this->choose($list->id, 'm-1', true);
        $this->choose($list->id, 'm-2', false);
        $this->enter($list->id, 'm-3');

        $snapshot = $this->snapshot($store);
        self::assertEquals($list, $snapshot->find($list->id));
        self::assertEqualsCanonicalizing(['m-1' => true, 'm-2' => false], $snapshot->choices[$list->id] ?? null);
        self::assertSame(['m-3' => true], $snapshot->entries[$list->id] ?? null);
    }

    public function testSavingReplacesTheFieldsAndRulesAndKeepsChoicesAndEntries(): void
    {
        $store = $this->store();
        self::assertNull($store->save(self::list(1, 'Teststore Alt', [new SubjectRule(RuleSubject::status('s-fux'), Rule::Always)]), true));
        $this->choose(self::id(1), 'm-1', true);
        $this->enter(self::id(1), 'm-2');
        $changed = new DistributionList(self::id(1), 'Teststore Neu', null, true, [new SubjectRule(RuleSubject::status('s-bursch'), Rule::OptOut)]);

        self::assertNull($store->save($changed, false));
        self::assertNull($store->save($changed, false), 'Saving the same again changes nothing and is no failure.');

        $snapshot = $this->snapshot($store);
        self::assertEquals($changed, $snapshot->find(self::id(1)));
        self::assertSame(['m-1' => true], $snapshot->choices[self::id(1)] ?? null);
        self::assertSame(['m-2' => true], $snapshot->entries[self::id(1)] ?? null);
    }

    public function testATakenNameIsRefusedIgnoringCaseAndChangesNothing(): void
    {
        $store = $this->store();
        $first = self::list(1, 'Teststore Aktivenpost', []);
        $second = self::list(2, 'Teststore Bierkasse', [new SubjectRule(RuleSubject::status('s-fux'), Rule::ByHand)]);
        self::assertNull($store->save($first, true));
        self::assertNull($store->save($second, true));

        self::assertSame(SaveListFailure::NameTaken, $store->save(self::list(3, 'TESTSTORE aktivenpost', []), true));
        self::assertSame(SaveListFailure::NameTaken, $store->save(self::list(2, 'teststore AKTIVENPOST', []), false));
        self::assertNull($store->save(self::list(1, 'TESTSTORE Aktivenpost', []), false), 'A list may change the case of its own name.');

        $snapshot = $this->snapshot($store);
        self::assertEquals($second, $snapshot->find(self::id(2)));
        self::assertNull($snapshot->find(self::id(3)));
        self::assertFalse($this->persistence->connection()->isTransactionActive());
    }

    public function testDeletingAListRemovesItsRulesChoicesAndEntries(): void
    {
        $store = $this->store();
        foreach ([1, 2] as $number) {
            self::assertNull($store->save(self::list($number, 'Teststore '.$number, [new SubjectRule(RuleSubject::status('s-fux'), Rule::OptIn)]), true));
            $this->choose(self::id($number), 'm-1', true);
            $this->enter(self::id($number), 'm-2');
        }

        self::assertNull($store->delete(self::id(1)));

        foreach (['distribution_list_rule', 'distribution_list_choice', 'distribution_list_entry'] as $table) {
            self::assertSame([self::id(2)], $this->persistence->connection()->fetchFirstColumn("SELECT list_id FROM {$table} WHERE list_id LIKE ?", [self::ID_PREFIX.'%']), $table);
        }
        self::assertSame(DeleteListFailure::UnknownList, $store->delete(self::id(1)));
    }

    public function testAForgottenStatusLosesItsRulesInEveryList(): void
    {
        $store = $this->store();
        $position = new SubjectRule(RuleSubject::position('s-fux'), Rule::Always);
        $other = new SubjectRule(RuleSubject::status('s-bursch'), Rule::Always);
        foreach ([1, 2] as $number) {
            self::assertNull($store->save(self::list($number, 'Teststore '.$number, [$position, $other, new SubjectRule(RuleSubject::status('s-fux'), Rule::OptIn)]), true));
        }

        self::assertNull($store->forgetSubject(RuleSubject::status('s-fux')));

        $snapshot = $this->snapshot($store);
        foreach ([1, 2] as $number) {
            self::assertEquals([$position, $other], $snapshot->find(self::id($number))?->rules, 'A position with the same ID keeps its rule.');
        }
    }

    public function testAChoiceReplacesTheEarlierOne(): void
    {
        $store = $this->store();
        self::assertNull($store->save(self::list(1, 'Teststore Hannover', []), true));

        foreach ([true, true, false, false] as $onList) {
            self::assertNull($store->saveChoice(self::id(1), 'm-1', $onList), 'Saving the same again is no failure.');
            self::assertSame(['m-1' => $onList], $this->snapshot($store)->choices[self::id(1)] ?? null);
        }
        self::assertSame(SaveChoiceFailure::UnknownList, $store->saveChoice(self::id(9), 'm-1', true));
    }

    public function testAnEntryIsAddedAndRemovedAnyNumberOfTimes(): void
    {
        $store = $this->store();
        self::assertNull($store->save(self::list(1, 'Teststore Bierkasse', []), true));
        $this->enter(self::id(1), 'm-2');

        foreach ([true, true, false, false] as $isEntered) {
            self::assertNull($store->saveEntry(self::id(1), 'm-1', $isEntered), 'Saving the same again is no failure.');
            self::assertEqualsCanonicalizing($isEntered ? ['m-1', 'm-2'] : ['m-2'], array_keys($this->snapshot($store)->entries[self::id(1)] ?? []));
        }
        self::assertSame(SaveEntryFailure::UnknownList, $store->saveEntry(self::id(9), 'm-1', true));
        self::assertNull($store->saveEntry(self::id(9), 'm-1', false));
    }

    public function testAForgottenMemberLeavesEveryListAndOthersStay(): void
    {
        $store = $this->store();
        foreach ([1, 2] as $number) {
            self::assertNull($store->save(self::list($number, 'Teststore '.$number, []), true));
            $this->choose(self::id($number), 'teststore-m-1', true);
            $this->enter(self::id($number), 'teststore-m-1');
        }
        $this->choose(self::id(1), 'teststore-m-2', false);
        $this->enter(self::id(2), 'teststore-m-2');

        self::assertNull($store->forgetMember('teststore-m-1'));
        self::assertNull($store->forgetMember('teststore-m-1'), 'Nothing left to remove is no failure.');

        $snapshot = $this->snapshot($store);
        self::assertSame([['teststore-m-2' => false], null], [$snapshot->choices[self::id(1)] ?? null, $snapshot->choices[self::id(2)] ?? null]);
        self::assertSame([null, ['teststore-m-2' => true]], [$snapshot->entries[self::id(1)] ?? null, $snapshot->entries[self::id(2)] ?? null]);
    }

    public function testTheNumberOfQueriesDoesNotGrowWithTheLists(): void
    {
        $counter = new class implements QueryTimer {
            public int $queries = 0;

            public function addQuery(int $nanoseconds): void
            {
                ++$this->queries;
            }
        };
        $persistence = new Persistence(
            ConfigurationFixtures::database((string) getenv('DB_HOST'), (int) (getenv('DB_PORT') ?: '3306'), (string) getenv('DB_NAME'), (string) getenv('DB_USER'), (string) getenv('DB_PASSWORD')),
            sys_get_temp_dir(),
            developmentMode: true,
            queryTimer: $counter,
        );
        $measured = new SqlListStore($persistence, new NullLogger());
        $this->snapshot($measured);
        $before = $counter->queries;
        foreach (range(1, 5) as $number) {
            self::assertNull($this->store()->save(self::list($number, 'Teststore '.$number, [new SubjectRule(RuleSubject::status('s-fux'), Rule::OptIn)]), true));
            $this->choose(self::id($number), 'm-1', true);
        }

        $counter->queries = 0;
        $this->snapshot($measured);
        $persistence->connection()->close();

        self::assertSame(4, $before);
        self::assertSame(4, $counter->queries);
    }

    private function store(): SqlListStore
    {
        return new SqlListStore($this->persistence, new NullLogger());
    }

    private function snapshot(SqlListStore $store): Snapshot
    {
        $snapshot = $store->snapshot();
        self::assertInstanceOf(Snapshot::class, $snapshot);

        return $snapshot;
    }

    /**
     * @param list<SubjectRule> $rules in the order they are read
     */
    private static function list(int $number, string $name, array $rules): DistributionList
    {
        return new DistributionList(self::id($number), $name, 'Eine Zeile.', false, $rules);
    }

    private static function id(int $number): string
    {
        return self::ID_PREFIX.str_pad((string) $number, 12, '0', STR_PAD_LEFT);
    }

    private function choose(string $listId, string $memberRef, bool $onList): void
    {
        $this->persistence->connection()->executeStatement('INSERT INTO distribution_list_choice (list_id, member_ref, on_list) VALUES (?, ?, ?)', [$listId, $memberRef, (int) $onList]);
    }

    private function enter(string $listId, string $memberRef): void
    {
        $this->persistence->connection()->executeStatement('INSERT INTO distribution_list_entry (list_id, member_ref) VALUES (?, ?)', [$listId, $memberRef]);
    }

    private function removeTestLists(): void
    {
        $this->persistence->connection()->executeStatement('DELETE FROM distribution_list WHERE id LIKE ?', [self::ID_PREFIX.'%']);
    }
}
