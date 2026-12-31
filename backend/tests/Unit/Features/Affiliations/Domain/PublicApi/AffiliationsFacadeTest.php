<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Affiliations\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Affiliations\Domain\Extensions\DirectoryOrganization;
use Kcms\Features\Affiliations\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Affiliations\Domain\Extensions\MembersFailure;
use Kcms\Features\Affiliations\Domain\Extensions\OrganizationsFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\ChoicesDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\ChoicesUnavailable;
use Kcms\Features\Affiliations\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\ForgetMemberUnavailable;
use Kcms\Features\Affiliations\Domain\PublicApi\MembersOfDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\MembersOfUnavailable;
use Kcms\Features\Affiliations\Domain\PublicApi\OrganizationView;
use Kcms\Features\Affiliations\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\ProfileUnavailable;
use Kcms\Features\Affiliations\Domain\PublicApi\RefersToDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\RefersToUnavailable;
use Kcms\Features\Affiliations\Domain\PublicApi\RemoveDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\RemoveRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\RemoveUnavailable;
use Kcms\Features\Affiliations\Domain\PublicApi\SaveDenied;
use Kcms\Features\Affiliations\Domain\PublicApi\SaveRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\SaveUnavailable;
use Kcms\Features\Affiliations\Domain\PublicApi\StepRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\StepRejection;
use Kcms\Features\Affiliations\Domain\PublicApi\StepView;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Affiliations\Fakes\StubDirectories;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method is protected, and each returns
 * its denied failure for a user without the feature's permissions, before
 * it touches the database.
 *
 * @internal
 *
 * @coversNothing
 */
