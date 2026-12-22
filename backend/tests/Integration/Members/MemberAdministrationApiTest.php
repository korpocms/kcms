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
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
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

    private string $dataDirectory;

    private string $token = '';

    /** @var list<array{string, string}> */
    private array $created = [];

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths()));
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-members-'.bin2hex(random_bytes(4));
        new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']);
        $this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Admin', self::PASSWORD);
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
        $fux = self::id($this->call('v1/members.statuses.save', ['id' => null, 'displayName' => 'Fux', 'isMember' => true], $this->token));
        $this->created[] = ['members_status', $fux];
        $bursch = self::id($this->call('v1/members.statuses.save', ['id' => null, 'displayName' => 'Bursch', 'isMember' => true], $this->token));
        $this->created[] = ['members_status', $bursch];
        $member = self::id($this->call('v1/members.save', ['id' => null, 'firstName' => 'Max', 'lastName' => 'Muster'], $this->token));
        $this->created[] = ['members_member', $member];

        $this->call('v1/members.statusChanges.add', ['memberId' => $member, 'statusId' => $fux, 'since' => '2020-10-15'], $this->token);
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

        $semester = self::id($this->call('v1/semesters.save', ['id' => null, 'displayName' => 'WS 2189/90', 'startsOn' => '2189-10-01', 'endsOn' => '2190-03-31'], $this->token));
        $this->created[] = ['semesters_semester', $semester];
        $overlap = $this->call('v1/semesters.save', ['id' => null, 'displayName' => 'Overlap', 'startsOn' => '2190-03-01', 'endsOn' => '2190-09-30'], $this->token);
        self::assertSame(422, $overlap->status);
        $position = self::id($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Senior', 'abbreviation' => 'x', 'isCharge' => true], $this->token));
        $this->created[] = ['semesters_position', $position];

        $details = $this->call('v1/semesters.assignments.add', ['semesterId' => $semester, 'positionId' => $position, 'memberId' => $member], $this->token);
        $this->created[] = ['semesters_assignment', $semester];

        self::assertSame([['positionId' => $position, 'memberId' => $member, 'memberName' => 'Max Muster', 'isDischarged' => false, 'canDischarge' => true]], self::body($details)['assignments']);
        $discharge = ['semesterId' => $semester, 'positionId' => $position, 'memberId' => $member, 'isDischarged' => true];
        self::assertTrue(self::entries($this->call('v1/semesters.assignments.discharge', $discharge, $this->token), 'assignments')[0]['isDischarged'] ?? null);
        self::assertFalse(self::entries($this->call('v1/semesters.assignments.discharge', ['isDischarged' => false] + $discharge, $this->token), 'assignments')[0]['isDischarged'] ?? null);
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
        self::assertSame([[self::EMAIL, true, false, false]], array_map(static fn (array $user): array => [$user['email'], $user['administrator'], $user['blocked'], $user['canChangeAdministrator']], $users));

        $id = $users[0]['id'];
        self::assertSame(422, $this->call('v1/access.users.setBlocked', ['id' => $id, 'blocked' => true], $this->token)->status);
        self::assertSame(422, $this->call('v1/access.users.setAdministrator', ['id' => $id, 'administrator' => false], $this->token)->status);
        self::assertSame(422, $this->call('v1/access.users.setBlocked', ['id' => 'nobody', 'blocked' => true], $this->token)->status);
    }

    public function testOtherFeaturesKeepFieldsAboutMembers(): void
    {
        $member = self::id($this->call('v1/members.save', ['id' => null, 'firstName' => 'Karl', 'lastName' => 'Kartell'], $this->token));
        $this->created[] = ['members_member', $member];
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
        self::assertSame([['label' => 'Profil im KV-Intern', 'url' => 'https://kv-intern.example/bundesbrueder/K9999']], $saved['links']);
        self::assertSame(422, $this->call('v1/members.fields.save', ['memberId' => $member, 'groupKey' => 'unknown', 'values' => []], $this->token)->status);
    }

    public function testManagingMembersIncludesTheirKvNumbers(): void
    {
        $member = self::id($this->call('v1/members.save', ['id' => null, 'firstName' => 'Karl', 'lastName' => 'Kartell'], $this->token));
        $this->created[] = ['members_member', $member];
        $this->created[] = ['kartellverband_member', $member];
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(new UserReference('u-1'), ['members.manage', 'members.view']));
        $fields = new KartellverbandMemberFields(new KartellverbandFacade($this->persistence, $security), $security);

        $fields->save($member, ['kvNumber' => 'K9998']);

        self::assertSame('K9998', $fields->group($member)?->fields[0]->value);
        self::assertSame(['members.manage', 'members.view'], $security->principal()->permissionNames, 'The KV permissions are lent for the call only.');
    }

    public function testTheOwnKvNumberNeedsOnlyTheOwnPermission(): void
    {
        $member = self::id($this->call('v1/members.save', ['id' => null, 'firstName' => 'Karl', 'lastName' => 'Kartell'], $this->token));
        $other = self::id($this->call('v1/members.save', ['id' => null, 'firstName' => 'Kurt', 'lastName' => 'Kartell'], $this->token));
        $this->created[] = ['members_member', $member];
        $this->created[] = ['members_member', $other];
        $this->created[] = ['kartellverband_member', $member];
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(new UserReference('u-1'), ['kartellverband.own.manage', 'kartellverband.own.view'], ['members.member:'.$member]));
        $kartellverband = new KartellverbandFacade($this->persistence, $security);

        self::assertSame('K9997', $kartellverband->setKvNumber($member, 'K9997')->kvNumber);

        $this->expectException(AuthorizationFailed::class);
        $kartellverband->kvNumber($other);
    }

    public function testLinkedAccountsBelongToTheGroupsOfTheirMember(): void
    {
        $status = self::id($this->call('v1/members.statuses.save', ['id' => null, 'displayName' => 'Probestatus', 'isMember' => true], $this->token));
        $this->created[] = ['members_status', $status];
        $member = self::id($this->call('v1/members.save', ['id' => null, 'firstName' => 'Max', 'lastName' => 'Muster'], $this->token));
        $this->created[] = ['members_member', $member];
        $this->call('v1/members.statusChanges.add', ['memberId' => $member, 'statusId' => $status, 'since' => '2000-01-01'], $this->token);
        $position = self::id($this->call('v1/semesters.positions.save', ['id' => null, 'displayName' => 'Probeamt', 'abbreviation' => null, 'isCharge' => false], $this->token));
        $this->created[] = ['semesters_position', $position];
        // Inserted directly: a semester through the API would collide with
        // the development data's current semester.
        $semester = 'test-semester-'.bin2hex(random_bytes(8));
        $connection = $this->persistence->connection();
        $connection->executeStatement(
            'INSERT INTO semesters_semester (id, display_name, starts_on, ends_on) VALUES (?, ?, ?, ?)',
            [$semester, 'Probesemester', gmdate('Y-m-d', strtotime('-1 day')), gmdate('Y-m-d', strtotime('+1 day'))],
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
        $member = self::id($this->call('v1/members.save', ['id' => null, 'firstName' => 'Otto', 'lastName' => 'Alt'], $this->token));
        $this->created[] = ['members_member', $member];

        $saved = self::body($this->call('v1/members.dates.save', ['memberId' => $member, 'leftAt' => '2020-03-01', 'diedAt' => '2024-07-15'], $this->token));
        $directory = self::entries($this->call('v1/members.directory', [], $this->token), 'people');

        self::assertSame(['2020-03-01', '2024-07-15'], [$saved['leftAt'] ?? null, $saved['diedAt'] ?? null]);
        self::assertContains($member, array_column($directory, 'id'));
        self::assertSame(422, $this->call('v1/members.dates.save', ['memberId' => 'missing', 'leftAt' => null, 'diedAt' => null], $this->token)->status);
    }

    public function testVisitorsMayNotReadMembers(): void
    {
        self::assertSame(401, $this->call('v1/members.list', [])->status);
        self::assertSame(401, $this->call('v1/members.directory', [])->status);
        self::assertSame(401, $this->call('v1/semesters.list', [])->status);
        self::assertSame(401, $this->call('v1/access.users.list', [])->status);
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
        $kernel = new Kernel(
            new InstallationPaths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE),
            array_filter(getenv(), is_string(...)),
        );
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

    private static function id(Response $response): string
    {
        $body = self::body($response);
        $id = $body['id'] ?? null;

        return is_string($id) ? $id : throw new \UnexpectedValueException('The response has no ID: '.$response->body);
    }
}
