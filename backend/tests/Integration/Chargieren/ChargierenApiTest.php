<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Chargieren;

use Kcms\App\Composition\Kernel;
use Kcms\App\Workflows\ChargierenOrganizationReferences;
use Kcms\App\Workflows\MembersChargierenDirectory;
use Kcms\App\Workflows\OrganizationsHostDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Chargieren\DataAccess\SqlDateStore;
use Kcms\Features\Chargieren\Domain\Ports\AddParticipantsFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\DateRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\DateSelection;
use Kcms\Features\Chargieren\Domain\PublicApi\DateView;
use Kcms\Features\Chargieren\Domain\PublicApi\HostView;
use Kcms\Features\Chargieren\Domain\PublicApi\ListDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\ListedDateView;
use Kcms\Features\Chargieren\Domain\PublicApi\MemberView;
use Kcms\Features\Chargieren\Domain\PublicApi\SignOffRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\SignUpRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\VisitsDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\VisitsView;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationRefused;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Chargieren\Fakes\StubDirectories;
use Kcms\Tests\Unit\Features\Organizations\Fakes\StubReferences;
use Psr\Log\NullLogger;

/**
 * Chargiertermine through the kernel against the database (PRD 016).
 * Every API response is checked against the bundled spec. The test removes
 * the rows it creates, so the development data survives.
 *
 * @internal
 *
 * @coversNothing
 */
