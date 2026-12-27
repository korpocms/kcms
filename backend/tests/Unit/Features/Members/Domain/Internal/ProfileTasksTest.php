<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Domain\Internal;

use Kcms\Features\Members\Domain\Internal\ProfileTasks;
use Kcms\Features\Members\Domain\Model\Address;
use Kcms\Features\Members\Domain\Model\ProfileData;
use Kcms\Features\Members\Domain\Model\ProfileTask;
use Kcms\Features\Members\Domain\Model\ProfileTaskKind;
use PHPUnit\Framework\TestCase;

/**
 * What a member should complete or confirm in their profile.
 *
 * @internal
 *
 * @coversNothing
 */
final class ProfileTasksTest extends TestCase
{
    public function testAConfirmationIsDueAfterAYear(): void
    {
        self::assertFalse(ProfileTasks::isDue('2025-12-28', null, '2026-12-27'));
        self::assertTrue(ProfileTasks::isDue('2025-12-27', null, '2026-12-27'));
        self::assertFalse(ProfileTasks::isDue(null, '2026-06-01', '2026-12-27'), 'Never confirmed counts from the day the member was recorded.');
        self::assertTrue(ProfileTasks::isDue(null, null, '2026-12-27'));
    }

    public function testAChangeConfirmsAnUnchangedValueKeepsItsDay(): void
    {
        $home = self::address('Heimat', '2024-01-01');
        $stored = new ProfileData(null, null, null, null, 'a@example.org', null, null, [$home], null, '2024-01-01');
        $saved = new ProfileData(null, null, null, null, 'b@example.org', null, null, [self::address('Heimat', null), self::address('Semester', null)]);

        $confirmed = ProfileTasks::confirmed($saved, $stored, '2026-12-27');

        self::assertSame('2026-12-27', $confirmed->emailConfirmedOn);
        self::assertSame('2024-01-01', $confirmed->addresses[0]->confirmedOn);
        self::assertSame('2026-12-27', $confirmed->addresses[1]->confirmedOn);
        self::assertSame('2024-01-01', ProfileTasks::confirmed($stored, $stored, '2026-12-27')->emailConfirmedOn);
    }

    public function testTheTasksOfAnEmptyAndAnOldProfile(): void
    {
        self::assertEquals(
            [new ProfileTask(ProfileTaskKind::AddressMissing), new ProfileTask(ProfileTaskKind::PhotoMissing), new ProfileTask(ProfileTaskKind::ContactMissing)],
            ProfileTasks::due(new ProfileData(null, null, null, null, null, null, null, []), '2026-12-27'),
        );
        self::assertEquals(
            [new ProfileTask(ProfileTaskKind::ConfirmAddress, 0, 'Heimat', 'Hauptstraße 1, 12345 Musterstadt'), new ProfileTask(ProfileTaskKind::ConfirmEmail, email: 'a@example.org')],
            ProfileTasks::due(new ProfileData(null, null, null, null, 'a@example.org', '+49 170 1234567', null, [self::address('Heimat', '2025-01-01')], 'image/jpeg', '2025-01-01'), '2026-12-27'),
        );
    }

    private static function address(string $label, ?string $confirmedOn): Address
    {
        return new Address($label, null, 'Hauptstraße', '1', '12345', 'Musterstadt', null, 'Deutschland', null, null, $confirmedOn);
    }
}
