<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Presentation;

use Kcms\App\Presentation\UpdateNoticePage;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class UpdateNoticePageTest extends TestCase
{
    public function testThePageAsksToComeBackAfterThePause(): void
    {
        $page = new UpdateNoticePage()->render(5);

        self::assertSame(503, $page->status);
        self::assertSame('5', $page->header('Retry-After'));
        self::assertStringContainsString('location.reload(), 5000)', $page->body);
    }

    public function testThePageHasTheColoursOfTheInstallation(): void
    {
        $page = new UpdateNoticePage()->render(5);

        self::assertStringContainsString('<link rel="stylesheet" href="/content/appearance/theme.css">', $page->body);
        self::assertStringContainsString('<link rel="stylesheet" href="/app/public-site.css">', $page->body);
    }
}
