<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Model\Seo;
use Kcms\Features\Website\Domain\Model\SocialImage;

/**
 * What a revision tells search engines and social networks (PRD 001). An
 * empty text is not set.
 */
final readonly class PageSeo
{
    /**
     * @param string     $searchTitle       takes the place of the title in search results
     * @param string     $description       describes the page in search results
     * @param string     $socialTitle       the title of a shared link
     * @param string     $socialDescription the description of a shared link
     * @param bool       $isIndexed         whether search engines may list the page
     * @param ImageValue $image             the image of a shared link
     */
    public function __construct(
        public string $searchTitle = '',
        public string $description = '',
        public string $socialTitle = '',
        public string $socialDescription = '',
        public bool $isIndexed = true,
        public ImageValue $image = new ImageValue(null, '', false),
    ) {}

    public static function of(Seo $seo): self
    {
        return new self($seo->searchTitle, $seo->description, $seo->socialTitle, $seo->socialDescription, $seo->isIndexed, new ImageValue($seo->image?->id, $seo->image->alt ?? '', $seo->image->isDecorative ?? false));
    }

    public function toSeo(): Seo
    {
        return new Seo(
            $this->searchTitle,
            $this->description,
            $this->socialTitle,
            $this->socialDescription,
            $this->isIndexed,
            null === $this->image->id ? null : new SocialImage($this->image->id, $this->image->alt, $this->image->isDecorative),
        );
    }
}
