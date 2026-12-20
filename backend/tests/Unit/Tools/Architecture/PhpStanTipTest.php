<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Architecture;

use Kcms\Tools\Architecture\PhpStan\PhpStanTip;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PhpStanTipTest extends TestCase
{
    public function testMovesLeadingSymbolsToTheEndOfTheLine(): void
    {
        self::assertSame(
            "[ARCH-15] Rule: text\n\nBAD: ✗\nuse A;\n\nGOOD: ✓\nuse B;",
            PhpStanTip::fromMessage("[ARCH-15] Rule: text\n\n✗ BAD:\nuse A;\n\n✓ GOOD:\nuse B;"),
        );
    }

    public function testKeepsLinesThatSurviveTrimming(): void
    {
        self::assertSame("- Members.domain.model: Kcms\\Features\\Members\\Domain\\Model\nnext →", PhpStanTip::fromMessage("- Members.domain.model: Kcms\\Features\\Members\\Domain\\Model\nnext →"));
    }
}
