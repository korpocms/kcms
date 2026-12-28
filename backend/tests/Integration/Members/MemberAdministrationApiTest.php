<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Members;

use Doctrine\DBAL\Exception\DriverException;
use Kcms\App\Composition\Kernel;
use Kcms\App\Workflows\KartellverbandMemberFields;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberDenied;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberView;
use Kcms\Features\Members\Domain\Extensions\MemberFieldGroup;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * Members, statuses, semesters, positions, and assignments through the
 * kernel against the database (PRD 005). Every response is checked
 * against the bundled spec. The test removes the rows it creates, so the
 * development data survives.
 *
 * @internal
 *
 * @coversNothing
 */
final class MemberAdministrationApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'admin@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string UNKNOWN = '00000000-0000-4000-8000-000000000000';

    private string $dataDirectory;

    private string $token = '';

    /** @var list<array{string, string}> */
    private array $created = [];

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeLeftoverTestRows();
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-members-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Admin', self::PASSWORD));
        $login = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        preg_match('/^__Host-kcms-session=([^;]+);/', $login->header('Set-Cookie') ?? '', $match);
        $this->token = $match[1] ?? '';
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach (array_reverse($this->created) as [$table, $id]) {
            $connection->executeStatement('DELETE FROM '.$table.' WHERE '.match ($table) {
                'semesters_assignment' => 'semester_id',
                'kartellverband_member' => 'member_ref',
                default => 'id',
            }.' = ?', [$id]);
        }
        $this->restoreAccessRows();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            // The log's shutdown hook keeps the kernel and its connection
            // alive until the process ends, so close it per test.
            $kernel->persistence()?->connection()->close();
        }
        @unlink($this->dataDirectory.'/config/installation.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testMembersGetStatusesSemestersAndPositions(): void
    {
        $fux = self::id($this->call('v1/members.statuses.save', ['id' => null, 'displayName' => 'Fux'], $this->token));
        $this->created[] = ['members_status', $fux];
        $bursch = self::id($this->call('v1/members.statuses.save', ['id' => null, 'displayName' => 'Bursch'], $this->token));
        $this->created[] = ['members_status', $bursch];
        $member = $this->newMember('Max', 'Muster', $fux, '2020-10-15');

        $this->call('v1/members.statusChanges.add', ['memberId' => $member, 'statusId' => $bursch, 'since' => '2021-06-20'], $this->token);
        $future = $this->call('v1/members.statusChanges.add', ['memberId' => $member, 'statusId' => $fux, 'since' => '2190-01-01'], $this->token);

        self::assertSame(['2020-10-15', '2021-06-20', '2190-01-01'], array_column(self::entries($future, 'statusChanges'), 'since'));
        $last = self::entries($future, 'statusChanges')[2]['id'];
        $corrected = $this->call('v1/members.statusChanges.update', ['memberId' => $member, 'changeId' => $last, 'statusId' => $bursch, 'since' => '2190-02-01'], $this->token);
        self::assertSame([$bursch, '2190-02-01'], [self::entries($corrected, 'statusChanges')[2]['statusId'], self::entries($corrected, 'statusChanges')[2]['since']]);
        $taken = $this->call('v1/members.statusChanges.update', ['memberId' => $member, 'changeId' => $last, 'statusId' => $bursch, 'since' => '2021-06-20'], $this->token);
        self::assertSame([422, 9], [$taken->status, self::body($taken)['code'] ?? null]);
        $listed = array_column(self::entries($this->call('v1/members.list', [], $this->token), 'members'), 'statusId', 'id');
        self::assertSame($bursch, $listed[$member]);
        self::assertSame(422, $this->call('v1/members.statuses.delete', ['id' => $fux], $this->token)->status);
        $ordered = array_column(self::entries($this->call('v1/members.statuses.reorder', ['ids' => [$bursch, $fux]], $this->token), 'statuses'), 'id');
        self::assertSame([$bursch, $fux], array_values(array_filter($ordered, static fn (mixed $id): bool => $id === $fux || $id === $bursch)));

        $semester = self::id($this->call('v1/semesters.save', ['id' => null, 'displayName' => 'WS 2189/90', 'startsOn' => '2189-10-01'], $this->token));
        $this->created[] = ['semesters_semester', $semester];
        $sameStart = $this->call('v1/semesters.save', ['id' => null, 'displayName' => 'Same start', 'startsOn' => '2189-10-01'], $this->token);
        self::assertSame(422, $sameStart->status);
        $position = self::id($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Senior', 'abbreviation' => 'x', 'isCharge' => true], $this->token));
        $this->created[] = ['semesters_position', $position];

        $details = $this->call('v1/semesters.assignments.add', ['semesterId' => $semester, 'positionId' => $position, 'memberId' => $member], $this->token);
        $this->created[] = ['semesters_assignment', $semester];

        self::assertSame([['positionId' => $position, 'memberId' => $member, 'memberName' => 'Max Muster', 'isDischarged' => null, 'canDischarge' => true]], self::body($details)['assignments']);
        $discharge = ['semesterId' => $semester, 'positionId' => $position, 'memberId' => $member, 'isDischarged' => true];
        self::assertTrue(self::entries($this->call('v1/semesters.assignments.discharge', $discharge, $this->token), 'assignments')[0]['isDischarged'] ?? null);
        self::assertFalse(self::entries($this->call('v1/semesters.assignments.discharge', ['isDischarged' => false] + $discharge, $this->token), 'assignments')[0]['isDischarged'] ?? null);
        self::assertSame([null], array_column(self::entries($this->call('v1/semesters.assignments.discharge', ['isDischarged' => null] + $discharge, $this->token), 'assignments'), 'isDischarged'), 'Taking the decision back leaves it open.');
        self::assertSame(422, $this->call('v1/semesters.positions.delete', ['id' => $position], $this->token)->status);

        self::assertTrue(self::body($this->call('v1/semesters.positions.archive', ['id' => $position, 'isArchived' => true], $this->token))['isArchived'] ?? null);
        $archivedAdd = $this->call('v1/semesters.assignments.add', ['semesterId' => $semester, 'positionId' => $position, 'memberId' => $member], $this->token);
        self::assertSame([422, 9], [$archivedAdd->status, self::body($archivedAdd)['code'] ?? null]);
        self::assertTrue(self::entries($this->call('v1/semesters.assignments.discharge', $discharge, $this->token), 'assignments')[0]['isDischarged'] ?? null, 'An archived Charge is still discharged.');
        $archivedSave = $this->call('v1/semesters.positions.save', ['id' => $position, 'displayName' => 'Senior neu', 'abbreviation' => 'x', 'isCharge' => true], $this->token);
        self::assertSame([422, 9], [$archivedSave->status, self::body($archivedSave)['code'] ?? null]);
        $lockedRights = $this->call('v1/access.groupPermissions.set', ['group' => 'semesters.position:'.$position, 'permissions' => []], $this->token);
        self::assertSame([422, 5], [$lockedRights->status, self::body($lockedRights)['code'] ?? null]);
        $positions = self::entries($this->call('v1/semesters.positions.list', [], $this->token), 'positions');
        self::assertSame($position, end($positions)['id'] ?? null, 'Archived positions come last.');
        self::assertFalse(self::body($this->call('v1/semesters.positions.archive', ['id' => $position, 'isArchived' => false], $this->token))['isArchived'] ?? null);

        self::assertSame([], self::body($this->call('v1/semesters.assignments.remove', ['semesterId' => $semester, 'positionId' => $position, 'memberId' => $member], $this->token))['assignments']);
    }

    public function testOnlyChargenHaveAKuerzel(): void
    {
        $missing = $this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Probecharge', 'abbreviation' => ' ', 'isCharge' => true], $this->token);
        self::assertSame(422, $missing->status);
        self::assertSame(8, self::body($missing)['code']);

        $office = self::body($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Probeamt', 'abbreviation' => 'pa', 'isCharge' => false], $this->token));
        self::assertIsString($office['id']);
        $this->created[] = ['semesters_position', $office['id']];
        self::assertNull($office['abbreviation'], 'An Amt drops its Kürzel.');

        foreach ([[1, null], [1, ''], [0, 'pa']] as [$isCharge, $abbreviation]) {
            try {
                $this->persistence->connection()->executeStatement(
                    "INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge) VALUES ('test-invalid-position', 'Ungültig', 999, ?, ?)",
                    [$abbreviation, $isCharge],
                );
                $this->created[] = ['semesters_position', 'test-invalid-position'];
                self::fail('The database accepted is_charge '.$isCharge.' with this Kürzel.');
            } catch (DriverException) {
                // Refused by the check constraint, as expected.
            }
        }
    }

    public function testAdministratorsManageAccountsButKeepTheLastAdministrator(): void
    {
        $users = self::entries($this->call('v1/access.users.list', [], $this->token), 'users');
        self::assertSame([[self::EMAIL, true, false, false]], array_map(static fn (array $user): array => [$user['email'], $user['administrator'], $user['blocked'], $user['canAdminister']], $users));

        $id = $users[0]['id'];
        self::assertSame(422, $this->call('v1/access.users.setBlocked', ['id' => $id, 'blocked' => true], $this->token)->status);
        self::assertSame(422, $this->call('v1/access.users.setAdministrator', ['id' => $id, 'administrator' => false], $this->token)->status);
        self::assertSame(422, $this->call('v1/access.users.setBlocked', ['id' => 'nobody', 'blocked' => true], $this->token)->status);
    }

    public function testOtherFeaturesKeepFieldsAboutMembers(): void
    {
        $member = $this->newMember('Karl', 'Kartell');
        $this->created[] = ['kartellverband_member', $member];

        $groups = self::entries($this->call('v1/members.fields.get', ['id' => $member], $this->token), 'groups');
        self::assertSame(['kartellverband'], array_column($groups, 'key'));

        $malformed = $this->call('v1/members.fields.save', ['memberId' => $member, 'groupKey' => 'kartellverband', 'values' => [['key' => 'kvNumber', 'value' => 'a12']]], $this->token);
        self::assertSame(422, $malformed->status);
        self::assertSame(5, self::body($malformed)['code']);

        $saved = self::body($this->call('v1/members.fields.save', ['memberId' => $member, 'groupKey' => 'kartellverband', 'values' => [['key' => 'kvNumber', 'value' => 'K9999']]], $this->token));
        self::assertIsArray($saved['fields']);
        self::assertIsArray($saved['fields'][0]);
        self::assertSame('K9999', $saved['fields'][0]['value']);
        self::assertSame([], $saved['links']);
        self::assertSame(422, $this->call('v1/members.fields.save', ['memberId' => $member, 'groupKey' => 'unknown', 'values' => []], $this->token)->status);
    }

    public function testManagingMembersIncludesTheirKvNumbers(): void
    {
        $member = $this->newMember('Karl', 'Kartell');
        $this->created[] = ['kartellverband_member', $member];
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.all.manage', 'members.view']));
        $fields = new KartellverbandMemberFields(new KartellverbandFacade($this->persistence, $security, new NullLogger()), $security);

        self::assertNull($fields->save($member, ['kvNumber' => 'K9998']));

        $group = $fields->group($member);
        self::assertInstanceOf(MemberFieldGroup::class, $group);
        self::assertSame('K9998', $group->fields[0]->value);
        self::assertSame(['members.all.manage', 'members.view'], $security->principal()->permissionNames, 'The KV permissions are lent for the call only.');
    }

    public function testTheOwnKvNumberNeedsOnlyTheOwnPermission(): void
    {
        $member = $this->newMember('Karl', 'Kartell');
        $other = $this->newMember('Kurt', 'Kartell');
        $this->created[] = ['kartellverband_member', $member];
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['kartellverband.own.manage', 'kartellverband.own.view'], ['members.member:'.$member]));
        $kartellverband = new KartellverbandFacade($this->persistence, $security, new NullLogger());

        $saved = $kartellverband->setKvNumber($member, 'K9997');
        self::assertInstanceOf(KvNumberView::class, $saved);
        self::assertSame('K9997', $saved->kvNumber);
        self::assertInstanceOf(KvNumberDenied::class, $kartellverband->kvNumber($other));
    }

    public function testLinkedAccountsBelongToTheGroupsOfTheirMember(): void
    {
        $status = self::id($this->call('v1/members.statuses.save', ['id' => null, 'displayName' => 'Probestatus'], $this->token));
        $this->created[] = ['members_status', $status];
        $member = $this->newMember('Max', 'Muster', $status);
        $position = self::id($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Probeamt', 'abbreviation' => null, 'isCharge' => false], $this->token));
        $this->created[] = ['semesters_position', $position];
        // Inserted directly, starting yesterday: it is the current semester
        // until the next one starts, even after the development data's.
        $semester = 'test-semester-'.bin2hex(random_bytes(8));
        $connection = $this->persistence->connection();
        $connection->executeStatement(
            'INSERT INTO semesters_semester (id, display_name, starts_on) VALUES (?, ?, ?)',
            [$semester, 'Probesemester', gmdate('Y-m-d', strtotime('-1 day'))],
        );
        $this->created[] = ['semesters_semester', $semester];
        $connection->executeStatement('INSERT INTO semesters_assignment (semester_id, position_id, member_ref) VALUES (?, ?, ?)', [$semester, $position, $member]);
        $this->created[] = ['semesters_assignment', $semester];
        $users = self::entries($this->call('v1/access.users.list', [], $this->token), 'users');
        $connection->executeStatement('UPDATE members_member SET user_ref = ? WHERE id = ?', [$users[0]['id'], $member]);

        $user = self::entries($this->call('v1/access.users.list', [], $this->token), 'users')[0];

        self::assertSame(
            [['members.member:'.$member, 'Max Muster'], ['semesters.position:'.$position, 'Probeamt'], ['members.status:'.$status, 'Probestatus']],
            array_map(static fn (mixed $group): array => is_array($group) ? [$group['reference'], $group['displayName']] : [], is_array($user['groups']) ? $user['groups'] : []),
        );

        $discharge = ['semesterId' => $semester, 'positionId' => $position, 'memberId' => $member, 'isDischarged' => true];
        $amt = $this->call('v1/semesters.assignments.discharge', $discharge, $this->token);
        self::assertSame([422, 6], [$amt->status, self::body($amt)['code'] ?? null]);
        $this->call('v1/semesters.positions.save', ['id' => $position, 'displayName' => 'Probecharge', 'abbreviation' => 'pc', 'isCharge' => true], $this->token);
        $own = $this->call('v1/semesters.assignments.discharge', $discharge, $this->token);
        self::assertSame([422, 7], [$own->status, self::body($own)['code'] ?? null]);
        self::assertFalse(self::entries($this->call('v1/semesters.get', ['id' => $semester], $this->token), 'assignments')[0]['canDischarge'] ?? null);
    }

    public function testMembersLeaveAndDieOnADay(): void
    {
        $member = $this->newMember('Otto', 'Alt');

        $saved = self::body($this->call('v1/members.dates.save', ['memberId' => $member, 'leftAt' => '2020-03-01', 'diedAt' => '2024-07-15'], $this->token));
        $directory = self::entries($this->call('v1/members.directory', [], $this->token), 'people');

        self::assertSame(['2020-03-01', '2024-07-15'], [$saved['leftAt'] ?? null, $saved['diedAt'] ?? null]);
        self::assertContains($member, array_column($directory, 'id'));
        self::assertSame(422, $this->call('v1/members.dates.save', ['memberId' => 'missing', 'leftAt' => null, 'diedAt' => null], $this->token)->status);
    }

    public function testMembersAreSearchedByName(): void
    {
        $statusName = 'Suchstatus'.bin2hex(random_bytes(3));
        $status = self::id($this->call('v1/members.statuses.save', ['id' => null, 'displayName' => $statusName], $this->token));
        $this->created[] = ['members_status', $status];
        $member = $this->newMember('Domenik', 'Suchweber', $status);
        $this->newMember('Anna', 'Suchweber', $status, '2190-01-01');
        $request = [
            'words' => ['dom', 'suchweb'],
            'phrases' => [],
            'excluded' => [],
            'statuses' => ['names' => [mb_strtoupper($statusName)], 'none' => false, 'negated' => false],
            'sort' => ['field' => 'relevance', 'direction' => 'asc'],
            'offset' => 0,
            'limit' => 10,
        ];

        self::assertSame(
            ['members' => [['id' => $member, 'firstName' => 'Domenik', 'lastName' => 'Suchweber', 'nickname' => null, 'statusId' => $status, 'leftAt' => null, 'diedAt' => null, 'highlights' => [[0, 3], [8, 15]], 'nicknameHighlights' => [], 'guessed' => false]], 'total' => 1],
            self::body($this->call('v1/members.search', $request, $this->token)),
            'Anna has no status yet, so the status filter leaves her out.',
        );
        $guessed = self::entries($this->call('v1/members.search', ['words' => ['Suchwebr'], 'statuses' => ['names' => [], 'none' => false, 'negated' => false]] + $request, $this->token), 'members');
        self::assertContains($member, array_column($guessed, 'id'));
        self::assertNotContains(false, array_column($guessed, 'guessed'), 'Suchwebr is only written like Suchweber.');
        self::assertSame(400, $this->call('v1/members.search', ['limit' => 201] + $request, $this->token)->status);
        self::assertSame(400, $this->call('v1/members.search', ['sort' => ['field' => 'joined', 'direction' => 'asc']] + $request, $this->token)->status);
    }

    public function testVisitorsMayNotReadMembers(): void
    {
        self::assertSame(401, $this->call('v1/members.list', [])->status);
        self::assertSame(401, $this->call('v1/members.directory', [])->status);
        self::assertSame(401, $this->call('v1/semesters.list', [])->status);
        self::assertSame(401, $this->call('v1/access.users.list', [])->status);
    }

    public function testEveryMembersOperationNeedsASession(): void
    {
        $unauthorized = ['type' => 'about:blank', 'title' => 'Unauthorized', 'status' => 401, 'detail' => 'This operation needs a session.'];
        $calls = [
            'v1/members.list' => [],
            'v1/members.search' => ['words' => ['Weber'], 'phrases' => [], 'excluded' => [], 'statuses' => ['names' => [], 'none' => false, 'negated' => false], 'sort' => ['field' => 'name', 'direction' => 'asc'], 'offset' => 0, 'limit' => 10],
            'v1/members.get' => ['id' => self::UNKNOWN],
            'v1/members.save' => ['id' => null, 'firstName' => 'Max', 'lastName' => 'Muster'],
            'v1/members.delete' => ['id' => self::UNKNOWN],
            'v1/members.statusChanges.add' => ['memberId' => self::UNKNOWN, 'statusId' => self::UNKNOWN, 'since' => '2020-01-01'],
            'v1/members.statusChanges.update' => ['memberId' => self::UNKNOWN, 'changeId' => self::UNKNOWN, 'statusId' => self::UNKNOWN, 'since' => '2020-01-01'],
            'v1/members.statusChanges.remove' => ['memberId' => self::UNKNOWN, 'changeId' => self::UNKNOWN],
            'v1/members.accounts.list' => [],
            'v1/members.account.set' => ['memberId' => self::UNKNOWN, 'accountId' => null],
            'v1/members.statuses.list' => [],
            'v1/members.statuses.save' => ['id' => null, 'displayName' => 'Fux'],
            'v1/members.statuses.reorder' => ['ids' => [self::UNKNOWN]],
            'v1/members.statuses.delete' => ['id' => self::UNKNOWN],
            'v1/members.fields.get' => ['id' => self::UNKNOWN],
            'v1/members.fields.save' => ['memberId' => self::UNKNOWN, 'groupKey' => 'kartellverband', 'values' => []],
        ];

        foreach ($calls as $operation => $body) {
            self::assertSame($unauthorized, self::body($this->call($operation, $body)), $operation);
        }
    }

    public function testUnknownMembersStatusesAndChangesAreRefused(): void
    {
        $status = self::id($this->call('v1/members.statuses.save', ['id' => null, 'displayName' => 'Probestatus'], $this->token));
        $this->created[] = ['members_status', $status];
        $member = $this->newMember('Max', 'Muster', $status);
        $unknownMember = self::problem(1, 'No member has this ID.');
        $unknownStatus = self::problem(2, 'No status has this ID.');

        self::assertSame(self::problem(20, 'A new member needs a status.'), self::body($this->call('v1/members.save', ['id' => null, 'firstName' => 'Max', 'lastName' => 'Muster'], $this->token)));
        self::assertSame($unknownStatus, self::body($this->call('v1/members.save', ['id' => null, 'firstName' => 'Max', 'lastName' => 'Muster', 'status' => ['statusId' => self::UNKNOWN, 'since' => '2020-01-01']], $this->token)));
        $only = self::entries($this->call('v1/members.get', ['id' => $member], $this->token), 'statusChanges')[0]['id'];
        self::assertSame(self::problem(21, 'A member keeps at least one status change.'), self::body($this->call('v1/members.statusChanges.remove', ['memberId' => $member, 'changeId' => $only], $this->token)));

        self::assertSame($unknownMember, self::body($this->call('v1/members.get', ['id' => self::UNKNOWN], $this->token)));
        self::assertSame($unknownMember, self::body($this->call('v1/members.save', ['id' => self::UNKNOWN, 'firstName' => 'Max', 'lastName' => 'Muster'], $this->token)));
        self::assertSame($unknownMember, self::body($this->call('v1/members.delete', ['id' => self::UNKNOWN], $this->token)));
        self::assertSame($unknownMember, self::body($this->call('v1/members.statusChanges.add', ['memberId' => self::UNKNOWN, 'statusId' => $status, 'since' => '2020-01-01'], $this->token)));
        self::assertSame($unknownMember, self::body($this->call('v1/members.statusChanges.update', ['memberId' => self::UNKNOWN, 'changeId' => self::UNKNOWN, 'statusId' => $status, 'since' => '2020-01-01'], $this->token)));
        self::assertSame($unknownMember, self::body($this->call('v1/members.statusChanges.remove', ['memberId' => self::UNKNOWN, 'changeId' => self::UNKNOWN], $this->token)));
        self::assertSame($unknownMember, self::body($this->call('v1/members.account.set', ['memberId' => self::UNKNOWN, 'accountId' => null], $this->token)));
        self::assertSame($unknownMember, self::body($this->call('v1/members.fields.get', ['id' => self::UNKNOWN], $this->token)));
        self::assertSame($unknownMember, self::body($this->call('v1/members.fields.save', ['memberId' => self::UNKNOWN, 'groupKey' => 'kartellverband', 'values' => []], $this->token)));
        self::assertSame($unknownStatus, self::body($this->call('v1/members.statusChanges.add', ['memberId' => $member, 'statusId' => self::UNKNOWN, 'since' => '2020-01-01'], $this->token)));
        self::assertSame($unknownStatus, self::body($this->call('v1/members.statusChanges.update', ['memberId' => $member, 'changeId' => self::UNKNOWN, 'statusId' => self::UNKNOWN, 'since' => '2020-01-01'], $this->token)));
        self::assertSame($unknownStatus, self::body($this->call('v1/members.statuses.save', ['id' => self::UNKNOWN, 'displayName' => 'Fux'], $this->token)));
        self::assertSame($unknownStatus, self::body($this->call('v1/members.statuses.delete', ['id' => self::UNKNOWN], $this->token)));
        self::assertSame(self::problem(8, 'The member has no status change with this ID.'), self::body($this->call('v1/members.statusChanges.update', ['memberId' => $member, 'changeId' => self::UNKNOWN, 'statusId' => $status, 'since' => '2020-01-01'], $this->token)));

        $changes = self::entries($this->call('v1/members.statusChanges.add', ['memberId' => $member, 'statusId' => $status, 'since' => '2020-01-01'], $this->token), 'statusChanges');
        $this->call('v1/members.statusChanges.add', ['memberId' => $member, 'statusId' => $status, 'since' => '2021-01-01'], $this->token);

        self::assertSame(self::problem(9, 'The member has another status change on this date.'), self::body($this->call('v1/members.statusChanges.update', ['memberId' => $member, 'changeId' => $changes[0]['id'], 'statusId' => $status, 'since' => '2021-01-01'], $this->token)));
        self::assertSame(self::problem(3, 'A status change uses this status.'), self::body($this->call('v1/members.statuses.delete', ['id' => $status], $this->token)));
    }

    public function testAnAccountBelongsToOneMember(): void
    {
        $first = $this->newMember('Max', 'Muster');
        $second = $this->newMember('Moritz', 'Muster');
        $account = self::entries($this->call('v1/members.accounts.list', [], $this->token), 'accounts')[0]['id'];

        self::assertSame($account, self::body($this->call('v1/members.account.set', ['memberId' => $first, 'accountId' => $account], $this->token))['accountId']);
        self::assertSame(self::problem(6, 'No account has this ID.'), self::body($this->call('v1/members.account.set', ['memberId' => $second, 'accountId' => self::UNKNOWN], $this->token)));
        self::assertSame(self::problem(7, 'The account is linked to another member.'), self::body($this->call('v1/members.account.set', ['memberId' => $second, 'accountId' => $account], $this->token)));
    }

    public function testOnlyAdministratorsLoseTheirMember(): void
    {
        $member = $this->newMember('Max', 'Muster');
        $account = 'test-user-'.bin2hex(random_bytes(8));
        $this->persistence->connection()->executeStatement(
            'INSERT INTO access_user (id, email, display_name, created_at) VALUES (?, ?, ?, ?)',
            [$account, 'max@verein.example', 'Max', gmdate('Y-m-d H:i:s')],
        );
        $this->call('v1/members.account.set', ['memberId' => $member, 'accountId' => $account], $this->token);
        $needsMember = self::problem(22, 'Only administrators may use the CMS without a member.');

        self::assertSame($needsMember, self::body($this->call('v1/members.account.set', ['memberId' => $member, 'accountId' => null], $this->token)));
        self::assertSame($needsMember, self::body($this->call('v1/members.delete', ['id' => $member], $this->token)));

        $this->call('v1/access.users.setBlocked', ['id' => $account, 'blocked' => true], $this->token);
        self::assertNull(self::body($this->call('v1/members.account.set', ['memberId' => $member, 'accountId' => null], $this->token))['accountId']);
        self::assertSame(422, $this->call('v1/access.users.setBlocked', ['id' => $account, 'blocked' => false], $this->token)->status);
    }

    public function testRefusedFieldsAnswerWithTheReasonOfTheirFeature(): void
    {
        $first = $this->newMember('Karl', 'Kartell');
        $this->created[] = ['kartellverband_member', $first];
        $second = $this->newMember('Kurt', 'Kartell');
        $this->created[] = ['kartellverband_member', $second];
        $kvNumber = static fn (string $member, string $value): array => ['memberId' => $member, 'groupKey' => 'kartellverband', 'values' => [['key' => 'kvNumber', 'value' => $value]]];

        self::assertSame(200, $this->call('v1/members.fields.save', $kvNumber($first, 'K9998'), $this->token)->status);
        self::assertSame(self::problem(5, 'A KV number is one capital letter followed by one to four digits.'), self::body($this->call('v1/members.fields.save', $kvNumber($second, 'a12'), $this->token)));
        self::assertSame(self::problem(5, 'Another member has this KV number.'), self::body($this->call('v1/members.fields.save', $kvNumber($second, 'K9998'), $this->token)));
        self::assertSame(self::problem(4, 'No field group has this key.'), self::body($this->call('v1/members.fields.save', ['memberId' => $second, 'groupKey' => 'unknown', 'values' => []], $this->token)));
    }

    public function testEverySemestersOperationNeedsASession(): void
    {
        $unauthorized = ['type' => 'about:blank', 'title' => 'Unauthorized', 'status' => 401, 'detail' => 'This operation needs a session.'];
        $calls = [
            'v1/semesters.list' => [],
            'v1/semesters.get' => ['id' => self::UNKNOWN],
            'v1/semesters.save' => ['id' => null, 'displayName' => 'WS 2289/90', 'startsOn' => '2289-10-01'],
            'v1/semesters.delete' => ['id' => self::UNKNOWN],
            'v1/semesters.positions.list' => [],
            'v1/semesters.positions.save' => ['id' => null, 'displayName' => 'Senior', 'abbreviation' => null, 'isCharge' => false],
            'v1/semesters.positions.reorder' => ['ids' => [self::UNKNOWN]],
            'v1/semesters.positions.delete' => ['id' => self::UNKNOWN],
            'v1/semesters.assignments.add' => ['semesterId' => self::UNKNOWN, 'positionId' => self::UNKNOWN, 'memberId' => self::UNKNOWN],
            'v1/semesters.assignments.remove' => ['semesterId' => self::UNKNOWN, 'positionId' => self::UNKNOWN, 'memberId' => self::UNKNOWN],
            'v1/semesters.members.list' => [],
            'v1/semesters.settings.get' => [],
            'v1/semesters.settings.save' => ['handoverDays' => 28],
            'v1/semesters.jubilees' => [],
        ];

        foreach ($calls as $operation => $body) {
            self::assertSame($unauthorized, self::body($this->call($operation, $body)), $operation);
        }
    }

    public function testEveryLoggedInUserSeesTheJubilees(): void
    {
        $email = 'jubilees@verein.example';
        $this->persistence->connection()->executeStatement(
            'INSERT INTO access_user (id, email, display_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
            ['test-user-'.bin2hex(random_bytes(8)), $email, 'Jubilees', password_hash(self::PASSWORD, PASSWORD_ARGON2ID), gmdate('Y-m-d H:i:s')],
        );
        $login = $this->call('v1/access.login', ['email' => $email, 'password' => self::PASSWORD]);
        preg_match('/^__Host-kcms-session=([^;]+);/', $login->header('Set-Cookie') ?? '', $match);
        $token = $match[1] ?? '';

        self::assertSame(403, $this->call('v1/semesters.list', [], $token)->status, 'The account has no permission.');
        self::assertSame(200, $this->call('v1/semesters.jubilees', [], $token)->status);
    }

    public function testTheHandoverPeriodIsSavedBetween0And90Days(): void
    {
        $saved = self::body($this->call('v1/semesters.settings.get', [], $this->token))['handoverDays'] ?? null;
        self::assertIsInt($saved);

        self::assertSame(['handoverDays' => 14], self::body($this->call('v1/semesters.settings.save', ['handoverDays' => 14], $this->token)));
        self::assertSame(['handoverDays' => 14], self::body($this->call('v1/semesters.settings.get', [], $this->token)));
        $tooLong = $this->call('v1/semesters.settings.save', ['handoverDays' => 91], $this->token);
        self::assertSame(400, $tooLong->status);
        self::assertStringContainsString('/handoverDays', $tooLong->body);
        self::assertSame(['handoverDays' => 14], self::body($this->call('v1/semesters.settings.get', [], $this->token)), 'A refused period changes nothing.');

        self::assertSame(['handoverDays' => $saved], self::body($this->call('v1/semesters.settings.save', ['handoverDays' => $saved], $this->token)));
    }

    public function testUnknownSemestersPositionsAndMembersAreRefused(): void
    {
        $semester = self::id($this->call('v1/semesters.save', ['id' => null, 'displayName' => 'WS 2289/90', 'startsOn' => '2289-10-01'], $this->token));
        $this->created[] = ['semesters_semester', $semester];
        $position = self::id($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Probeamt', 'abbreviation' => null, 'isCharge' => false], $this->token));
        $this->created[] = ['semesters_position', $position];
        $unknownSemester = self::problem(1, 'No semester has this ID.');
        $unknownPosition = self::problem(2, 'No position has this ID.');

        self::assertSame($unknownSemester, self::body($this->call('v1/semesters.get', ['id' => self::UNKNOWN], $this->token)));
        self::assertSame($unknownSemester, self::body($this->call('v1/semesters.save', ['id' => self::UNKNOWN, 'displayName' => 'WS 2389/90', 'startsOn' => '2389-10-01'], $this->token)));
        self::assertSame($unknownSemester, self::body($this->call('v1/semesters.delete', ['id' => self::UNKNOWN], $this->token)));
        self::assertSame($unknownSemester, self::body($this->call('v1/semesters.assignments.add', ['semesterId' => self::UNKNOWN, 'positionId' => $position, 'memberId' => self::UNKNOWN], $this->token)));
        self::assertSame($unknownSemester, self::body($this->call('v1/semesters.assignments.remove', ['semesterId' => self::UNKNOWN, 'positionId' => $position, 'memberId' => self::UNKNOWN], $this->token)));
        self::assertSame($unknownPosition, self::body($this->call('v1/semesters.positions.save', ['id' => self::UNKNOWN, 'displayName' => 'Senior', 'abbreviation' => null, 'isCharge' => false], $this->token)));
        self::assertSame($unknownPosition, self::body($this->call('v1/semesters.positions.delete', ['id' => self::UNKNOWN], $this->token)));
        self::assertSame($unknownPosition, self::body($this->call('v1/semesters.assignments.add', ['semesterId' => $semester, 'positionId' => self::UNKNOWN, 'memberId' => self::UNKNOWN], $this->token)));
        self::assertSame(self::problem(3, 'No member has this ID.'), self::body($this->call('v1/semesters.assignments.add', ['semesterId' => $semester, 'positionId' => $position, 'memberId' => self::UNKNOWN], $this->token)));
    }

    public function testTakenStartsAndHeldPositionsAreRefused(): void
    {
        $semester = self::id($this->call('v1/semesters.save', ['id' => null, 'displayName' => 'WS 2289/90', 'startsOn' => '2289-10-01'], $this->token));
        $this->created[] = ['semesters_semester', $semester];
        $position = self::id($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Probeamt', 'abbreviation' => null, 'isCharge' => false], $this->token));
        $this->created[] = ['semesters_position', $position];
        $member = $this->newMember('Max', 'Muster');
        self::assertSame(200, $this->call('v1/semesters.assignments.add', ['semesterId' => $semester, 'positionId' => $position, 'memberId' => $member], $this->token)->status);
        $this->created[] = ['semesters_assignment', $semester];

        self::assertSame(self::problem(4, 'Another semester starts on this day.'), self::body($this->call('v1/semesters.save', ['id' => null, 'displayName' => 'SS 2290', 'startsOn' => '2289-10-01'], $this->token)));
        self::assertSame(400, $this->call('v1/semesters.save', ['id' => null, 'displayName' => 'SS 2290', 'startsOn' => '2290-04-01', 'endsOn' => '2290-09-30'], $this->token)->status, 'The end is derived, not sent.');
        self::assertSame(self::problem(5, 'Positions are held in this semester.'), self::body($this->call('v1/semesters.delete', ['id' => $semester], $this->token)));
        self::assertSame(self::problem(5, 'This position is held in a semester.'), self::body($this->call('v1/semesters.positions.delete', ['id' => $position], $this->token)));
    }

    public function testEveryProfileAndDischargeOperationNeedsASession(): void
    {
        $unauthorized = ['type' => 'about:blank', 'title' => 'Unauthorized', 'status' => 401, 'detail' => 'This operation needs a session.'];
        $calls = [
            'v1/members.profile.get' => ['id' => self::UNKNOWN],
            'v1/kartellverband.profile.get' => ['memberId' => self::UNKNOWN],
            'v1/kartellverband.profile.save' => ['memberId' => self::UNKNOWN, 'kvNumber' => 'K9996'],
            'v1/semesters.assignments.discharge' => ['semesterId' => self::UNKNOWN, 'positionId' => self::UNKNOWN, 'memberId' => self::UNKNOWN, 'isDischarged' => true],
        ];

        foreach ($calls as $operation => $body) {
            self::assertSame($unauthorized, self::body($this->call($operation, $body)), $operation);
        }
        self::assertSame(self::problem(10, 'No member is linked to this account.'), self::body($this->call('v1/members.profile.get', ['id' => null])));
    }

    public function testProfilesAnswerWithTheProblemsOfTheirFeature(): void
    {
        $first = $this->newMember('Karl', 'Kartell');
        $this->created[] = ['kartellverband_member', $first];
        $second = $this->newMember('Kurt', 'Kartell');
        $kvProblem = static fn (int $code, string $detail): array => ['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => $detail, 'code' => $code];

        self::assertSame(self::problem(10, 'No member is linked to this account.'), self::body($this->call('v1/members.profile.get', ['id' => null], $this->token)));
        self::assertSame(self::problem(1, 'No member has this ID.'), self::body($this->call('v1/members.profile.get', ['id' => self::UNKNOWN], $this->token)));
        $profile = self::body($this->call('v1/members.profile.get', ['id' => $first], $this->token));
        self::assertSame(['id' => $first, 'name' => 'Karl Kartell', 'status' => 'Probestatus', 'isOwn' => false, 'addresses' => [], 'hasPhoto' => false], array_intersect_key($profile, array_flip(['id', 'name', 'status', 'isOwn', 'addresses', 'hasPhoto'])));
        $saved = self::body($this->call('v1/kartellverband.profile.save', ['memberId' => $first, 'kvNumber' => 'K9996'], $this->token));
        self::assertSame(['kvNumber' => 'K9996', 'canEdit' => true], ['kvNumber' => $saved['kvNumber'] ?? null, 'canEdit' => $saved['canEdit'] ?? null]);
        self::assertSame($saved, self::body($this->call('v1/kartellverband.profile.get', ['memberId' => $first], $this->token)));
        self::assertSame($kvProblem(1, 'A KV number is one capital letter followed by one to four digits.'), self::body($this->call('v1/kartellverband.profile.save', ['memberId' => $second, 'kvNumber' => 'a12'], $this->token)));
        self::assertSame($kvProblem(2, 'Another member has this KV number.'), self::body($this->call('v1/kartellverband.profile.save', ['memberId' => $second, 'kvNumber' => 'K9996'], $this->token)));
    }

    public function testDischargesAndChargenAnswerWithTheirProblems(): void
    {
        $semester = self::id($this->call('v1/semesters.save', ['id' => null, 'displayName' => 'WS 2489/90', 'startsOn' => '2489-10-01'], $this->token));
        $this->created[] = ['semesters_semester', $semester];
        $charge = self::id($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Probecharge', 'abbreviation' => 'pc', 'isCharge' => true], $this->token));
        $this->created[] = ['semesters_position', $charge];
        $office = self::id($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Probeamt', 'abbreviation' => null, 'isCharge' => false], $this->token));
        $this->created[] = ['semesters_position', $office];
        $member = $this->newMember('Max', 'Muster');
        $this->call('v1/semesters.assignments.add', ['semesterId' => $semester, 'positionId' => $charge, 'memberId' => $member], $this->token);
        $this->call('v1/semesters.assignments.add', ['semesterId' => $semester, 'positionId' => $office, 'memberId' => $member], $this->token);
        $this->created[] = ['semesters_assignment', $semester];
        $discharge = static fn (string $semesterId, string $positionId, string $memberId): array => ['semesterId' => $semesterId, 'positionId' => $positionId, 'memberId' => $memberId, 'isDischarged' => true];

        self::assertSame(self::problem(8, 'A Charge needs a Kürzel.'), self::body($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Probecharge', 'abbreviation' => ' ', 'isCharge' => true], $this->token)));
        self::assertSame(self::problem(2, 'No position has this ID.'), self::body($this->call('v1/semesters.positions.save', ['id' => self::UNKNOWN, 'displayName' => 'Probecharge', 'abbreviation' => 'pc', 'isCharge' => true], $this->token)));
        self::assertSame(self::problem(1, 'No semester has this ID.'), self::body($this->call('v1/semesters.assignments.discharge', $discharge(self::UNKNOWN, $charge, $member), $this->token)));
        self::assertSame(self::problem(3, 'The member does not hold this position in the semester.'), self::body($this->call('v1/semesters.assignments.discharge', $discharge($semester, $charge, self::UNKNOWN), $this->token)));
        self::assertSame(self::problem(6, 'Only a Charge is discharged.'), self::body($this->call('v1/semesters.assignments.discharge', $discharge($semester, $office, $member), $this->token)));
        $users = self::entries($this->call('v1/access.users.list', [], $this->token), 'users');
        $this->persistence->connection()->executeStatement('UPDATE members_member SET user_ref = ? WHERE id = ?', [$users[0]['id'], $member]);
        self::assertSame(self::problem(7, 'Nobody discharges their own Charge.'), self::body($this->call('v1/semesters.assignments.discharge', $discharge($semester, $charge, $member), $this->token)));
    }

    /**
     * @return array<string, mixed>
     */
    private static function problem(int $code, string $detail): array
    {
        return ['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => $detail, 'code' => $code];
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

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        $body = json_decode($response->body, true, flags: JSON_THROW_ON_ERROR);

        return is_array($body) ? $body : [];
    }

    /**
     * @return list<array<mixed>>
     */
    private static function entries(Response $response, string $key): array
    {
        $entries = self::body($response)[$key] ?? null;
        self::assertIsArray($entries);

        return array_values(array_filter($entries, is_array(...)));
    }

    /**
     * Creates a member with a first status, by default a new one, and
     * deletes both after the test.
     */
    private function newMember(string $firstName, string $lastName, ?string $statusId = null, string $since = '2000-01-01'): string
    {
        if (null === $statusId) {
            $statusId = self::id($this->call('v1/members.statuses.save', ['id' => null, 'displayName' => 'Probestatus'], $this->token));
            $this->created[] = ['members_status', $statusId];
        }
        $member = self::id($this->call('v1/members.save', ['id' => null, 'firstName' => $firstName, 'lastName' => $lastName, 'status' => ['statusId' => $statusId, 'since' => $since]], $this->token));
        $this->created[] = ['members_member', $member];

        return $member;
    }

    private static function id(Response $response): string
    {
        $body = self::body($response);
        $id = $body['id'] ?? null;

        return is_string($id) ? $id : throw new \UnexpectedValueException('The response has no ID: '.$response->body);
    }
}
