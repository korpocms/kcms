<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\AccessRegistrationInvitations;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\SendInvitationRefused;
use Kcms\Features\Registration\Domain\Extensions\AvailabilityFailure;
use Kcms\Features\Registration\Domain\Extensions\InvitationProblem;
use Kcms\Features\Registration\Domain\Extensions\InviteFailure;
use Kcms\Features\Registration\Domain\Extensions\MailAvailability;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FixedParallelRequestLimit;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * Inviting the account of an accepted request through Access: the
 * handler is lent access.users.manage alone, never the permission to
 * see links (ADR 027, ADR 030). Outcomes of a working database are
 * checked in RegistrationApiTest.
 *
 * @internal
 *
 * @coversNothing
 */
final class AccessRegistrationInvitationsTest extends TestCase
{
    private string $dataDirectory;

    private InstallationPaths $paths;

    private RecordingLogger $securityLog;

    private RecordingLogger $log;

    protected function setUp(): void
    {
        $this->dataDirectory = sys_get_temp_dir().'/kcms-invitations-'.bin2hex(random_bytes(4));
        $this->paths = ConfigurationFixtures::paths('/code', $this->dataDirectory, 'test');
        $this->securityLog = new RecordingLogger();
        $this->log = new RecordingLogger();
    }

    protected function tearDown(): void
    {
        @unlink($this->dataDirectory.'/config/mail.php');
        @unlink($this->dataDirectory.'/config/instance.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
    }

    public function testTheHandlerIsLentOnlyThePermissionToManageAccounts(): void
    {
        $invitations = $this->invitations(['registration.requests.manage']);

        self::assertSame(InviteFailure::Failed, $invitations->invite('u-new'));
        self::assertEquals(new MailAvailability(InvitationProblem::MailNotConfigured), $invitations->availability());

        $grants = array_values(array_map(
            static fn (array $record): mixed => $record['context']['grants'] ?? null,
            array_filter($this->securityLog->records, static fn (array $record): bool => 'Permissions delegated' === $record['message']),
        ));
        self::assertSame([['access.users.manage', 'access.users.view'], ['access.users.manage', 'access.users.view']], $grants, 'access.passwordLinks.issue is never lent.');
    }

    public function testAnInvitationThatIssuedNoLinkIsLogged(): void
    {
        self::assertSame(InviteFailure::Failed, $this->invitations(['registration.requests.manage'])->invite('u-new'));

        self::assertSame(['Inviting the account of an accepted request failed'], $this->log->messages());
        self::assertSame(SendInvitationRefused::DatabaseFailed, $this->log->records[0]['context']['failure'] ?? null);
    }

    public function testWithoutThePermissionToHandleRequestsNothingIsLent(): void
    {
        $invitations = $this->invitations([]);

        self::assertSame(InviteFailure::Denied, $invitations->invite('u-new'));
        self::assertEquals(new AvailabilityFailure(false), $invitations->availability());
        self::assertNotContains('Permissions delegated', $this->securityLog->messages());
    }

    public function testMailWithAMainAddressMakesInvitationsAvailable(): void
    {
        MailFixtures::configure($this->paths);
        self::assertNull(new ConfigurationStore($this->paths->configDirectory())->write('instance', ['origins' => ['https://verein.example']]));

        self::assertEquals(new MailAvailability(null), $this->invitations(['registration.requests.manage'])->availability());
    }

    public function testMailWithoutAMainAddressIsUnavailable(): void
    {
        MailFixtures::configure($this->paths);

        self::assertEquals(new MailAvailability(InvitationProblem::MainAddressMissing), $this->invitations(['registration.requests.manage'])->availability());
    }

    /**
     * Invitations through an Access facade whose database is unreachable.
     *
     * @param list<string> $permissions
     */
    private function invitations(array $permissions): AccessRegistrationInvitations
    {
        $security = new Security($this->securityLog);
        $security->authenticate(Principal::user(TestUserReference::of('u-handler'), $permissions));
        $access = new AccessFacade(
            new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true),
            new FrozenClock(),
            $security,
            new NullLogger(),
            new InstallationConfiguration($this->paths, new ConfigurationStore($this->paths->configDirectory())),
            MailFixtures::mailer($this->paths, new RecordingTransport()),
            [],
            [],
            new FixedParallelRequestLimit(),
        );

        return new AccessRegistrationInvitations($access, $security, $this->log);
    }
}
