<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Website\Domain\Model\ImageSize;
use Kcms\Features\Website\Domain\Model\MediaImage;
use Kcms\Features\Website\Domain\Ports\AllMediaFailure;
use Kcms\Features\Website\Domain\Ports\DeleteMediaRowFailure;
use Kcms\Features\Website\Domain\Ports\MediaByIdsFailure;
use Kcms\Features\Website\Domain\Ports\MediaFiles;
use Kcms\Features\Website\Domain\Ports\MediaStore;
use Kcms\Features\Website\Domain\Ports\MediaUsageFailure;
use Kcms\Features\Website\Domain\Ports\StoreMediaFailure;
use Psr\Log\LoggerInterface;

/**
 * The images uploaded for the public pages. An image is stored once and
 * never changes; pages name it by its ID.
 */
final readonly class MediaLibrary
{
    private const int NAME_LENGTH = 255;

    public function __construct(
        private MediaStore $store,
        private MediaFiles $files,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * @return list<MediaUse>|ListMediaFailure newest first
     */
    #[\NoDiscard]
    public function list(): array|ListMediaFailure
    {
        $images = $this->store->all();
        $usage = $this->store->usage();
        if ($images instanceof AllMediaFailure || $usage instanceof MediaUsageFailure) {
            return ListMediaFailure::DatabaseFailed;
        }

        return array_map(static fn (MediaImage $image): MediaUse => new MediaUse($image, $usage[$image->id] ?? []), $images);
    }

    /**
     * Stores the image at the temporary path. Nothing is left behind when
     * it fails.
     */
    #[\NoDiscard]
    public function add(string $temporaryPath, string $clientName, string $uploadedBy): AddMediaFailure|MediaImage
    {
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return AddMediaFailure::RandomnessFailed;
        }
        $stored = $this->files->store($id, $temporaryPath);
        if ($stored instanceof StoreMediaFailure) {
            return match ($stored) {
                StoreMediaFailure::UnsupportedImage => AddMediaFailure::UnsupportedImage,
                StoreMediaFailure::TooLarge => AddMediaFailure::TooLarge,
                StoreMediaFailure::ProcessingUnavailable => AddMediaFailure::ProcessingUnavailable,
                StoreMediaFailure::StorageFailed => AddMediaFailure::StorageFailed,
            };
        }
        $name = trim(mb_scrub($clientName, 'UTF-8'));
        $image = new MediaImage(
            $id,
            '' === $name ? 'Bild' : mb_substr($name, 0, self::NAME_LENGTH),
            $stored->mime,
            $stored->width,
            $stored->height,
            $stored->bytes,
            $uploadedBy,
            $this->clock->now(),
        );
        if (null !== $this->store->insert($image)) {
            if (null !== $this->files->delete($id)) {
                $this->logger->error('Files of an unsaved image not removed', ['image' => $id]);
            }

            return AddMediaFailure::DatabaseFailed;
        }

        return $image;
    }

    /**
     * Deletes an image that no published or latest revision shows. An
     * older revision that is published later leaves it out.
     */
    #[\NoDiscard]
    public function remove(string $id): ?RemoveMediaFailure
    {
        // ponytail: a page saved with the image between this check and the
        // deletion loses it; a lock helps if that ever happens.
        $image = $this->find($id);
        $usage = $this->store->usage();
        if ($usage instanceof MediaUsageFailure || ReadMediaFailure::DatabaseFailed === $image) {
            return RemoveMediaRefused::DatabaseFailed;
        }
        if (ReadMediaFailure::UnknownImage === $image) {
            return RemoveMediaRefused::UnknownImage;
        }
        $pages = $usage[$id] ?? [];
        if ([] !== $pages) {
            return new MediaInUse($pages);
        }
        $deleted = $this->store->delete($id);
        if (null !== $deleted) {
            return match ($deleted) {
                DeleteMediaRowFailure::UnknownImage => RemoveMediaRefused::UnknownImage,
                DeleteMediaRowFailure::DatabaseFailed => RemoveMediaRefused::DatabaseFailed,
            };
        }
        // A file left behind belongs to no image and is never delivered.
        if (null !== $this->files->delete($id)) {
            $this->logger->error('Files of a deleted image not removed', ['image' => $id]);
        }
        $this->logger->info('Image deleted', ['image' => $id]);

        return null;
    }

    #[\NoDiscard]
    public function find(string $id): MediaImage|ReadMediaFailure
    {
        $images = $this->store->byIds([$id]);
        if ($images instanceof MediaByIdsFailure) {
            return ReadMediaFailure::DatabaseFailed;
        }

        return $images[$id] ?? ReadMediaFailure::UnknownImage;
    }

    public function path(MediaImage $image, ImageSize $size): string
    {
        return $this->files->path($image->id, $size);
    }
}
