<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Features\Website\Domain\PublicApi\SitemapPage;

/**
 * The files search engines ask for: /robots.txt and /sitemap.xml
 * (ADR 021). A sitemap holds complete addresses, so without a main address
 * there is none.
 */
final readonly class SearchEngineFiles
{
    public const string ROBOTS = '/robots.txt';

    public const string SITEMAP = '/sitemap.xml';

    /**
     * @param null|string $mainAddress such as "https://verein.example", null while none is set
     */
    public static function robots(?string $mainAddress): string
    {
        return "User-agent: *\nDisallow:\n".(null === $mainAddress ? '' : "\nSitemap: ".$mainAddress.self::SITEMAP."\n");
    }

    /**
     * @param list<SitemapPage> $pages
     */
    public static function sitemap(string $mainAddress, array $pages): string
    {
        $urls = array_map(static fn (SitemapPage $page): string => sprintf(
            "  <url><loc>%s</loc><lastmod>%s</lastmod></url>\n",
            htmlspecialchars($mainAddress.$page->path, ENT_XML1 | ENT_QUOTES, 'UTF-8'),
            $page->savedAt->format('Y-m-d\TH:i:sP'),
        ), $pages);

        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n".implode('', $urls)."</urlset>\n";
    }
}
