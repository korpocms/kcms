<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Internal;

use Kcms\Features\Photos\Domain\Extensions\DirectoryEvent;
use Kcms\Features\Photos\Domain\Extensions\EventDirectory;
use Kcms\Features\Photos\Domain\Extensions\EventDirectoryFailure;
use Kcms\Features\Photos\Domain\Extensions\NamesOfFailure;
use Kcms\Features\Photos\Domain\Extensions\PersonNames;
use Kcms\Features\Photos\Domain\Model\AlbumContent;
use Kcms\Features\Photos\Domain\Model\AlbumCount;
use Kcms\Features\Photos\Domain\Model\ImageSize;
use Kcms\Features\Photos\Domain\Model\Photo;
use Kcms\Features\Photos\Domain\Ports\AlbumCountsFailure;
use Kcms\Features\Photos\Domain\Ports\ArchivePhotosFailure;
use Kcms\Features\Photos\Domain\Ports\PhotoByIdFailure;
use Kcms\Features\Photos\Domain\Ports\PhotoFiles;
use Kcms\Features\Photos\Domain\Ports\PhotosOfEventFailure;
use Kcms\Features\Photos\Domain\Ports\PhotoStore;
use Kcms\Features\Photos\Domain\Ports\StorePhotoFailure;
use Psr\Log\LoggerInterface;

/**
 * The photos with their files, and the events they belong to, without
 * any permission check: the facade checks them (ADR 048).
 */
