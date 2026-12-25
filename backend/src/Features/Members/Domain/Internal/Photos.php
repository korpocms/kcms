<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Features\Members\Domain\Model\Photo;
use Kcms\Features\Members\Domain\Model\PhotoCut;
use Kcms\Features\Members\Domain\Ports\DeletePhotoFailure;
use Kcms\Features\Members\Domain\Ports\FindMemberFailure;
use Kcms\Features\Members\Domain\Ports\MemberStore;
use Kcms\Features\Members\Domain\Ports\PhotoFiles;
use Kcms\Features\Members\Domain\Ports\ProfileDataFailure;
use Kcms\Features\Members\Domain\Ports\ReadPhotoFailure;
use Kcms\Features\Members\Domain\Ports\SavePhotoTypeFailure;
use Kcms\Features\Members\Domain\Ports\WritePhotoFailure;

/**
 * The photos of members, each stored whole and as a square the member
 * cut from it: JPEG, PNG, or WebP of at most MAX_BYTES and MAX_SIDE
 * pixels on each side, which the app shrinks before uploading. The type
 * is taken from the bytes, never from the caller, and must match what
 * the image header declares.
 */
final readonly class Photos
{
    public const int MAX_BYTES = 700_000;

    public const int MAX_SIDE = 4000;

    public function __construct(
        private MemberStore $store,
        private PhotoFiles $files,
    ) {}

    /**
     * The member's photo in the cut asked for. A photo stored before
     * members cut a square has none, so it stands in for its square.
     */
    #[\NoDiscard]
    public function photo(string $memberId, PhotoCut $cut): Photo|PhotoFailure
    {
        $data = $this->store->profileData($memberId);
        if ($data instanceof ProfileDataFailure) {
            return PhotoFailure::DatabaseFailed;
        }
        if (null === $data->photoType) {
            return PhotoFailure::NoPhoto;
        }
        $bytes = $this->files->read($memberId, $cut);
        if (PhotoCut::Square === $cut && ReadPhotoFailure::NotFound === $bytes) {
            $bytes = $this->files->read($memberId, PhotoCut::Original);
        }

        return match ($bytes) {
            ReadPhotoFailure::NotFound => PhotoFailure::NoPhoto,
            ReadPhotoFailure::StorageFailed => PhotoFailure::StorageFailed,
            default => new Photo(self::typeOf($bytes) ?? $data->photoType, $bytes),
        };
    }

    /**
     * Replaces the member's photo with full and square, a square image
     * cut from it.
     */
    #[\NoDiscard]
    public function savePhoto(string $memberId, string $full, string $square): ?SavePhotoFailure
    {
        $member = $this->store->findMember($memberId);
        if ($member instanceof FindMemberFailure) {
            return match ($member) {
                FindMemberFailure::NotFound => SavePhotoFailure::UnknownMember,
                FindMemberFailure::DatabaseFailed => SavePhotoFailure::DatabaseFailed,
            };
        }
        $type = self::checked($full);
        if ($type instanceof SavePhotoFailure) {
            return $type;
        }
        $squareFailure = self::checked($square);
        if ($squareFailure instanceof SavePhotoFailure) {
            return $squareFailure;
        }
        $size = @getimagesizefromstring($square);
        if (false === $size || $size[0] !== $size[1]) {
            return SavePhotoFailure::UnsupportedImage;
        }
        if ($this->files->write($memberId, PhotoCut::Square, $square) instanceof WritePhotoFailure
            || $this->files->write($memberId, PhotoCut::Original, $full) instanceof WritePhotoFailure) {
            return SavePhotoFailure::StorageFailed;
        }

        return $this->store->savePhotoType($memberId, $type) instanceof SavePhotoTypeFailure ? SavePhotoFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function removePhoto(string $memberId): ?RemovePhotoFailure
    {
        $member = $this->store->findMember($memberId);
        if ($member instanceof FindMemberFailure) {
            return match ($member) {
                FindMemberFailure::NotFound => RemovePhotoFailure::UnknownMember,
                FindMemberFailure::DatabaseFailed => RemovePhotoFailure::DatabaseFailed,
            };
        }
        if ($this->store->savePhotoType($memberId, null) instanceof SavePhotoTypeFailure) {
            return RemovePhotoFailure::DatabaseFailed;
        }

        return $this->files->delete($memberId) instanceof DeletePhotoFailure ? RemovePhotoFailure::StorageFailed : null;
    }

    /**
     * Deletes the photo file of a deleted member; a missing file is fine.
     */
    #[\NoDiscard]
    public function forgetPhoto(string $memberId): ?ForgetPhotoFailure
    {
        return $this->files->delete($memberId) instanceof DeletePhotoFailure ? ForgetPhotoFailure::StorageFailed : null;
    }

    /**
     * The media type of an image that is within the limits, or why not.
     */
    #[\NoDiscard]
    private static function checked(string $bytes): SavePhotoFailure|string
    {
        if (strlen($bytes) > self::MAX_BYTES) {
            return SavePhotoFailure::TooLarge;
        }
        $type = self::typeOf($bytes);
        if (null === $type) {
            return SavePhotoFailure::UnsupportedImage;
        }
        // Reads only the header, so it needs no image extension.
        $size = @getimagesizefromstring($bytes);
        if (false === $size || $type !== $size['mime'] || $size[0] < 1 || $size[1] < 1) {
            return SavePhotoFailure::UnsupportedImage;
        }
        if ($size[0] > self::MAX_SIDE || $size[1] > self::MAX_SIDE) {
            return SavePhotoFailure::TooLarge;
        }

        return $type;
    }

    private static function typeOf(string $bytes): ?string
    {
        return match (true) {
            str_starts_with($bytes, "\xFF\xD8\xFF") => 'image/jpeg',
            str_starts_with($bytes, "\x89PNG\r\n\x1A\n") => 'image/png',
            str_starts_with($bytes, 'RIFF') && 'WEBP' === substr($bytes, 8, 4) => 'image/webp',
            default => null,
        };
    }
}