final class AffiliationsFacadeTest extends TestCase
{
    private const array ALL = ['affiliations.all.manage', 'affiliations.all.view', 'affiliations.own.manage', 'affiliations.own.view'];

    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(AffiliationsFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(AffiliationsFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([], new StubDirectories())));
    }

    /**
     * @return iterable<string, array{\Closure(AffiliationsFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'profile' => [static fn (AffiliationsFacade $facade): ?bool => ($denied = $facade->profile('m-1')) instanceof ProfileDenied ? $denied->principalIsAnonymous : null];

        yield 'save' => [static fn (AffiliationsFacade $facade): ?bool => ($denied = $facade->save(null, 'm-1', 'o-1', null, [])) instanceof SaveDenied ? $denied->principalIsAnonymous : null];

        yield 'remove' => [static fn (AffiliationsFacade $facade): ?bool => ($denied = $facade->remove('m-1', 'a-1')) instanceof RemoveDenied ? $denied->principalIsAnonymous : null];

        yield 'choices' => [static fn (AffiliationsFacade $facade): ?bool => ($denied = $facade->choices()) instanceof ChoicesDenied ? $denied->principalIsAnonymous : null];

        yield 'membersOf' => [static fn (AffiliationsFacade $facade): ?bool => ($denied = $facade->membersOf('o-1')) instanceof MembersOfDenied ? $denied->principalIsAnonymous : null];

        yield 'forgetMember' => [static fn (AffiliationsFacade $facade): ?bool => ($denied = $facade->forgetMember('m-1')) instanceof ForgetMemberDenied ? $denied->principalIsAnonymous : null];

        yield 'refersTo' => [static fn (AffiliationsFacade $facade): ?bool => ($denied = $facade->refersTo('o-1')) instanceof RefersToDenied ? $denied->principalIsAnonymous : null];
    }

    public function testAMemberTheCallerMayNotSeeIsUnknown(): void
    {
        $directories = new StubDirectories();
        $directories->isVisible = false;
        $facade = self::facade(self::ALL, $directories);

        self::assertSame(ProfileRefused::UnknownMember, $facade->profile('m-1'));
        self::assertSame(SaveRefused::UnknownMember, $facade->save(null, 'm-1', 'o-1', null, []));
        self::assertSame(RemoveRefused::UnknownMember, $facade->remove('m-1', 'a-1'));
    }

    public function testOnlyOrganizationsOfTheRegisterAreAccepted(): void
    {
        $directories = new StubDirectories();
        $directories->organizations = [new DirectoryOrganization('o-1', 'AV Alania Bonn', null)];
        $facade = self::facade(self::ALL, $directories);

        self::assertSame(SaveRefused::UnknownOrganization, $facade->save(null, 'm-1', 'o-2', null, []));
        self::assertEquals([new OrganizationView('o-1', 'AV Alania Bonn', null)], $facade->choices());
    }

    public function testWhatConcernsEveryMemberNeedsThePermissionForEveryMember(): void
    {
        $own = self::facade(['affiliations.own.manage', 'affiliations.own.view'], new StubDirectories());

        self::assertEquals(new ForgetMemberDenied(false), $own->forgetMember('m-1'));
        self::assertEquals(new MembersOfDenied(false), $own->membersOf('o-1'));
        self::assertEquals(new RefersToDenied(false), $own->refersTo('o-1'));
        self::assertEquals(new ForgetMemberDenied(false), self::facade(['affiliations.all.view'], new StubDirectories())->forgetMember('m-1'));
    }

    public function testTheFirstInvalidStepIsRefused(): void
    {
        $directories = new StubDirectories();
        $directories->organizations = [new DirectoryOrganization('o-1', 'AV Alania Bonn', null)];
        $facade = self::facade(self::ALL, $directories);
        $valid = new StepView('2014W', 'Rezeption', null);

        self::assertEquals(new StepRefused(1, StepRejection::SemesterInvalid), $facade->save(null, 'm-1', 'o-1', null, [$valid, new StepView('2014', '', null)]));
        self::assertEquals(new StepRefused(0, StepRejection::TitleInvalid), $facade->save(null, 'm-1', 'o-1', null, [new StepView('2014W', ' ', null), $valid]));
        self::assertEquals(new StepRefused(0, StepRejection::TitleInvalid), $facade->save(null, 'm-1', 'o-1', null, [new StepView('2014W', str_repeat('a', 101), null)]));
        self::assertEquals(new StepRefused(0, StepRejection::NoteTooLong), $facade->save(null, 'm-1', 'o-1', null, [new StepView('2014W', 'Rezeption', str_repeat('a', 501))]));
        self::assertSame(SaveRefused::TooManySteps, $facade->save(null, 'm-1', 'o-1', null, array_fill(0, 51, $valid)));
    }

    public function testTheEndIsASemesterOfTheCalendarAndNotBeforeAStep(): void
    {
        $directories = new StubDirectories();
        $directories->organizations = [new DirectoryOrganization('o-1', 'AV Alania Bonn', null)];
        $facade = self::facade(self::ALL, $directories);

        self::assertSame(SaveRefused::EndInvalid, $facade->save(null, 'm-1', 'o-1', '1944W', []));
        self::assertSame(SaveRefused::StepAfterEnd, $facade->save(null, 'm-1', 'o-1', '2014S', [new StepView('2014W', 'Rezeption', null)]));
    }

    public function testWhatCannotBeReadIsAFailure(): void
    {
        $directories = new StubDirectories();
        $directories->organizations = [new DirectoryOrganization('o-1', 'AV Alania Bonn', null)];
        $facade = self::facade(self::ALL, $directories);
        self::assertSame(ProfileUnavailable::DatabaseFailed, $facade->profile('m-1'));
        self::assertSame(SaveUnavailable::DatabaseFailed, $facade->save(null, 'm-1', 'o-1', null, []));
        self::assertSame(RemoveUnavailable::DatabaseFailed, $facade->remove('m-1', 'a-1'));
        self::assertSame(MembersOfUnavailable::DatabaseFailed, $facade->membersOf('o-1'));
        self::assertSame(ForgetMemberUnavailable::DatabaseFailed, $facade->forgetMember('m-1'));
        self::assertSame(RefersToUnavailable::DatabaseFailed, $facade->refersTo('o-1'));

        $directories->organizations = OrganizationsFailure::Failed;
        self::assertSame(ProfileUnavailable::OrganizationsUnavailable, $facade->profile('m-1'));
        self::assertSame(SaveUnavailable::OrganizationsUnavailable, $facade->save(null, 'm-1', 'o-1', null, []));
        self::assertSame(RemoveUnavailable::OrganizationsUnavailable, $facade->remove('m-1', 'a-1'));
        self::assertSame(ChoicesUnavailable::OrganizationsUnavailable, $facade->choices());

        $directories->members = MembersFailure::Failed;
        self::assertSame(MembersOfUnavailable::MembersUnavailable, $facade->membersOf('o-1'));

        $directories->isVisible = IsVisibleFailure::Failed;
        self::assertSame(ProfileUnavailable::MembersUnavailable, $facade->profile('m-1'));
        self::assertSame(SaveUnavailable::MembersUnavailable, $facade->save(null, 'm-1', 'o-1', null, []));
        self::assertSame(RemoveUnavailable::MembersUnavailable, $facade->remove('m-1', 'a-1'));
    }

    /**
     * @param list<string> $permissions
     */
    private static function facade(array $permissions, StubDirectories $directories): AffiliationsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new AffiliationsFacade($persistence, $security, new NullLogger(), $directories, $directories);
    }
}