final readonly class PhotoLibrary
{
    /** The longest name of an uploaded file that is kept. */
    private const int NAME_LENGTH = 255;

    public function __construct(
        private PhotoStore $store,
        private PhotoFiles $files,
        private EventDirectory $events,
        private PersonNames $names,
        private LoggerInterface $logger,
    ) {}

    /**
     * Every event the caller may see, newest first, by ID.
     *
     * @return array<string, DirectoryEvent>|VisibleEventsFailure
     */
    #[\NoDiscard]
    public function visibleEvents(): array|VisibleEventsFailure
    {
        $events = $this->events->visibleEvents();

        return $events instanceof EventDirectoryFailure ? VisibleEventsFailure::EventsUnavailable : $events;
    }

    #[\NoDiscard]
    public function visibleEvent(string $eventId): DirectoryEvent|VisibleEventFailure
    {
        $events = $this->events->visibleEvents();
        if ($events instanceof EventDirectoryFailure) {
            return VisibleEventFailure::EventsUnavailable;
        }

        return $events[$eventId] ?? VisibleEventFailure::UnknownEvent;
    }

    /**
     * The count and first photos of every album, by event.
     *
     * @return array<string, AlbumCount>|CountAlbumsFailure
     */
    #[\NoDiscard]
    public function albumCounts(): array|CountAlbumsFailure
    {
        $counts = $this->store->albums();
        if ($counts instanceof AlbumCountsFailure) {
            return CountAlbumsFailure::DatabaseFailed;
        }
        $byEvent = [];
        foreach ($counts as $count) {
            $byEvent[$count->eventRef] = $count;
        }

        return $byEvent;
    }

    /**
     * @return list<Photo>|PhotosOfFailure
     */
    #[\NoDiscard]
    public function photosOf(string $eventRef): array|PhotosOfFailure
    {
        $photos = $this->store->ofEvent($eventRef);

        return $photos instanceof PhotosOfEventFailure ? PhotosOfFailure::DatabaseFailed : $photos;
    }

    /**
     * The photos of the event with the names of their uploaders.
     */
    #[\NoDiscard]
    public function albumContent(string $eventRef): AlbumContent|AlbumContentFailure
    {
        $photos = $this->store->ofEvent($eventRef);
        if ($photos instanceof PhotosOfEventFailure) {
            return AlbumContentFailure::DatabaseFailed;
        }
        $names = $this->names->namesOf(array_values(array_unique(array_map(static fn (Photo $photo): string => $photo->uploadedBy, $photos))));
        if ($names instanceof NamesOfFailure) {
            return AlbumContentFailure::NamesUnavailable;
        }

        return new AlbumContent($photos, $names);
    }

    #[\NoDiscard]
    public function photo(string $id): Photo|ReadPhotoFailure
    {
        $photo = $this->store->byId($id);

        return match ($photo) {
            PhotoByIdFailure::UnknownPhoto => ReadPhotoFailure::UnknownPhoto,
            PhotoByIdFailure::DatabaseFailed => ReadPhotoFailure::DatabaseFailed,
            default => $photo,
        };
    }

    /**
     * Stores the image at the temporary path as an internal photo of the
     * event. Nothing is left behind when it fails.
     */
    #[\NoDiscard]
    public function add(string $eventRef, string $temporaryPath, ?\DateTimeImmutable $takenAt, string $clientName, string $uploadedBy, \DateTimeImmutable $uploadedAt): AddPhotoFailure|Photo
    {
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return AddPhotoFailure::RandomnessFailed;
        }
        $stored = $this->files->store($id, $temporaryPath);
        if ($stored instanceof StorePhotoFailure) {
            return match ($stored) {
                StorePhotoFailure::UnsupportedImage => AddPhotoFailure::UnsupportedImage,
                StorePhotoFailure::TooLarge => AddPhotoFailure::TooLarge,
                StorePhotoFailure::ProcessingUnavailable => AddPhotoFailure::ProcessingUnavailable,
                StorePhotoFailure::StorageFailed => AddPhotoFailure::StorageFailed,
            };
        }
        $name = trim($clientName);
        $photo = new Photo(
            $id,
            $eventRef,
            false,
            $takenAt,
            $stored->width,
            $stored->height,
            $stored->size,
            '' === $name ? 'Foto.jpg' : mb_substr($name, 0, self::NAME_LENGTH),
            $uploadedBy,
            $uploadedAt,
        );
        if (null !== $this->store->insert($photo)) {
            if (null !== $this->files->delete($id)) {
                $this->logger->error('Files of an unsaved photo not removed', ['photo' => $id]);
            }

            return AddPhotoFailure::DatabaseFailed;
        }

        return $photo;
    }

    /**
     * The name of the photo's uploader, or null if the names could not be
     * read.
     */
    public function uploaderName(Photo $photo): ?string
    {
        $names = $this->names->namesOf([$photo->uploadedBy]);

        return $names instanceof NamesOfFailure ? null : $names[$photo->uploadedBy] ?? '';
    }

    /**
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function setPublic(array $ids, bool $isPublic): ?ChangeVisibilityFailure
    {
        return null === $this->store->setPublic($ids, $isPublic) ? null : ChangeVisibilityFailure::DatabaseFailed;
    }

    /**
     * Deletes the photos and then their files. A file left behind belongs
     * to no photo and is never delivered, so a failure is only logged.
     *
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function remove(array $ids): ?RemovePhotosFailure
    {
        if ([] === $ids) {
            return null;
        }
        if (null !== $this->store->delete($ids)) {
            return RemovePhotosFailure::DatabaseFailed;
        }
        foreach ($ids as $id) {
            if (null !== $this->files->delete($id)) {
                $this->logger->error('Files of a deleted photo not removed', ['photo' => $id]);
            }
        }

        return null;
    }

    /**
     * A ZIP archive with the originals of the photos, each under its
     * name as a JPEG; a name that repeats gets a number, such as
     * "IMG_2041 (2).jpg".
     *
     * @param list<Photo> $photos
     */
    #[\NoDiscard]
    public function archive(array $photos): ArchiveFailure|string
    {
        $names = [];
        $taken = [];
        foreach ($photos as $photo) {
            $base = preg_replace('/\.[^.\/]*$/', '', $photo->originalName) ?? '';
            $base = '' === $base ? 'Foto' : str_replace(['/', '\\'], '_', $base);
            $name = $base.'.jpg';
            for ($number = 2; isset($taken[mb_strtolower($name)]); ++$number) {
                $name = sprintf('%s (%d).jpg', $base, $number);
            }
            $taken[mb_strtolower($name)] = true;
            $names[$photo->id] = $name;
        }
        $path = $this->files->archive($names);

        return $path instanceof ArchivePhotosFailure ? ArchiveFailure::StorageFailed : $path;
    }

    public function path(string $id, ImageSize $size): string
    {
        return $this->files->path($id, $size);
    }
}
