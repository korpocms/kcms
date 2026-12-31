<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Affiliations\Domain\Internal;

use Kcms\Features\Affiliations\Domain\Internal\AffiliationService;
use Kcms\Features\Affiliations\Domain\Internal\AffiliationsInFailure;
use Kcms\Features\Affiliations\Domain\Internal\AffiliationsOfFailure;
use Kcms\Features\Affiliations\Domain\Internal\ForgetFailure;
use Kcms\Features\Affiliations\Domain\Internal\RefersToFailure;
use Kcms\Features\Affiliations\Domain\Internal\RemoveFailure;
use Kcms\Features\Affiliations\Domain\Internal\SaveFailure;
use Kcms\Features\Affiliations\Domain\Model\Affiliation;
use Kcms\Features\Affiliations\Domain\Model\Semester;
use Kcms\Features\Affiliations\Domain\Model\Step;
use Kcms\Tests\Unit\Features\Affiliations\Fakes\InMemoryAffiliationStore;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class AffiliationServiceTest extends TestCase
{
    public function testAnAffiliationIsAddedWithAnIdOfItsOwn(): void
    {
        $store = new InMemoryAffiliationStore();
        $service = new AffiliationService($store);

        self::assertNull($service->save(null, 'm-1', 'o-1', null, []));
        self::assertNull($service->save(null, 'm-1', 'o-2', null, []));
        self::assertNull($service->save(null, 'm-2', 'o-1', null, []), 'Several members can belong to one organization.');

        $affiliations = $service->affiliationsOf('m-1');
        self::assertIsArray($affiliations);
        self::assertSame(['o-1', 'o-2'], array_map(static fn (Affiliation $affiliation): string => $affiliation->organizationId, $affiliations));
        self::assertCount(3, $store->affiliations);
        $members = $service->affiliationsIn('o-1');
        self::assertIsArray($members);
        self::assertSame(['m-1', 'm-2'], array_map(static fn (Affiliation $affiliation): string => $affiliation->memberId, $members));
        self::assertMatchesRegularExpression('/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/', $affiliations[0]->id);
    }

    public function testAMemberBelongsToAnOrganizationOnce(): void
    {
        $store = new InMemoryAffiliationStore();
        $service = new AffiliationService($store);

        self::assertNull($service->save(null, 'm-1', 'o-1', null, []));
        self::assertSame(SaveFailure::AlreadyAffiliated, $service->save(null, 'm-1', 'o-1', null, []));
        self::assertCount(1, $store->affiliations);
    }

    public function testAChangedAffiliationKeepsItsId(): void
    {
        $store = self::storeWith(new Affiliation('a-1', 'm-1', 'o-1', [self::step('2014W')]));
        $service = new AffiliationService($store);

        self::assertNull($service->save('a-1', 'm-1', 'o-1', self::semester('2016S'), []), 'The organization may stay.');
        self::assertEquals(['a-1' => new Affiliation('a-1', 'm-1', 'o-1', [], self::semester('2016S'))], $store->affiliations);
        self::assertNull($service->save('a-1', 'm-1', 'o-2', null, []), 'And may change.');
        self::assertEquals(['a-1' => new Affiliation('a-1', 'm-1', 'o-2')], $store->affiliations);
    }

    public function testAChangeToAnOrganizationTheMemberBelongsToIsRefused(): void
    {
        $store = self::storeWith(new Affiliation('a-1', 'm-1', 'o-1', [self::step('2014W')]), new Affiliation('a-2', 'm-1', 'o-2'));
        $before = $store->affiliations;

        self::assertSame(SaveFailure::AlreadyAffiliated, new AffiliationService($store)->save('a-1', 'm-1', 'o-2', null, []));
        self::assertSame($before, $store->affiliations);
    }

    public function testOnlyTheMembersOwnAffiliationIsChangedOrRemoved(): void
    {
        $store = self::storeWith(new Affiliation('a-1', 'm-1', 'o-1'), new Affiliation('a-2', 'm-2', 'o-1'));
        $service = new AffiliationService($store);
        $before = $store->affiliations;

        foreach (['a-2', 'unknown', ''] as $id) {
            self::assertSame(SaveFailure::UnknownAffiliation, $service->save($id, 'm-1', 'o-3', null, []));
            self::assertSame(RemoveFailure::UnknownAffiliation, $service->remove('m-1', $id));
        }
        self::assertSame($before, $store->affiliations);

        self::assertNull($service->remove('m-1', 'a-1'));
        self::assertSame(['a-2'], array_keys($store->affiliations));
        self::assertSame(RemoveFailure::UnknownAffiliation, $service->remove('m-1', 'a-1'), 'It is gone.');
    }

    public function testNoStepLiesAfterTheEnd(): void
    {
        $store = self::storeWith(new Affiliation('a-1', 'm-1', 'o-1'));
        $service = new AffiliationService($store);
        $before = $store->affiliations;

        self::assertSame(SaveFailure::StepAfterEnd, $service->save('a-1', 'm-1', 'o-1', self::semester('2016S'), [self::step('2016W'), self::step('2014W')]));
        self::assertSame($before, $store->affiliations);
        self::assertNull($service->save('a-1', 'm-1', 'o-1', self::semester('2016S'), [self::step('2016S'), self::step('2014W')]), 'One in the same semester is fine.');
    }

    public function testForgettingAMemberKeepsTheAffiliationsOfOthers(): void
    {
        $store = new InMemoryAffiliationStore();
        $service = new AffiliationService($store);
        foreach ([['m-1', 'o-1'], ['m-1', 'o-2'], ['m-2', 'o-1']] as [$member, $organization]) {
            self::assertNull($service->save(null, $member, $organization, null, []));
        }
        self::assertTrue($service->refersTo('o-2'));

        self::assertNull($service->forget('m-1'));
        self::assertNull($service->forget('m-1'), 'A member without affiliations is fine.');

        self::assertSame([], $service->affiliationsOf('m-1'));
        self::assertTrue($service->refersTo('o-1'), 'Another member belongs to it.');
        self::assertFalse($service->refersTo('o-2'));
    }

    public function testAnAffiliationHasAtMostFiftySteps(): void
    {
        $store = new InMemoryAffiliationStore();
        $service = new AffiliationService($store);
        $step = self::step('2014W');

        self::assertSame(SaveFailure::TooManySteps, $service->save(null, 'm-2', 'o-1', null, array_fill(0, 51, $step)));
        self::assertSame([], $service->affiliationsOf('m-2'));
        self::assertNull($service->save(null, 'm-1', 'o-1', null, array_fill(0, 50, $step)));
        $affiliations = $service->affiliationsOf('m-1');
        self::assertIsArray($affiliations);
        self::assertSame([50], array_map(static fn (Affiliation $affiliation): int => count($affiliation->steps), $affiliations));
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $store = new InMemoryAffiliationStore();
        $store->isUnavailable = true;
        $service = new AffiliationService($store);

        self::assertSame(SaveFailure::DatabaseFailed, $service->save(null, 'm-1', 'o-1', null, []));
        self::assertSame(SaveFailure::DatabaseFailed, $service->save('a-1', 'm-1', 'o-1', null, []));
        self::assertSame(RemoveFailure::DatabaseFailed, $service->remove('m-1', 'a-1'));
        self::assertSame(AffiliationsOfFailure::DatabaseFailed, $service->affiliationsOf('m-1'));
        self::assertSame(AffiliationsInFailure::DatabaseFailed, $service->affiliationsIn('o-1'));
        self::assertSame(ForgetFailure::DatabaseFailed, $service->forget('m-1'));
        self::assertSame(RefersToFailure::DatabaseFailed, $service->refersTo('o-1'));
    }

    private static function storeWith(Affiliation ...$affiliations): InMemoryAffiliationStore
    {
        $store = new InMemoryAffiliationStore();
        foreach ($affiliations as $affiliation) {
            $store->affiliations[$affiliation->id] = $affiliation;
        }

        return $store;
    }

    private static function step(string $semester): Step
    {
        $step = Step::parse($semester, 'Rezeption', null);
        self::assertInstanceOf(Step::class, $step);

        return $step;
    }

    private static function semester(string $value): Semester
    {
        $semester = Semester::parse($value);
        self::assertInstanceOf(Semester::class, $semester);

        return $semester;
    }
}
