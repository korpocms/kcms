<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Presentation\Html\Views\GalleryBlockState;
use Kcms\Features\Website\Presentation\Html\Views\PictureState;

/**
 * Maps the values of a core/gallery/v1 block to its view.
 */
final readonly class GalleryBlock
{
    public const string TYPE = 'core/gallery/v1';

    public const string TEMPLATE = 'gallery-block.latte';

    public function state(BlockValues $values, BlockContext $context): GalleryBlockState
    {
        $title = $values->text('title');
        $images = $values->entries('images');
        $sizes = 1 === count($images) ? '(min-width: 64rem) 61rem, 100vw' : '(min-width: 64rem) 40rem, (min-width: 48rem) 66vw, 100vw';
        $pictures = array_values(array_filter(array_map(
            static fn (BlockValues $entry): ?PictureState => $context->picture($entry->image('image'), $sizes),
            $images,
        )));

        return new GalleryBlockState('' === $title ? null : $title, match (count($pictures)) {
            0, 1 => 'one',
            2 => 'two',
            3 => 'three',
            4 => 'four',
            5 => 'five',
            default => 'grid',
        }, $pictures);
    }
}
