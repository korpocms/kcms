<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Circulars\Domain\PublicApi;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Circulars\Domain\Extensions\AudienceList;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMember;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatus;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatusesFailure;
use Kcms\Features\Circulars\Domain\PublicApi\CircularComposition;
use Kcms\Features\Circulars\Domain\PublicApi\CircularDraft;
use Kcms\Features\Circulars\Domain\PublicApi\CircularList;
use Kcms\Features\Circulars\Domain\PublicApi\CircularsFacade;
use Kcms\Features\Circulars\Domain\PublicApi\CircularsPermission;
use Kcms\Features\Circulars\Domain\PublicApi\CircularStatus;
use Kcms\Features\Circulars\Domain\PublicApi\ComposeDenied;
use Kcms\Features\Circulars\Domain\PublicApi\ComposeUnavailable;
use Kcms\Features\Circulars\Domain\PublicApi\SendCircularDenied;
use Kcms\Features\Circulars\Domain\PublicApi\SendCircularRefused;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Circulars\Fakes\FakeAudience;
use Kcms\Tests\Unit\Features\Circulars\Fakes\FakeSender;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method is protected, and each returns
 * its denied failure for a user without circulars.send. Without a mailer
 * the facade reports mail as not configured.
 *
 * @internal
 *
 * @coversNothing
 */
final class CircularsFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(CircularsFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(CircularsFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
    }

    /**
     * @return iterable<string, array{\Closure(CircularsFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'compose' => [static fn (CircularsFacade $facade): ?bool => ($denied = $facade->compose()) instanceof ComposeDenied ? $denied->principalIsAnonymous : null];

        yield 'send' => [static fn (CircularsFacade $facade): ?bool => ($denied = $facade->send(new CircularDraft('Betreff', 'Text', ['s-1'], null, [], []))) instanceof SendCircularDenied ? $denied->principalIsAnonymous : null];
    }

    public function testCompositionHasTheCountsTheSenderAndTheLowerLimit(): void
    {
        $audience = new FakeAudience([new AudienceStatus('s-1', 'Bursch aktiv')], [new AudienceMember('m-1', 'Anna', 's-1', null, null)], [new AudienceList('l-1', 'Bierkasse', 'Rechnung.', 9)]);

        self::assertEquals(
            new CircularComposition([new CircularStatus('s-1', 'Bursch aktiv', 1)], [new CircularList('l-1', 'Bierkasse', 'Rechnung.', 9)], 'Max Muster', 'max@example.org', false, 10, 2_000_000),
            self::facade([CircularsPermission::Send->value], $audience, 2_000_000)->compose(),
        );
        $composition = self::facade([CircularsPermission::Send->value], $audience, PHP_INT_MAX)->compose();
        self::assertInstanceOf(CircularComposition::class, $composition);
        self::assertSame(10_485_760, $composition->maxTotalBytes);
    }

    public function testAnUnreadableAudienceIsUnavailable(): void
    {
        self::assertSame(ComposeUnavailable::Failed, self::facade([CircularsPermission::Send->value], new FakeAudience(AudienceStatusesFailure::Failed))->compose());
    }

    public function testWithoutAMailerNothingIsSent(): void
    {
        self::assertSame(SendCircularRefused::MailNotConfigured, self::facade([CircularsPermission::Send->value])->send(new CircularDraft('Betreff', 'Text', ['s-1'], null, [], [])));
    }

    /**
     * @param list<string> $permissions
     */
    private static function facade(array $permissions, FakeAudience $audience = new FakeAudience(), int $uploadLimit = PHP_INT_MAX): CircularsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));

        return new CircularsFacade($security, $audience, new FakeSender(), null, new NullLogger(), $uploadLimit);
    }
}
