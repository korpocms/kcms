<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * Questions that open to show their answers.
 */
final readonly class FaqBlockState
{
    /**
     * @param list<FaqEntryState> $entries
     * @param null|PictureState   $picture null without an image or if it was deleted
     */
    public function __construct(
        public ?string $title,
        public array $entries,
        public ?PictureState $picture,
    ) {}
}
