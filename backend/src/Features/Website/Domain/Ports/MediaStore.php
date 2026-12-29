<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Features\Website\Domain\Model\MediaImage;
use Kcms\Features\Website\Domain\Model\PageUse;

/**
 * The records of the uploaded images.
 */
interface MediaStore
{
    /**
     * Every image, newest first.
     *
     * @return AllMediaFailure|list<MediaImage>
     */
    #[\NoDiscard]
    public function all(): AllMediaFailure|array;

    /**
     * The images among the IDs that exist, by ID.
     *
     * @param list<string> $ids
     *
     * @return array<string, MediaImage>|MediaByIdsFailure
     */
    #[\NoDiscard]
    public function byIds(array $ids): array|MediaByIdsFailure;

    #[\NoDiscard]
    public function insert(MediaImage $image): ?InsertMediaFailure;

    #[\NoDiscard]
    public function delete(string $id): ?DeleteMediaRowFailure;

    /**
     * The pages that show an image in their published or latest revision,
     * by the ID of the image. The keys may contain other IDs as well.
     *
     * @return array<string, list<PageUse>>|MediaUsageFailure
     */
    #[\NoDiscard]
    public function usage(): array|MediaUsageFailure;
}
