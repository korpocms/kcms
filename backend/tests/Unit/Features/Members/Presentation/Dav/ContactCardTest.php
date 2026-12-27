<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Presentation\Dav;

use Kcms\Features\Members\Domain\PublicApi\AddressView;
use Kcms\Features\Members\Domain\PublicApi\ContactView;
use Kcms\Features\Members\Domain\PublicApi\PhotoView;
use Kcms\Features\Members\Domain\PublicApi\RelatedNameView;
use Kcms\Features\Members\Presentation\Dav\Cards\ContactCard;
use PHPUnit\Framework\TestCase;
use Sabre\VObject\Component\VCard;
use Sabre\VObject\Property;
use Sabre\VObject\Reader;

/**
 * The vCard of a member (ADR 046), as text and read back by a parser.
 *
 * @internal
 *
 * @coversNothing
 */
final class ContactCardTest extends TestCase
{
    public function testACardHoldsNamesContactDataAndLabelledAddresses(): void
    {
        $card = ContactCard::of(new ContactView('m-1', 'Änne', 'Öztürk', 'aenne@verein.example', '+49 170 1234567', '0251 12345', null, null, [
            new AddressView('Heimatanschrift', 'Hinterhaus', 'Lange Straße', '1a', '48143', 'Münster', 'NRW', 'Deutschland', 51.96, 7.62),
            new AddressView('Bei den Eltern', null, 'Postfach', null, '1010', 'Wien', null, 'AT', null, null),
        ], null));

        self::assertSame(implode("\r\n", [
            'BEGIN:VCARD',
            'VERSION:3.0',
            'UID:m-1',
            'N:Öztürk;Änne;;;',
            'FN:Änne Öztürk',
            'EMAIL;TYPE=INTERNET:aenne@verein.example',
            'TEL;TYPE=CELL:+49 170 1234567',
            'TEL;TYPE=HOME,VOICE:0251 12345',
            'item1.ADR:;Hinterhaus;Lange Straße 1a;Münster;NRW;48143;Deutschland',
            'item2.ADR:;;Postfach;Wien;;1010;AT',
            'item1.X-ABLabel:Heimatanschrift',
            'item2.X-ABLabel:Bei den Eltern',
            'END:VCARD',
            '',
        ]), $card->vcard);
        self::assertSame('m-1', $card->memberId);
        self::assertSame('"'.hash('sha256', $card->vcard).'"', $card->etag);
    }

    public function testAMemberWithoutContactDataHasACardWithNames(): void
    {
        $card = ContactCard::of(new ContactView('m-1', 'Zoe', '', null, null, null, null, null, [], null));

        self::assertSame("BEGIN:VCARD\r\nVERSION:3.0\r\nUID:m-1\r\nN:;Zoe;;;\r\nFN:Zoe\r\nEND:VCARD\r\n", $card->vcard);
    }

    public function testTheAssociationIsTheCompany(): void
    {
        $contact = new ContactView('m-1', 'Zoe', '', null, null, null, null, null, [], null);

        self::assertStringContainsString("\r\nFN:Zoe\r\nORG:Corps Example\\; Münster\r\n", ContactCard::of($contact, 'Corps Example; Münster')->vcard);
        self::assertStringNotContainsString('ORG', ContactCard::of($contact, '')->vcard);
    }

    public function testTheNicknameAndStatusFollowTheNames(): void
    {
        $card = ContactCard::of(new ContactView('m-1', 'Zoe', '', null, null, null, 'Zwiebel', 'Fux', [], null), 'Corps Example');

        self::assertStringContainsString("\r\nFN:Zoe\r\nNICKNAME:Zwiebel\r\nORG:Corps Example\r\nTITLE:Fux\r\n", $card->vcard);
    }

    public function testRelatedNamesFollowTheAddresses(): void
    {
        $card = ContactCard::of(new ContactView('m-1', 'Zoe', '', null, null, null, null, null, [
            new AddressView('Zuhause', null, 'Weg', null, '1010', 'Wien', null, 'AT', null, null),
        ], null, [new RelatedNameView('Leibbursch', 'Ben Kontakt'), new RelatedNameView('Leibfux', 'Carl Kontakt')]));

        foreach (['item2.X-ABRELATEDNAMES:Ben Kontakt', 'item2.X-ABLabel:Leibbursch', 'item3.X-ABRELATEDNAMES:Carl Kontakt', 'item3.X-ABLabel:Leibfux'] as $line) {
            self::assertStringContainsString("\r\n".$line."\r\n", $card->vcard);
        }
    }