final class ChargierenApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'admin@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string HOST = 'e0e00000-0000-4000-8000-000000000101';

    private const string NAMESAKE = 'e0e00000-0000-4000-8000-000000000102';

    /** The names of the dates the test saves all start with this. */
    private const string NAME_PREFIX = 'Testtermin';

    /** @var list<string> */
    private array $memberIds = [];

    private string $dataDirectory;

    private string $token = '';

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeTestRows();
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-chargieren-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Admin', self::PASSWORD));
        $login = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        preg_match('/^__Host-kcms-session=([^;]+);/', $login->header('Set-Cookie') ?? '', $match);
        $this->token = $match[1] ?? '';
    }

    protected function tearDown(): void
    {
        $this->removeTestRows();
        $this->restoreAccessRows();
        $connection = $this->persistence->connection();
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

    public function testEveryOperationNeedsASession(): void
    {
        self::assertSame(401, $this->call('v1/chargieren.list', ['from' => '2027-05-01', 'to' => '2027-06-01'])->status);
        self::assertSame(401, $this->call('v1/chargieren.get', ['slug' => 'unknown'])->status);
        self::assertSame(401, $this->call('v1/chargieren.save', self::fields())->status);
        self::assertSame(401, $this->call('v1/chargieren.delete', ['id' => 'unknown'])->status);
        self::assertSame(401, $this->call('v1/chargieren.choices', [])->status);
        self::assertSame(401, $this->call('v1/chargieren.visits', ['hostId' => self::HOST])->status);
        self::assertSame(401, $this->call('v1/chargieren.signUp', ['id' => 'unknown'])->status);
        self::assertSame(401, $this->call('v1/chargieren.signOff', ['id' => 'unknown'])->status);
        self::assertSame(401, $this->call('v1/chargieren.addParticipants', ['id' => 'unknown', 'memberIds' => ['unknown']])->status);
        self::assertSame(401, $this->call('v1/chargieren.removeParticipant', ['id' => 'unknown', 'memberId' => 'unknown'])->status);
    }

    public function testADateIsCreatedReadChangedCancelledAndDeleted(): void
    {
        $this->host();
        $created = self::body($this->save(['hostId' => self::HOST, 'location' => ' Festsaal ', 'dressCode' => 'Vollwichs']));

        $id = $created['id'] ?? null;
        self::assertIsString($id);
        self::assertSame([
            'id' => $id,
            'slug' => '2027-05-15-testtermin-stiftungsfest',
            'date' => '2027-05-15',
            'name' => 'Testtermin Stiftungsfest',
            'startsAt' => '2027-05-15T17:00:00Z',
            'endsAt' => '2027-05-15T21:59:59Z',
            'timeZone' => 'Europe/Berlin',
            'isAllDay' => false,
            'location' => 'Festsaal',
            'dressCode' => 'Vollwichs',
            'host' => ['id' => self::HOST, 'name' => 'KStV Testkorporation Bonn'],
            'isCancelled' => false,
            'participants' => [],
            'ownMemberId' => null,
            'canManage' => true,
        ], $created);
        self::assertSame($created, self::body($this->get('2027-05-15-testtermin-stiftungsfest')));

        $changed = self::body($this->save(['id' => $id, 'name' => 'Testtermin Kommers', 'startsAt' => '2027-06-04T22:00:00Z', 'isAllDay' => true, 'isCancelled' => true]));

        self::assertSame(
            ['2027-05-15-testtermin-stiftungsfest', '2027-06-05', 'Testtermin Kommers', '2027-06-04T22:00:00Z', '2027-06-04T22:00:00Z', true, '', null, true],
            [$changed['slug'] ?? null, $changed['date'] ?? null, $changed['name'] ?? null, $changed['startsAt'] ?? null, $changed['endsAt'] ?? null, $changed['isAllDay'] ?? null, $changed['location'] ?? null, $changed['host'], $changed['isCancelled'] ?? null],
            'The slug stays, and every other field is replaced.',
        );
        self::assertSame($changed, self::body($this->get('2027-05-15-testtermin-stiftungsfest')));
        self::assertSame(['2027-06-05 00:00:00', 1], array_values((array) $this->persistence->connection()->fetchAssociative('SELECT starts_at, sequence FROM chargieren_date WHERE id = ?', [$id])));

        self::assertSame(200, $this->call('v1/chargieren.delete', ['id' => $id], $this->token)->status);
        self::assertRefused(1, $this->get('2027-05-15-testtermin-stiftungsfest'));
        self::assertRefused(1, $this->call('v1/chargieren.delete', ['id' => $id], $this->token));
    }

    public function testInvalidDatesAreRefused(): void
    {
        self::assertRefused(1, $this->save(['id' => 'unknown']));
        self::assertRefused(2, $this->save(['name' => '   ']));
        self::assertRefused(3, $this->save(['hostId' => 'unknown']));
        self::assertSame(400, $this->save(['startsAt' => 'tomorrow'])->status);
        self::assertSame(400, $this->save(['name' => self::NAME_PREFIX.str_repeat('x', 191)])->status, 'Longer than the column.');
        self::assertSame(400, $this->save(['location' => str_repeat('x', 201)])->status);
        self::assertSame(400, $this->save(['dressCode' => str_repeat('x', 101)])->status);
        self::assertSame(200, $this->save(['name' => self::NAME_PREFIX.str_repeat('ü', 190), 'location' => str_repeat('ü', 200), 'dressCode' => str_repeat('ü', 100)])->status, 'As long as the columns.');
    }

    public function testTheChoicesNameTheRegisterAndTheMembers(): void
    {
        $this->host();
        $member = $this->member('Bernd', 'Bursch');
        $former = $this->member('Otto', 'Ausgetreten');
        self::assertSame(200, $this->call('v1/members.dates.save', ['memberId' => $former, 'leftAt' => '2020-03-01', 'diedAt' => null], $this->token)->status);

        $choices = self::body($this->call('v1/chargieren.choices', [], $this->token));

        self::assertContains(['id' => self::HOST, 'name' => 'KStV Testkorporation Bonn'], (array) ($choices['hosts'] ?? null));
        self::assertContains(['memberId' => $member, 'name' => 'Bernd Bursch'], (array) ($choices['members'] ?? null));
        self::assertNotContains(['memberId' => $former, 'name' => 'Otto Ausgetreten'], (array) ($choices['members'] ?? null), 'Who left cannot be chosen.');
    }

    public function testHostsOfTheSameNameSayWhoIsNoLongerActive(): void
    {
        $this->host();
        $this->host(self::NAMESAKE, 'dissolved');

        $choices = self::body($this->call('v1/chargieren.choices', [], $this->token));

        self::assertContains(['id' => self::HOST, 'name' => 'KStV Testkorporation Bonn'], (array) ($choices['hosts'] ?? null));
        self::assertContains(['id' => self::NAMESAKE, 'name' => 'KStV Testkorporation Bonn (aufgelöst)'], (array) ($choices['hosts'] ?? null));

        $this->persistence->connection()->executeStatement('DELETE FROM organizations_organization WHERE id = ?', [self::HOST]);
        $alone = self::body($this->call('v1/chargieren.choices', [], $this->token));
        self::assertContains(['id' => self::NAMESAKE, 'name' => 'KStV Testkorporation Bonn'], (array) ($alone['hosts'] ?? null), 'A name of its own stays as it is.');
    }

    public function testAViewerSeesTheNamesWithoutTheirPermissions(): void
    {
        $this->host();
        $date = self::body($this->save(['hostId' => self::HOST]));
        $own = $this->member('Fritz', 'Fux');
        $other = $this->member('Bernd', 'Bursch');
        foreach ([$own, $other, 'deleted-member'] as $member) {
            $this->persistence->connection()->executeStatement('INSERT INTO chargieren_participant (date_id, member_id) VALUES (?, ?)', [$date['id'] ?? null, $member]);
        }

        $view = $this->facade(['chargieren.view'], $own)->date('2027-05-15-testtermin-stiftungsfest');

        self::assertInstanceOf(DateView::class, $view);
        self::assertEquals(new HostView(self::HOST, 'KStV Testkorporation Bonn'), $view->host);
        self::assertEqualsCanonicalizing([new MemberView($own, 'Fritz Fux'), new MemberView($other, 'Bernd Bursch')], $view->participants, 'A deleted member is left out.');
        self::assertSame([$own, false], [$view->ownMemberId, $view->canManage]);
        self::assertSame(DateRefused::UnknownDate, $this->facade([], $own)->date('2027-05-15-testtermin-stiftungsfest'), 'A hidden date answers like a missing one.');

        $this->persistence->connection()->executeStatement('DELETE FROM organizations_organization WHERE id = ?', [self::HOST]);
        $hostless = $this->facade(['chargieren.view'])->date('2027-05-15-testtermin-stiftungsfest');
        self::assertInstanceOf(DateView::class, $hostless);
        self::assertNull($hostless->host, 'A host that no longer exists reads as none.');
    }

    public function testTheVisitsOfAHostAreListedNewestFirst(): void
    {
        $this->host();
        $old = self::body($this->save(['name' => 'Testtermin 123', 'startsAt' => '2025-05-17T17:00:00Z', 'hostId' => self::HOST]));
        $coming = self::body($this->save(['name' => 'Testtermin 125', 'startsAt' => '2027-05-14T22:00:00Z', 'isAllDay' => true, 'hostId' => self::HOST]));
        $cancelled = self::body($this->save(['name' => 'Testtermin Kneipe', 'startsAt' => '2026-01-17T18:00:00Z', 'isCancelled' => true, 'hostId' => self::HOST]));
        self::assertSame(200, $this->save(['name' => 'Testtermin ohne Gastgeber'])->status);
        foreach ([[$old, 'm-1'], [$old, 'm-2'], [$cancelled, 'm-1']] as [$date, $member]) {
            $this->persistence->connection()->executeStatement('INSERT INTO chargieren_participant (date_id, member_id) VALUES (?, ?)', [$date['id'] ?? null, $member]);
        }

        self::assertSame(
            [
                'timeZone' => 'Europe/Berlin',
                'visits' => [
                    ['id' => $coming['id'] ?? null, 'slug' => '2027-05-15-testtermin-125', 'date' => '2027-05-15', 'name' => 'Testtermin 125', 'isCancelled' => false, 'participantCount' => 0],
                    ['id' => $cancelled['id'] ?? null, 'slug' => '2026-01-17-testtermin-kneipe', 'date' => '2026-01-17', 'name' => 'Testtermin Kneipe', 'isCancelled' => true, 'participantCount' => 1],
                    ['id' => $old['id'] ?? null, 'slug' => '2025-05-17-testtermin-123', 'date' => '2025-05-17', 'name' => 'Testtermin 123', 'isCancelled' => false, 'participantCount' => 2],
                ],
            ],
            self::body($this->call('v1/chargieren.visits', ['hostId' => self::HOST], $this->token)),
        );
        self::assertSame([], self::body($this->call('v1/chargieren.visits', ['hostId' => 'unknown'], $this->token))['visits'] ?? null);
        self::assertSame(400, $this->call('v1/chargieren.visits', ['hostId' => ''], $this->token)->status);

        $visits = $this->facade(['chargieren.view'])->visits(self::HOST);
        self::assertInstanceOf(VisitsView::class, $visits);
        self::assertCount(3, $visits->visits);
        self::assertEquals(new VisitsDenied(false), $this->facade(['organizations.view', 'organizations.manage'])->visits(self::HOST), 'The register alone does not show the visits.');
    }

    public function testAHostStaysInTheRegisterWhileADateNamesIt(): void
    {
        $this->host();
        $date = self::body($this->save(['hostId' => self::HOST, 'startsAt' => '2020-05-15T17:00:00Z', 'isCancelled' => true]));

        self::assertRefused(7, $this->call('v1/organizations.delete', ['id' => self::HOST], $this->token));
        self::assertSame(DeleteOrganizationRefused::StillReferenced, $this->register(['organizations.manage'])->delete(self::HOST), 'Also for who may not see Chargiertermine.');

        self::assertSame(200, $this->call('v1/chargieren.delete', ['id' => $date['id'] ?? null], $this->token)->status);
        self::assertSame(200, $this->call('v1/organizations.delete', ['id' => self::HOST], $this->token)->status);
    }

    public function testManagersAddAndRemoveParticipants(): void
    {
        $id = $this->savedId();
        [$fritz, $bernd, $otto] = [$this->member('Fritz', 'Fux'), $this->member('Bernd', 'Bursch'), $this->member('Otto', 'Ausgetreten')];
        $add = fn (array $members, ?string $date = null): Response => $this->call('v1/chargieren.addParticipants', ['id' => $date ?? $id, 'memberIds' => $members], $this->token);

        $added = self::body($add([$fritz, $otto]));
        self::assertEqualsCanonicalizing([['memberId' => $fritz, 'name' => 'Fritz Fux'], ['memberId' => $otto, 'name' => 'Otto Ausgetreten']], $added['participants'] ?? null);
        self::assertSame($added, self::body($this->get('2027-05-15-testtermin-stiftungsfest')), 'The answer is the date as get returns it.');

        self::assertSame(200, $this->call('v1/members.dates.save', ['memberId' => $otto, 'leftAt' => '2020-03-01', 'diedAt' => null], $this->token)->status);
        self::assertRefused(5, $add([$bernd, 'unknown']));
        self::assertRefused(5, $add([$bernd, $otto]));
        self::assertRefused(1, $add([$bernd], 'unknown'));
        self::assertSame(400, $add([])->status);
        self::assertEqualsCanonicalizing([$fritz, $otto], $this->participants($id), 'All or nobody, and who left stays recorded.');

        self::assertCount(3, (array) (self::body($add([$bernd, $fritz]))['participants'] ?? null), 'Who takes part already stays.');
        self::assertSame(0, $this->sequence($id), 'Participation does not change the date.');

        self::assertSame(200, $this->save(['id' => $id, 'isCancelled' => true])->status);
        self::assertRefused(6, $add([$bernd]));
        $removed = $this->call('v1/chargieren.removeParticipant', ['id' => $id, 'memberId' => $otto], $this->token);
        self::assertCount(2, (array) (self::body($removed)['participants'] ?? null), 'Removing works on a cancelled date.');
        self::assertSame(200, $this->call('v1/chargieren.removeParticipant', ['id' => $id, 'memberId' => $otto], $this->token)->status);
        self::assertRefused(1, $this->call('v1/chargieren.removeParticipant', ['id' => 'unknown', 'memberId' => $otto], $this->token));
        self::assertEqualsCanonicalizing([$fritz, $bernd], $this->participants($id));
    }

    public function testAnAccountWithoutAMemberCannotSignUp(): void
    {
        $id = $this->savedId();

        self::assertRefused(4, $this->call('v1/chargieren.signUp', ['id' => $id], $this->token));
        self::assertRefused(4, $this->call('v1/chargieren.signOff', ['id' => $id], $this->token));
    }

    public function testAViewerSignsUpAndOff(): void
    {
        $id = $this->savedId(['startsAt' => '2019-05-15T17:00:00.000Z']);
        $own = $this->member('Fritz', 'Fux');
        $facade = $this->facade(['chargieren.view'], $own);

        $signedUp = $facade->signUp($id);
        self::assertInstanceOf(DateView::class, $signedUp, 'Also for a past date.');
        self::assertEquals([new MemberView($own, 'Fritz Fux')], $signedUp->participants);
        self::assertEquals($signedUp, $facade->signUp($id), 'Twice is fine.');
        self::assertSame([$own], $this->participants($id));
        self::assertSame(SignUpRefused::UnknownDate, $facade->signUp('unknown'));
        self::assertSame(SignUpRefused::UnknownDate, $this->facade([], $own)->signUp($id), 'A hidden date answers like a missing one.');
        self::assertSame(SignOffRefused::UnknownDate, $this->facade([], $own)->signOff($id));

        self::assertSame(200, $this->save(['id' => $id, 'isCancelled' => true])->status);
        $signedOff = $facade->signOff($id);
        self::assertInstanceOf(DateView::class, $signedOff, 'Signing off works on a cancelled date.');
        self::assertSame([], $signedOff->participants);
        self::assertSame(SignUpRefused::Cancelled, $facade->signUp($id));
        self::assertSame([], $this->participants($id));
        self::assertSame(1, $this->sequence($id), 'Only cancelling changed the date.');
    }

    public function testAddingWhatAnotherRequestAddedMeanwhileChangesNothing(): void
    {
        $id = $this->savedId();
        $store = new SqlDateStore($this->persistence, new NullLogger());

        // The store never looks first, so it meets the row as a request does that lost the race.
        self::assertNull($store->addParticipants($id, ['m-2']));
        self::assertNull($store->addParticipants($id, ['m-1', 'm-2', 'm-1']));
        self::assertSame(['m-1', 'm-2'], $this->participants($id));
        self::assertSame(AddParticipantsFailure::UnknownDate, $store->addParticipants('deleted', ['m-1']), 'A date deleted meanwhile is unknown.');
    }

    public function testTheListHoldsTheDatesOfARangeOfDays(): void
    {
        $this->host();
        // In May, midnight in Berlin is 22:00 UTC of the day before.
        $this->saved(['name' => 'Testtermin davor', 'startsAt' => '2191-04-30T21:59:59Z']);
        $this->saved(['name' => 'Testtermin danach', 'startsAt' => '2191-05-31T22:00:00Z']);
        $this->saved(['name' => 'Testtermin ganztägig davor', 'startsAt' => '2191-04-29T22:00:00Z', 'isAllDay' => true]);
        $this->saved(['name' => 'Testtermin ganztägig danach', 'startsAt' => '2191-05-31T22:00:00Z', 'isAllDay' => true]);
        $last = $this->saved(['name' => 'Testtermin abends', 'startsAt' => '2191-05-31T21:59:00Z', 'hostId' => self::HOST, 'location' => 'Festsaal', 'dressCode' => 'Vollwichs']);
        $lastAllDay = $this->saved(['name' => 'Testtermin ganztägig zuletzt', 'startsAt' => '2191-05-30T22:00:00Z', 'isAllDay' => true, 'isCancelled' => true]);
        $first = $this->saved(['name' => 'Testtermin nachts', 'startsAt' => '2191-04-30T22:00:00Z']);
        $firstAllDay = $this->saved(['name' => 'Testtermin ganztägig zuerst', 'startsAt' => '2191-04-30T22:00:00Z', 'isAllDay' => true]);

        $list = self::body($this->listed('2191-05-01', '2191-06-01'));

        $dates = (array) ($list['dates'] ?? null);
        self::assertSame(
            [[$firstAllDay, '2191-05-01'], [$first, '2191-05-01'], [$lastAllDay, '2191-05-31'], [$last, '2191-05-31']],
            array_map(static fn (mixed $date): array => [self::list($date)['id'] ?? null, self::list($date)['date'] ?? null], $dates),
        );
        self::assertSame([
            'id' => $last,
            'slug' => '2191-05-31-testtermin-abends',
            'date' => '2191-05-31',
            'name' => 'Testtermin abends',
            'startsAt' => '2191-05-31T21:59:00Z',
            'endsAt' => '2191-05-31T21:59:59Z',
            'isAllDay' => false,
            'location' => 'Festsaal',
            'dressCode' => 'Vollwichs',
            'host' => ['id' => self::HOST, 'name' => 'KStV Testkorporation Bonn'],
            'isCancelled' => false,
            'participantCount' => 0,
            'isParticipant' => false,
        ], $dates[3] ?? null);
        self::assertTrue(self::list($dates[2] ?? null)['isCancelled'] ?? null, 'A cancelled date is listed.');
        self::assertSame(['Europe/Berlin', '2191-06-01', true], [$list['timeZone'] ?? null, $list['lastDay'] ?? null, $list['canManage'] ?? null]);

        self::assertRefused(7, $this->listed('2191-06-01', '2191-05-01'));
        self::assertRefused(7, $this->listed('2191-01-01', '2192-02-06'));
        self::assertSame(400, $this->listed('2191-02-30', '2191-03-01')->status);
    }

    public function testTheListSaysWhereTheCallerTakesPart(): void
    {
        $this->host();
        $own = $this->member('Fritz', 'Fux');
        $other = $this->member('Bernd', 'Bursch');
        $both = $this->saved(['startsAt' => '1911-05-15T17:00:00Z', 'hostId' => self::HOST]);
        $others = $this->saved(['startsAt' => '1911-05-16T17:00:00Z']);
        $nobody = $this->saved(['startsAt' => '1911-05-17T17:00:00Z']);
        foreach ([[$both, $own], [$both, $other], [$others, $other]] as $participant) {
            $this->persistence->connection()->executeStatement('INSERT INTO chargieren_participant (date_id, member_id) VALUES (?, ?)', $participant);
        }

        $list = $this->facade(['chargieren.view'], $own)->list('1911-05-01', '1911-06-01');

        self::assertInstanceOf(DateSelection::class, $list);
        self::assertSame([[$both, 2, true], [$others, 1, false], [$nobody, 0, false]], self::participation($list));
        self::assertEquals(new HostView(self::HOST, 'KStV Testkorporation Bonn'), $list->dates[0]->host ?? null, 'Named without organizations.view.');
        self::assertSame(['1911-05-15', false], [$list->firstDay, $list->canManage]);

        $withoutMember = $this->facade(['chargieren.view'])->list('1911-05-01', '1911-06-01');
        self::assertInstanceOf(DateSelection::class, $withoutMember);
        self::assertSame([[$both, 2, false], [$others, 1, false], [$nobody, 0, false]], self::participation($withoutMember));

        self::assertEquals(new ListDenied(false), $this->facade([], $own)->list('1911-05-01', '1911-06-01'), 'Taking part does not allow seeing.');
    }

    /**
     * The register as the kernel wires it, for a user who holds only the
     * permissions.
     *
     * @param list<string> $permissions
     */
    private function register(array $permissions): OrganizationsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-register'), $permissions));
        $directories = new StubDirectories();
        $chargieren = new ChargierenFacade($this->persistence, new SystemClock(), $security, new NullLogger(), $directories, $directories);

        return new OrganizationsFacade($this->persistence, new SystemClock(), $security, new NullLogger(), new ChargierenOrganizationReferences($chargieren, $security));
    }

    /**
     * @return list<array{string, int, bool}>
     */
    private static function participation(DateSelection $list): array
    {
        return array_map(static fn (ListedDateView $date): array => [$date->id, $date->participantCount, $date->isParticipant], $list->dates);
    }

    /**
     * The facade as the kernel wires it, for a user who holds only the
     * permissions.
     *
     * @param list<string> $permissions
     */
    private function facade(array $permissions, ?string $ownMember = null): ChargierenFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-chargieren'), $permissions, null === $ownMember ? [] : ['members.member:'.$ownMember]));

        return new ChargierenFacade(
            $this->persistence,
            new SystemClock(),
            $security,
            new NullLogger(),
            new MembersChargierenDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger()), $security),
            new OrganizationsHostDirectory(new OrganizationsFacade($this->persistence, new SystemClock(), $security, new NullLogger(), new StubReferences()), $security),
        );
    }

    /**
     * The ID of a new date.
     *
     * @param array<string, mixed> $fields the fields that differ from fields()
     */
    private function savedId(array $fields = []): string
    {
        $id = self::body($this->save($fields))['id'] ?? null;
        self::assertIsString($id);

        return $id;
    }

    /**
     * @return list<mixed>
     */
    private function participants(string $id): array
    {
        return $this->persistence->connection()->fetchFirstColumn('SELECT member_id FROM chargieren_participant WHERE date_id = ? ORDER BY member_id', [$id]);
    }

    private function sequence(string $id): int
    {
        $sequence = $this->persistence->connection()->fetchOne('SELECT sequence FROM chargieren_date WHERE id = ?', [$id]);
        self::assertIsInt($sequence);

        return $sequence;
    }

    private function host(string $id = self::HOST, string $status = 'active'): void
    {
        $this->persistence->connection()->executeStatement(
            'INSERT INTO organizations_organization (id, slug, type, name, city, status) VALUES (?, ?, ?, ?, ?, ?)',
            [$id, 'testkorporation-chargieren-'.$status, 'KStV', 'Testkorporation', 'Bonn', $status],
        );
    }

    private function member(string $firstName, string $lastName): string
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $member = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())->saveMember(null, $firstName, $lastName, $this->testStatus(), '2000-01-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->memberIds[] = $member->id;

        return $member->id;
    }

    private function removeTestRows(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM chargieren_date WHERE name LIKE ?', [self::NAME_PREFIX.'%']);
        $connection->executeStatement('DELETE FROM organizations_organization WHERE id IN (?, ?)', [self::HOST, self::NAMESAKE]);
        foreach ($this->memberIds as $id) {
            $connection->executeStatement('DELETE FROM members_member WHERE id = ?', [$id]);
        }
    }

    private function get(string $slug): Response
    {
        return $this->call('v1/chargieren.get', ['slug' => $slug], $this->token);
    }

    private function listed(string $from, string $to): Response
    {
        return $this->call('v1/chargieren.list', ['from' => $from, 'to' => $to], $this->token);
    }

    /**
     * Saves a date and returns its ID.
     *
     * @param array<string, mixed> $fields the fields that differ from fields()
     */
    private function saved(array $fields): string
    {
        $id = self::body($this->save($fields))['id'] ?? null;
        self::assertIsString($id);

        return $id;
    }

    /**
     * @param array<string, mixed> $fields the fields that differ from fields()
     */
    private function save(array $fields): Response
    {
        return $this->call('v1/chargieren.save', $fields + self::fields(), $this->token);
    }

    /**
     * @return array<string, mixed>
     */
    private static function fields(): array
    {
        return [
            'id' => null,
            'name' => 'Testtermin Stiftungsfest',
            'startsAt' => '2027-05-15T17:00:00.000Z',
            'isAllDay' => false,
            'location' => '',
            'dressCode' => '',
            'hostId' => null,
            'isCancelled' => false,
        ];
    }

    private static function assertRefused(int $code, Response $response): void
    {
        self::assertSame(422, $response->status, $response->body);
        self::assertSame($code, self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null);
    }

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        self::assertSame(200, $response->status, $response->body);

        return self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR));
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
    private static function list(mixed $value): array
    {
        return is_array($value) ? $value : [];
    }
}
