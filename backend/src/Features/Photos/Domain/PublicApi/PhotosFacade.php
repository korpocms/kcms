<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Photos\Domain\Extensions\DirectoryEvent;
use Kcms\Features\Photos\Domain\Extensions\EventDirectory;
use Kcms\Features\Photos\Domain\Extensions\PersonNames;
use Kcms\Features\Photos\Domain\Internal\AddPhotoFailure;
use Kcms\Features\Photos\Domain\Internal\AlbumContentFailure;
use Kcms\Features\Photos\Domain\Internal\ArchiveFailure as ServiceArchiveFailure;
use Kcms\Features\Photos\Domain\Internal\Assembly\PhotosAssembly;
use Kcms\Features\Photos\Domain\Internal\CountAlbumsFailure;
use Kcms\Features\Photos\Domain\Internal\PhotoLibrary;
use Kcms\Features\Photos\Domain\Internal\PhotosOfFailure;
use Kcms\Features\Photos\Domain\Internal\ReadPhotoFailure;
use Kcms\Features\Photos\Domain\Internal\VisibleEventFailure;
use Kcms\Features\Photos\Domain\Internal\VisibleEventsFailure;
use Kcms\Features\Photos\Domain\Model\AlbumContent;
use Kcms\Features\Photos\Domain\Model\ImageSize;
use Kcms\Features\Photos\Domain\Model\Photo;
use Psr\Log\LoggerInterface;

/**
 * The photos of events, in one album per event (PRD 013, ADR 048).
 * Events are references to the feature that owns them; an album, and
 * every photo in it, is visible only to those who may see its event, and
 * an event the caller may not see answers like a missing one (ADR 039).
 * Seeing needs photos.view; uploading photos.own.manage; deleting one's
 * own photos photos.own.manage and every photo photos.all.manage; making
 * photos internal or public photos.visibility.manage.
 */
final class PhotosFacade
{
    /**
     * The most photos one archive holds: their IDs travel in the address,
     * which servers cut off at about 8 KB.
     */
    public const int MAX_ARCHIVE = 150;

