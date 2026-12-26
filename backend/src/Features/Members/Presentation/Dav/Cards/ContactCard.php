<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Dav\Cards;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Members\Domain\PublicApi\AddressView;
use Kcms\Features\Members\Domain\PublicApi\ContactView;
use Sabre\VObject\Component\VCard;
use Sabre\VObject\Property\Unknown;

/**
 * The vCard of a member in version 3.0, which every contacts app reads.
 * The same contact always gives the same bytes: the card carries no time
 * of its last change and no name of the program that wrote it.
 */
final readonly class ContactCard
{
    public const string CONTENT_TYPE = 'text/vcard; charset=utf-8';

    /**
     * @param string $etag the entity tag with its quotes; it changes exactly when the vCard does
     */
    private function __construct(
        public string $memberId,
        public string $vcard,
        public string $etag,
    ) {}

    /**
     * @param ?string $organization   the name of the association, written as
     *                                the company of every card; null or empty writes none
     * @param ?string $profileBaseUrl the absolute URL of a profile without the member ID;
     *                                null writes no link
     */
    public static function of(ContactView $contact, ?string $organization = null, ?string $profileBaseUrl = null): self
    {
        $firstName = self::text($contact->firstName);
        $lastName = self::text($contact->lastName);

        // Without the defaults, which hold a random UID and the version of the library.
        $card = new VCard(['VERSION' => '3.0'], false);
        $card->add('UID', self::text($contact->id));
        $card->add('N', [$lastName, $firstName, '', '', '']);
        $card->add('FN', self::joined($firstName, $lastName));
        if (null !== $contact->nickname) {
            $card->add('NICKNAME', self::text($contact->nickname));
        }
        $organization = self::text($organization ?? '');
        if ('' !== $organization) {
            $card->add('ORG', [$organization]);
        }
        // TITLE, because apps show it next to the company.
        if (null !== $contact->status) {
            $card->add('TITLE', self::text($contact->status));
        }
        if (null !== $contact->email) {
            $card->add('EMAIL', self::text($contact->email), ['TYPE' => 'INTERNET']);
        }
        if (null !== $contact->mobile) {
            $card->add('TEL', self::text($contact->mobile), ['TYPE' => 'CELL']);
        }
        if (null !== $contact->phone) {
            $card->add('TEL', self::text($contact->phone), ['TYPE' => ['HOME', 'VOICE']]);
        }
        foreach ($contact->addresses as $index => $address) {
            $group = 'item'.($index + 1);
            $card->add($group.'.ADR', self::addressParts($address));
            // The label is free text and so no TYPE: apps show the
            // X-ABLabel of the same group. Added as an object, because by
            // name the library would write it in upper case.
            $label = self::text($address->label);
            if ('' !== $label) {
                $card->add(new Unknown($card, 'X-ABLabel', $label, [], $group));
            }
        }
        foreach ($contact->related as $index => $relation) {
            $group = 'item'.(count($contact->addresses) + $index + 1);
            // Apple's related name: vCard 3.0 has none, and apps read no
            // link to another card, so the name matches the other FN.
            $card->add(new Unknown($card, 'X-ABRELATEDNAMES', self::text($relation->name), [], $group));
            $card->add(new Unknown($card, 'X-ABLabel', self::text($relation->label), [], $group));
        }
        if (null !== $profileBaseUrl) {
            $group = 'item'.(count($contact->addresses) + count($contact->related) + 1);
            $card->add($group.'.URL', $profileBaseUrl.rawurlencode($contact->id));
            $card->add(new Unknown($card, 'X-ABLabel', 'KCMS', [], $group));
        }
        if (null !== $contact->photo) {
            $card->add('PHOTO', base64_decode($contact->photo->base64, true), ['ENCODING' => 'b', 'TYPE' => strtoupper(substr($contact->photo->mediaType, strlen('image/')))]);
        }

        $vcard = $card->serialize();

        return new self($contact->id, $vcard, '"'.hash('sha256', $vcard).'"');
    }

    /**
     * The parts of the ADR property: post office box, extended address,
     * street, city, region, postcode, and country.
     *
     * @return list<string>
     */
    private static function addressParts(AddressView $address): array
    {
        return [
            '',
            self::text($address->supplement ?? ''),
            self::joined(self::text($address->street), self::text($address->houseNumber ?? '')),
            self::text($address->city),
            self::text($address->region ?? ''),
            self::text($address->postcode),
            self::text($address->countryCode),
        ];
    }

    private static function joined(string ...$parts): string
    {
        return implode(' ', array_filter($parts, static fn (string $part): bool => '' !== $part));
    }

    /**
     * The text with "\n" as its only line break and without the control
     * characters XML cannot hold: one of them would make the answer with
     * all contacts unreadable.
     */
    private static function text(string $value): string
    {
        return preg_replace(['/\r\n?/', '/[^\x{9}\x{A}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}\x{10000}-\x{10FFFF}]/u'], ["\n", ''], $value)
            ?? throw new Unrecoverable('the database stores valid UTF-8 only');
    }
}
