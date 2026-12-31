<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\DistributionLists;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;

/**
 * The Verteiler through the kernel against the database (PRD 014):
 * creating, changing, and deleting one, which current members are on it
 * and why, adding them by hand, who may do what, the section on a member's profile, and what a
 * deleted status or member leaves behind. Every response is checked against
 * the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class DistributionListsApiTest extends DatabaseTestCase
{
    private const string ADMIN = 'admin@verein.example';

    private const string MEMBER = 'fuchs@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    /** The last name of the test's members, by which tearDown() removes them. */
    private const string LAST_NAME = 'Verteilertest';

    /** The names of the test's lists all start with this. */
    private const string NAME_PREFIX = 'Verteilertest';

    /** The IDs of the test's statuses all start with this. */
    private const string STATUS_PREFIX = 'd1510000-0000-4000-8000-';

    private const string FUX = self::STATUS_PREFIX.'000000000001';

    private const string BURSCH = self::STATUS_PREFIX.'000000000002';

    private const string ALTER_HERR = self::STATUS_PREFIX.'000000000003';

    /** The IDs of the test's positions and its semester all start with this. */
    private const string SEMESTERS_PREFIX = 'd1540000-0000-4000-8000-';

    private const string FUCHSMAJOR = self::SEMESTERS_PREFIX.'000000000001';

    private const string KASSENWART = self::SEMESTERS_PREFIX.'000000000002';

    private const string ARCHIVAR = self::SEMESTERS_PREFIX.'000000000003';

    private const string SEMESTER = self::SEMESTERS_PREFIX.'000000000009';

    private string $dataDirectory;

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->removeTestRows();
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-distribution-lists-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::ADMIN, 'Admin', self::PASSWORD));
        foreach ([self::FUX => 'Fux', self::BURSCH => 'Bursch', self::ALTER_HERR => 'Alter Herr'] as $id => $name) {
            $this->persistence->connection()->executeStatement('INSERT INTO members_status (id, display_name, sort_order) VALUES (?, ?, ?)', [$id, $name, 900 + (int) substr($id, -1)]);
        }
    }

    protected function tearDown(): void
    {
        $this->removeTestRows();
        $this->restoreAccessRows();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $this->persistence->connection()->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            $kernel->persistence()?->connection()->close();
        }
        @unlink($this->dataDirectory.'/config/installation.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testAListIsCreatedRenamedAndDeleted(): void
    {
        $this->member('Fritz', self::FUX);
        $this->member('Bernd', self::BURSCH);
        $this->member('Bruno', self::BURSCH);
        $this->member('Alfred', self::ALTER_HERR);
        $this->member('Linus', self::BURSCH, leftAt: '2021-01-01');
        $this->member('Dieter', self::BURSCH, diedAt: '2021-01-01');
        $admin = $this->login(self::ADMIN);

        $created = self::body($this->save($admin, ['name' => ' Verteilertest Aktivenpost ', 'description' => 'Neues der Aktivitas.', 'statusRules' => [['statusId' => self::FUX, 'rule' => 'always'], ['statusId' => self::BURSCH, 'rule' => 'always']]]));

        $summary = self::mapOf($created['list'] ?? null);
        $id = $summary['id'] ?? null;
        self::assertIsString($id);
        self::assertSame(['id' => $id, 'name' => 'Verteilertest Aktivenpost', 'description' => 'Neues der Aktivitas.', 'hidden' => false, 'memberCount' => 3], $summary, 'Those who left or died are on no list.');
        self::assertSame(['Fux' => 'always', 'Bursch' => 'always', 'Alter Herr' => 'never'], self::rules($created));
        self::assertSame($created, self::body($this->call('v1/distributionLists.get', ['id' => $id], $admin)));
        self::assertContains($summary, self::listOf(self::body($this->call('v1/distributionLists.list', [], $admin))['lists'] ?? null));

        $renamed = self::body($this->save($admin, ['id' => $id, 'name' => 'Verteilertest Post', 'description' => ' ', 'hidden' => true, 'statusRules' => [['statusId' => self::ALTER_HERR, 'rule' => 'opt_out']]]));
        self::assertSame(['id' => $id, 'name' => 'Verteilertest Post', 'description' => null, 'hidden' => true, 'memberCount' => 1], $renamed['list']);
        self::assertSame(['Fux' => 'never', 'Bursch' => 'never', 'Alter Herr' => 'opt_out'], self::rules($renamed));

        self::assertSame(200, $this->call('v1/distributionLists.delete', ['id' => $id], $admin)->status);
        self::assertSame(1, self::body($this->call('v1/distributionLists.get', ['id' => $id], $admin))['code'] ?? null);
    }

    public function testAPositionPutsItsHolderOnTheList(): void
    {
        $this->insertPositions();
        $this->member('Fritz', self::FUX);
        $fuchsmajor = $this->member('Moritz', self::BURSCH);
        $both = $this->member('Bernd', self::BURSCH);
        $this->member('Bruno', self::BURSCH);
        $this->assign($fuchsmajor, self::FUCHSMAJOR);
        $this->assign($both, self::FUCHSMAJOR);
        $this->assign($both, self::KASSENWART);
        $admin = $this->login(self::ADMIN);

        $created = self::body($this->save($admin, [
            'name' => 'Verteilertest Füchse',
            'statusRules' => [['statusId' => self::FUX, 'rule' => 'always']],
            'positionRules' => [['positionId' => self::KASSENWART, 'rule' => 'always'], ['positionId' => self::FUCHSMAJOR, 'rule' => 'opt_out'], ['positionId' => 'gone', 'rule' => 'always']],
        ]));

        self::assertSame([
            ['Bernd Verteilertest', 'Bursch', 'position', 'Kassenwart'],
            ['Fritz Verteilertest', 'Fux', 'status', 'Fux'],
            ['Moritz Verteilertest', 'Bursch', 'position', 'Fuchsmajor'],
        ], self::members($created), 'Of the two positions of Bernd the one with the firmer rule counts.');
        self::assertSame(3, self::mapOf($created['list'] ?? null)['memberCount'] ?? null);
        self::assertSame(['Fuchsmajor' => 'opt_out', 'Kassenwart' => 'always'], self::positionRules($created));
    }

    public function testSavingTheSettingsKeepsTheRulesForPositions(): void
    {
        $this->insertPositions();
        $admin = $this->login(self::ADMIN);
        $created = self::body($this->save($admin, [
            'name' => 'Verteilertest Füchse',
            'statusRules' => [['statusId' => self::FUX, 'rule' => 'always']],
            'positionRules' => [['positionId' => self::FUCHSMAJOR, 'rule' => 'always'], ['positionId' => self::ARCHIVAR, 'rule' => 'by_hand']],
        ]));
        $id = self::mapOf($created['list'] ?? null)['id'] ?? null;

        // As the app does it: with the rules it was given.
        $renamed = self::body($this->save($admin, [
            'id' => $id,
            'name' => 'Verteilertest Fuchsenstall',
            'statusRules' => array_map(static fn (array $rule): array => ['statusId' => $rule['statusId'] ?? null, 'rule' => $rule['rule'] ?? null], self::listOf($created['statusRules'] ?? null)),
            'positionRules' => array_map(static fn (array $rule): array => ['positionId' => $rule['positionId'] ?? null, 'rule' => $rule['rule'] ?? null], self::listOf($created['positionRules'] ?? null)),
        ]));

        self::assertSame(['Fux' => 'always', 'Bursch' => 'never', 'Alter Herr' => 'never'], self::rules($renamed));
        self::assertSame(['Fuchsmajor' => 'always', 'Archivar' => 'by_hand'], self::positionRules($renamed));
        self::assertSame(['Fuchsmajor', 'Kassenwart', 'Archivar'], self::positions($renamed), 'An archived position with a rule is still offered.');

        $input = ['id' => $id, 'name' => 'Verteilertest Fuchsenstall', 'description' => null, 'hidden' => false, 'statusRules' => []];
        self::assertSame(400, $this->call('v1/distributionLists.save', $input, $admin)->status, 'Leaving the rules for positions out by accident removes none.');
        self::assertSame(400, $this->save($admin, [...$input, 'positionRules' => [['positionId' => self::FUCHSMAJOR, 'rule' => 'never']]])->status);

        $removed = self::body($this->save($admin, $input));
        self::assertSame([], self::positionRules($removed));
        self::assertSame(['Fuchsmajor', 'Kassenwart'], self::positions($removed));
    }

    public function testChoicesAndEntriesAreNamedAsTheReason(): void
    {
        $joined = $this->member('Alfred', self::ALTER_HERR);
        $entered = $this->member('Bernd', self::BURSCH);
        $admin = $this->login(self::ADMIN);
        $id = self::mapOf(self::body($this->save($admin, ['name' => 'Verteilertest Bierkasse', 'statusRules' => [['statusId' => self::ALTER_HERR, 'rule' => 'opt_in'], ['statusId' => self::BURSCH, 'rule' => 'by_hand']]]))['list'] ?? null)['id'] ?? null;
        $connection = $this->persistence->connection();
        $connection->executeStatement('INSERT INTO distribution_list_choice (list_id, member_ref, on_list) VALUES (?, ?, 1)', [$id, $joined]);
        $connection->executeStatement('INSERT INTO distribution_list_entry (list_id, member_ref) VALUES (?, ?)', [$id, $entered]);

        self::assertSame([
            ['Alfred Verteilertest', 'Alter Herr', 'own_choice', null],
            ['Bernd Verteilertest', 'Bursch', 'by_hand', null],
        ], self::members(self::body($this->call('v1/distributionLists.get', ['id' => $id], $admin))));
    }

    public function testTheNumberOfQueriesDoesNotGrowWithTheMembersAndLists(): void
    {
        $this->insertPositions();
        $admin = $this->login(self::ADMIN);
        $rules = ['statusRules' => [['statusId' => self::BURSCH, 'rule' => 'always'], ['statusId' => self::FUX, 'rule' => 'by_hand']], 'positionRules' => [['positionId' => self::FUCHSMAJOR, 'rule' => 'always']]];
        $id = self::mapOf(self::body($this->save($admin, ['name' => 'Verteilertest 0', ...$rules]))['list'] ?? null)['id'] ?? null;
        $before = [$this->selects('v1/distributionLists.get', ['id' => $id], $admin), $this->selects('v1/distributionLists.list', [], $admin)];

        foreach (range(1, 5) as $number) {
            $this->assign($this->member('Bursch'.$number, self::BURSCH), self::FUCHSMAJOR);
            $this->member('Fux'.$number, self::FUX);
            self::assertSame(200, $this->enter('add', $admin, $id, $this->member('Fax'.$number, self::FUX))->status);
            self::assertSame(200, $this->save($admin, ['name' => 'Verteilertest '.$number, ...$rules])->status);
        }

        self::assertSame($before, [$this->selects('v1/distributionLists.get', ['id' => $id], $admin), $this->selects('v1/distributionLists.list', [], $admin)]);
    }

    public function testRefusedListsAnswerWithTheirProblem(): void
    {
        $admin = $this->login(self::ADMIN);
        self::assertSame(200, $this->save($admin, ['name' => 'Verteilertest Bierkasse'])->status);

        self::assertSame(3, self::body($this->save($admin, ['name' => 'VERTEILERTEST bierkasse']))['code'] ?? null);
        self::assertSame(2, self::body($this->save($admin, ['name' => '  ']))['code'] ?? null);
        self::assertSame(1, self::body($this->save($admin, ['id' => 'no-such-list', 'name' => 'Verteilertest X']))['code'] ?? null);
        self::assertSame(1, self::body($this->call('v1/distributionLists.delete', ['id' => 'no-such-list'], $admin))['code'] ?? null);
        self::assertSame(400, $this->save($admin, ['name' => 'Verteilertest X', 'statusRules' => [['statusId' => self::FUX, 'rule' => 'sometimes']]])->status);
        self::assertSame(400, $this->save($admin, ['name' => str_repeat('x', 101)])->status);
    }

    public function testWhoMaySeeTheListsNeedsNoAccessToTheMembers(): void
    {
        $admin = $this->login(self::ADMIN);
        $this->member('Bernd', self::BURSCH);
        $list = self::mapOf(self::body($this->save($admin, ['name' => 'Verteilertest Burschen', 'statusRules' => [['statusId' => self::BURSCH, 'rule' => 'always']]]))['list'] ?? null);
        $fuchsMember = $this->memberWithAccount();

        self::assertSame(401, $this->call('v1/distributionLists.list', [])->status);
        $fuchs = $this->login(self::MEMBER);
        foreach ([['v1/distributionLists.list', []], ['v1/distributionLists.get', ['id' => $list['id']]]] as [$operation, $input]) {
            self::assertSame(403, $this->call($operation, $input, $fuchs)->status, $operation);
        }

        $this->grant($admin, $fuchsMember, ['distributionLists.view']);
        self::assertContains($list, self::listOf(self::body($this->call('v1/distributionLists.list', [], $fuchs))['lists'] ?? null));
        self::assertSame(200, $this->call('v1/distributionLists.get', ['id' => $list['id']], $fuchs)->status);
        self::assertSame(403, $this->call('v1/members.list', [], $fuchs)->status, 'Reading the members is lent for the lists only.');
        self::assertSame(403, $this->save($fuchs, ['name' => 'Verteilertest Fremd'])->status);
        self::assertSame(403, $this->call('v1/distributionLists.delete', ['id' => $list['id']], $fuchs)->status);

        $this->grant($admin, $fuchsMember, ['distributionLists.manage']);
        self::assertSame(200, $this->save($fuchs, ['name' => 'Verteilertest Eigen'])->status);
    }

    public function testADeletedStatusLosesItsRules(): void
    {
        $admin = $this->login(self::ADMIN);
        $created = self::body($this->save($admin, ['name' => 'Verteilertest Alle', 'statusRules' => [['statusId' => self::FUX, 'rule' => 'always'], ['statusId' => self::BURSCH, 'rule' => 'opt_in']]]));
        $id = self::mapOf($created['list'] ?? null)['id'] ?? null;

        self::assertSame(200, $this->call('v1/members.statuses.delete', ['id' => self::FUX], $admin)->status);

        self::assertSame([['subject_ref' => self::BURSCH, 'rule' => 'opt_in']], $this->persistence->connection()->fetchAllAssociative('SELECT subject_ref, rule FROM distribution_list_rule WHERE list_id = ?', [$id]));
        self::assertSame(['Bursch' => 'opt_in', 'Alter Herr' => 'never'], self::rules(self::body($this->call('v1/distributionLists.get', ['id' => $id], $admin))));
    }

    public function testAMemberJoinsAndLeavesListsInTheirProfile(): void
    {
        $admin = $this->login(self::ADMIN);
        $member = $this->memberWithAccount();
        $ids = [];
        foreach (['Immer' => 'always', 'Abmeldbar' => 'opt_out', 'Anmeldbar' => 'opt_in', 'Von Hand' => 'by_hand', 'Nie' => 'never'] as $name => $rule) {
            $ids[$name] = $this->listWithRule($admin, $name, $rule);
        }
        $hidden = $this->listWithRule($admin, 'Verborgen', 'opt_in', isHidden: true);
        $this->grant($admin, $member, ['distributionLists.own.manage']);
        $fuchs = $this->login(self::MEMBER);

        $profile = self::body($this->call('v1/distributionLists.profile.get', ['memberRef' => $member], $fuchs));
        self::assertSame([true, true], [$profile['own'] ?? null, $profile['editable'] ?? null]);
        self::assertSame([
            'Abmeldbar' => [true, 'switch', 'rule'],
            'Anmeldbar' => [false, 'switch', 'rule'],
            'Immer' => [true, 'fixed', 'rule'],
            'Von Hand' => [false, 'fixed', 'by_hand'],
        ], self::profileLists($profile));

        foreach ([['Anmeldbar', true, 1], ['Anmeldbar', true, 1], ['Anmeldbar', false, 0], ['Abmeldbar', false, 0], ['Abmeldbar', true, 1]] as [$name, $on, $count]) {
            $saved = self::body($this->choose($fuchs, $member, $ids[$name], $on));
            self::assertSame([$on, 'switch', 'own_choice'], self::profileLists($saved)[$name] ?? null);
            self::assertSame($saved, self::body($this->call('v1/distributionLists.profile.get', ['memberRef' => $member], $fuchs)), 'The answer is the profile as it is read again.');
            $details = self::body($this->call('v1/distributionLists.get', ['id' => $ids[$name]], $admin));
            self::assertSame($count, self::mapOf($details['list'] ?? null)['memberCount'] ?? null);
            self::assertCount($count, self::members($details));
        }

        foreach (['Immer', 'Von Hand'] as $name) {
            self::assertSame(5, self::body($this->choose($fuchs, $member, $ids[$name], false))['code'] ?? null, $name);
        }
        $unknown = $this->choose($fuchs, $member, 'no-such-list', true);
        self::assertSame(1, self::body($unknown)['code'] ?? null);
        foreach ([$ids['Nie'], $hidden] as $id) {
            $refused = $this->choose($fuchs, $member, $id, true);
            self::assertSame([$unknown->status, $unknown->body], [$refused->status, $refused->body], 'A list that is not on the profile answers like an unknown one.');
        }
        self::assertSame(0, self::mapOf(self::body($this->call('v1/distributionLists.get', ['id' => $hidden], $admin))['list'] ?? null)['memberCount'] ?? null);
    }

    public function testAChoiceIsRefusedOnceTheStatusChangedAndCountsAgainLater(): void
    {
        $admin = $this->login(self::ADMIN);
        $member = $this->memberWithAccount();
        $this->grant($admin, $member, ['distributionLists.own.manage']);
        $id = $this->listWithRule($admin, 'Post', 'opt_out', ['statusId' => self::BURSCH, 'rule' => 'always']);
        $fuchs = $this->login(self::MEMBER);
        self::assertSame(200, $this->choose($fuchs, $member, $id, false)->status);
        $status = 'UPDATE members_member_status SET status_id = ? WHERE member_id = ?';

        $this->persistence->connection()->executeStatement($status, [self::BURSCH, $member]);

        self::assertSame(5, self::body($this->choose($fuchs, $member, $id, false))['code'] ?? null);
        self::assertSame(['Post' => [true, 'fixed', 'rule']], self::profileLists(self::body($this->call('v1/distributionLists.profile.get', ['memberRef' => $member], $fuchs))));

        $this->persistence->connection()->executeStatement($status, [self::FUX, $member]);

        self::assertSame(['Post' => [false, 'switch', 'own_choice']], self::profileLists(self::body($this->call('v1/distributionLists.profile.get', ['memberRef' => $member], $fuchs))), 'The choice was kept.');
    }

    public function testOnlyTheOwnListsAndThoseOfWhoManagesMembersAreShown(): void
    {
        $admin = $this->login(self::ADMIN);
        $member = $this->memberWithAccount();
        $other = $this->member('Bernd', self::FUX);
        $former = $this->member('Linus', self::FUX, leftAt: '2021-01-01');
        $id = $this->listWithRule($admin, 'Post', 'opt_in');
        $get = 'v1/distributionLists.profile.get';
        self::assertSame(401, $this->call($get, ['memberRef' => $member])->status);
        self::assertSame(401, $this->call('v1/distributionLists.profile.save', ['memberRef' => $member, 'listId' => $id, 'on' => true])->status);

        $fuchs = $this->login(self::MEMBER);
        $own = self::body($this->call($get, ['memberRef' => $member], $fuchs));
        self::assertSame([true, false, ['Post' => [false, 'switch', 'rule']]], [$own['own'] ?? null, $own['editable'] ?? null, self::profileLists($own)], 'Everyone sees the own lists, also without choosing.');
        self::assertSame(403, $this->choose($fuchs, $member, $id, true)->status);
        self::assertSame(403, $this->call($get, ['memberRef' => $other], $fuchs)->status);

        $this->grant($admin, $member, ['distributionLists.view', 'distributionLists.manage', 'distributionLists.own.manage']);
        self::assertSame(403, $this->call($get, ['memberRef' => $other], $fuchs)->status);
        self::assertSame(403, $this->choose($fuchs, $other, $id, true)->status);

        $this->grant($admin, $member, ['distributionLists.members.manage', 'distributionLists.own.manage']);
        $others = self::body($this->call($get, ['memberRef' => $other], $fuchs));
        self::assertSame([false, false, ['Post' => [false, 'switch', 'rule']]], [$others['own'] ?? null, $others['editable'] ?? null, self::profileLists($others)]);
        self::assertSame(403, $this->choose($fuchs, $other, $id, true)->status, 'Nobody chooses for others.');
        $missing = $this->call($get, ['memberRef' => 'no-such-member'], $fuchs);
        self::assertSame(4, self::body($missing)['code'] ?? null);
        self::assertSame($missing->body, $this->call($get, ['memberRef' => $former], $fuchs)->body, 'Who left answers like a missing member (ADR 039).');
        self::assertSame([], self::body($this->call($get, ['memberRef' => $former], $admin))['lists'] ?? null);
    }

    public function testMembersAreAddedAndRemovedByHand(): void
    {
        $this->insertPositions();
        $admin = $this->login(self::ADMIN);
        $alfred = $this->member('Alfred', self::ALTER_HERR);
        $anton = $this->member('Anton', self::ALTER_HERR);
        $fritz = $this->member('Fritz', self::FUX);
        $bernd = $this->member('Bernd', self::BURSCH);
        $kassenwart = $this->member('Karl', self::BURSCH);
        $former = $this->member('Linus', self::ALTER_HERR, leftAt: '2021-01-01');
        $this->assign($kassenwart, self::KASSENWART);
        $created = self::body($this->save($admin, [
            'name' => 'Verteilertest Bierkasse',
            'statusRules' => [['statusId' => self::ALTER_HERR, 'rule' => 'by_hand'], ['statusId' => self::FUX, 'rule' => 'always']],
            'positionRules' => [['positionId' => self::KASSENWART, 'rule' => 'by_hand']],
        ]));
        $id = self::mapOf($created['list'] ?? null)['id'] ?? null;
        self::assertSame([['Alfred Verteilertest', 'Alter Herr'], ['Anton Verteilertest', 'Alter Herr'], ['Karl Verteilertest', 'Bursch']], self::candidates($created));

        foreach ([1, 2] as $attempt) {
            $added = self::body($this->enter('add', $admin, $id, $alfred));
            self::assertSame([['Alfred Verteilertest', 'Alter Herr', 'by_hand', null], ['Fritz Verteilertest', 'Fux', 'status', 'Fux']], self::members($added), 'Attempt '.$attempt);
            self::assertSame(2, self::mapOf($added['list'] ?? null)['memberCount'] ?? null);
            self::assertSame($added, self::body($this->call('v1/distributionLists.get', ['id' => $id], $admin)), 'The answer is the list as it is read again.');
        }
        self::assertSame([['Alfred Verteilertest'], ['Fritz Verteilertest'], ['Karl Verteilertest']], array_map(static fn (array $member): array => [$member[0]], self::members(self::body($this->enter('add', $admin, $id, $kassenwart)))), 'The position allows what the status does not.');
        foreach ([$alfred, $alfred, $anton] as $member) {
            $removed = self::body($this->enter('remove', $admin, $id, $member));
            self::assertSame(['Fritz Verteilertest', 'Karl Verteilertest'], array_column(self::members($removed), 0));
        }

        foreach (['add', 'remove'] as $change) {
            self::assertSame(6, self::body($this->enter($change, $admin, $id, $fritz))['code'] ?? null, 'Immer');
            self::assertSame(6, self::body($this->enter($change, $admin, $id, $bernd))['code'] ?? null, 'Nie');
            self::assertSame(7, self::body($this->enter($change, $admin, $id, $former))['code'] ?? null);
            self::assertSame(4, self::body($this->enter($change, $admin, $id, 'no-such-member'))['code'] ?? null);
            self::assertSame(1, self::body($this->enter($change, $admin, 'no-such-list', $alfred))['code'] ?? null);
        }
        self::assertSame([$kassenwart], $this->persistence->connection()->fetchFirstColumn('SELECT member_ref FROM distribution_list_entry WHERE list_id = ?', [$id]));
    }

    public function testOnlyWhoManagesTheMembersAddsThemAndSeesWhoCanBe(): void
    {
        $admin = $this->login(self::ADMIN);
        $member = $this->memberWithAccount();
        $other = $this->member('Alfred', self::ALTER_HERR);
        $list = ['name' => 'Verteilertest Bierkasse', 'statusRules' => [['statusId' => self::ALTER_HERR, 'rule' => 'by_hand']]];
        $id = self::mapOf(self::body($this->save($admin, $list))['list'] ?? null)['id'] ?? null;
        self::assertSame(401, $this->call('v1/distributionLists.entries.add', ['listId' => $id, 'memberRef' => $other])->status);
        self::assertSame(401, $this->call('v1/distributionLists.entries.remove', ['listId' => $id, 'memberRef' => $other])->status);
        $fuchs = $this->login(self::MEMBER);

        $this->grant($admin, $member, ['distributionLists.manage']);
        self::assertSame([], self::candidates(self::body($this->call('v1/distributionLists.get', ['id' => $id], $fuchs))));
        self::assertSame([], self::candidates(self::body($this->save($fuchs, ['id' => $id, ...$list]))));
        foreach (['add', 'remove'] as $change) {
            self::assertSame(403, $this->enter($change, $fuchs, $id, $other)->status);
        }

        $this->grant($admin, $member, ['distributionLists.members.manage']);
        self::assertSame([['Alfred Verteilertest', 'Alter Herr']], self::candidates(self::body($this->call('v1/distributionLists.get', ['id' => $id], $fuchs))));
        foreach (['add' => 1, 'remove' => 0] as $change => $count) {
            self::assertCount($count, self::members(self::body($this->enter($change, $fuchs, $id, $other))));
        }
        self::assertSame(403, $this->save($fuchs, ['id' => $id, ...$list])->status);
        self::assertSame(403, $this->call('v1/distributionLists.delete', ['id' => $id], $fuchs)->status);
        self::assertSame(403, $this->call('v1/members.list', [], $fuchs)->status);
    }

    public function testADeletedMemberLeavesNoChoicesOrEntries(): void
    {
        $admin = $this->login(self::ADMIN);
        [$deleted, $kept] = [$this->member('Delia', self::FUX), $this->member('Karl', self::FUX)];
        $id = $this->listWithRule($admin, 'Post', 'opt_in');
        $connection = $this->persistence->connection();
        foreach ([$deleted, $kept] as $member) {
            $connection->executeStatement('INSERT INTO distribution_list_choice (list_id, member_ref, on_list) VALUES (?, ?, 1)', [$id, $member]);
            $connection->executeStatement('INSERT INTO distribution_list_entry (list_id, member_ref) VALUES (?, ?)', [$id, $member]);
        }

        self::assertSame(200, $this->call('v1/members.delete', ['id' => $deleted], $admin)->status);

        foreach (['distribution_list_choice', 'distribution_list_entry'] as $table) {
            self::assertSame([$kept], $connection->fetchFirstColumn("SELECT member_ref FROM {$table} WHERE list_id = ?", [$id]), $table);
        }
    }

    /**
     * A list with the rule for Füchse, named after the test's prefix.
     *
     * @param array<string, string> $further another rule for a status
     *
     * @return string the ID of the list
     */
    private function listWithRule(string $admin, string $name, string $rule, array $further = [], bool $isHidden = false): string
    {
        $saved = self::body($this->save($admin, [
            'name' => self::NAME_PREFIX.' '.$name,
            'hidden' => $isHidden,
            'statusRules' => [['statusId' => self::FUX, 'rule' => $rule], ...([] === $further ? [] : [$further])],
        ]));
        $id = self::mapOf($saved['list'] ?? null)['id'] ?? null;
        self::assertIsString($id);

        return $id;
    }

    private function enter(string $change, string $token, mixed $listId, string $memberRef): Response
    {
        return $this->call('v1/distributionLists.entries.'.$change, ['listId' => $listId, 'memberRef' => $memberRef], $token);
    }

    private function choose(string $token, string $memberRef, string $listId, bool $on): Response
    {
        return $this->call('v1/distributionLists.profile.save', ['memberRef' => $memberRef, 'listId' => $listId, 'on' => $on], $token);
    }

    /**
     * Whether the member is on each of the test's lists on the profile,
     * the control, and the reason, by the name without the prefix.
     *
     * @param array<mixed> $profile
     *
     * @return array<string, list<mixed>>
     */
    private static function profileLists(array $profile): array
    {
        $lists = [];
        foreach (self::listOf($profile['lists'] ?? null) as $list) {
            $name = $list['name'] ?? null;
            self::assertIsString($name);
            if (str_starts_with($name, self::NAME_PREFIX)) {
                $lists[substr($name, strlen(self::NAME_PREFIX) + 1)] = [$list['on'] ?? null, $list['control'] ?? null, $list['reason'] ?? null];
            }
        }

        return $lists;
    }

    /**
     * Saves a list, a new one that is not hidden and has no rules unless
     * the fields say otherwise.
     *
     * @param array<string, mixed> $fields
     */
    private function save(string $token, array $fields): Response
    {
        return $this->call('v1/distributionLists.save', [...['id' => null, 'description' => null, 'hidden' => false, 'statusRules' => [], 'positionRules' => []], ...$fields], $token);
    }

    /**
     * @return string the member's ID
     */
    private function member(string $firstName, string $statusId, ?string $leftAt = null, ?string $diedAt = null, ?string $userId = null): string
    {
        $id = 'd1520000-0000-4000-8000-'.bin2hex(random_bytes(6));
        $connection = $this->persistence->connection();
        $connection->executeStatement(
            'INSERT INTO members_member (id, first_name, last_name, left_at, died_at, user_ref, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$id, $firstName, self::LAST_NAME, $leftAt, $diedAt, $userId, '2026-12-21 12:00:00'],
        );
        $connection->executeStatement('INSERT INTO members_member_status (id, member_id, status_id, since) VALUES (UUID(), ?, ?, ?)', [$id, $statusId, '2020-01-01']);

        return $id;
    }

    /**
     * Three positions, one of them archived, and a semester that lasts
     * today. No two semesters start on the same day, so it starts on the
     * last free one; the handover period covers the days in between.
     */
    private function insertPositions(): void
    {
        $connection = $this->persistence->connection();
        foreach ([[self::FUCHSMAJOR, 'Fuchsmajor', 0], [self::KASSENWART, 'Kassenwart', 0], [self::ARCHIVAR, 'Archivar', 1]] as [$id, $name, $isArchived]) {
            $connection->executeStatement('INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge, is_archived) VALUES (?, ?, ?, NULL, 0, ?)', [$id, $name, 900 + (int) substr($id, -1), $isArchived]);
        }
        $startsOn = new \DateTimeImmutable('today', new \DateTimeZone('UTC'));
        while (false !== $connection->fetchOne('SELECT id FROM semesters_semester WHERE starts_on = ?', [$startsOn->format('Y-m-d')])) {
            $startsOn = $startsOn->modify('-1 day');
        }
        $connection->executeStatement('INSERT INTO semesters_semester (id, display_name, starts_on) VALUES (?, ?, ?)', [self::SEMESTER, 'Verteilertest', $startsOn->format('Y-m-d')]);
    }

    private function assign(string $memberId, string $positionId): void
    {
        $this->persistence->connection()->executeStatement('INSERT INTO semesters_assignment (semester_id, position_id, member_ref) VALUES (?, ?, ?)', [self::SEMESTER, $positionId, $memberId]);
    }

    /**
     * How many SELECT statements the call runs, on the connection of its
     * own kernel.
     *
     * @param array<string, mixed> $body
     */
    private function selects(string $operation, array $body, string $token): int
    {
        self::assertSame(200, $this->call($operation, $body, $token)->status);
        $row = array_last($this->kernels)?->persistence()?->connection()->fetchNumeric("SHOW SESSION STATUS LIKE 'Com_select'");
        self::assertIsArray($row);
        self::assertIsNumeric($row[1]);

        return (int) $row[1];
    }

    /**
     * A member of the test who can log in and holds no permissions.
     *
     * @return string the member's ID
     */
    private function memberWithAccount(): string
    {
        $userId = 'd1530000-0000-4000-8000-000000000001';
        $this->persistence->connection()->executeStatement(
            'INSERT INTO access_user (id, email, display_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
            [$userId, self::MEMBER, 'Fritz', password_hash(self::PASSWORD, PASSWORD_ARGON2ID), '2026-12-21 12:00:00'],
        );

        return $this->member('Fritz', self::FUX, userId: $userId);
    }

    /**
     * @param list<string> $permissions
     */
    private function grant(string $admin, string $memberId, array $permissions): void
    {
        self::assertSame(200, $this->call('v1/access.groupPermissions.set', ['group' => 'members.member:'.$memberId, 'permissions' => $permissions], $admin)->status);
    }

    private function login(string $email): string
    {
        $setCookie = $this->call('v1/access.login', ['email' => $email, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '';
        self::assertSame(1, preg_match('/^__Host-kcms-session=([^;]+);/', $setCookie, $match));

        return $match[1];
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body, ?string $token = null): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));
        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    private function kernel(): Kernel
    {
        $kernel = Kernel::open(
            ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE),
            array_filter(getenv(), is_string(...)),
        );
        self::assertInstanceOf(Kernel::class, $kernel);
        $this->kernels[] = $kernel;

        return $kernel;
    }

    private function removeTestRows(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM distribution_list WHERE name LIKE ?', [self::NAME_PREFIX.'%']);
        $connection->executeStatement('DELETE FROM semesters_assignment WHERE semester_id = ?', [self::SEMESTER]);
        $connection->executeStatement('DELETE FROM semesters_position WHERE id LIKE ?', [self::SEMESTERS_PREFIX.'%']);
        $connection->executeStatement('DELETE FROM semesters_semester WHERE id = ?', [self::SEMESTER]);
        $connection->executeStatement('DELETE FROM members_member WHERE last_name = ?', [self::LAST_NAME]);
        $connection->executeStatement('DELETE FROM members_status WHERE id LIKE ?', [self::STATUS_PREFIX.'%']);
    }

    /**
     * The rules of the test's statuses by the name of the status, in the
     * order of the answer.
     *
     * @param array<mixed> $details
     *
     * @return array<array-key, mixed>
     */
    private static function rules(array $details): array
    {
        $rules = array_filter(self::listOf($details['statusRules'] ?? null), static fn (array $rule): bool => is_string($rule['statusId'] ?? null) && str_starts_with($rule['statusId'], self::STATUS_PREFIX));

        return array_column($rules, 'rule', 'name');
    }

    /**
     * The rules of the test's positions by the name of the position.
     *
     * @param array<mixed> $details
     *
     * @return array<array-key, mixed>
     */
    private static function positionRules(array $details): array
    {
        return array_column(self::listOf($details['positionRules'] ?? null), 'rule', 'name');
    }

    /**
     * The names of the test's positions a rule can be set for.
     *
     * @param array<mixed> $details
     *
     * @return list<mixed>
     */
    private static function positions(array $details): array
    {
        $positions = array_filter(self::listOf($details['positions'] ?? null), static fn (array $position): bool => is_string($position['id'] ?? null) && str_starts_with($position['id'], self::SEMESTERS_PREFIX));

        return array_column($positions, 'name');
    }

    /**
     * The members on the list: name, status, reason, and what decided.
     *
     * @param array<mixed> $details
     *
     * @return list<list<mixed>>
     */
    private static function members(array $details): array
    {
        return array_map(static fn (array $member): array => [$member['name'] ?? null, $member['statusName'] ?? null, $member['reason'] ?? null, $member['subjectName'] ?? null], self::listOf($details['members'] ?? null));
    }

    /**
     * Those of the test's members who can be added by hand: name and
     * status.
     *
     * @param array<mixed> $details
     *
     * @return list<list<mixed>>
     */
    private static function candidates(array $details): array
    {
        return array_map(static fn (array $member): array => [$member['name'] ?? null, $member['statusName'] ?? null], self::listOf($details['candidates'] ?? null));
    }

    /**
     * @return list<array<mixed>>
     */
    private static function listOf(mixed $value): array
    {
        self::assertIsArray($value);

        return array_map(self::mapOf(...), array_values($value));
    }

    /**
     * @return array<mixed>
     */
    private static function mapOf(mixed $value): array
    {
        self::assertIsArray($value);

        return $value;
    }

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        return self::mapOf(json_decode($response->body, true, 512, JSON_THROW_ON_ERROR));
    }
}
