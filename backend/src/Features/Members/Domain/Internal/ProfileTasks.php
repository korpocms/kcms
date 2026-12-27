<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Features\Members\Domain\Model\Address;
use Kcms\Features\Members\Domain\Model\ProfileData;
use Kcms\Features\Members\Domain\Model\ProfileTask;
use Kcms\Features\Members\Domain\Model\ProfileTaskKind;

/**
 * What a member should complete or confirm in their profile data
 * (PRD 005). An e-mail address or address is confirmed again a year
 * after it was last confirmed or changed.
 */
final class ProfileTasks
{
    private function __construct() {}

    /**
     * The saved data with the confirmation days: an unchanged e-mail
     * address or address keeps the stored day, a new or changed one counts
     * as confirmed today.
     */
    public static function confirmed(ProfileData $saved, ProfileData $stored, string $today): ProfileData
    {
        $addresses = [];
        foreach ($saved->addresses as $address) {
            $confirmedOn = $today;
            foreach ($stored->addresses as $old) {
                if ($address->sameAs($old)) {
                    $confirmedOn = $old->confirmedOn;
                }
            }
            $addresses[] = new Address($address->label, $address->supplement, $address->street, $address->houseNumber, $address->postcode, $address->city, $address->region, $address->country, $address->latitude, $address->longitude, $confirmedOn);
        }
        $emailConfirmedOn = match ($saved->email) {
            null => null,
            $stored->email => $stored->emailConfirmedOn,
            default => $today,
        };

        return new ProfileData($saved->nickname, $saved->birthDate, $saved->birthPlace, $saved->vita, $saved->email, $saved->mobile, $saved->phone, $addresses, $saved->photoType, $emailConfirmedOn);
    }

    /**
     * @return list<ProfileTask>
     */
    public static function due(ProfileData $data, string $today): array
    {
        $tasks = [];
        if ([] === $data->addresses) {
            $tasks[] = new ProfileTask(ProfileTaskKind::AddressMissing);
        }
        if (null === $data->photoType) {
            $tasks[] = new ProfileTask(ProfileTaskKind::PhotoMissing);
        }
        if (null === $data->mobile && null === $data->phone) {
            $tasks[] = new ProfileTask(ProfileTaskKind::ContactMissing);
        }
        foreach ($data->addresses as $index => $address) {
            if (self::isDue($address->confirmedOn, $data->createdOn, $today)) {
                $tasks[] = new ProfileTask(ProfileTaskKind::ConfirmAddress, $index, $address->label, self::text($address));
            }
        }
        if (null !== $data->email && self::isDue($data->emailConfirmedOn, $data->createdOn, $today)) {
            $tasks[] = new ProfileTask(ProfileTaskKind::ConfirmEmail, email: $data->email);
        }

        return $tasks;
    }

    /**
     * Whether a year has passed since the confirmation, given and returned
     * as YYYY-MM-DD. Data never confirmed counts from the day the member
     * was recorded, so data entered then is not asked for at once.
     */
    public static function isDue(?string $confirmedOn, ?string $createdOn, string $today): bool
    {
        $since = $confirmedOn ?? $createdOn;
        // Compared as text, a year back on 29 February is the nonexistent 29th, which sorts right.
        $yearAgo = ((int) substr($today, 0, 4) - 1).substr($today, 4);

        return null === $since || $since <= $yearAgo;
    }

    private static function text(Address $address): string
    {
        return trim($address->street.' '.($address->houseNumber ?? '')).', '.$address->postcode.' '.$address->city;
    }
}
