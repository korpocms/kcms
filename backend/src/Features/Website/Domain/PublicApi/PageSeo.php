<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Model\Seo;

/**
 * What a revision tells search engines and social networks (PRD 001). An
 * empty text is not set.
 */
final readonly class PageSeo
{
    /**
     * @param string $searchTitle       takes the place of the title in search results
     * @param string $description       describes the page in search results
     * @param string $socialTitle       the title of a shared link
     * @param string $socialDescription the description of a shared link
     * @param bool   $isIndexed         whether search engines may list the page
     */
    public function __construct(
        public string $searchTitle = '',
        public string $description = '',
        public string $socialTitle = '',
        public string $socialDescription = '',
        public bool $isIndexed = true,
    ) {}

    public static function of(Seo $seo): self
    {
        return new self($seo->searchTitle, $seo->description, $seo->socialTitle, $seo->socialDescription, $seo->isIndexed);
    }
}
