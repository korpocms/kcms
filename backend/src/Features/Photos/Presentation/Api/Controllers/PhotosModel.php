<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Photos\Domain\PublicApi\AlbumCardView;
use Kcms\Features\Photos\Domain\PublicApi\AlbumView;
use Kcms\Features\Photos\Domain\PublicApi\EventChoiceView;
use Kcms\Features\Photos\Domain\PublicApi\PhotoView;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosAlbum;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosAlbumCard;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosErrorCode;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosEventChoice;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosPhoto;

/**
 * Maps albums, photos, and refused operations to the API (ADR 032).
 */
final class PhotosModel
{
    private function __construct() {}

    public static function card(AlbumCardView $card): PhotosAlbumCard
    {
        return new PhotosAlbumCard($card->eventId, $card->title, $card->firstDay, $card->photoCount, $card->previewPhotoIds);
    }

    /**
     * @param int $uploadLimit the largest file in bytes the host accepts in one upload
     */
    public static function album(AlbumView $album, int $uploadLimit): PhotosAlbum
    {
        return new PhotosAlbum(
            $album->eventId,
            $album->title,
            $album->firstDay,
            array_map(self::photo(...), $album->photos),
            $album->canUpload,
            $album->canChangeVisibility,
            $uploadLimit,
        );
    }

    public static function photo(PhotoView $photo): PhotosPhoto
    {
        return new PhotosPhoto(
            $photo->id,
            $photo->isPublic,
            null === $photo->takenAt ? null : self::time($photo->takenAt),
            self::time($photo->uploadedAt),
            $photo->uploadedBy,
            $photo->originalName,
            $photo->width,
            $photo->height,
            $photo->isOwn,
            $photo->canDelete,
        );
    }

    public static function choice(EventChoiceView $choice): PhotosEventChoice
    {
        return new PhotosEventChoice($choice->eventId, $choice->title, $choice->firstDay, $choice->photoCount);
    }

    public static function unknownEvent(): Problem
    {
        return Problem::businessError(PhotosErrorCode::UnknownEvent->value, 'No event has this ID, or you may not see it.');
    }

    public static function unknownPhoto(): Problem
    {
        return Problem::businessError(PhotosErrorCode::UnknownPhoto->value, 'A photo is not one of the album\'s, or is given twice.');
    }

    public static function unsupportedImage(): Problem
    {
        return Problem::businessError(PhotosErrorCode::UnsupportedImage->value, 'The file is no JPEG, PNG, or WebP image, or cannot be read.');
    }

    public static function imageTooLarge(): Problem
    {
        return Problem::businessError(PhotosErrorCode::ImageTooLarge->value, 'The image is larger than 4000 pixels on a side.');
    }

    public static function processingUnavailable(): Problem
    {
        return Problem::businessError(PhotosErrorCode::ProcessingUnavailable->value, 'The server cannot process images: PHP lacks gd.');
    }

    private static function time(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
    }
}
