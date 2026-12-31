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
 * creating, changing, and deleting one, how many current members it has,
 * who may do what, and what a deleted status leaves behind. Every
 * response is checked against the bundled spec.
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

    /**
     * Saves a list, a new one that is not hidden and has no rules unless
     * the fields say otherwise.
     *
     * @param array<string, mixed> $fields
     */
    private function save(string $token, array $fields): Response
    {
        return $this->call('v1/distributionLists.save', [...['id' => null, 'description' => null, 'hidden' => false, 'statusRules' => []], ...$fields], $token);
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
