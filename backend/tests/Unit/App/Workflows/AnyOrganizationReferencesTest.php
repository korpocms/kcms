<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\AnyOrganizationReferences;
use Kcms\Features\Organizations\Domain\Extensions\RefersToFailure;
use Kcms\Tests\Unit\Features\Organizations\Fakes\StubReferences;
use PHPUnit\Framework\TestCase;

/**
 * Several references as one: one that refers is enough, and a failure
 * never turns into "nothing refers to it".
 *
 * @internal
 *
 * @coversNothing
 */
final class AnyOrganizationReferencesTest extends TestCase
{
    public function testNothingRefersWhenNoneDoes(): void
    {
        self::assertFalse(self::answer());
        self::assertFalse(self::answer(false, false));
    }

    public function testOneThatRefersIsEnough(): void
    {
        self::assertTrue(self::answer(false, true, false));
    }

    public function testOneThatRefersOutweighsAnEarlierFailure(): void
    {
        self::assertTrue(self::answer(RefersToFailure::Failed, true));
    }

    public function testAFailureStaysAFailureWhenNoneRefers(): void
    {
        self::assertSame(RefersToFailure::Failed, self::answer(RefersToFailure::Failed, false));
        self::assertSame(RefersToFailure::Failed, self::answer(false, RefersToFailure::Failed));
    }

    private static function answer(bool|RefersToFailure ...$answers): bool|RefersToFailure
    {
        $references = array_map(static fn (bool|RefersToFailure $answer): StubReferences => new StubReferences($answer), array_values($answers));

        return new AnyOrganizationReferences($references)->refersTo('o-1');
    }
}
