<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Presentation\Dav;

use Kcms\Features\Members\Domain\PublicApi\ContactView;
use Kcms\Features\Members\Presentation\Dav\Cards\AddressBook;
use PHPUnit\Framework\TestCase;

/**
 * The versions of the address book and its cards (ADR 046).
 *
 * @internal
 *
 * @coversNothing
 */
final class AddressBookTest extends TestCase
{
    public function testTheSameContactsHaveTheSameVersionInAnyOrder(): void
    {
        $anna = self::contact('m-1', 'Anna');
        $ben = self::contact('m-2', 'Ben');

        self::assertSame(AddressBook::of([$anna, $ben])->version, AddressBook::of([$ben, $anna])->version);
        self::assertSame(AddressBook::of([])->version, AddressBook::of([])->version);
    }

    public function testAChangedPhoneNumberChangesOneCardAndTheVersion(): void
    {
        $before = AddressBook::of([self::contact('m-1', 'Anna'), self::contact('m-2', 'Ben')]);
        $after = AddressBook::of([self::contact('m-1', 'Anna', '0170 1'), self::contact('m-2', 'Ben')]);

        self::assertNotSame($before->card('m-1')?->etag, $after->card('m-1')?->etag);
        self::assertSame($before->card('m-2')?->etag, $after->card('m-2')?->etag);
        self::assertNotSame($before->version, $after->version);
    }

    public function testAddingAndRemovingACardChangesTheVersion(): void
    {
        $versions = [
            AddressBook::of([])->version,
            AddressBook::of([self::contact('m-1', 'Anna')])->version,
            AddressBook::of([self::contact('m-1', 'Anna'), self::contact('m-2', 'Anna')])->version,
        ];

        self::assertSame($versions, array_values(array_unique($versions)));
    }

    public function testAnUnknownMemberHasNoCard(): void
    {
        self::assertNull(AddressBook::of([self::contact('m-1', 'Anna')])->card('m-2'));
    }

    private static function contact(string $id, string $firstName, ?string $mobile = null): ContactView
    {
        return new ContactView($id, $firstName, 'Kontakt', null, $mobile, null, null, null, [], null);
    }
}
