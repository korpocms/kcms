<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Affiliations;

use Kcms\App\Composition\Kernel;
use Kcms\App\Workflows\AffiliationsOrganizationReferences;
use Kcms\App\Workflows\MembersAffiliationsDirectory;
use Kcms\App\Workflows\OrganizationsAffiliationsDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Affiliations\DataAccess\SqlAffiliationStore;
use Kcms\Features\Affiliations\Domain\Model\Affiliation;
use Kcms\Features\Affiliations\Domain\Model\Semester;
use Kcms\Features\Affiliations\Domain\Model\Step;
use Kcms\Features\Affiliations\Domain\Ports\OfMemberFailure;
use Kcms\Features\Affiliations\Domain\Ports\OfOrganizationFailure;
use Kcms\Features\Affiliations\Domain\Ports\ReplaceFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsPermission;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsView;
use Kcms\Features\Affiliations\Domain\PublicApi\ChoicesDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\ColoursView;
use Kcms\Features\Affiliations\Domain\PublicApi\MembersOfDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\OrganizationMemberView;
use Kcms\Features\Affiliations\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\RemoveDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\RemoveRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\SaveDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\SaveRefused;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationRefused;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Affiliations\Fakes\StubDirectories;
use Kcms\Tests\Unit\Features\Organizations\Fakes\StubReferences;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Log\NullLogger;

/**
 * Memberships in other associations through the kernel against the
 * database (PRD 017). Every API response is checked against the bundled
 * spec. The test removes the rows it creates, so the development data
 * survives.
 *
 * @internal
 *
 * @coversNothing
 */
