<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Ports;

use Kcms\Features\Photos\Domain\Model\AlbumCount;
use Kcms\Features\Photos\Domain\Model\Photo;

/**
 * The rows of the photos (ADR 048).
 */
interface PhotoStore
{
    #[\NoDiscard]
    public function insert(Photo $photo): ?InsertPhotoFailure;

    /**
     * The event's photos by the time they were taken, those without one
     * last, then by upload and name.
     *
     * @return list<Photo>|PhotosOfEventFailure
     */
    #[\NoDiscard]
    public function ofEvent(string $eventRef): array|PhotosOfEventFailure;

    #[\NoDiscard]
    public function byId(string $id): Photo|PhotoByIdFailure;

    /**
     * Every event that has photos, with its count and its first photos.
     *
     * @return AlbumCountsFailure|list<AlbumCount>
     */
    #[\NoDiscard]
    public function albums(): AlbumCountsFailure|array;

    /**
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function setPublic(array $ids, bool $isPublic): ?SetPublicFailure;

    /**
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function delete(array $ids): ?DeletePhotoRowsFailure;
}
