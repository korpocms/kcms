<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Presentation;

use Kcms\App\Presentation\PublicPlaceholderPage;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PublicPlaceholderPageTest extends TestCase
{
    public function testTheTitleIsTheAssociationName(): void
    {
        $page = new PublicPlaceholderPage()->render('Corps Borussia');

        self::assertSame(200, $page->status);
        self::assertStringContainsString('<title>Corps Borussia</title>', $page->body);
    }

    public function testTheAssociationNameIsEscaped(): void
    {
        $page = new PublicPlaceholderPage()->render('K.St.V. "Rhenania" & <Freunde>');

        self::assertStringContainsString('<title>K.St.V. &quot;Rhenania&quot; &amp; &lt;Freunde&gt;</title>', $page->body);
    }

    public function testWithoutANameTheTitleIsTheProductName(): void
    {
        $page = new PublicPlaceholderPage()->render(null);

        self::assertStringContainsString('<title>KC Management System</title>', $page->body);
    }

    public function testThePageLinksTheFavicon(): void
    {
        $page = new PublicPlaceholderPage()->render(null);

        self::assertStringContainsString('<link rel="icon" href="/content/association/favicon">', $page->body);
    }

    public function testThePageHasTheColoursOfTheInstallation(): void
    {
        $page = new PublicPlaceholderPage()->render(null);

        self::assertStringContainsString('<link rel="stylesheet" href="/content/appearance/theme.css">', $page->body);
        self::assertStringContainsString('<link rel="stylesheet" href="/app/public-site.css">', $page->body);
    }
}
