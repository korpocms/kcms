<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Domain;

use Kcms\Features\Website\Domain\Internal\FormToken;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class FormTokenTest extends TestCase
{
    public function testTheTokenTellsItsAge(): void
    {
        $shownAt = new \DateTimeImmutable('2026-12-29 12:00:00', new \DateTimeZone('UTC'));

        self::assertSame(7, FormToken::age('key', FormToken::issue('key', $shownAt), $shownAt->modify('+7 seconds')));
    }

    public function testAChangedOrForeignTokenHasNoAge(): void
    {
        $now = new \DateTimeImmutable('2026-12-29 12:00:00', new \DateTimeZone('UTC'));
        $token = FormToken::issue('key', $now);
        [$time, $signature] = explode('.', $token);

        foreach (['', $time, ((int) $time - 60).'.'.$signature, $token."\n", $time.'.'.str_repeat('0', 64), FormToken::issue('other', $now)] as $forged) {
            self::assertNull(FormToken::age('key', $forged, $now), $forged);
        }
    }
}