    public function testTheProfileLinkFollowsTheRelatedNames(): void
    {
        $contact = new ContactView('m-1', 'Zoe', '', null, null, null, null, null, [], null, [new RelatedNameView('Leibbursch', 'Ben Kontakt')]);

        $card = ContactCard::of($contact, null, 'https://verein.example/app/profile/')->vcard;
        self::assertStringContainsString("\r\nitem2.URL;VALUE=URI:https://verein.example/app/profile/m-1\r\n", $card);
        self::assertStringContainsString("\r\nitem2.X-ABLabel:KCMS\r\n", $card);
        self::assertStringNotContainsString('URL', ContactCard::of($contact)->vcard);
    }

    public function testThePhotoIsEmbedded(): void
    {
        $card = ContactCard::of(new ContactView('m-1', 'Zoe', '', null, null, null, null, null, [], new PhotoView('image/jpeg', base64_encode("\xFF\xD8abc"))));

        self::assertStringContainsString("\r\nPHOTO;ENCODING=b;TYPE=JPEG:/9hhYmM=\r\n", $card->vcard);
    }

    public function testEmptyPartsOfAnAddressStayEmpty(): void
    {
        $card = ContactCard::of(new ContactView('m-1', 'Zoe', 'Kontakt', null, null, null, null, null, [new AddressView('', '', '', '7', '', '', '', '', null, null)], null));

        self::assertStringContainsString("item1.ADR:;;7;;;;\r\n", $card->vcard);
        self::assertStringNotContainsString('X-ABLabel', $card->vcard);
    }

    public function testSpecialCharactersSurviveReading(): void
    {
        $odd = 'Ä, ö; ü\ß \n "x": y';
        $lines = "Erste Zeile\nzweite; Zeile, mit \\ und 🍺";
        $properties = self::read(ContactCard::of(new ContactView('m-1', $odd, $lines, 'a,b;c@verein.example', '1,2;3', '4\5', null, null, [
            new AddressView($lines, $odd, $lines, $odd, $odd, $lines, $odd, 'Deutschland', null, null),
        ], null)));

        self::assertSame([
            'VERSION' => [['3.0']],
            'UID' => [['m-1']],
            'N' => [[$lines, $odd, '', '', '']],
            'FN' => [[$odd.' '.$lines]],
            'EMAIL' => [['a,b;c@verein.example']],
            'TEL' => [['1,2;3'], ['4\5']],
            'ADR' => [['', $odd, $lines.' '.$odd, $lines, $odd, $odd, 'Deutschland']],
            'X-ABLABEL' => [[$lines]],
        ], $properties);
    }

    public function testLongLinesAreFoldedWithoutSplittingCharacters(): void
    {
        $name = str_repeat('Größenwahn ', 30).'Ende';
        $card = ContactCard::of(new ContactView('m-1', $name, 'Kontakt', null, null, null, null, null, [], null));

        foreach (explode("\r\n", $card->vcard) as $line) {
            self::assertLessThanOrEqual(75, strlen($line));
            self::assertTrue(mb_check_encoding($line, 'UTF-8'));
        }
        self::assertSame([[$name.' Kontakt']], self::read($card)['FN']);
    }

    public function testLineBreaksAreUnifiedAndControlCharactersRemoved(): void
    {
        $card = ContactCard::of(new ContactView('m-1', "An\x00\x0Bna", "Kon\x1Btakt", null, null, null, null, null, [
            new AddressView("a\r\nb\rc", null, 'Straße', null, '1', 'Ort', null, 'Deutschland', null, null),
        ], null));

        self::assertStringContainsString("FN:Anna Kontakt\r\n", $card->vcard);
        self::assertStringContainsString("item1.X-ABLabel:a\\nb\\nc\r\n", $card->vcard);
    }

    /**
     * The parts of every property by its name, as a parser reads them.
     *
     * @return array<string, list<array<mixed>>>
     */
    private static function read(ContactCard $card): array
    {
        $read = Reader::read($card->vcard);
        self::assertInstanceOf(VCard::class, $read);
        self::assertSame([], $read->validate(), 'The card is a valid vCard 3.0.');
        $properties = [];
        foreach ($read->children() as $property) {
            self::assertInstanceOf(Property::class, $property);
            $properties[(string) $property->name][] = $property->getParts();
        }

        return $properties;
    }
}