    private ?PhotosAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly string $storageDirectory,
        private readonly EventDirectory $events,
        private readonly PersonNames $names,
    ) {}

    /**
     * Every event that has photos, that the caller may see, and whose
     * first day, YYYY-MM-DD, is from $from on and before $to, newest
     * first; null leaves that side open. A caller who may upload also
     * gets the events in the range without photos.
     */
    #[\NoDiscard]
    public function albums(?string $from, ?string $to): AlbumListView|AlbumsFailure
    {
        $denied = $this->security->require(PhotosPermission::View);
        if (null !== $denied) {
            return new AlbumsDenied($denied->principalIsAnonymous);
        }
        $library = $this->library();
        $events = $library->visibleEvents();
        if ($events instanceof VisibleEventsFailure) {
            return AlbumsRefused::EventsUnavailable;
        }
        $counts = $library->albumCounts();
        if ($counts instanceof CountAlbumsFailure) {
            return AlbumsRefused::DatabaseFailed;
        }
        $canUpload = $this->security->principal()->holds(PhotosPermission::OwnManage);
        $albums = [];
        $withoutPhotos = [];
        // ponytail: reads every event and album to answer one range; narrow the queries to the range if the library grows slow.
        foreach ($events as $event) {
            if ((null !== $from && $event->firstDay < $from) || (null !== $to && $event->firstDay >= $to)) {
                continue;
            }
            if (isset($counts[$event->id])) {
                $albums[] = new AlbumCardView($event->id, $event->title, $event->firstDay, $counts[$event->id]->photoCount, $counts[$event->id]->previewPhotoIds);
            } elseif ($canUpload) {
                $withoutPhotos[] = new EventChoiceView($event->id, $event->title, $event->firstDay, 0);
            }
        }

        return new AlbumListView($albums, $withoutPhotos, $canUpload);
    }

    /**
     * The album of the event; an event without photos has an empty one.
     */
    #[\NoDiscard]
    public function album(string $eventId): AlbumFailure|AlbumView
    {
        $denied = $this->security->require(PhotosPermission::View);
        if (null !== $denied) {
            return new AlbumDenied($denied->principalIsAnonymous);
        }
        $library = $this->library();
        $event = $library->visibleEvent($eventId);
        if ($event instanceof VisibleEventFailure) {
            return match ($event) {
                VisibleEventFailure::UnknownEvent => AlbumRefused::UnknownEvent,
                VisibleEventFailure::EventsUnavailable => AlbumRefused::EventsUnavailable,
            };
        }
        $content = $library->albumContent($event->id);
        if ($content instanceof AlbumContentFailure) {
            return match ($content) {
                AlbumContentFailure::DatabaseFailed => AlbumRefused::DatabaseFailed,
                AlbumContentFailure::NamesUnavailable => AlbumRefused::NamesUnavailable,
            };
        }

        return $this->albumView($event, $content);
    }

    /**
     * Every event the caller may see, newest first, to choose where to
     * upload.
     *
     * @return EventChoicesFailure|list<EventChoiceView>
     */
    #[\NoDiscard]
    public function eventChoices(): array|EventChoicesFailure
    {
        $denied = $this->security->require(PhotosPermission::OwnManage);
        if (null !== $denied) {
            return new EventChoicesDenied($denied->principalIsAnonymous);
        }
        $library = $this->library();
        $events = $library->visibleEvents();
        if ($events instanceof VisibleEventsFailure) {
            return EventChoicesRefused::EventsUnavailable;
        }
        $counts = $library->albumCounts();
        if ($counts instanceof CountAlbumsFailure) {
            return EventChoicesRefused::DatabaseFailed;
        }

        return array_values(array_map(
            static fn (DirectoryEvent $event): EventChoiceView => new EventChoiceView($event->id, $event->title, $event->firstDay, isset($counts[$event->id]) ? $counts[$event->id]->photoCount : 0),
            $events,
        ));
    }

    /**
     * Stores the image at the temporary path as an internal photo of the
     * event, uploaded by the caller.
     *
     * @param ?string $takenAt when the photo was taken, an RFC 3339 time, if known
     */
    #[\NoDiscard]
    public function upload(string $eventId, string $clientName, string $temporaryPath, ?string $takenAt): PhotoView|UploadFailure
    {
        $denied = $this->security->require(PhotosPermission::OwnManage);
        if (null !== $denied) {
            return new UploadDenied($denied->principalIsAnonymous);
        }
        $user = $this->security->principal()->user;
        if (null === $user) {
            return new UploadDenied(true);
        }
        $library = $this->library();
        $event = $library->visibleEvent($eventId);
        if ($event instanceof VisibleEventFailure) {
            return match ($event) {
                VisibleEventFailure::UnknownEvent => UploadRefused::UnknownEvent,
                VisibleEventFailure::EventsUnavailable => UploadRefused::EventsUnavailable,
            };
        }
        $photo = $library->add($event->id, $temporaryPath, self::utcTime($takenAt), $clientName, $user->value, $this->clock->now()->setTimezone(new \DateTimeZone('UTC')));
        if ($photo instanceof AddPhotoFailure) {
            return match ($photo) {
                AddPhotoFailure::RandomnessFailed => UploadRefused::RandomnessFailed,
                AddPhotoFailure::UnsupportedImage => UploadRefused::UnsupportedImage,
                AddPhotoFailure::TooLarge => UploadRefused::ImageTooLarge,
                AddPhotoFailure::ProcessingUnavailable => UploadRefused::ProcessingUnavailable,
                AddPhotoFailure::StorageFailed => UploadRefused::StorageFailed,
                AddPhotoFailure::DatabaseFailed => UploadRefused::DatabaseFailed,
            };
        }
        $name = $library->uploaderName($photo);
        if (null === $name) {
            return UploadRefused::NamesUnavailable;
        }

        return $this->photoView($photo, [$photo->uploadedBy => $name]);
    }

    /**
     * Makes the photos of the event's album internal or public.
     *
     * @param list<string> $photoIds
     */
    #[\NoDiscard]
    public function setVisibility(string $eventId, array $photoIds, bool $isPublic): AlbumView|SetVisibilityFailure
    {
        $denied = $this->security->require(PhotosPermission::ManageVisibility);
        if (null !== $denied) {
            return new SetVisibilityDenied($denied->principalIsAnonymous);
        }
        $library = $this->library();
        $event = $library->visibleEvent($eventId);
        if ($event instanceof VisibleEventFailure) {
            return match ($event) {
                VisibleEventFailure::UnknownEvent => SetVisibilityRefused::UnknownEvent,
                VisibleEventFailure::EventsUnavailable => SetVisibilityRefused::EventsUnavailable,
            };
        }
        $photos = $library->photosOf($event->id);
        if ($photos instanceof PhotosOfFailure) {
            return SetVisibilityRefused::DatabaseFailed;
        }
        if (null === self::chosen($photos, $photoIds)) {
            return SetVisibilityRefused::UnknownPhoto;
        }
        if (null !== $library->setPublic($photoIds, $isPublic)) {
            return SetVisibilityRefused::DatabaseFailed;
        }
        $content = $library->albumContent($event->id);
        if ($content instanceof AlbumContentFailure) {
            return match ($content) {
                AlbumContentFailure::DatabaseFailed => SetVisibilityRefused::DatabaseFailed,
                AlbumContentFailure::NamesUnavailable => SetVisibilityRefused::NamesUnavailable,
            };
        }

        return $this->albumView($event, $content);
    }

    /**
     * Deletes photos of the event's album for good: with photos.all.manage
     * any, with photos.own.manage only those the caller uploaded.
     *
     * @param list<string> $photoIds
     */
    #[\NoDiscard]
    public function deletePhotos(string $eventId, array $photoIds): AlbumView|DeletePhotosFailure
    {
        $denied = $this->security->require(PhotosPermission::OwnManage);
        if (null !== $denied) {
            return new DeletePhotosDenied($denied->principalIsAnonymous);
        }
        $library = $this->library();
        $event = $library->visibleEvent($eventId);
        if ($event instanceof VisibleEventFailure) {
            return match ($event) {
                VisibleEventFailure::UnknownEvent => DeletePhotosRefused::UnknownEvent,
                VisibleEventFailure::EventsUnavailable => DeletePhotosRefused::EventsUnavailable,
            };
        }
        $photos = $library->photosOf($event->id);
        if ($photos instanceof PhotosOfFailure) {
            return DeletePhotosRefused::DatabaseFailed;
        }
        $chosen = self::chosen($photos, $photoIds);
        if (null === $chosen) {
            return DeletePhotosRefused::UnknownPhoto;
        }
        foreach ($chosen as $photo) {
            if (!$this->mayDelete($photo)) {
                return new DeletePhotosDenied(false);
            }
        }
        if (null !== $library->remove($photoIds)) {
            return DeletePhotosRefused::DatabaseFailed;
        }
        $content = $library->albumContent($event->id);
        if ($content instanceof AlbumContentFailure) {
            return match ($content) {
                AlbumContentFailure::DatabaseFailed => DeletePhotosRefused::DatabaseFailed,
                AlbumContentFailure::NamesUnavailable => DeletePhotosRefused::NamesUnavailable,
            };
        }

        return $this->albumView($event, $content);
    }

    /**
     * Deletes every photo of a deleted event. Needs photos.all.manage.
     */
    #[\NoDiscard]
    public function forgetEvent(string $eventRef): ?ForgetEventFailure
    {
        $denied = $this->security->require(PhotosPermission::AllManage);
        if (null !== $denied) {
            return new ForgetEventDenied($denied->principalIsAnonymous);
        }
        $library = $this->library();
        $photos = $library->photosOf($eventRef);
        if ($photos instanceof PhotosOfFailure) {
            return ForgetEventRefused::DatabaseFailed;
        }

        return null === $library->remove(array_map(static fn (Photo $photo): string => $photo->id, $photos)) ? null : ForgetEventRefused::DatabaseFailed;
    }

    /**
     * The file of the photo in the size to deliver (ADR 041).
     */
    #[\NoDiscard]
    public function download(string $photoId, PhotoSize $size): DownloadFailure|PhotoDownload
    {
        $denied = $this->security->require(PhotosPermission::View);
        if (null !== $denied) {
            return new DownloadDenied($denied->principalIsAnonymous);
        }
        $library = $this->library();
        $photo = $library->photo($photoId);
        if ($photo instanceof ReadPhotoFailure) {
            return match ($photo) {
                ReadPhotoFailure::UnknownPhoto => DownloadRefused::UnknownPhoto,
                ReadPhotoFailure::DatabaseFailed => DownloadRefused::DatabaseFailed,
            };
        }
        // ponytail: reads every visible event for each image; a lookup of one
        // event once albums grow into the hundreds of photos per page.
        $event = $library->visibleEvent($photo->eventRef);
        if ($event instanceof VisibleEventFailure) {
            return match ($event) {
                VisibleEventFailure::UnknownEvent => DownloadRefused::UnknownPhoto,
                VisibleEventFailure::EventsUnavailable => DownloadRefused::EventsUnavailable,
            };
        }
        $imageSize = match ($size) {
            PhotoSize::Thumb => ImageSize::Thumb,
            PhotoSize::Large => ImageSize::Large,
            PhotoSize::Original => ImageSize::Original,
        };

        // The bytes behind an ID and size never change.
        return new PhotoDownload($library->path($photo->id, $imageSize), $photo->id.'-'.$size->value);
    }

    /**
     * The originals of photos of the event's album in one ZIP archive, at
     * most 150 (ADR 041, ADR 048).
     *
     * @param list<string> $photoIds
     */
    #[\NoDiscard]
    public function archive(string $eventId, array $photoIds): ArchiveFailure|PhotoArchive
    {
        $denied = $this->security->require(PhotosPermission::View);
        if (null !== $denied) {
            return new ArchiveDenied($denied->principalIsAnonymous);
        }
        if ([] === $photoIds || count($photoIds) > self::MAX_ARCHIVE) {
            return ArchiveRefused::TooManyPhotos;
        }
        $library = $this->library();
        $event = $library->visibleEvent($eventId);
        if ($event instanceof VisibleEventFailure) {
            return match ($event) {
                VisibleEventFailure::UnknownEvent => ArchiveRefused::UnknownEvent,
                VisibleEventFailure::EventsUnavailable => ArchiveRefused::EventsUnavailable,
            };
        }
        $photos = $library->photosOf($event->id);
        if ($photos instanceof PhotosOfFailure) {
            return ArchiveRefused::DatabaseFailed;
        }
        $chosen = self::chosen($photos, $photoIds);
        if (null === $chosen) {
            return ArchiveRefused::UnknownPhoto;
        }
        $path = $library->archive($chosen);
        if ($path instanceof ServiceArchiveFailure) {
            return ArchiveRefused::StorageFailed;
        }
        $ids = $photoIds;
        sort($ids);

        return new PhotoArchive($path, hash('sha256', implode(',', $ids)));
    }

    private function albumView(DirectoryEvent $event, AlbumContent $content): AlbumView
    {
        $principal = $this->security->principal();

        return new AlbumView(
            $event->id,
            $event->title,
            $event->firstDay,
            array_map(fn (Photo $photo): PhotoView => $this->photoView($photo, $content->names), $content->photos),
            $principal->holds(PhotosPermission::OwnManage),
            $principal->holds(PhotosPermission::ManageVisibility),
        );
    }

    /**
     * @param array<string, string> $names
     */
    private function photoView(Photo $photo, array $names): PhotoView
    {
        return new PhotoView(
            $photo->id,
            $photo->isPublic,
            $photo->takenAt,
            $photo->uploadedAt,
            $names[$photo->uploadedBy] ?? '',
            $photo->originalName,
            $photo->width,
            $photo->height,
            $this->isOwn($photo),
            $this->mayDelete($photo),
        );
    }

    private function isOwn(Photo $photo): bool
    {
        return $this->security->principal()->user?->value === $photo->uploadedBy;
    }

    private function mayDelete(Photo $photo): bool
    {
        $principal = $this->security->principal();

        return $principal->holds(PhotosPermission::AllManage)
            || ($principal->holds(PhotosPermission::OwnManage) && $this->isOwn($photo));
    }

    /**
     * The photos with the IDs, or null if one is not among them or an ID
     * is given twice.
     *
     * @param list<Photo>  $photos
     * @param list<string> $ids
     *
     * @return null|list<Photo>
     */
    private static function chosen(array $photos, array $ids): ?array
    {
        if (count(array_unique($ids)) !== count($ids)) {
            return null;
        }
        $byId = [];
        foreach ($photos as $photo) {
            $byId[$photo->id] = $photo;
        }
        $chosen = [];
        foreach ($ids as $id) {
            if (!isset($byId[$id])) {
                return null;
            }
            $chosen[] = $byId[$id];
        }

        return $chosen;
    }

    private static function utcTime(?string $time): ?\DateTimeImmutable
    {
        if (null === $time) {
            return null;
        }
        $parsed = \DateTimeImmutable::createFromFormat(\DateTimeInterface::RFC3339_EXTENDED, $time);
        if (false === $parsed) {
            $parsed = \DateTimeImmutable::createFromFormat(\DateTimeInterface::RFC3339, $time);
        }

        // A time the browser could not read well is dropped, not refused.
        return false === $parsed ? null : $parsed->setTimezone(new \DateTimeZone('UTC'));
    }

    private function library(): PhotoLibrary
    {
        return ($this->assembly ??= new PhotosAssembly($this->persistence, $this->logger, $this->storageDirectory, $this->events, $this->names))->library();
    }
}
