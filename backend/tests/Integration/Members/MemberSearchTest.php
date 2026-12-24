<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Members;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MemberHit;
use Kcms\Features\Members\Domain\PublicApi\MemberPage;
use Kcms\Features\Members\Domain\PublicApi\MemberQuery;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MemberSortField;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Domain\PublicApi\MemberStatusFilter;
use Kcms\Features\Members\Domain\PublicApi\SearchMembersDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusView;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * Member search against the database (PRD 011, ADR 044), with the member
 * examples of the research note Omni Search Queries. Most queries filter
 * by the two statuses the test creates, so members of the development
 * data do not change counts or guesses. The test removes the rows it
 * creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class MemberSearchTest extends DatabaseTestCase
{
    /** @var array<string, string> member IDs by first name */
    private array $ids = [];

    private string $fux = '';

    private string $alterHerr = '';

    private MembersFacade $viewer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->viewer = $this->members(array_map(static fn (MembersPermission $permission): string => $permission->value, MembersPermission::cases()));
        // A suffix of letters keeps the names unique among other tests'
        // statuses and still a single word.
        $suffix = implode('', array_map(static fn (): string => chr(random_int(97, 122)), range(1, 6)));
        $fux = $this->viewer->saveStatus(null, 'Suchfux'.$suffix);
        $alterHerr = $this->viewer->saveStatus(null, 'Such Alter Herr'.$suffix);
        self::assertInstanceOf(StatusView::class, $fux);
        self::assertInstanceOf(StatusView::class, $alterHerr);
        $this->fux = $fux->id;
        $this->alterHerr = $alterHerr->id;

        $this->member('Domenik', 'Weber', $this->fux);
        $this->member('Anna', 'Weber', $this->fux);
        $this->member('Otto', 'Weber', $this->fux);
        $this->member('Fritz', 'Meyer', $this->alterHerr);
        $this->member('Karl', 'Müller-Lüdenscheidt', $this->alterHerr);
        $this->member('Jürgen', 'Strauß', $this->alterHerr);
        // The first status change lies ahead, so Lena has no status today.
        $this->member('Lena', 'Ohnestatus', $this->fux, '2190-01-01');
        $connection = $this->persistence->connection();
        $connection->executeStatement('UPDATE members_member SET nickname = ? WHERE id = ?', ['Cerevis', $this->ids['Domenik']]);
        self::assertInstanceOf(MemberDetails::class, $this->viewer->saveDates($this->ids['Otto'], '2026-01-01', null));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach ($this->ids as $id) {
            $connection->executeStatement('DELETE FROM members_member_status WHERE member_id = ?', [$id]);
            $connection->executeStatement('DELETE FROM members_member WHERE id = ?', [$id]);
        }
        foreach ([$this->fux, $this->alterHerr] as $id) {
            $connection->executeStatement('DELETE FROM members_status WHERE id = ?', [$id]);
        }
        parent::tearDown();
    }

    public function testWordsMatchTheStartOfFirstAndLastName(): void
    {
        $page = $this->search(new MemberQuery(['dom', 'WEB'], statuses: $this->ours()));

        self::assertSame(['Domenik'], $this->names($page));
        self::assertSame(MatchKind::AllWordStarts, $page->members[0]->score->kind);
        self::assertSame([[0, 3], [8, 11]], $page->members[0]->highlights);
        self::assertSame(1, $page->total);
    }

    public function testTheBiernameFindsTheMember(): void
    {
        $page = $this->search(new MemberQuery(['Cerevis'], statuses: $this->ours()));

        self::assertSame('Domenik', $this->names($page)[0] ?? null);
        self::assertSame('Cerevis', $page->members[0]->nickname);
        self::assertSame([], $page->members[0]->highlights, 'The nickname is not part of the shown name.');
    }

    public function testAHyphenIsAWordBoundary(): void
    {
        self::assertSame(['Karl'], $this->names($this->search(new MemberQuery(['Lüdenscheidt'], statuses: $this->ours()))));
        self::assertSame(['Karl'], $this->names($this->search(new MemberQuery(['Müller-Lüdenscheidt'], statuses: $this->ours()))));
        $page = $this->search(new MemberQuery(['ludenscheidt'], statuses: $this->ours()));
        self::assertSame(['Karl'], $this->names($page), 'Without the umlaut too.');
        self::assertSame([[12, 24]], $page->members[0]->highlights);
    }

    public function testUmlautsAndSharpSMatchTheirPlainSpelling(): void
    {
        self::assertSame(['Jürgen'], $this->names($this->search(new MemberQuery(['Strauss'], statuses: $this->ours()))));
        self::assertSame(['Jürgen'], $this->names($this->search(new MemberQuery(['jurgen', 'strauß'], statuses: $this->ours()))));
    }

    public function testTyposAreGuessed(): void
    {
        $page = $this->search(new MemberQuery(['Domnik', 'Webr'], statuses: $this->ours()));

        self::assertSame(['Domenik'], $this->names($page));
        self::assertSame(MatchKind::Guess, $page->members[0]->score->kind);
        self::assertSame([[0, 7], [8, 13]], $page->members[0]->highlights);
        self::assertSame(1, $page->total);
    }

    public function testNamesThatSoundAlikeAreGuessed(): void
    {
        $page = $this->search(new MemberQuery(['Maier'], statuses: $this->ours()));

        self::assertSame(['Fritz'], $this->names($page), 'Maier finds Meyer by Kölner Phonetik.');
        self::assertSame(MatchKind::Guess, $page->members[0]->score->kind);
    }

    public function testPhrasesMatchAsAWholeAndAreNeverGuessed(): void
    {
        self::assertSame(['Domenik'], $this->names($this->search(new MemberQuery(phrases: ['Domenik Weber'], statuses: $this->ours()))));
        self::assertSame([], $this->names($this->search(new MemberQuery(phrases: ['Weber Domenik'], statuses: $this->ours()))));
        self::assertSame([], $this->names($this->search(new MemberQuery(phrases: ['Domnik Weber'], statuses: $this->ours()))));
    }

    public function testStatusesAreFoundByName(): void
    {
        $alterHerr = $this->statusName($this->alterHerr);

        self::assertSame(['Fritz', 'Karl', 'Jürgen'], $this->names($this->search(new MemberQuery(statuses: new MemberStatusFilter([mb_strtolower($alterHerr)])))));
        self::assertSame(['Anna', 'Domenik', 'Otto'], $this->names($this->search(new MemberQuery(statuses: new MemberStatusFilter([$this->statusName($this->fux)])))));
        $unknown = $this->search(new MemberQuery(statuses: new MemberStatusFilter(['Kaiser'.$alterHerr])));
        self::assertSame([[], 0], [$unknown->members, $unknown->total], 'An unknown status finds no one.');
    }

    public function testKeinerFindsMembersWithoutStatus(): void
    {
        $page = $this->search(new MemberQuery(statuses: new MemberStatusFilter(['keiner']), limit: 200));

        self::assertContains('Lena', $this->names($page));
        self::assertNotContains('Anna', $this->names($page));
        self::assertSame($this->names($page), $this->names($this->search(new MemberQuery(statuses: new MemberStatusFilter(none: true), limit: 200))));
    }

    public function testANegatedStatusFindsEveryoneElse(): void
    {
        $page = $this->search(new MemberQuery(statuses: new MemberStatusFilter([$this->statusName($this->fux)], negated: true), limit: 200));

        self::assertSame(['Fritz', 'Karl', 'Lena', 'Jürgen'], array_values(array_intersect($this->names($page), array_keys($this->ids))), 'Lena has no status, so she is no Fux either.');
    }

    public function testExcludedWordsRemoveMembers(): void
    {
        self::assertSame(['Domenik', 'Otto'], $this->names($this->search(new MemberQuery(['Weber'], excluded: ['Anna'], statuses: $this->ours()))));
        self::assertSame(['Anna', 'Otto'], $this->names($this->search(new MemberQuery(['Weber'], excluded: ['cerev'], statuses: $this->ours()))), 'The nickname counts too.');
    }

    public function testFormerMembersNeedMembersView(): void
    {
        $user = $this->members([]);

        self::assertSame(['Anna', 'Domenik', 'Otto'], $this->names($this->search(new MemberQuery(['Weber'], statuses: $this->ours()))));
        $page = $user->search(new MemberQuery(['Weber'], statuses: $this->ours()));
        self::assertInstanceOf(MemberPage::class, $page);
        self::assertSame(['Anna', 'Domenik'], $this->names($page), 'Otto left, which only members.view shows.');
        self::assertSame('2026-01-01', $this->search(new MemberQuery(['Otto'], statuses: $this->ours()))->members[0]->leftAt ?? null);
    }

    public function testVisitorsAreDenied(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::anonymous());
        $denied = new MembersFacade($this->persistence, self::clock(), $security, new NullLogger())->search(new MemberQuery(['Weber']));

        self::assertInstanceOf(SearchMembersDenied::class, $denied);
        self::assertTrue($denied->principalIsAnonymous);
    }

    public function testMembersSortByNameOrStatus(): void
    {
        $byName = ['Fritz', 'Karl', 'Jürgen', 'Anna', 'Domenik', 'Otto'];

        self::assertSame($byName, $this->names($this->search(new MemberQuery(statuses: $this->ours()))));
        self::assertSame(array_reverse($byName), $this->names($this->search(new MemberQuery(statuses: $this->ours(), descending: true))));
        self::assertSame(['Anna', 'Domenik', 'Otto', 'Fritz', 'Karl', 'Jürgen'], $this->names($this->search(new MemberQuery(statuses: $this->ours(), sort: MemberSortField::Status))), 'The Fux status was created first.');
        self::assertSame(['Fritz', 'Karl', 'Jürgen', 'Anna', 'Domenik', 'Otto'], $this->names($this->search(new MemberQuery(statuses: $this->ours(), sort: MemberSortField::Status, descending: true))));
    }

    public function testRelevancePutsTheBestMatchFirst(): void
    {
        $page = $this->search(new MemberQuery(['Weber', 'Domenik'], statuses: $this->ours(), sort: MemberSortField::Relevance));

        self::assertSame(['Domenik'], $this->names($page));
        self::assertSame(MatchKind::AllWordStarts, $page->members[0]->score->kind);
        self::assertSame(MatchKind::Exact, $this->search(new MemberQuery(['Domenik', 'Weber'], statuses: $this->ours(), sort: MemberSortField::Relevance))->members[0]->score->kind);
        self::assertSame(['Anna', 'Domenik', 'Otto'], $this->names($this->search(new MemberQuery(['web'], statuses: $this->ours(), sort: MemberSortField::Relevance))), 'Equal matches by name.');
    }

    public function testPagesCarryTheTotal(): void
    {
        $page = $this->search(new MemberQuery(statuses: $this->ours(), offset: 2, limit: 2));

        self::assertSame(['Jürgen', 'Anna'], $this->names($page));
        self::assertSame(6, $page->total);
        $relevance = $this->search(new MemberQuery(['Weber'], statuses: $this->ours(), sort: MemberSortField::Relevance, offset: 1, limit: 1));
        self::assertSame([['Domenik'], 3], [$this->names($relevance), $relevance->total]);
    }

    private function search(MemberQuery $query): MemberPage
    {
        $page = $this->viewer->search($query);
        self::assertInstanceOf(MemberPage::class, $page);

        return $page;
    }

    /**
     * Both statuses of the test, by name, so other members drop out.
     */
    private function ours(): MemberStatusFilter
    {
        return new MemberStatusFilter([$this->statusName($this->fux), $this->statusName($this->alterHerr)]);
    }

    private function statusName(string $id): string
    {
        $statuses = $this->viewer->statuses();
        self::assertIsList($statuses);
        foreach ($statuses as $status) {
            if ($status->id === $id) {
                return $status->displayName;
            }
        }
        self::fail('The status of the test is missing.');
    }

    /**
     * The first names of the test's members found, in order; others are
     * left out.
     *
     * @return list<string>
     */
    private function names(MemberPage $page): array
    {
        $byId = array_flip($this->ids);

        return array_values(array_filter(array_map(static fn (MemberHit $hit): ?string => $byId[$hit->id] ?? null, $page->members), is_string(...)));
    }

    private function member(string $firstName, string $lastName, string $statusId, string $since = '2025-10-01'): void
    {
        $member = $this->viewer->saveMember(null, $firstName, $lastName, $statusId, $since);
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->ids[$firstName] = $member->id;
    }

    /**
     * @param list<string> $permissions
     */
    private function members(array $permissions): MembersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-search'), $permissions));

        return new MembersFacade($this->persistence, self::clock(), $security, new NullLogger());
    }

    private static function clock(): Clock
    {
        return new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2026-12-22 12:00:00');
            }
        };
    }
}
