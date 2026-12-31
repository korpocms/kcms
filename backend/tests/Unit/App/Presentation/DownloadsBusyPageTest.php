<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Presentation;

use Kcms\App\Presentation\DownloadsBusyPage;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class DownloadsBusyPageTest extends TestCase
{
    public function testThePageAsksForTheFileAgainWithoutAScript(): void
    {
        $page = new DownloadsBusyPage()->render();

        self::assertSame(503, $page->status);
        self::assertSame('5', $page->header('Retry-After'));
        self::assertSame('no-store', $page->header('Cache-Control'));
        self::assertStringContainsString('<meta http-equiv="refresh" content="5">', $page->body);
        self::assertStringNotContainsString('<script', $page->body);
    }
}
