<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Registration;

use Doctrine\DBAL\ArrayParameterType;
use Kcms\App\Composition\Kernel;
use Kcms\App\Workflows\AccessRegistrationAccountCreator;
use Kcms\App\Workflows\AccessRegistrationInvitations;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberRefused;
use Kcms\Features\Registration\Domain\Extensions\LinkMemberFailure;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\PublicApi\CreateRefused;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RequestEntry;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FixedParallelRequestLimit;
use Psr\Log\NullLogger;

/**
 * Registration requests through the kernel against the database: a
 * visitor submits one, an administrator creates an account and a member
 * from it, and the account is mailed its activation link through
 * Mailpit. Every response is checked against the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class RegistrationApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    /** The last name of the test's members, by which tearDown() removes them. */
    private const string LAST_NAME = 'Registrierungstest';

    private const string COOKIE = '__Host-kcms-session';

    private const string UNKNOWN = '00000000-0000-4000-8000-000000000000';

    private string $dataDirectory;

    /** @var list<Kernel> */
    private array $kernels = [];

    private int $lastSendLogId = 0;

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $lastSendLogId = $this->persistence->connection()->fetchOne('SELECT MAX(id) FROM core_mail_send_log');
        $this->lastSendLogId = is_numeric($lastSendLogId) ? (int) $lastSendLogId : 0;
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-access-'.bin2hex(random_bytes(4));
        // A finished setup (ADR 025): only then are the Access operations routed.
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM members_member WHERE last_name = ?', [self::LAST_NAME]);
        $connection->executeStatement('DELETE FROM core_mail_send_log WHERE id > ?', [$this->lastSendLogId]);
        $this->restoreAccessRows();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            // The log's shutdown hook keeps the kernel and its connection
            // alive until the process ends, so close it per test.
            $kernel->persistence()?->connection()->close();
        }
        @unlink($this->dataDirectory.'/config/installation.php');
        @unlink($this->dataDirectory.'/config/instance.php');
        @unlink($this->dataDirectory.'/config/mail.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testAVisitorsRequestBecomesAnAccountAndAMember(): void
    {
        $request = ['email' => 'Ben@Verein.example', 'firstName' => 'Ben', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => ''];
        self::assertSame(200, $this->call('v1/registration.submit', $request)->status);
        self::assertSame(200, $this->call('v1/registration.submit', ['website' => 'https://spam.example'] + $request)->status);
        self::assertSame(401, $this->call('v1/registration.requests.list', [])->status);

        $token = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
        $requests = self::body($this->call('v1/registration.requests.list', [], $token))['requests'];
        self::assertIsArray($requests);
        self::assertCount(1, $requests, 'The request with a filled honeypot is dropped.');
        self::assertIsArray($requests[0]);
        self::assertSame(['ben@verein.example', 'Ben', self::LAST_NAME, '2004-05-06'], [$requests[0]['email'], $requests[0]['firstName'], $requests[0]['lastName'], $requests[0]['birthday']]);
        self::assertIsString($requests[0]['id']);

        self::assertSame(self::problem(6, 'A new member needs a status.'), self::body($this->call('v1/registration.requests.create', ['id' => $requests[0]['id'], 'memberId' => null], $token)));
        $status = $this->testStatus();
        self::assertContains(['id' => $status, 'name' => 'Teststatus'], self::listOf(self::body($this->call('v1/registration.memberChoices', [], $token))['statuses'] ?? null));
        $created = self::body($this->call('v1/registration.requests.create', ['id' => $requests[0]['id'], 'memberId' => null, 'status' => ['statusId' => $status, 'since' => '2026-12-01']], $token));
        self::assertSame([], $created['requests']);
        self::assertIsArray($created['invitation']);
        self::assertSame(['unavailable', 'mailNotConfigured'], [$created['invitation']['status'], $created['invitation']['reason']]);
        $accounts = $this->persistence->connection()->fetchAllAssociative('SELECT id, display_name, password_hash FROM access_user WHERE email = ?', ['ben@verein.example']);
        self::assertCount(1, $accounts);
        self::assertSame(['Ben '.self::LAST_NAME, null], [$accounts[0]['display_name'], $accounts[0]['password_hash']]);
        self::assertSame([['user_ref' => $accounts[0]['id'], 'status_id' => $status, 'since' => '2026-12-01']], $this->persistence->connection()->fetchAllAssociative('SELECT m.user_ref, s.status_id, s.since FROM members_member m JOIN members_member_status s ON s.member_id = m.id WHERE m.first_name = ? AND m.last_name = ?', ['Ben', self::LAST_NAME]));
        self::assertSame(422, $this->call('v1/registration.requests.archive', ['id' => $requests[0]['id']], $token)->status);
        self::assertSame(['requests' => []], self::body($this->call('v1/registration.requests.list', ['archived' => true], $token)), 'A created request is not archived.');
    }

    public function testArchivedRequestsAreListedSeparately(): void
    {
        $token = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
        $this->call('v1/registration.submit', ['email' => 'dora@verein.example', 'firstName' => 'Dora', 'lastName' => self::LAST_NAME, 'birthday' => '2001-02-03', 'website' => '']);
        $requests = self::body($this->call('v1/registration.requests.list', [], $token))['requests'];
        self::assertIsArray($requests);
        self::assertIsArray($requests[0]);
        self::assertNull($requests[0]['archivedAt']);

        $this->call('v1/registration.requests.archive', ['id' => $requests[0]['id']], $token);

        $archived = self::body($this->call('v1/registration.requests.list', ['archived' => true], $token))['requests'];
        self::assertIsArray($archived);
        self::assertCount(1, $archived);
        self::assertIsArray($archived[0]);
        self::assertSame('dora@verein.example', $archived[0]['email']);
        self::assertIsString($archived[0]['archivedAt']);

        $open = self::body($this->call('v1/registration.requests.restore', ['id' => $requests[0]['id']], $token))['requests'];
        self::assertIsArray($open);
        self::assertIsArray($open[0]);
        self::assertSame([$requests[0]['id'], null], [$open[0]['id'], $open[0]['archivedAt']]);
        self::assertSame(2, self::body($this->call('v1/registration.requests.restore', ['id' => $requests[0]['id']], $token))['code'] ?? null, 'Only an archived request can be restored.');
        self::assertSame(['requests' => []], self::body($this->call('v1/registration.requests.list', ['archived' => true], $token)));
    }

    public function testARequestCanBeLinkedToAnExistingMemberOnce(): void
    {
        $token = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
        $this->call('v1/registration.submit', ['email' => 'carla@verein.example', 'firstName' => 'Carla', 'lastName' => self::LAST_NAME, 'birthday' => '2001-02-03', 'website' => ''], $token);
        $this->call('v1/registration.submit', ['email' => 'carla2@verein.example', 'firstName' => 'Carla', 'lastName' => self::LAST_NAME, 'birthday' => '2001-02-03', 'website' => ''], $token);
        $memberId = 'a1b2c3d4-0000-4000-8000-000000000001';
        $this->persistence->connection()->executeStatement('INSERT INTO members_member (id, first_name, last_name, created_at) VALUES (?, ?, ?, ?)', [$memberId, 'Carla', self::LAST_NAME, '2026-12-21 12:00:00']);
        $choices = self::body($this->call('v1/registration.memberChoices', [], $token))['members'];
        self::assertIsArray($choices);
        self::assertContains(['id' => $memberId, 'name' => 'Carla '.self::LAST_NAME], $choices);
        $requests = self::body($this->call('v1/registration.requests.list', [], $token))['requests'];
        self::assertIsArray($requests);
        self::assertIsArray($requests[0]);
        self::assertIsArray($requests[1]);

        self::assertSame(200, $this->call('v1/registration.requests.create', ['id' => $requests[0]['id'], 'memberId' => $memberId], $token)->status);
        $choicesAfter = self::body($this->call('v1/registration.memberChoices', [], $token))['members'];
        self::assertIsArray($choicesAfter);
        self::assertNotContains(['id' => $memberId, 'name' => 'Carla '.self::LAST_NAME], $choicesAfter, 'Members with an account are not offered.');
        $again = $this->call('v1/registration.requests.create', ['id' => $requests[1]['id'], 'memberId' => $memberId], $token);

        self::assertSame(5, self::body($again)['code'], 'A member keeps its account.');
        self::assertCount(1, $this->persistence->connection()->fetchAllAssociative('SELECT id FROM access_user WHERE email IN (?, ?)', ['carla@verein.example', 'carla2@verein.example']), 'The refused account is rolled back.');
    }

    public function testInvalidRequestsAreABusinessError(): void
    {
        $response = $this->call('v1/registration.submit', ['email' => 'not-an-address', 'firstName' => 'Ben', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);

        self::assertSame(422, $response->status);
        self::assertSame(1, self::body($response)['code']);
    }

    public function testARefusedMemberRollsTheAccountBack(): void
    {
        $kernel = $this->kernel();
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['registration.requests.manage', 'registration.requests.submit']));
        $mailer = $kernel->mailer();
        self::assertNotNull($mailer);
        $access = new AccessFacade($this->persistence, $kernel->clock(), $security, new NullLogger(), $kernel->configuration(), $mailer, [AccessPermission::ManageUsers], [], new FixedParallelRequestLimit());
        $refusingMembers = new class implements Memberships {
            public function members(): array
            {
                return [];
            }

            public function statuses(): array
            {
                return [];
            }

            public function createMember(string $firstName, string $lastName, string $statusId, string $since, string $accountId): CreateMemberRefused
            {
                return CreateMemberRefused::AccountLinked;
            }

            public function linkMember(string $memberId, string $accountId): ?LinkMemberFailure
            {
                return null;
            }
        };
        $registration = new RegistrationFacade($this->persistence, $kernel->clock(), $security, new NullLogger(), new AccessRegistrationAccountCreator($access, $security), $refusingMembers, new AccessRegistrationInvitations($access, $security, new NullLogger()));
        self::assertNull($registration->submit('ben@verein.example', 'Ben', self::LAST_NAME, '2004-05-06', ''));
        $requests = $registration->requests();
        self::assertIsList($requests);

        self::assertSame(CreateRefused::AccountLinked, $registration->create($requests[0]->id, null, 's-1', '2026-01-01'));

        self::assertSame([], $this->persistence->connection()->fetchAllAssociative('SELECT id FROM access_user WHERE email = ?', ['ben@verein.example']));
        $pending = $registration->requests();
        self::assertIsList($pending);
        self::assertSame([$requests[0]->id], array_map(static fn (RequestEntry $request): string => $request->id, $pending), 'The request stays pending.');
    }

    public function testAMemberWhoseGroupMayHandleRequestsCreatesAndLinksWithThatPermissionAlone(): void
    {
        $admin = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
        $fuchsMember = $this->accept($admin, 'fuchs@verein.example', 'Fritz');
        $this->persistence->connection()->executeStatement('UPDATE access_user SET password_hash = ? WHERE email = ?', [password_hash(self::PASSWORD, PASSWORD_ARGON2ID), 'fuchs@verein.example']);

        $group = 'members.member:'.$fuchsMember;
        self::assertSame(422, $this->call('v1/access.groupPermissions.set', ['group' => $group, 'permissions' => ['access.users.administer']], $admin)->status, 'Permissions reserved for administrators cannot be granted.');
        $granted = self::body($this->call('v1/access.groupPermissions.set', ['group' => $group, 'permissions' => ['registration.requests.manage']], $admin));
        self::assertSame(['registration.requests.manage'], $granted['permissions']);

        $fuchs = self::token($this->call('v1/access.login', ['email' => 'fuchs@verein.example', 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
        $permissions = self::body($this->call('v1/access.session.get', [], $fuchs))['permissions'];
        self::assertSame(['distributionLists.own.view', 'events.view', 'notfallkontakte.own.manage', 'notfallkontakte.own.view', 'registration.requests.manage', 'registration.requests.submit'], $permissions, 'Delegated permissions are never part of the session.');
        self::assertSame(403, $this->call('v1/access.groupPermissions.set', ['group' => $group, 'permissions' => []], $fuchs)->status);
        self::assertSame(403, $this->call('v1/members.save', ['id' => null, 'firstName' => 'Max', 'lastName' => self::LAST_NAME], $fuchs)->status);

        $this->accept($fuchs, 'neu@verein.example', 'Nora');
        $existing = self::body($this->call('v1/members.save', ['id' => null, 'firstName' => 'Erik', 'lastName' => self::LAST_NAME, 'status' => $this->firstStatus()], $admin))['id'];
        self::assertIsString($existing);
        $this->call('v1/registration.submit', ['email' => 'erik@verein.example', 'firstName' => 'Erik', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);
        $choices = self::body($this->call('v1/registration.memberChoices', [], $fuchs));
        self::assertContains($existing, array_column(self::listOf($choices['members'] ?? null), 'id'));
        self::assertSame(200, $this->call('v1/registration.requests.create', ['id' => $this->pendingId($fuchs), 'memberId' => $existing], $fuchs)->status);

        $linked = $this->persistence->connection()->fetchAllAssociative('SELECT a.email FROM members_member m JOIN access_user a ON a.id = m.user_ref WHERE m.id = ?', [$existing]);
        self::assertSame([['email' => 'erik@verein.example']], $linked);
    }

    public function testEveryRequestOperationNeedsThePermissionToHandleRequests(): void
    {
        $admin = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
        $this->accept($admin, 'fuchs@verein.example', 'Fritz');
        $this->persistence->connection()->executeStatement('UPDATE access_user SET password_hash = ? WHERE email = ?', [password_hash(self::PASSWORD, PASSWORD_ARGON2ID), 'fuchs@verein.example']);
        $fuchs = self::token($this->call('v1/access.login', ['email' => 'fuchs@verein.example', 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
        $unauthorized = ['type' => 'about:blank', 'title' => 'Unauthorized', 'status' => 401, 'detail' => 'This operation needs a session.'];
        $forbidden = ['type' => 'about:blank', 'title' => 'Forbidden', 'status' => 403, 'detail' => 'You do not have the permission for this operation.'];
        $calls = [
            'v1/registration.requests.list' => [],
            'v1/registration.requests.create' => ['id' => self::UNKNOWN, 'memberId' => null],
            'v1/registration.memberChoices' => [],
            'v1/registration.requests.archive' => ['id' => self::UNKNOWN],
            'v1/registration.requests.restore' => ['id' => self::UNKNOWN],
        ];

        foreach ($calls as $operation => $body) {
            self::assertSame($unauthorized, self::body($this->call($operation, $body)), $operation);
            self::assertSame($forbidden, self::body($this->call($operation, $body, $fuchs)), $operation);
        }
    }

    public function testRefusedRequestsAndDecisionsAnswerWithTheirProblem(): void
    {
        $token = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
        $unknownRequest = self::problem(2, 'No pending registration request has this ID.');

        self::assertSame(self::problem(1, 'The e-mail address, a name, or the birthday is invalid.'), self::body($this->call('v1/registration.submit', ['email' => 'ben@verein.example', 'firstName' => 'Ben', 'lastName' => self::LAST_NAME, 'birthday' => '2999-01-01', 'website' => ''])));
        self::assertSame($unknownRequest, self::body($this->call('v1/registration.requests.create', ['id' => self::UNKNOWN, 'memberId' => null, 'status' => $this->firstStatus()], $token)));
        self::assertSame($unknownRequest, self::body($this->call('v1/registration.requests.archive', ['id' => self::UNKNOWN], $token)));
        self::assertSame($unknownRequest, self::body($this->call('v1/registration.requests.restore', ['id' => self::UNKNOWN], $token)));

        $this->call('v1/registration.submit', ['email' => strtoupper(self::EMAIL), 'firstName' => 'Anna', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);
        self::assertSame(self::problem(3, 'An account with this e-mail address exists already.'), self::body($this->call('v1/registration.requests.create', ['id' => $this->pendingId($token), 'memberId' => null, 'status' => $this->firstStatus()], $token)));
        self::assertSame(200, $this->call('v1/registration.requests.archive', ['id' => $this->pendingId($token)], $token)->status);

        $this->call('v1/registration.submit', ['email' => 'ben@verein.example', 'firstName' => 'Ben', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);
        self::assertSame(self::problem(4, 'The account or the member could not be created.'), self::body($this->call('v1/registration.requests.create', ['id' => $this->pendingId($token), 'memberId' => self::UNKNOWN], $token)));
        self::assertSame([], $this->persistence->connection()->fetchAllAssociative('SELECT id FROM access_user WHERE email = ?', ['ben@verein.example']), 'The account of the refused member is rolled back.');

        $memberId = 'a1b2c3d4-0000-4000-8000-000000000002';
        $this->persistence->connection()->executeStatement('INSERT INTO members_member (id, first_name, last_name, created_at) VALUES (?, ?, ?, ?)', [$memberId, 'Ben', self::LAST_NAME, '2026-12-21 12:00:00']);
        self::assertSame(200, $this->call('v1/registration.requests.create', ['id' => $this->pendingId($token), 'memberId' => $memberId], $token)->status);
        $this->call('v1/registration.submit', ['email' => 'ben2@verein.example', 'firstName' => 'Ben', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);
        self::assertSame(self::problem(5, 'The member has an account already.'), self::body($this->call('v1/registration.requests.create', ['id' => $this->pendingId($token), 'memberId' => $memberId], $token)));
    }

    public function testKvFieldsFollowTheMembersPermissions(): void
    {
        $admin = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
        $fuchsMember = $this->accept($admin, 'fuchs@verein.example', 'Fritz');
        $this->persistence->connection()->executeStatement('UPDATE access_user SET password_hash = ? WHERE email = ?', [password_hash(self::PASSWORD, PASSWORD_ARGON2ID), 'fuchs@verein.example']);
        self::assertSame(200, $this->call('v1/access.groupPermissions.set', ['group' => 'members.member:'.$fuchsMember, 'permissions' => ['members.view']], $admin)->status);
        $fuchs = self::token($this->call('v1/access.login', ['email' => 'fuchs@verein.example', 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');

        $groups = self::body($this->call('v1/members.fields.get', ['id' => $fuchsMember], $fuchs))['groups'] ?? null;
        self::assertIsArray($groups);
        self::assertSame(['kartellverband'], array_column($groups, 'key'), 'members.view lends kartellverband.all.view.');
        self::assertSame(
            ['type' => 'about:blank', 'title' => 'Forbidden', 'status' => 403, 'detail' => 'You do not have the permission for this operation.'],
            self::body($this->call('v1/members.fields.save', ['memberId' => $fuchsMember, 'groupKey' => 'kartellverband', 'values' => [['key' => 'kvNumber', 'value' => 'K9997']]], $fuchs)),
        );
        self::assertSame([], $this->persistence->connection()->fetchAllAssociative('SELECT member_ref FROM kartellverband_member WHERE member_ref = ?', [$fuchsMember]));
    }

    public function testAnAcceptedRequestsAccountIsMailedItsActivationLink(): void
    {
        $this->configureMail(self::mailpit());
        $this->writeMainAddress();
        $email = 'ben-'.bin2hex(random_bytes(4)).'@verein.example';
        $admin = $this->login();
        self::assertSame(['available' => true], self::body($this->call('v1/registration.memberChoices', [], $admin))['invitationMail']);
        $this->call('v1/registration.submit', ['email' => $email, 'firstName' => 'Ben', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);

        $invitation = self::body($this->call('v1/registration.requests.create', ['id' => $this->pendingId($admin), 'memberId' => null, 'status' => $this->firstStatus()], $admin))['invitation'];

        self::assertIsArray($invitation);
        self::assertSame(['status', 'expiresAt'], array_keys($invitation), 'A mailed link is never in the response.');
        self::assertSame('sent', $invitation['status']);
        self::assertSame([['access', 'Dein Konto bei KCMS', '["'.$email.'"]', 'sent']], $this->sendLog());
        $mail = $this->mailpitText($email);
        self::assertSame(1, preg_match('/https:\/\/kcms\.test\/app\/password#([A-Za-z0-9_-]{43})/', $mail, $link), 'The mail carries the link.');
        self::assertSame(['kind' => 'activation', 'displayName' => 'Ben '.self::LAST_NAME, 'email' => $email], self::body($this->call('v1/access.passwordLink.inspect', ['token' => $link[1]])));
        $correlations = [];
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $correlations[] = $kernel->log()->correlationId();
        }
        $logged = $this->persistence->connection()->fetchAllAssociative('SELECT channel, message, context FROM core_log WHERE correlation IN (?)', [$correlations], [ArrayParameterType::STRING]);
        $created = array_values(array_filter($logged, static fn (array $row): bool => 'Account created from registration request' === $row['message']));
        self::assertCount(1, $created);
        $context = json_decode(is_string($created[0]['context']) ? $created[0]['context'] : '', true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($context);
        self::assertSame(['registration', 'sent'], [$created[0]['channel'], $context['invitation'] ?? null]);
        self::assertStringNotContainsString($link[1], json_encode($logged, JSON_THROW_ON_ERROR), 'The link is never logged.');
    }

    public function testWithoutMailTheAccountIsCreatedAndTheHandlerIsWarned(): void
    {
        $this->writeMainAddress();
        $admin = $this->login();
        self::assertSame(['available' => false, 'reason' => 'mailNotConfigured'], self::body($this->call('v1/registration.memberChoices', [], $admin))['invitationMail']);
        $this->call('v1/registration.submit', ['email' => 'ben@verein.example', 'firstName' => 'Ben', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);

        $created = self::body($this->call('v1/registration.requests.create', ['id' => $this->pendingId($admin), 'memberId' => null, 'status' => $this->firstStatus()], $admin));

        self::assertSame([], $created['requests']);
        self::assertIsArray($created['invitation']);
        self::assertSame(['unavailable', 'mailNotConfigured'], [$created['invitation']['status'], $created['invitation']['reason']]);
        self::assertMatchesRegularExpression('/^https:\/\/kcms\.test\/app\/password#[A-Za-z0-9_-]{43}$/', is_string($created['invitation']['link'] ?? null) ? $created['invitation']['link'] : '', 'An administrator issues links, so the link is shown.');
        self::assertCount(1, $this->persistence->connection()->fetchAllAssociative('SELECT id FROM access_user WHERE email = ?', ['ben@verein.example']), 'The account is created all the same.');
        self::assertSame([], $this->sendLog());
    }

    public function testOnlyHandlersWhoIssueLinksSeeTheLinkOfAFailedMail(): void
    {
        $this->configureMail('127.0.0.1', 9);
        $this->writeMainAddress();
        $admin = $this->login();
        $fuchs = $this->handler($admin, []);
        $issuer = $this->handler($admin, ['access.passwordLinks.issue'], 'ida@verein.example', 'Ida');

        $this->call('v1/registration.submit', ['email' => 'ben@verein.example', 'firstName' => 'Ben', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);
        $withheld = self::body($this->call('v1/registration.requests.create', ['id' => $this->pendingId($fuchs), 'memberId' => null, 'status' => $this->firstStatus()], $fuchs))['invitation'];
        $this->call('v1/registration.submit', ['email' => 'cara@verein.example', 'firstName' => 'Cara', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);
        $shown = self::body($this->call('v1/registration.requests.create', ['id' => $this->pendingId($issuer), 'memberId' => null, 'status' => $this->firstStatus()], $issuer))['invitation'];

        self::assertSame(['status' => 'failed', 'reason' => 'notDelivered'], $withheld, 'Delegation never lends access.passwordLinks.issue.');
        self::assertIsArray($shown);
        self::assertSame(['failed', 'notDelivered'], [$shown['status'], $shown['reason']]);
        self::assertMatchesRegularExpression('/^https:\/\/kcms\.test\/app\/password#[A-Za-z0-9_-]{43}$/', is_string($shown['link'] ?? null) ? $shown['link'] : '');
        self::assertArrayHasKey('expiresAt', $shown);
        self::assertCount(2, $this->persistence->connection()->fetchAllAssociative('SELECT id FROM access_user WHERE email IN (?, ?)', ['ben@verein.example', 'cara@verein.example']), 'A failed mail never undoes the acceptance.');
    }

    /**
     * Submits a request and creates an account and a new member from it.
     *
     * @return string the ID of the new member
     */
    private function accept(string $token, string $email, string $firstName): string
    {
        $this->call('v1/registration.submit', ['email' => $email, 'firstName' => $firstName, 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);
        self::assertSame(200, $this->call('v1/registration.requests.create', ['id' => $this->pendingId($token), 'memberId' => null, 'status' => $this->firstStatus()], $token)->status);
        $member = $this->persistence->connection()->fetchAllAssociative('SELECT m.id FROM members_member m JOIN access_user a ON a.id = m.user_ref WHERE a.email = ?', [$email]);
        self::assertCount(1, $member);
        self::assertIsString($member[0]['id']);

        return $member[0]['id'];
    }

    /**
     * @return array{statusId: string, since: string} the first status of a new member
     */
    private function firstStatus(): array
    {
        return ['statusId' => $this->testStatus(), 'since' => '2026-12-01'];
    }

    private function pendingId(string $token): string
    {
        $requests = self::listOf(self::body($this->call('v1/registration.requests.list', [], $token))['requests'] ?? null);
        self::assertCount(1, $requests);
        self::assertIsString($requests[0]['id']);

        return $requests[0]['id'];
    }

    /**
     * @return list<array<mixed>>
     */
    private static function listOf(mixed $value): array
    {
        self::assertIsArray($value);
        self::assertTrue(array_is_list($value));

        return array_map(static function (mixed $item): array {
            self::assertIsArray($item);

            return $item;
        }, $value);
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body, ?string $token = null, string $origin = 'https://kcms.test'): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => $origin, 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = 'theme=dark; '.self::COOKIE.'='.$token;
        }
        $kernel = $this->kernel();
        $response = $kernel->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));

        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    private function login(): string
    {
        return self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
    }

    /**
     * Accepts a request of someone whose member may then handle requests
     * with the given further permissions, sets a password, and logs in.
     *
     * @param list<string> $permissions
     *
     * @return string the session token
     */
    private function handler(string $admin, array $permissions, string $email = 'fuchs@verein.example', string $firstName = 'Fritz'): string
    {
        $member = $this->accept($admin, $email, $firstName);
        $this->persistence->connection()->executeStatement('UPDATE access_user SET password_hash = ? WHERE email = ?', [password_hash(self::PASSWORD, PASSWORD_ARGON2ID), $email]);
        self::assertSame(200, $this->call('v1/access.groupPermissions.set', ['group' => 'members.member:'.$member, 'permissions' => ['registration.requests.manage', ...$permissions]], $admin)->status);

        return self::token($this->call('v1/access.login', ['email' => $email, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
    }

    private static function mailpit(): string
    {
        $host = getenv('MAIL_HOST');

        return is_string($host) && '' !== $host ? $host : 'mailpit';
    }

    private function configureMail(string $host, int $port = 1025): void
    {
        $settings = MailSettings::parse($host, $port, MailEncryption::None, '', '', 'kcms@verein.example', []);
        self::assertInstanceOf(MailSettings::class, $settings);
        $store = new MailSettingsStore(new ConfigurationStore($this->dataDirectory.'/config'), $this->paths(), new NullLogger());
        self::assertInstanceOf(MailSettings::class, $store->save($settings));
    }

    /**
     * The main address is the origin the tests' requests come from, so
     * the strict origin check still accepts them.
     */
    private function writeMainAddress(): void
    {
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('instance', ['origins' => ['https://kcms.test']]));
    }

    /**
     * @return list<list<mixed>> feature, subject, recipients, and outcome of the mails this test sent
     */
    private function sendLog(): array
    {
        return array_map(array_values(...), $this->persistence->connection()->fetchAllAssociative('SELECT feature, subject, recipients, outcome FROM core_mail_send_log WHERE id > ? ORDER BY id', [$this->lastSendLogId]));
    }

    /**
     * The text of the newest mail to the address that Mailpit caught,
     * read through its API.
     */
    private function mailpitText(string $address): string
    {
        $api = 'http://'.self::mailpit().':8025/api/v1/';
        $search = json_decode((string) file_get_contents($api.'search?query='.rawurlencode('to:'.$address)), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($search);
        $messages = self::listOf($search['messages'] ?? null);
        self::assertCount(1, $messages, 'Mailpit caught one mail to '.$address.'.');
        self::assertIsString($messages[0]['ID']);
        $message = json_decode((string) file_get_contents($api.'message/'.rawurlencode($messages[0]['ID'])), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($message);
        self::assertIsString($message['Text']);

        return $message['Text'];
    }

    private function paths(): InstallationPaths
    {
        return ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE);
    }

    private function kernel(): Kernel
    {
        // Without MAIL_HOST, so the development fallback to Mailpit does
        // not configure mail behind the tests' back.
        $environment = array_filter(getenv(), is_string(...));
        unset($environment['MAIL_HOST'], $environment['MAIL_PORT']);
        $kernel = Kernel::open($this->paths(), $environment);
        self::assertInstanceOf(Kernel::class, $kernel);
        // Its log is flushed and removed in tearDown(), before shutdown.
        $this->kernels[] = $kernel;

        return $kernel;
    }

    /**
     * @return array<string, mixed>
     */
    private static function problem(int $code, string $detail): array
    {
        return ['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => $detail, 'code' => $code];
    }

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        $body = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }

    private static function token(string $setCookie): string
    {
        self::assertSame(1, preg_match('/^__Host-kcms-session=([A-Za-z0-9_-]{43});/', $setCookie, $match));

        return $match[1];
    }
}
