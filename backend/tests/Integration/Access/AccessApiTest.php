<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Access;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\InvitationOutcome;
use Kcms\Features\Access\Domain\PublicApi\InvitationStatus;
use Kcms\Features\Access\Domain\PublicApi\IssuedPasswordLink;
use Kcms\Features\Access\Domain\PublicApi\IssuePasswordLinkDenied;
use Kcms\Features\Access\Domain\PublicApi\LinkDelivery;
use Kcms\Features\Access\Domain\PublicApi\LinkMailProblem;
use Kcms\Features\Access\Domain\PublicApi\LoginAddressesDenied;
use Kcms\Features\Access\Domain\PublicApi\PasswordLinkPurpose;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FixedParallelRequestLimit;
use Psr\Log\NullLogger;

/**
 * Login, session, logout, password links, and reset requests through the
 * kernel against the database (ADR 027, ADR 030). Every response is
 * checked against the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class AccessApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string COOKIE = '__Host-kcms-session';

    private string $dataDirectory;

    /** @var list<Kernel> */
    private array $kernels = [];

    private int $lastSendLogId = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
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
        @unlink($this->dataDirectory.'/config/performance.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testALoginStartsASessionUntilLogout(): void
    {
        $login = $this->call('v1/access.login', ['email' => 'Anna@Verein.example', 'password' => self::PASSWORD]);

        self::assertSame(200, $login->status);
        $setCookie = $login->header('Set-Cookie') ?? '';
        self::assertMatchesRegularExpression('/^__Host-kcms-session=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax$/', $setCookie);
        $token = self::token($setCookie);
        self::assertSame(['displayName' => 'Anna', 'email' => self::EMAIL], self::body($login)['user']);
        $permissions = self::body($login)['permissions'];
        self::assertIsArray($permissions);
        self::assertContains('access.users.manage', $permissions);
        self::assertSame('Europe/Berlin', self::body($login)['timeZone']);

        $session = $this->call('v1/access.session.get', [], $token);
        self::assertSame(self::body($login), self::body($session));

        $logout = $this->call('v1/access.logout', [], $token);
        self::assertSame(200, $logout->status);
        self::assertStringStartsWith('__Host-kcms-session=; Max-Age=0; Path=/', $logout->header('Set-Cookie') ?? '');

        self::assertSame(['user' => null, 'permissions' => ['distributionLists.own.view', 'events.view', 'notfallkontakte.own.manage', 'notfallkontakte.own.view', 'registration.requests.submit'], 'timeZone' => 'Europe/Berlin', 'parallelRequests' => 2], self::body($this->call('v1/access.session.get', [], $token)));
    }

    public function testWithoutASessionTheCallerIsAVisitor(): void
    {
        self::assertSame(['user' => null, 'permissions' => ['distributionLists.own.view', 'events.view', 'notfallkontakte.own.manage', 'notfallkontakte.own.view', 'registration.requests.submit'], 'timeZone' => 'Europe/Berlin', 'parallelRequests' => 2], self::body($this->call('v1/access.session.get', [])));
        self::assertSame(['user' => null, 'permissions' => ['distributionLists.own.view', 'events.view', 'notfallkontakte.own.manage', 'notfallkontakte.own.view', 'registration.requests.submit'], 'timeZone' => 'Europe/Berlin', 'parallelRequests' => 2], self::body($this->call('v1/access.session.get', [], str_repeat('A', 43))));
    }

    public function testOnlyASignedInUserLearnsTheParallelRequestsOfTheHost(): void
    {
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('performance', ['workerLimit' => 16]));

        $login = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        self::assertSame(4, self::body($login)['parallelRequests']);
        $admin = self::token($login->header('Set-Cookie') ?? '');
        self::assertSame(4, self::body($this->call('v1/access.session.get', [], $admin))['parallelRequests']);

        $benId = $this->createUser('ben@verein.example', 'Ben');
        $used = $this->call('v1/access.passwordLink.use', ['token' => $this->issueLink($benId, $admin), 'password' => 'a new passphrase for ben']);
        self::assertSame(200, $used->status);
        self::assertSame(4, self::body($used)['parallelRequests']);

        self::assertSame(2, self::body($this->call('v1/access.session.get', []))['parallelRequests']);
    }

    public function testALoginReplacesTheSessionItWasSentWith(): void
    {
        $first = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');

        $second = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD], $first)->header('Set-Cookie') ?? '');

        self::assertNotSame($first, $second);
        self::assertNull(self::body($this->call('v1/access.session.get', [], $first))['user']);
        self::assertNotNull(self::body($this->call('v1/access.session.get', [], $second))['user']);
    }

    public function testWrongPasswordsAndUnknownAccountsGetTheSameBusinessError(): void
    {
        $wrongPassword = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => 'wrong password!']);
        $unknownAccount = $this->call('v1/access.login', ['email' => 'nobody@verein.example', 'password' => self::PASSWORD]);

        self::assertSame(422, $wrongPassword->status);
        self::assertSame(1, self::body($wrongPassword)['code']);
        self::assertSame($wrongPassword->body, $unknownAccount->body);
        self::assertNull($wrongPassword->header('Set-Cookie'));
    }

    public function testRepeatedFailuresAreThrottled(): void
    {
        for ($i = 0; $i < 6; ++$i) {
            self::assertSame(422, $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => 'wrong password!'])->status);
        }

        $throttled = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);

        self::assertSame(429, $throttled->status);
        self::assertContains($throttled->header('Retry-After'), ['1', '2']);
    }

    public function testInvalidBodiesAreRejected(): void
    {
        $response = $this->call('v1/access.login', ['email' => self::EMAIL]);

        self::assertSame(400, $response->status);
        self::assertSame([['pointer' => '/password', 'detail' => 'is required']], self::body($response)['errors']);
    }

    public function testRequestsFromForeignOriginsAreForbidden(): void
    {
        $response = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD], origin: 'https://evil.example');

        self::assertSame(403, $response->status);
        self::assertNull($response->header('Set-Cookie'));
    }

    public function testTheUserAdministrationNeedsASession(): void
    {
        $response = $this->call('v1/access.users.list', []);

        self::assertSame(401, $response->status);
        self::assertSame(['type' => 'about:blank', 'title' => 'Unauthorized', 'status' => 401, 'detail' => 'This operation needs a session.'], self::body($response));
    }

    public function testNobodyBlocksOrDemotesTheirOwnAccount(): void
    {
        $token = $this->login();
        $users = self::body($this->call('v1/access.users.list', [], $token))['users'];
        self::assertIsArray($users);
        self::assertIsArray($users[0]);
        $id = $users[0]['id'];

        $blocked = $this->call('v1/access.users.setBlocked', ['id' => $id, 'blocked' => true], $token);
        $demoted = $this->call('v1/access.users.setAdministrator', ['id' => $id, 'administrator' => false], $token);

        $ownAccount = ['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'Nobody changes the administration or block of their own account.', 'code' => 6];
        self::assertSame($ownAccount, self::body($blocked));
        self::assertSame($ownAccount, self::body($demoted));
    }

    public function testAnUnknownUserCannotBeChanged(): void
    {
        $response = $this->call('v1/access.users.setBlocked', ['id' => '00000000-0000-4000-8000-000000000000', 'blocked' => true], $this->login());

        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'No user has this ID.', 'code' => 2], self::body($response));
    }

    public function testGroupsAreGrantedOnlyPermissionsOfTheCatalog(): void
    {
        $token = $this->login();

        $refused = $this->call('v1/access.groupPermissions.set', ['group' => 'semesters.position:p-1', 'permissions' => ['nobody.nothing', 'access.users.administer']], $token);
        $granted = $this->call('v1/access.groupPermissions.set', ['group' => 'semesters.position:p-1', 'permissions' => ['access.users.view']], $token);

        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'A group cannot be granted nobody.nothing, access.users.administer.', 'code' => 4], self::body($refused));
        self::assertSame(200, $granted->status);
        self::assertSame(['access.users.view'], self::body($granted)['permissions']);
        self::assertSame(['access.users.view'], self::body($this->call('v1/access.groupPermissions.get', ['group' => 'semesters.position:p-1'], $token))['permissions']);
    }

    public function testAShownLinkSetsThePasswordOnceAndLogsIn(): void
    {
        $admin = $this->loginAs(self::EMAIL, self::PASSWORD);
        $benId = $this->createUser('ben@verein.example', 'Ben');

        $issued = $this->call('v1/access.passwordLinks.issue', ['id' => $benId, 'delivery' => 'show'], $admin);

        self::assertSame(200, $issued->status);
        self::assertSame('shown', self::body($issued)['outcome']);
        self::assertSame('activation', self::body($issued)['kind']);
        $url = self::body($issued)['url'];
        self::assertIsString($url);
        self::assertSame(1, preg_match('/^\/app\/password#([A-Za-z0-9_-]{43})$/', $url, $match), 'Without a configured origin, the link is a path.');
        $token = $match[1];
        self::assertSame(['kind' => 'activation', 'displayName' => 'Ben', 'email' => 'ben@verein.example'], self::body($this->call('v1/access.passwordLink.inspect', ['token' => $token])));

        $tooShort = $this->call('v1/access.passwordLink.use', ['token' => $token, 'password' => 'too short']);
        self::assertSame(422, $tooShort->status);
        self::assertSame(8, self::body($tooShort)['code']);

        $used = $this->call('v1/access.passwordLink.use', ['token' => $token, 'password' => 'a new passphrase for ben'], $admin);
        self::assertSame(200, $used->status);
        $benSession = self::token($used->header('Set-Cookie') ?? '');
        self::assertSame(['displayName' => 'Ben', 'email' => 'ben@verein.example'], self::body($this->call('v1/access.session.get', [], $benSession))['user']);
        self::assertNull(self::body($this->call('v1/access.session.get', [], $admin))['user'], 'The session the link was used in has ended.');

        $again = $this->call('v1/access.passwordLink.inspect', ['token' => $token]);
        self::assertSame(422, $again->status);
        self::assertSame(7, self::body($again)['code']);
        self::assertSame(200, $this->call('v1/access.login', ['email' => 'ben@verein.example', 'password' => 'a new passphrase for ben'])->status);
    }

    public function testAResetLinkEndsEverySessionOfTheAccount(): void
    {
        $admin = $this->loginAs(self::EMAIL, self::PASSWORD);
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $this->usePasswordLink($this->issueLink($benId, $admin), 'the first passphrase');
        $benSession = $this->loginAs('ben@verein.example', 'the first passphrase');

        $reset = $this->call('v1/access.passwordLinks.issue', ['id' => $benId, 'delivery' => 'show'], $admin);
        self::assertSame('reset', self::body($reset)['kind']);
        self::assertSame(200, $this->call('v1/access.login', ['email' => 'ben@verein.example', 'password' => 'the first passphrase'])->status, 'The password stays valid until the link is used.');
        $url = self::body($reset)['url'];
        self::assertIsString($url);
        $this->usePasswordLink(substr($url, strlen('/app/password#')), 'the second passphrase');

        self::assertNull(self::body($this->call('v1/access.session.get', [], $benSession))['user']);
        self::assertSame(422, $this->call('v1/access.login', ['email' => 'ben@verein.example', 'password' => 'the first passphrase'])->status);
    }

    public function testANewLinkCancelsTheOlderOne(): void
    {
        $admin = $this->loginAs(self::EMAIL, self::PASSWORD);
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $older = $this->issueLink($benId, $admin);

        $this->issueLink($benId, $admin);

        self::assertSame(7, self::body($this->call('v1/access.passwordLink.inspect', ['token' => $older]))['code']);
    }

    public function testRefusedLinksAreBusinessErrors(): void
    {
        $admin = $this->loginAs(self::EMAIL, self::PASSWORD);
        $benId = $this->createUser('ben@verein.example', 'Ben');

        self::assertSame(2, self::body($this->call('v1/access.passwordLinks.issue', ['id' => 'nobody', 'delivery' => 'show'], $admin))['code']);
        $mail = $this->call('v1/access.passwordLinks.issue', ['id' => $benId, 'delivery' => 'mail'], $admin);
        self::assertSame(422, $mail->status);
        self::assertSame(9, self::body($mail)['code'], 'Without a mail server, no link can be mailed.');
        self::assertSame(401, $this->call('v1/access.passwordLinks.issue', ['id' => $benId, 'delivery' => 'show'])->status);
        self::assertSame(7, self::body($this->call('v1/access.passwordLink.use', ['token' => str_repeat('A', 43), 'password' => 'a new passphrase for ben']))['code']);
    }

    public function testLinksForAdministratorsNeedAnAdministrator(): void
    {
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $rows = $this->persistence->fetchAll('SELECT id FROM access_user WHERE email = ?', [self::EMAIL]);
        self::assertIsArray($rows);
        $adminId = $rows[0]['id'] ?? null;
        self::assertIsString($adminId);
        $access = $this->facade(['access.passwordLinks.issue', 'access.users.manage', 'access.users.view']);

        $issued = $access->issuePasswordLink($benId, LinkDelivery::Show);
        self::assertInstanceOf(IssuedPasswordLink::class, $issued);
        self::assertSame(PasswordLinkPurpose::Activation, $issued->purpose);
        self::assertEquals(new IssuePasswordLinkDenied(false), $access->issuePasswordLink($adminId, LinkDelivery::Show));
    }

    public function testLinksLeadToTheFirstConfiguredOrigin(): void
    {
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('instance', ['origins' => ['https://verein.example', 'https://www.verein.example']]));
        $benId = $this->createUser('ben@verein.example', 'Ben');

        $issued = $this->facade([AccessPermission::PasswordLinksIssue->value])->issuePasswordLink($benId, LinkDelivery::Show);

        self::assertInstanceOf(IssuedPasswordLink::class, $issued);
        self::assertMatchesRegularExpression('/^https:\/\/verein\.example\/app\/password#[A-Za-z0-9_-]{43}$/', $issued->url ?? '');
    }

    public function testWithoutAMailServerNoLinkIsMailedAndTheOlderOneStaysValid(): void
    {
        $admin = $this->login();
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $older = $this->issueLink($benId, $admin);

        self::assertSame(['available' => false, 'reason' => 'mailNotConfigured'], self::body($this->call('v1/access.users.list', [], $admin))['linkMail']);
        $mail = $this->call('v1/access.passwordLinks.issue', ['id' => $benId, 'delivery' => 'mail'], $admin);

        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'No mail server is configured.', 'code' => 9], self::body($mail));
        self::assertSame(200, $this->call('v1/access.passwordLink.inspect', ['token' => $older])->status);
    }

    public function testWithoutAMainAddressNoLinkIsMailedAndTheOlderOneStaysValid(): void
    {
        $this->configureMail(self::mailpit());
        $admin = $this->login();
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $older = $this->issueLink($benId, $admin);

        self::assertSame(['available' => false, 'reason' => 'mainAddressMissing'], self::body($this->call('v1/access.users.list', [], $admin))['linkMail']);
        $mail = $this->call('v1/access.passwordLinks.issue', ['id' => $benId, 'delivery' => 'mail'], $admin);

        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'The instance has no main address, which links in mails need.', 'code' => 9], self::body($mail));
        self::assertSame(200, $this->call('v1/access.passwordLink.inspect', ['token' => $older])->status);
    }

    public function testAMailedLinkIsNotShownAndReplacesTheOlderOne(): void
    {
        $this->configureMail(self::mailpit());
        $this->writeMainAddress();
        $admin = $this->login();
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $older = $this->issueLink($benId, $admin);

        self::assertSame(['available' => true], self::body($this->call('v1/access.users.list', [], $admin))['linkMail']);
        $mailed = self::body($this->call('v1/access.passwordLinks.issue', ['id' => $benId, 'delivery' => 'mail'], $admin));

        self::assertSame(['mailed', 'activation', null], [$mailed['outcome'], $mailed['kind'], $mailed['url']]);
        self::assertArrayNotHasKey('reason', $mailed);
        self::assertSame(7, self::body($this->call('v1/access.passwordLink.inspect', ['token' => $older]))['code']);
        self::assertSame([['access', 'Dein Konto bei KCMS', '["ben@verein.example"]', 'sent']], $this->sendLog());
    }

    public function testWhenTheMailFailsTheLinkIsShownInstead(): void
    {
        // Nothing listens on the discard port of the container itself.
        $this->configureMail('127.0.0.1', 9);
        $this->writeMainAddress();
        $admin = $this->login();
        $benId = $this->createUser('ben@verein.example', 'Ben');

        $failed = self::body($this->call('v1/access.passwordLinks.issue', ['id' => $benId, 'delivery' => 'mail'], $admin));

        self::assertSame(['mailFailed', 'notDelivered'], [$failed['outcome'], $failed['reason']]);
        self::assertIsString($failed['url']);
        self::assertSame(1, preg_match('/^https:\/\/kcms\.test\/app\/password#([A-Za-z0-9_-]{43})$/', $failed['url'], $match));
        self::assertSame(200, $this->call('v1/access.passwordLink.inspect', ['token' => $match[1]])->status);
        self::assertSame([['access', 'Dein Konto bei KCMS', '["ben@verein.example"]', 'failed']], $this->sendLog());
    }

    public function testAShownResetLinkIsAnnouncedToTheAccountHolder(): void
    {
        $this->configureMail(self::mailpit());
        $admin = $this->login();
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $this->usePasswordLink($this->issueLink($benId, $admin), 'the first passphrase');
        self::assertSame([], $this->sendLog(), 'An activation link that is shown is not announced.');

        $this->issueLink($benId, $admin);

        self::assertSame([['access', 'Ein Link für dein Konto wurde erstellt', '["ben@verein.example"]', 'sent']], $this->sendLog());
    }

    public function testAnInvitationIsMailedWithoutItsLink(): void
    {
        $this->configureMail(self::mailpit());
        $this->writeMainAddress();
        $admin = $this->login();
        $benId = $this->createUser('ben@verein.example', 'Ben');

        $invitation = self::body($this->call('v1/access.users.sendInvitation', ['userId' => $benId], $admin))['invitation'];

        self::assertIsArray($invitation);
        self::assertSame(['status', 'expiresAt'], array_keys($invitation));
        self::assertSame('sent', $invitation['status']);
        self::assertSame([['access', 'Dein Konto bei KCMS', '["ben@verein.example"]', 'sent']], $this->sendLog());
    }

    public function testAFailedInvitationCarriesTheLinkForThoseWhoIssueLinks(): void
    {
        $this->configureMail('127.0.0.1', 9);
        $this->writeMainAddress();
        $admin = $this->login();
        $benId = $this->createUser('ben@verein.example', 'Ben');

        $invitation = self::body($this->call('v1/access.users.sendInvitation', ['userId' => $benId], $admin))['invitation'];

        self::assertIsArray($invitation);
        self::assertSame(['failed', 'notDelivered'], [$invitation['status'], $invitation['reason']]);
        self::assertMatchesRegularExpression('/^https:\/\/kcms\.test\/app\/password#[A-Za-z0-9_-]{43}$/', is_string($invitation['link']) ? $invitation['link'] : '');
        self::assertArrayHasKey('expiresAt', $invitation);
    }

    public function testWithoutMailAnInvitationIssuesALinkOnlyForThoseWhoIssueLinks(): void
    {
        $admin = $this->login();
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $older = $this->issueLink($benId, $admin);

        $manager = $this->facade([AccessPermission::ManageUsers->value])->sendInvitation($benId);
        self::assertEquals(new InvitationOutcome(InvitationStatus::Unavailable, LinkMailProblem::MailNotConfigured, null, null), $manager);
        self::assertSame(200, $this->call('v1/access.passwordLink.inspect', ['token' => $older])->status, 'Nothing changed, so the older link stays valid.');

        $invitation = self::body($this->call('v1/access.users.sendInvitation', ['userId' => $benId], $admin))['invitation'];
        self::assertIsArray($invitation);
        self::assertSame(['unavailable', 'mailNotConfigured'], [$invitation['status'], $invitation['reason']]);
        self::assertMatchesRegularExpression('/^\/app\/password#[A-Za-z0-9_-]{43}$/', is_string($invitation['link']) ? $invitation['link'] : '');
        self::assertSame(7, self::body($this->call('v1/access.passwordLink.inspect', ['token' => $older]))['code']);
    }

    public function testADelegatedInvitationNeverCarriesTheLink(): void
    {
        $this->configureMail('127.0.0.1', 9);
        $this->writeMainAddress();
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-handler'), ['access.users.view']));
        $access = $this->facade([], $security);

        $outcome = $security->delegate(AccessPermission::ViewUsers, [AccessPermission::ManageUsers], static fn (): mixed => $access->sendInvitation($benId));

        self::assertInstanceOf(InvitationOutcome::class, $outcome);
        self::assertSame([InvitationStatus::Failed, LinkMailProblem::NotDelivered, null, null], [$outcome->status, $outcome->problem, $outcome->url, $outcome->expiresAt]);
    }

    public function testOnlyAccountsWithoutAPasswordAreInvited(): void
    {
        $admin = $this->login();
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $this->usePasswordLink($this->issueLink($benId, $admin), 'the first passphrase');
        $caraId = $this->createUser('cara@verein.example', 'Cara');
        self::assertSame(200, $this->call('v1/access.users.setBlocked', ['id' => $caraId, 'blocked' => true], $admin)->status);

        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'The account has a password already.', 'code' => 10], self::body($this->call('v1/access.users.sendInvitation', ['userId' => $benId], $admin)));
        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'The account is blocked.', 'code' => 11], self::body($this->call('v1/access.users.sendInvitation', ['userId' => $caraId], $admin)));
        self::assertSame(2, self::body($this->call('v1/access.users.sendInvitation', ['userId' => 'nobody'], $admin))['code']);
        self::assertSame(401, $this->call('v1/access.users.sendInvitation', ['userId' => $benId])->status);
    }

    public function testAForgottenPasswordIsResetWithTheMailedLink(): void
    {
        $this->configureMail(self::mailpit());
        $this->writeMainAddress();
        $email = self::uniqueAddress();
        $this->createUser($email, 'Ben');

        $requested = $this->call('v1/access.passwordReset.request', ['email' => strtoupper($email)]);

        self::assertSame(200, $requested->status);
        self::assertSame('{}', $requested->body);
        self::assertSame([['access', 'Passwort zurücksetzen', json_encode([$email]), 'sent']], $this->sendLog());
        self::assertSame(1, preg_match('/https:\/\/kcms\.test\/app\/password#([A-Za-z0-9_-]{43})/', self::mailpitText($email), $match));
        self::assertSame(['kind' => 'reset', 'displayName' => 'Ben', 'email' => $email], self::body($this->call('v1/access.passwordLink.inspect', ['token' => $match[1]])));
        $this->usePasswordLink($match[1], 'the new passphrase');
        $this->loginAs($email, 'the new passphrase');
    }

    public function testUnknownAddressesGetTheSameAnswerWithoutAMail(): void
    {
        $this->configureMail(self::mailpit());
        $this->writeMainAddress();

        $known = $this->call('v1/access.passwordReset.request', ['email' => self::EMAIL]);
        $unknown = $this->call('v1/access.passwordReset.request', ['email' => 'nobody@verein.example']);

        self::assertSame([200, '{}'], [$known->status, $known->body]);
        self::assertSame([$known->status, $known->body], [$unknown->status, $unknown->body]);
        self::assertSame([['access', 'Passwort zurücksetzen', json_encode([self::EMAIL]), 'sent']], $this->sendLog());
    }

    public function testAnAddressGetsAtMostThreeResetMailsAnHour(): void
    {
        $this->configureMail(self::mailpit());
        $this->writeMainAddress();

        for ($i = 0; $i < 4; ++$i) {
            self::assertSame(200, $this->call('v1/access.passwordReset.request', ['email' => self::EMAIL])->status);
        }

        self::assertCount(3, $this->sendLog(), 'The fourth request is answered alike and sends nothing.');
    }

    public function testLoginAddressesAreReadByAccountId(): void
    {
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $caraId = $this->createUser('cara@verein.example', 'Cara');
        self::assertNull($this->facade([AccessPermission::AdministerUsers->value])->setBlocked($caraId, true));
        $access = $this->facade([AccessPermission::ViewUsers->value]);

        self::assertEquals(
            [$benId => 'ben@verein.example', $caraId => 'cara@verein.example'],
            $access->loginAddresses([$benId, $caraId, '00000000-0000-4000-8000-000000000000']),
            'A blocked account keeps its address; unknown IDs are left out.',
        );
        self::assertSame([], $access->loginAddresses([]));
        self::assertInstanceOf(LoginAddressesDenied::class, $this->facade([])->loginAddresses([$benId]));
    }

    public function testRepeatedResetRequestsFromOneClientAreThrottled(): void
    {
        $this->configureMail(self::mailpit());
        $this->writeMainAddress();
        for ($i = 0; $i < 6; ++$i) {
            self::assertSame(200, $this->call('v1/access.passwordReset.request', ['email' => "user{$i}@verein.example"])->status);
        }

        $throttled = $this->call('v1/access.passwordReset.request', ['email' => self::EMAIL]);

        self::assertSame(429, $throttled->status);
        self::assertContains($throttled->header('Retry-After'), ['1', '2']);
        self::assertSame([], $this->sendLog());
    }

    public function testWithoutMailNoResetCanBeRequested(): void
    {
        $withoutServer = $this->call('v1/access.passwordReset.request', ['email' => self::EMAIL]);
        $this->configureMail(self::mailpit());
        $withoutMainAddress = $this->call('v1/access.passwordReset.request', ['email' => 'nobody@verein.example']);

        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'No mail server is configured.', 'code' => 9], self::body($withoutServer));
        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'The instance has no main address, which links in mails need.', 'code' => 9], self::body($withoutMainAddress));
        self::assertSame([], $this->sendLog());
    }

    private function login(): string
    {
        return self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');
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

    /**
     * The Access facade of a user who holds exactly these permissions,
     * or of the principal of the given security.
     *
     * @param list<string> $permissions
     */
    private function facade(array $permissions, ?Security $security = null): AccessFacade
    {
        $kernel = $this->kernel();
        if (null === $security) {
            $security = new Security(new NullLogger());
            $security->authenticate(Principal::user(TestUserReference::of('u-issuer'), $permissions));
        }

        $mailer = $kernel->mailer();
        self::assertNotNull($mailer);

        return new AccessFacade($this->persistence, $kernel->clock(), $security, new NullLogger(), $kernel->configuration(), $mailer, AccessPermission::cases(), [], new FixedParallelRequestLimit());
    }

    private function createUser(string $email, string $displayName): string
    {
        $id = $this->facade([AccessPermission::ManageUsers->value])->createUser($email, $displayName);
        self::assertIsString($id);

        return $id;
    }

    private function loginAs(string $email, string $password): string
    {
        return self::token($this->call('v1/access.login', ['email' => $email, 'password' => $password])->header('Set-Cookie') ?? '');
    }

    /**
     * @return string the token of the shown link
     */
    private function issueLink(string $userId, string $session): string
    {
        $url = self::body($this->call('v1/access.passwordLinks.issue', ['id' => $userId, 'delivery' => 'show'], $session))['url'];
        self::assertIsString($url);

        return substr($url, strlen('/app/password#'));
    }

    private function usePasswordLink(string $token, string $password): void
    {
        self::assertSame(200, $this->call('v1/access.passwordLink.use', ['token' => $token, 'password' => $password])->status);
    }

    /**
     * The Mailpit of the compose environment, which accepts every mail.
     */
    private static function mailpit(): string
    {
        $host = getenv('MAIL_HOST');

        return is_string($host) && '' !== $host ? $host : 'mailpit';
    }

    /**
     * A recipient no other test or run has used, so its mail is the only
     * one Mailpit has for it.
     */
    private static function uniqueAddress(): string
    {
        return 'reset-'.bin2hex(random_bytes(6)).'@verein.example';
    }

    /**
     * The text of the one mail Mailpit received for the recipient,
     * through its HTTP API.
     */
    private static function mailpitText(string $recipient): string
    {
        $api = 'http://'.self::mailpit().':8025/api/v1/';
        $search = json_decode((string) file_get_contents($api.'search?query='.rawurlencode('to:"'.$recipient.'"')), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($search);
        self::assertSame(1, $search['messages_count'] ?? null);
        self::assertIsArray($search['messages']);
        self::assertIsArray($search['messages'][0]);
        $id = $search['messages'][0]['ID'] ?? null;
        self::assertIsString($id);
        $message = json_decode((string) file_get_contents($api.'message/'.rawurlencode($id)), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($message);
        self::assertIsString($message['Text']);

        return $message['Text'];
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