final class AffiliationsApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'admin@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    /** An organization with colours. */
    private const string ALANIA = 'e0e00000-0000-4000-8000-000000000201';

    /** An organization without colours, by name after the other. */
    private const string KLEEBLATT = 'e0e00000-0000-4000-8000-000000000202';

    /** Colours of the palette that the migrations ship. */
    private const string WHITE = 'c0100000-0000-4000-8000-000000000001';

    private const string OTHER_COLOUR = 'c0100000-0000-4000-8000-000000000005';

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
        $this->dataDirectory = sys_get_temp_dir().'/kcms-affiliations-'.bin2hex(random_bytes(4));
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
        self::assertSame(401, $this->call('v1/affiliations.profile.get', ['memberId' => 'unknown'])->status);
        self::assertSame(401, $this->call('v1/affiliations.save', ['id' => null, 'memberId' => 'unknown', 'organizationId' => self::ALANIA, 'endedIn' => null, 'steps' => []])->status);
        self::assertSame(401, $this->call('v1/affiliations.remove', ['memberId' => 'unknown', 'id' => 'unknown'])->status);
        self::assertSame(401, $this->call('v1/affiliations.choices', [])->status);
        self::assertSame(401, $this->call('v1/affiliations.organization.members', ['organizationId' => self::ALANIA])->status);
    }

    public function testAMembershipIsRecordedAndShown(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');
        self::assertSame(['affiliations' => [], 'canEdit' => true], self::body($this->profile($member)));

        self::assertSame(200, $this->save($member, self::KLEEBLATT)->status);
        $saved = self::body($this->save($member, self::ALANIA));

        $affiliations = self::list($saved['affiliations'] ?? null);
        self::assertSame(
            [[self::ALANIA, 'AV Testalania Bonn'], [self::KLEEBLATT, 'Ortszirkel Testkleeblatt Bonn']],
            array_map(static function (mixed $affiliation): array {
                $organization = self::list(self::list($affiliation)['organization'] ?? null);

                return [$organization['id'] ?? null, $organization['name'] ?? null];
            }, $affiliations),
            'By the name of the organization.',
        );
        $colours = self::list(self::list(self::list($affiliations[0] ?? null)['organization'] ?? null)['colours'] ?? null);
        self::assertSame([self::WHITE, self::OTHER_COLOUR], array_column(self::list($colours['stripes'] ?? null), 'id'));
        self::assertSame(self::WHITE, self::list($colours['ground'] ?? null)['id'] ?? null);
        self::assertSame([null, null], [$colours['percussionTop'], $colours['percussionBottom']]);
        self::assertNull(self::list(self::list($affiliations[1] ?? null)['organization'] ?? null)['colours']);
        self::assertSame($saved, self::body($this->profile($member)), 'The answer is the section as get returns it.');
        self::assertSame([], self::body($this->profile($this->member('Bernd', 'Bursch')))['affiliations'] ?? null, 'Only this member belongs to them.');
    }

    public function testInvalidMembershipsAreRefused(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');

        self::assertRefused(1, $this->profile('unknown'));
        self::assertRefused(1, $this->save('unknown', self::ALANIA));
        self::assertRefused(1, $this->remove('unknown', 'unknown'));
        self::assertRefused(2, $this->save($member, 'unknown'));
        self::assertSame(200, $this->save($member, self::ALANIA)->status);
        self::assertRefused(3, $this->save($member, self::ALANIA));
        self::assertSame(400, $this->save($member, '')->status);
        self::assertSame(400, $this->profile('')->status);
        self::assertCount(1, self::list(self::body($this->profile($member))['affiliations'] ?? null));
    }

    public function testTheStepsOfAMembershipAreKeptBySemester(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');
        self::assertSame(200, $this->save($member, self::KLEEBLATT, [self::step('2021S', 'Beitritt')])->status);

        $saved = self::body($this->save($member, self::ALANIA, [
            self::step('2016W', ' Consenior ', ' Im Jubiläumssemester '),
            self::step('2016S', 'Burschung', '  '),
            self::step('2016S', 'Bandverleihung'),
            self::step('2014W', 'Rezeption'),
        ]));

        self::assertSame(
            [
                [self::step('2014W', 'Rezeption'), self::step('2016S', 'Burschung'), self::step('2016S', 'Bandverleihung'), self::step('2016W', 'Consenior', 'Im Jubiläumssemester')],
                [self::step('2021S', 'Beitritt')],
            ],
            array_column(self::list($saved['affiliations'] ?? null), 'steps'),
            'Those of the same semester stay in the order entered, and each membership has its own.',
        );
        self::assertSame($saved, self::body($this->profile($member)));
    }

    public function testAMembershipIsChangedEndedAndRemoved(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');
        $id = $this->saved($member, self::ALANIA);

        $ended = self::body($this->save($member, self::ALANIA, [self::step('2013S', 'Burschung')], $id, '2013S'));
        self::assertSame([[$id, '2013S', [self::step('2013S', 'Burschung')]]], self::briefly($ended));
        self::assertSame($ended, self::body($this->profile($member)));

        $moved = self::body($this->save($member, self::KLEEBLATT, [], $id));
        self::assertSame([[$id, null, []]], self::briefly($moved), 'It lasts again, in another organization.');
        self::assertSame([self::KLEEBLATT], array_column(array_column(self::list($moved['affiliations'] ?? null), 'organization'), 'id'));

        self::assertSame(['affiliations' => [], 'canEdit' => true], self::body($this->remove($member, $id)));
        self::assertSame(0, $this->storedFor($member));
        self::assertRefused(4, $this->remove($member, $id));
        self::assertRefused(4, $this->save($member, self::KLEEBLATT, [], $id));
        self::assertSame(0, $this->storedFor($member), 'A removed one does not come back.');
    }

    public function testARefusedChangeKeepsTheMembershipWhole(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');
        $id = $this->saved($member, self::ALANIA);
        $this->saved($member, self::KLEEBLATT);
        $before = self::body($this->profile($member));

        self::assertRefused(3, $this->save($member, self::KLEEBLATT, [], $id));
        self::assertRefused(5, $this->save($member, self::ALANIA, [self::step('2014W', 'Rezeption')], $id, '2014S'));
        self::assertSame(400, $this->save($member, self::ALANIA, [], $id, '1944W')->status);
        self::assertSame(400, $this->save($member, self::ALANIA, [], $id, '2014')->status);
        self::assertSame($before, self::body($this->profile($member)));
    }

    public function testTheMembershipOfAnotherMemberIsUnknown(): void
    {
        $this->organizations();
        $ownMember = $this->member('Fritz', 'Fux');
        $otherMember = $this->member('Bernd', 'Bursch');
        $foreign = $this->saved($otherMember, self::ALANIA);
        $before = self::body($this->profile($otherMember));
        $own = $this->facade(self::with(AffiliationsPermission::OwnManage), $ownMember);

        self::assertSame(SaveRefused::UnknownAffiliation, $own->save($foreign, $ownMember, self::KLEEBLATT, null, []), 'Naming the own member does not reach it.');
        self::assertSame(RemoveRefused::UnknownAffiliation, $own->remove($ownMember, $foreign));
        self::assertEquals(new SaveDenied(false), $own->save($foreign, $otherMember, self::KLEEBLATT, null, []));
        self::assertEquals(new RemoveDenied(false), $own->remove($otherMember, $foreign));
        self::assertRefused(4, $this->save($ownMember, self::KLEEBLATT, [], $foreign));
        self::assertRefused(4, $this->remove($ownMember, $foreign));

        self::assertSame($before, self::body($this->profile($otherMember)));
        self::assertSame(0, $this->storedFor($ownMember), 'Nor does it create one.');
    }

    public function testTheLimitsOfTheStepsCountCharacters(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');
        $longest = self::step('1945S', str_repeat('ä', 100), str_repeat('ö', 500));

        $saved = self::body($this->save($member, self::ALANIA, array_fill(0, 50, $longest)));

        self::assertSame([array_fill(0, 50, $longest)], array_column(self::list($saved['affiliations'] ?? null), 'steps'));
    }

    public function testInvalidStepsAreRefused(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');
        $valid = self::step('2014W', 'Rezeption');

        foreach ([
            '/steps/1/semester' => [$valid, self::step('2014', 'Rezeption')],
            '/steps/0/semester' => [self::step('1944W', 'Rezeption')],
            '/steps/0/title' => [self::step('2014W', ' ')],
            '/steps/1/title' => [$valid, self::step('2014W', str_repeat('ä', 101))],
            '/steps/0/note' => [self::step('2014W', 'Rezeption', str_repeat('ä', 501))],
            '/steps' => array_fill(0, 51, $valid),
        ] as $pointer => $steps) {
            $response = $this->save($member, self::ALANIA, $steps);
            self::assertSame(400, $response->status, $response->body);
            $errors = self::list(self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['errors'] ?? null);
            self::assertSame([$pointer], array_column($errors, 'pointer'));
        }
        self::assertSame(0, $this->storedFor($member), 'What is refused changes nothing.');
    }

    public function testTheChoicesAreTheRegister(): void
    {
        $this->organizations();

        $organizations = self::list(self::body($this->call('v1/affiliations.choices', [], $this->token))['organizations'] ?? null);

        self::assertContains(['id' => self::KLEEBLATT, 'name' => 'Ortszirkel Testkleeblatt Bonn', 'colours' => null], $organizations);
        self::assertContains('AV Testalania Bonn', array_column($organizations, 'name'));
    }

    /**
     * @param array{bool, bool} $own   whether the caller sees and changes their own memberships
     * @param array{bool, bool} $other the same for those of another member
     */
    #[DataProvider('permissions')]
    public function testThePermissionsDecideAboutTheOwnAndOtherMembers(?AffiliationsPermission $granted, array $own, array $other): void
    {
        $this->organizations();
        $ownMember = $this->member('Fritz', 'Fux');
        $otherMember = $this->member('Bernd', 'Bursch');
        $facade = $this->facade(self::with($granted), $ownMember);

        foreach ([[$ownMember, $own], [$otherMember, $other]] as [$member, [$sees, $changes]]) {
            $profile = $facade->profile($member);
            if ($sees) {
                self::assertInstanceOf(AffiliationsView::class, $profile);
                self::assertSame($changes, $profile->canEdit);
            } else {
                self::assertEquals(new ProfileDenied(false), $profile);
            }
            $saved = $facade->save(null, $member, self::ALANIA, null, []);
            if ($changes) {
                self::assertInstanceOf(AffiliationsView::class, $saved);
                self::assertCount(1, $saved->affiliations);
            } else {
                self::assertEquals(new SaveDenied(false), $saved);
            }
            self::assertSame($changes ? 1 : 0, $this->storedFor($member), 'What is denied changes nothing.');
            $id = $saved instanceof AffiliationsView ? $saved->affiliations[0]->id : $this->saved($member, self::ALANIA);
            $removed = $facade->remove($member, $id);
            if ($changes) {
                self::assertInstanceOf(AffiliationsView::class, $removed);
                self::assertSame([], $removed->affiliations);
            } else {
                self::assertEquals(new RemoveDenied(false), $removed);
            }
            self::assertSame($changes ? 0 : 1, $this->storedFor($member), 'What is denied removes nothing.');
        }
        self::assertSame($own[1], !$facade->choices() instanceof ChoicesDenied);
        self::assertSame($other[0], !$facade->membersOf(self::ALANIA) instanceof MembersOfDenied, 'The list shows every member.');
    }

    /**
     * @return iterable<string, array{?AffiliationsPermission, array{bool, bool}, array{bool, bool}}>
     */
    public static function permissions(): iterable
    {
        yield 'none' => [null, [false, false], [false, false]];

        yield 'own.view' => [AffiliationsPermission::OwnView, [true, false], [false, false]];

        yield 'own.manage' => [AffiliationsPermission::OwnManage, [true, true], [false, false]];

        yield 'all.view' => [AffiliationsPermission::AllView, [true, false], [true, false]];

        yield 'all.manage' => [AffiliationsPermission::AllManage, [true, true], [true, true]];
    }

    public function testAnOrganizationListsItsMembers(): void
    {
        $this->organizations();
        $ended = $this->member('Anton', 'Alt');
        $second = $this->member('Fritz', 'Fux');
        $first = $this->member('Zeno', 'Bursch');
        foreach ([$ended, $second, $first] as $member) {
            self::assertSame(200, $this->save($member, self::ALANIA, [self::step('2016S', 'Burschung'), self::step('2014W', 'Rezeption', 'In Bonn')])->status);
        }
        self::assertSame(200, $this->save($this->member('Otto', 'Orts'), self::KLEEBLATT)->status);
        $this->end($ended, '2017S');

        $steps = [self::step('2014W', 'Rezeption', 'In Bonn'), self::step('2016S', 'Burschung')];
        self::assertSame(
            ['members' => [
                ['memberId' => $first, 'name' => 'Zeno Bursch', 'steps' => $steps, 'endedIn' => null],
                ['memberId' => $second, 'name' => 'Fritz Fux', 'steps' => $steps, 'endedIn' => null],
                ['memberId' => $ended, 'name' => 'Anton Alt', 'steps' => $steps, 'endedIn' => '2017S'],
            ]],
            self::body($this->members(self::ALANIA)),
            'By last name, ended memberships last.',
        );
        self::assertSame(['members' => []], self::body($this->members('unknown')));
        self::assertSame(400, $this->members('')->status);
    }

    public function testFormerMembersAreListedOnlyForWhoMaySeeThem(): void
    {
        $this->organizations();
        $current = $this->member('Fritz', 'Fux');
        $left = $this->member('Emil', 'Ehemalig');
        $died = $this->member('Otto', 'Verstorben');
        foreach ([$current, $left, $died] as $member) {
            self::assertSame(200, $this->save($member, self::ALANIA)->status);
        }
        self::assertSame(200, $this->call('v1/members.dates.save', ['memberId' => $left, 'leftAt' => '2020-01-01', 'diedAt' => null], $this->token)->status);
        self::assertSame(200, $this->call('v1/members.dates.save', ['memberId' => $died, 'leftAt' => null, 'diedAt' => '2020-01-01'], $this->token)->status);
        $viewer = self::with(AffiliationsPermission::AllView);

        self::assertSame([$current], self::memberIds($this->facade($viewer)), 'The lent members.view does not show them.');
        self::assertSame([$left, $current, $died], self::memberIds($this->facade([...$viewer, 'members.view'])));
    }

    public function testTheOrganizationIsShownWithoutTheRightToSeeTheRegister(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');
        self::assertSame(200, $this->save($member, self::ALANIA)->status);

        $profile = $this->facade(self::with(AffiliationsPermission::OwnView), $member)->profile($member);

        self::assertInstanceOf(AffiliationsView::class, $profile);
        self::assertCount(1, $profile->affiliations);
        self::assertSame('AV Testalania Bonn', $profile->affiliations[0]->organization->name);
        self::assertInstanceOf(ColoursView::class, $profile->affiliations[0]->organization->colours);
    }

    public function testAMemberTheCallerMayNotSeeIsUnknown(): void
    {
        $this->organizations();
        $member = $this->member('Otto', 'Verstorben');
        self::assertSame(200, $this->call('v1/members.dates.save', ['memberId' => $member, 'leftAt' => null, 'diedAt' => '2020-01-01'], $this->token)->status);
        $manager = $this->facade(self::with(AffiliationsPermission::AllManage));

        self::assertSame(ProfileRefused::UnknownMember, $manager->profile($member), 'Who died needs members.view.');
        self::assertSame(SaveRefused::UnknownMember, $manager->save(null, $member, self::ALANIA, null, []));
        self::assertSame(RemoveRefused::UnknownMember, $manager->remove($member, 'unknown'));
        self::assertSame(0, $this->storedFor($member));
        self::assertInstanceOf(AffiliationsView::class, $this->facade([...self::with(AffiliationsPermission::AllManage), 'members.view'])->save(null, $member, self::ALANIA, null, []));
    }

    public function testAnOrganizationThatNoLongerExistsIsLeftOut(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');
        self::assertSame(200, $this->save($member, self::ALANIA)->status);
        $this->persistence->connection()->executeStatement('DELETE FROM organizations_organization WHERE id = ?', [self::ALANIA]);

        self::assertSame([], self::body($this->profile($member))['affiliations'] ?? null);
    }

    public function testAnOrganizationStaysInTheRegisterWhileAMembershipNamesIt(): void
    {
        $this->organizations();
        $member = $this->member('Fritz', 'Fux');
        self::assertSame(200, $this->save($member, self::ALANIA)->status);

        self::assertRefused(7, $this->call('v1/organizations.delete', ['id' => self::ALANIA], $this->token));
        self::assertSame(DeleteOrganizationRefused::StillReferenced, $this->register(['organizations.manage'])->delete(self::ALANIA), 'Also for who may not see memberships.');
        self::assertNull($this->register(['organizations.manage'])->delete(self::KLEEBLATT), 'No member belongs to it.');

        self::assertSame(200, $this->call('v1/members.delete', ['id' => $member], $this->token)->status);
        self::assertSame(0, $this->storedFor($member), 'The memberships go with the member.');
        self::assertSame(200, $this->call('v1/organizations.delete', ['id' => self::ALANIA], $this->token)->status);
    }

    public function testTheStoreReplacesAnAffiliationOrKeepsItWhole(): void
    {
        $member = $this->member('Fritz', 'Fux');
        $store = new SqlAffiliationStore($this->persistence, new NullLogger());
        $first = new Affiliation('e0e00000-0000-4000-8000-000000000301', $member, self::ALANIA, [self::parsed('2014W', 'Rezeption', 'In Bonn'), self::parsed('2016S', 'Burschung')]);
        $second = new Affiliation('e0e00000-0000-4000-8000-000000000302', $member, self::KLEEBLATT, [self::parsed('2021S', 'Beitritt')]);
        self::assertNull($store->replace($first));
        self::assertNull($store->replace($second));

        self::assertNull($store->replace($first), 'Saving it unchanged is fine.');
        self::assertSame(ReplaceFailure::AlreadyAffiliated, $store->replace(new Affiliation($first->id, $member, self::KLEEBLATT)));
        self::assertEqualsCanonicalizing([$first, $second], $store->ofMember($member), 'A refused one is not lost.');

        $end = Semester::parse('2016W');
        self::assertInstanceOf(Semester::class, $end);
        $changed = new Affiliation($first->id, $member, self::ALANIA, [self::parsed('2016S', 'Burschung')], $end);
        self::assertNull($store->replace($changed));
        self::assertEqualsCanonicalizing([$changed, $second], $store->ofMember($member), 'The former steps are gone.');

        self::assertNull($store->remove($first->id));
        self::assertNull($store->remove($first->id), 'One that is gone is fine.');
        self::assertEquals([$second], $store->ofMember($member), 'Only the one with the ID.');
        self::assertSame(0, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM affiliations_step WHERE affiliation_id = ?', [$first->id]), 'The steps go with it.');
    }

    public function testACorruptEndIsAFailure(): void
    {
        $member = $this->member('Fritz', 'Fux');
        $store = new SqlAffiliationStore($this->persistence, new NullLogger());
        $affiliation = new Affiliation('e0e00000-0000-4000-8000-000000000301', $member, self::ALANIA);
        self::assertNull($store->replace($affiliation));
        $this->persistence->connection()->executeStatement("UPDATE affiliations_affiliation SET ended_in = '2014X' WHERE id = ?", [$affiliation->id]);

        self::assertSame(OfMemberFailure::CorruptRecord, $store->ofMember($member));
    }

    public function testACorruptStepIsAFailure(): void
    {
        $member = $this->member('Fritz', 'Fux');
        $store = new SqlAffiliationStore($this->persistence, new NullLogger());
        $affiliation = new Affiliation('e0e00000-0000-4000-8000-000000000301', $member, self::ALANIA, [self::parsed('2014W', 'Rezeption')]);
        self::assertNull($store->replace($affiliation));
        $this->persistence->connection()->executeStatement("UPDATE affiliations_step SET semester = '2014X' WHERE affiliation_id = ?", [$affiliation->id]);

        self::assertSame(OfMemberFailure::CorruptRecord, $store->ofMember($member));
        self::assertSame(OfOrganizationFailure::CorruptRecord, $store->ofOrganization(self::ALANIA));
    }

    public function testACorruptEndIsAFailure(): void
    {
        $member = $this->member('Fritz', 'Fux');
        $store = new SqlAffiliationStore($this->persistence, new NullLogger());
        self::assertNull($store->replace(new Affiliation('e0e00000-0000-4000-8000-000000000301', $member, self::ALANIA)));
        $this->end($member, '2014X');

        self::assertSame(OfMemberFailure::CorruptRecord, $store->ofMember($member));
        self::assertSame(OfOrganizationFailure::CorruptRecord, $store->ofOrganization(self::ALANIA));
    }

    /**
     * @return list<string>
     */
    private static function memberIds(AffiliationsFacade $facade): array
    {
        $members = $facade->membersOf(self::ALANIA);
        self::assertIsArray($members);

        return array_map(static fn (OrganizationMemberView $member): string => $member->memberId, $members);
    }

    /**
     * Ends every membership of the member in the semester.
     */
    private function end(string $member, string $semester): void
    {
        $this->persistence->connection()->executeStatement('UPDATE affiliations_affiliation SET ended_in = ? WHERE member_id = ?', [$semester, $member]);
    }

    private static function parsed(string $semester, string $title, ?string $note = null): Step
    {
        $step = Step::parse($semester, $title, $note);
        self::assertInstanceOf(Step::class, $step);

        return $step;
    }

    /**
     * The permission with those it includes, as a session holds them.
     *
     * @return list<string>
     */
    private static function with(?AffiliationsPermission $granted): array
    {
        return null === $granted ? [] : array_map(static fn (AffiliationsPermission $permission): string => $permission->value, [$granted, ...$granted->implies()]);
    }

    /**
     * The facade as the kernel wires it, for a user who holds only the
     * permissions.
     *
     * @param list<string> $permissions
     */
    private function facade(array $permissions, ?string $ownMember = null): AffiliationsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-affiliations'), $permissions, null === $ownMember ? [] : [MembersFacade::OWN_MEMBER_GROUP.$ownMember]));

        return new AffiliationsFacade(
            $this->persistence,
            $security,
            new NullLogger(),
            new MembersAffiliationsDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger()), $security),
            new OrganizationsAffiliationsDirectory(new OrganizationsFacade($this->persistence, new SystemClock(), $security, new NullLogger(), new StubReferences()), $security),
        );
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
        $affiliations = new AffiliationsFacade($this->persistence, $security, new NullLogger(), $directories, $directories);

        return new OrganizationsFacade($this->persistence, new SystemClock(), $security, new NullLogger(), new AffiliationsOrganizationReferences($affiliations, $security));
    }

    private function storedFor(string $member): int
    {
        $count = $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM affiliations_affiliation WHERE member_id = ?', [$member]);
        self::assertIsInt($count);

        return $count;
    }

    /**
     * Adds the two organizations to the register.
     */
    private function organizations(): void
    {
        $connection = $this->persistence->connection();
        foreach ([[self::ALANIA, 'testalania-affiliations', 'AV', 'Testalania', self::WHITE], [self::KLEEBLATT, 'testkleeblatt-affiliations', 'Ortszirkel', 'Testkleeblatt', null]] as [$id, $slug, $type, $name, $ground]) {
            $connection->executeStatement(
                "INSERT INTO organizations_organization (id, slug, type, name, city, status, ground_id) VALUES (?, ?, ?, ?, 'Bonn', 'active', ?)",
                [$id, $slug, $type, $name, $ground],
            );
        }
        foreach ([self::WHITE, self::OTHER_COLOUR] as $position => $colour) {
            $connection->executeStatement('INSERT INTO organizations_stripe (organization_id, position, colour_id) VALUES (?, ?, ?)', [self::ALANIA, $position, $colour]);
        }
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
        $connection->executeStatement('DELETE FROM organizations_organization WHERE id IN (?, ?)', [self::ALANIA, self::KLEEBLATT]);
        foreach ($this->memberIds as $id) {
            $connection->executeStatement('DELETE FROM affiliations_affiliation WHERE member_id = ?', [$id]);
            $connection->executeStatement('DELETE FROM members_member WHERE id = ?', [$id]);
        }
    }

    private function profile(string $member): Response
    {
        return $this->call('v1/affiliations.profile.get', ['memberId' => $member], $this->token);
    }

    private function members(string $organization): Response
    {
        return $this->call('v1/affiliations.organization.members', ['organizationId' => $organization], $this->token);
    }

    /**
     * @param list<array{semester: string, title: string, note: ?string}> $steps
     */
    private function save(string $member, string $organization, array $steps = [], ?string $id = null, ?string $endedIn = null): Response
    {
        return $this->call('v1/affiliations.save', ['id' => $id, 'memberId' => $member, 'organizationId' => $organization, 'endedIn' => $endedIn, 'steps' => $steps], $this->token);
    }

    private function remove(string $member, string $id): Response
    {
        return $this->call('v1/affiliations.remove', ['memberId' => $member, 'id' => $id], $this->token);
    }

    /**
     * Records the membership for the member as an administrator and returns
     * its ID.
     */
    private function saved(string $member, string $organization): string
    {
        $affiliations = self::list(self::body($this->save($member, $organization, [self::step('2014W', 'Rezeption')]))['affiliations'] ?? null);
        foreach ($affiliations as $affiliation) {
            $id = self::list($affiliation)['id'] ?? null;
            if (is_string($id) && $organization === (self::list(self::list($affiliation)['organization'] ?? null)['id'] ?? null)) {
                return $id;
            }
        }
        self::fail('The saved membership is not in the section.');
    }

    /**
     * @return array{semester: string, title: string, note: ?string}
     */
    private static function step(string $semester, string $title, ?string $note = null): array
    {
        return ['semester' => $semester, 'title' => $title, 'note' => $note];
    }

    /**
     * ID, end, and steps of each affiliation of a section.
     *
     * @param array<mixed> $profile
     *
     * @return list<array{mixed, mixed, mixed}>
     */
    private static function briefly(array $profile): array
    {
        return array_values(array_map(static function (mixed $affiliation): array {
            $values = self::list($affiliation);

            return [$values['id'] ?? null, $values['endedIn'] ?? null, $values['steps'] ?? null];
        }, self::list($profile['affiliations'] ?? null)));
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
