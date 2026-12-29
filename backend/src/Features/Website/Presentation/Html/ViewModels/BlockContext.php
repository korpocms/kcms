<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Features\Website\Domain\PublicApi\ImageValue;
use Kcms\Features\Website\Domain\PublicApi\LinkValue;
use Kcms\Features\Website\Domain\PublicApi\PageImage;
use Kcms\Features\Website\Presentation\Html\Views\LinkState;
use Kcms\Features\Website\Presentation\Html\Views\PictureState;

/**
 * What a block needs to know about its page: whether it is the first
 * block, and where the images and pages are that its values name.
 */
final readonly class BlockContext
{
    /** The sizes of an image beside a text in the column of the page. */
    public const string HALF_WIDTH = '(min-width: 51rem) 23rem, (min-width: 40rem) 50vw, 100vw';

    private const string MEDIA = '/content/website/media/';

    /**
     * @param array<string, PageImage> $images    by ID
     * @param array<string, string>    $pagePaths by the ID of the page
     */
    public function __construct(
        public bool $isFirst = false,
        private array $images = [],
        private array $pagePaths = [],
    ) {}

    /**
     * @param string $sizes how wide the block shows the image, as the sizes attribute
     *
     * @return null|PictureState null without an image or if it was deleted
     */
    public function picture(ImageValue $value, string $sizes): ?PictureState
    {
        $image = $this->images[$value->id ?? ''] ?? null;
        if (null === $image) {
            return null;
        }
        $files = [];
        foreach ($image->widths as $size => $width) {
            // A small image has the same width in several files.
            $files[$width] ??= self::MEDIA."{$image->id}/{$size} {$width}w";
        }

        return new PictureState(
            self::MEDIA.$image->id,
            implode(', ', $files),
            $sizes,
            $image->width,
            $image->height,
            $value->isDecorative ? '' : $value->alt,
            !$this->isFirst,
        );
    }

    /**
     * @return null|LinkState null without a link or if visitors cannot open its page
     */
    public function link(LinkValue $value): ?LinkState
    {
        $href = null === $value->pageId ? $value->url : $this->pagePaths[$value->pageId] ?? null;

        return null === $href || '' === $href || '' === $value->label ? null : new LinkState($href, $value->label);
    }
}
