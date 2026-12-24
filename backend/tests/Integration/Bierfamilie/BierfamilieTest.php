<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Bierfamilie;

use Kcms\App\Workflows\MembersBierfamilieDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieView;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ChoicesDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LeibburschChoice;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinksBetweenDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinkView;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Bierfamilie\Domain\PublicApi\RelativeView;
use Kcms\Features\Bierfamilie\Domain\PublicApi\SetLeibburschDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\SetLeibburschRefused;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The Bierfamilie section against the database, with the members of the
 * Members feature (ADR 036): who sees and changes which Leibbursch, and
 * the Leibfüchse that follow from them. The test removes the rows it
 * creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class BierfamilieTest extends DatabaseTestCase
{
    private string $own = '';

    private string $leibbursch = '';

    private string $other = '';

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $members = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger());
        $own = $members->saveMember(null, 'Fritz', 'Fux', $this->testStatus(), '2000-01-01');
        $leibbursch = $members->saveMember(null, 'Bernd', 'Bursch', $this->testStatus(), '2000-01-01');
        $other = $members->saveMember(null, 'Otto', 'Anders', $this->testStatus(), '2000-01-01');
        self::assertInstanceOf(MemberDetails::class, $own);
        self::assertInstanceOf(MemberDetails::class, $leibbursch);
        self::assertInstanceOf(MemberDetails::class, $other);
        $this->own = $own->id;
        $this->leibbursch = $leibbursch->id;
        $this->other = $other->id;
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM bierfamilie_leibbursch WHERE member_ref IN (?, ?, ?)', [$this->own, $this->leibbursch, $this->other]);
        $connection->executeStatement('DELETE FROM members_member WHERE id IN (?, ?, ?)', [$this->own, $this->leibbursch, $this->other]);
        parent::tearDown();
    }

    public function testAMemberSetsTheirOwnLeibburschWhoSeesThemAsLeibfux(): void
    {
        $saved = $this->bierfamilie(['bierfamilie.own.manage', 'bierfamilie.own.view'], $this->own)->setLeibbursch($this->own, $this->leibbursch, '2024-05-01');

        self::assertInstanceOf(BierfamilieView::class, $saved);
        self::assertEquals(new RelativeView($this->leibbursch, 'Bernd Bursch', '2024-05-01'), $saved->leibbursch);
        self::assertSame([], $saved->leibfuechse);
        self::assertTrue($saved->canEditLeibbursch);
        $family = $this->bierfamilie(['bierfamilie.own.view'], $this->leibbursch)->profile($this->leibbursch);
        self::assertInstanceOf(BierfamilieView::class, $family);
        self::assertNull($family->leibbursch);
        self::assertEquals([new RelativeView($this->own, 'Fritz Fux', '2024-05-01')], $family->leibfuechse);
        self::assertFalse($family->canEditLeibbursch);
    }

    public function testTheOwnPermissionsCoverOnlyTheOwnMember(): void
    {
        $bierfamilie = $this->bierfamilie(['bierfamilie.own.manage', 'bierfamilie.own.view'], $this->own);

        self::assertInstanceOf(ProfileDenied::class, $bierfamilie->profile($this->other));
        self::assertInstanceOf(SetLeibburschDenied::class, $bierfamilie->setLeibbursch($this->other, $this->leibbursch, '2024-05-01'));
        self::assertInstanceOf(ProfileDenied::class, $this->bierfamilie([], $this->own)->profile($this->own));
    }

    public function testTheVerwaltungManagesEveryLeibbursch(): void
    {
        $verwaltung = $this->bierfamilie(['bierfamilie.all.manage', 'bierfamilie.all.view', 'bierfamilie.own.manage', 'bierfamilie.own.view'], null);

        self::assertInstanceOf(BierfamilieView::class, $verwaltung->setLeibbursch($this->other, $this->leibbursch, '2023-11-11'));
        self::assertInstanceOf(BierfamilieView::class, $verwaltung->setLeibbursch($this->own, $this->leibbursch, '2024-05-01'));
        $family = $this->bierfamilie(['bierfamilie.all.view', 'bierfamilie.own.view'], null)->profile($this->leibbursch);
        self::assertInstanceOf(BierfamilieView::class, $family);
        self::assertSame([$this->other, $this->own], array_map(static fn (RelativeView $leibfux): string => $leibfux->memberId, $family->leibfuechse), 'Oldest link first.');
        self::assertFalse($family->canEditLeibbursch);

        $cleared = $verwaltung->setLeibbursch($this->other, null, null);

        self::assertInstanceOf(BierfamilieView::class, $cleared);
        self::assertNull($cleared->leibbursch);
        $family = $verwaltung->profile($this->leibbursch);
        self::assertInstanceOf(BierfamilieView::class, $family);
        self::assertSame([$this->own], array_map(static fn (RelativeView $leibfux): string => $leibfux->memberId, $family->leibfuechse));
    }

    public function testALeibburschMustBeAnotherMemberSinceADay(): void
    {
        $bierfamilie = $this->bierfamilie(['bierfamilie.own.manage', 'bierfamilie.own.view'], $this->own);

        self::assertSame(SetLeibburschRefused::UnknownMember, $bierfamilie->setLeibbursch($this->own, 'no-such-member', '2024-05-01'));
        self::assertSame(SetLeibburschRefused::SelfAsLeibbursch, $bierfamilie->setLeibbursch($this->own, $this->own, '2024-05-01'));
        self::assertSame(SetLeibburschRefused::MissingSince, $bierfamilie->setLeibbursch($this->own, $this->leibbursch, null));
        $family = $bierfamilie->profile($this->own);
        self::assertInstanceOf(BierfamilieView::class, $family);
        self::assertNull($family->leibbursch);
    }

    public function testAMemberTheCallerMayNotSeeIsUnknown(): void
    {
        $viewer = $this->bierfamilie(['bierfamilie.all.view', 'bierfamilie.own.view'], null);

        self::assertSame(ProfileRefused::UnknownMember, $viewer->profile('no-such-member'));
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        self::assertInstanceOf(MemberDetails::class, new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())->saveDates($this->other, null, '2020-01-01'));
        self::assertSame(ProfileRefused::UnknownMember, $viewer->profile($this->other), 'Who died needs members.view.');
        self::assertInstanceOf(BierfamilieView::class, $this->bierfamilie(['bierfamilie.all.view', 'bierfamilie.own.view', 'members.view'], null)->profile($this->other));
    }

    public function testTheLinksOfARangeNameBothMembers(): void
    {
        $verwaltung = $this->bierfamilie(['bierfamilie.all.manage', 'bierfamilie.all.view', 'bierfamilie.own.manage', 'bierfamilie.own.view'], null);
        self::assertInstanceOf(BierfamilieView::class, $verwaltung->setLeibbursch($this->other, $this->leibbursch, '1900-11-11'));
        self::assertInstanceOf(BierfamilieView::class, $verwaltung->setLeibbursch($this->own, $this->leibbursch, '1901-05-01'));

        self::assertEquals(
            [new LinkView($this->own, 'Fritz Fux', $this->leibbursch, 'Bernd Bursch', '1901-05-01')],
            $verwaltung->linksBetween('1901-04-01', '1901-10-01'),
        );
        self::assertSame([], $verwaltung->linksBetween('1901-05-02', '1901-10-01'), 'The range ends before to.');
        self::assertInstanceOf(LinksBetweenDenied::class, $this->bierfamilie(['bierfamilie.own.view'], $this->own)->linksBetween('1901-04-01', '1901-10-01'));
    }

    public function testTheLinksFormNoCycle(): void
    {
        $verwaltung = $this->bierfamilie(['bierfamilie.all.manage', 'bierfamilie.all.view', 'bierfamilie.own.manage', 'bierfamilie.own.view'], null);
        self::assertInstanceOf(BierfamilieView::class, $verwaltung->setLeibbursch($this->own, $this->leibbursch, '2024-05-01'));

        self::assertSame(SetLeibburschRefused::LeibfuxAsLeibbursch, $verwaltung->setLeibbursch($this->leibbursch, $this->own, '2024-06-01'), 'The own Leibfux.');
        self::assertInstanceOf(BierfamilieView::class, $verwaltung->setLeibbursch($this->leibbursch, $this->other, '2023-05-01'));
        self::assertSame(SetLeibburschRefused::LeibfuxAsLeibbursch, $verwaltung->setLeibbursch($this->other, $this->own, '2024-06-01'), 'The Leibfux of a Leibfux.');
        self::assertSame(SetLeibburschRefused::UnknownMember, $verwaltung->setLeibbursch('no-such-member', $this->leibbursch, '2024-06-01'));
    }

    public function testTheChoicesNeedTheRightToChangeALeibbursch(): void
    {
        $choices = $this->bierfamilie(['bierfamilie.own.manage', 'bierfamilie.own.view'], $this->own)->choices();

        self::assertIsArray($choices);
        self::assertContains($this->leibbursch, array_map(static fn (LeibburschChoice $choice): string => $choice->memberId, $choices));
        self::assertInstanceOf(ChoicesDenied::class, $this->bierfamilie(['bierfamilie.all.view', 'bierfamilie.own.view'], null)->choices());
    }

    public function testOnlyTheRightToViewMembersOffersFormerMembers(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        self::assertInstanceOf(MemberDetails::class, new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())->saveDates($this->other, '2020-01-01', null));
        $verwaltung = $this->bierfamilie(['bierfamilie.all.manage', 'bierfamilie.all.view', 'bierfamilie.own.manage', 'bierfamilie.own.view', 'members.view'], null);
        self::assertInstanceOf(BierfamilieView::class, $verwaltung->setLeibbursch($this->other, $this->leibbursch, '2019-11-11'));
        $member = $this->bierfamilie(['bierfamilie.all.view', 'bierfamilie.own.manage', 'bierfamilie.own.view'], $this->own);

        $choices = $member->choices();
        $family = $member->profile($this->leibbursch);

        self::assertIsArray($choices);
        self::assertNotContains($this->other, array_map(static fn (LeibburschChoice $choice): string => $choice->memberId, $choices));
        self::assertSame(SetLeibburschRefused::UnknownMember, $member->setLeibbursch($this->own, $this->other, '2024-05-01'));
        self::assertInstanceOf(BierfamilieView::class, $family);
        self::assertSame([$this->other], array_map(static fn (RelativeView $leibfux): string => $leibfux->memberId, $family->leibfuechse), 'A recorded former Leibfux stays named.');
        $choices = $verwaltung->choices();
        self::assertIsArray($choices);
        self::assertContains($this->other, array_map(static fn (LeibburschChoice $choice): string => $choice->memberId, $choices));
        $family = $verwaltung->profile($this->leibbursch);
        self::assertInstanceOf(BierfamilieView::class, $family);
        self::assertSame([$this->other], array_map(static fn (RelativeView $leibfux): string => $leibfux->memberId, $family->leibfuechse));
    }

    /**
     * A facade for a caller with the permissions, whose account is linked
     * to the member, if one is given.
     *
     * @param list<string> $permissions
     */
    private function bierfamilie(array $permissions, ?string $member): BierfamilieFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions, null === $member ? [] : [MembersFacade::OWN_MEMBER_GROUP.$member]));

        return new BierfamilieFacade(
            $this->persistence,
            $security,
            new NullLogger(),
            new MembersBierfamilieDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger()), $security),
        );
    }
}
