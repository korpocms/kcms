<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Members;

use Kcms\App\Workflows\AffiliationsMemberDeletion;
use Kcms\App\Workflows\BierfamilieMemberDeletion;
use Kcms\App\Workflows\ChargierenMemberDeletion;
use Kcms\App\Workflows\DistributionListsMemberDeletion;
use Kcms\App\Workflows\MembersBierfamilieDirectory;
use Kcms\App\Workflows\MembersChargierenDirectory;
use Kcms\App\Workflows\MembersNotfallkontakteDirectory;
use Kcms\App\Workflows\NotfallkontakteMemberDeletion;
use Kcms\App\Workflows\OrganizationsHostDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontakteFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Affiliations\Fakes\StubDirectories;
use Kcms\Tests\Unit\Features\DistributionLists\Fakes\FakeMemberFacts;
use Kcms\Tests\Unit\Features\Organizations\Fakes\StubReferences;
use Psr\Log\NullLogger;

/**
 * Deleting a member with only members.all.manage deletes what Bierfamilie,
 * Notfallkontakte, Chargieren, Affiliations, and DistributionLists keep
 * about the member, through the deletion listeners of the app workflows.
 * The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class MemberDeletionTest extends DatabaseTestCase
{
    private const string DATE = '0f0f0f0f-0000-4000-8000-000000000200';

    private const string LIST = '0f0f0f0f-0000-4000-8000-000000000400';

    /** @var list<string> */
    private array $ids = [];

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM chargieren_date WHERE id = ?', [self::DATE]);
        $connection->executeStatement('DELETE FROM distribution_list WHERE id = ?', [self::LIST]);
        foreach ($this->ids as $id) {
            $connection->executeStatement('DELETE FROM bierfamilie_leibbursch WHERE member_ref = ? OR leibbursch_ref = ?', [$id, $id]);
            $connection->executeStatement('DELETE FROM notfallkontakte_contact WHERE member_ref = ?', [$id]);
            $connection->executeStatement('DELETE FROM affiliations_affiliation WHERE member_id = ?', [$id]);
            $connection->executeStatement('DELETE FROM members_member WHERE id = ?', [$id]);
        }
        parent::tearDown();
    }

    public function testDeletingAMemberDeletesItsBierfamilieAndEmergencyContacts(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $members = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger(), [], null, null, [
            new BierfamilieMemberDeletion(new BierfamilieFacade($this->persistence, $security, new NullLogger(), new MembersBierfamilieDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger()), $security)), $security),
            new NotfallkontakteMemberDeletion(new NotfallkontakteFacade($this->persistence, $security, new NullLogger(), new MembersNotfallkontakteDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger()))), $security),
        ]);
        [$deleted, $leibbursch, $leibfux, $kept] = array_map(function (string $name) use ($members): string {
            $member = $members->saveMember(null, $name, 'Test', $this->testStatus(), '2000-01-01');
            self::assertInstanceOf(MemberDetails::class, $member);
            $this->ids[] = $member->id;

            return $member->id;
        }, ['Delia', 'Bernd', 'Fritz', 'Karl']);
        $connection = $this->persistence->connection();
        foreach ([[$deleted, $leibbursch], [$leibfux, $deleted], [$kept, $leibbursch]] as [$member, $of]) {
            $connection->executeStatement('INSERT INTO bierfamilie_leibbursch (member_ref, leibbursch_ref, since) VALUES (?, ?, ?)', [$member, $of, '2024-05-01']);
        }
        foreach ([$deleted, $kept] as $order => $member) {
            $connection->executeStatement(
                'INSERT INTO notfallkontakte_contact (id, member_ref, sort_order, name) VALUES (?, ?, ?, ?)',
                ['0f0f0f0f-0000-4000-8000-00000000010'.$order, $member, 0, 'Anna'],
            );
        }

        self::assertNull($members->deleteMember($deleted));

        self::assertSame(
            [[$kept, $leibbursch]],
            array_map(
                static fn (array $row): array => [$row['member_ref'], $row['leibbursch_ref']],
                $connection->fetchAllAssociative('SELECT member_ref, leibbursch_ref FROM bierfamilie_leibbursch WHERE member_ref IN (?, ?, ?, ?)', $this->ids),
            ),
            'The own link and the link of the Leibfux are gone; others stay.',
        );
        self::assertSame(
            [$kept],
            $connection->fetchFirstColumn('SELECT member_ref FROM notfallkontakte_contact WHERE member_ref IN (?, ?)', [$deleted, $kept]),
        );
    }

    public function testADeletedMemberLeavesTheChargiertermine(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $names = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger());
        $chargieren = new ChargierenFacade(
            $this->persistence,
            new SystemClock(),
            $security,
            new NullLogger(),
            new MembersChargierenDirectory($names, $security),
            new OrganizationsHostDirectory(new OrganizationsFacade($this->persistence, new SystemClock(), $security, new NullLogger(), new StubReferences()), $security),
        );
        $members = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger(), [], null, null, [new ChargierenMemberDeletion($chargieren, $security)]);
        [$deleted, $kept] = array_map(function (string $name) use ($members): string {
            $member = $members->saveMember(null, $name, 'Test', $this->testStatus(), '2000-01-01');
            self::assertInstanceOf(MemberDetails::class, $member);
            $this->ids[] = $member->id;

            return $member->id;
        }, ['Delia', 'Karl']);
        $connection = $this->persistence->connection();
        $connection->executeStatement(
            'INSERT INTO chargieren_date (id, slug, name, starts_at, all_day, location, dress_code, sequence, created_at, updated_at) VALUES (?, ?, ?, NOW(), 1, ?, ?, 0, NOW(), NOW())',
            [self::DATE, 'testtermin-member-deletion', 'Testtermin', '', ''],
        );
        foreach ([$deleted, $kept] as $member) {
            $connection->executeStatement('INSERT INTO chargieren_participant (date_id, member_id) VALUES (?, ?)', [self::DATE, $member]);
        }

        self::assertNull($members->deleteMember($deleted));

        self::assertSame([$kept], $connection->fetchFirstColumn('SELECT member_id FROM chargieren_participant WHERE date_id = ?', [self::DATE]));
    }

    public function testDeletingAMemberDeletesTheirMembershipsWithTheSteps(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $directories = new StubDirectories();
        $affiliations = new AffiliationsFacade($this->persistence, $security, new NullLogger(), $directories, $directories);
        $members = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger(), [], null, null, [new AffiliationsMemberDeletion($affiliations, $security)]);
        [$deleted, $kept] = array_map(function (string $name) use ($members): string {
            $member = $members->saveMember(null, $name, 'Test', $this->testStatus(), '2000-01-01');
            self::assertInstanceOf(MemberDetails::class, $member);
            $this->ids[] = $member->id;

            return $member->id;
        }, ['Delia', 'Karl']);
        $connection = $this->persistence->connection();
        $ids = [];
        foreach ([[$deleted, 'o-1'], [$deleted, 'o-2'], [$kept, 'o-1']] as $order => [$member, $organization]) {
            $ids[] = $id = '0f0f0f0f-0000-4000-8000-00000000030'.$order;
            $connection->executeStatement('INSERT INTO affiliations_affiliation (id, member_id, organization_id) VALUES (?, ?, ?)', [$id, $member, $organization]);
            $connection->executeStatement('INSERT INTO affiliations_step (affiliation_id, position, semester, title) VALUES (?, 0, ?, ?)', [$id, '2014S', 'Rezeption']);
        }

        self::assertNull($members->deleteMember($deleted));

        self::assertSame([$ids[2]], $connection->fetchFirstColumn('SELECT id FROM affiliations_affiliation WHERE id IN (?, ?, ?)', $ids), 'Those of other members stay.');
        self::assertSame([$ids[2]], $connection->fetchFirstColumn('SELECT affiliation_id FROM affiliations_step WHERE affiliation_id IN (?, ?, ?)', $ids));
    }

    public function testDeletingAMemberDeletesTheirChoicesAndEntriesOnTheVerteiler(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $lists = new DistributionListsFacade($this->persistence, $security, new NullLogger(), new FakeMemberFacts());
        $members = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger(), [], null, null, [new DistributionListsMemberDeletion($lists, $security)]);
        [$deleted, $kept] = array_map(function (string $name) use ($members): string {
            $member = $members->saveMember(null, $name, 'Test', $this->testStatus(), '2000-01-01');
            self::assertInstanceOf(MemberDetails::class, $member);
            $this->ids[] = $member->id;

            return $member->id;
        }, ['Delia', 'Karl']);
        $connection = $this->persistence->connection();
        $connection->executeStatement('INSERT INTO distribution_list (id, name, hidden) VALUES (?, ?, 0)', [self::LIST, 'Testverteiler member-deletion']);
        foreach ([$deleted, $kept] as $member) {
            $connection->executeStatement('INSERT INTO distribution_list_choice (list_id, member_ref, on_list) VALUES (?, ?, 1)', [self::LIST, $member]);
            $connection->executeStatement('INSERT INTO distribution_list_entry (list_id, member_ref) VALUES (?, ?)', [self::LIST, $member]);
        }

        self::assertNull($members->deleteMember($deleted));

        self::assertSame([$kept], $connection->fetchFirstColumn('SELECT member_ref FROM distribution_list_choice WHERE list_id = ?', [self::LIST]));
        self::assertSame([$kept], $connection->fetchFirstColumn('SELECT member_ref FROM distribution_list_entry WHERE list_id = ?', [self::LIST]));
    }

    public function testDeletingAMemberDeletesTheirPhoto(): void
    {
        $directory = sys_get_temp_dir().'/kcms-photos-'.bin2hex(random_bytes(4));
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $members = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger(), storageDirectory: $directory);
        $member = $members->saveMember(null, 'Paula', 'Test', $this->testStatus(), '2000-01-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->ids[] = $member->id;
        // A PNG of one pixel.
        self::assertNull($members->savePhoto($member->id, 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='));
        $stored = sprintf('%s/photos/%s/%s/%s', $directory, substr($member->id, 0, 2), substr($member->id, 2, 2), $member->id);
        self::assertFileExists($stored);
        self::assertFileExists($stored.'-square');

        self::assertNull($members->deleteMember($member->id));

        self::assertFileDoesNotExist($stored);
        self::assertFileDoesNotExist($stored.'-square');
        @rmdir($directory);
    }
}
