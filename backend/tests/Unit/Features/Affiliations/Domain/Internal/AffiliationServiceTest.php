<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Affiliations\Domain\Internal;

use Kcms\Features\Affiliations\Domain\Internal\AddFailure;
use Kcms\Features\Affiliations\Domain\Internal\AffiliationService;
use Kcms\Features\Affiliations\Domain\Internal\AffiliationsInFailure;
use Kcms\Features\Affiliations\Domain\Internal\AffiliationsOfFailure;
use Kcms\Features\Affiliations\Domain\Internal\ForgetFailure;
use Kcms\Features\Affiliations\Domain\Internal\RefersToFailure;
use Kcms\Features\Affiliations\Domain\Model\Affiliation;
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

        self::assertNull($service->add('m-1', 'o-1', []));
        self::assertNull($service->add('m-1', 'o-2', []));
        self::assertNull($service->add('m-2', 'o-1', []), 'Several members can belong to one organization.');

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

        self::assertNull($service->add('m-1', 'o-1', []));
        self::assertSame(AddFailure::AlreadyAffiliated, $service->add('m-1', 'o-1', []));
        self::assertCount(1, $store->affiliations);
    }

    public function testForgettingAMemberKeepsTheAffiliationsOfOthers(): void
    {
        $store = new InMemoryAffiliationStore();
        $service = new AffiliationService($store);
        foreach ([['m-1', 'o-1'], ['m-1', 'o-2'], ['m-2', 'o-1']] as [$member, $organization]) {
            self::assertNull($service->add($member, $organization, []));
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
        $step = Step::parse('2014W', 'Rezeption', null);
        self::assertInstanceOf(Step::class, $step);

        self::assertSame(AddFailure::TooManySteps, $service->add('m-2', 'o-1', array_fill(0, 51, $step)));
        self::assertSame([], $service->affiliationsOf('m-2'));
        self::assertNull($service->add('m-1', 'o-1', array_fill(0, 50, $step)));
        $affiliations = $service->affiliationsOf('m-1');
        self::assertIsArray($affiliations);
        self::assertSame([50], array_map(static fn (Affiliation $affiliation): int => count($affiliation->steps), $affiliations));
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $store = new InMemoryAffiliationStore();
        $store->isUnavailable = true;
        $service = new AffiliationService($store);

        self::assertSame(AddFailure::DatabaseFailed, $service->add('m-1', 'o-1', []));
        self::assertSame(AffiliationsOfFailure::DatabaseFailed, $service->affiliationsOf('m-1'));
        self::assertSame(AffiliationsInFailure::DatabaseFailed, $service->affiliationsIn('o-1'));
        self::assertSame(ForgetFailure::DatabaseFailed, $service->forget('m-1'));
        self::assertSame(RefersToFailure::DatabaseFailed, $service->refersTo('o-1'));
    }
}
