<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Dav;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\ContactsDenied;
use Kcms\Features\Members\Domain\PublicApi\ContactsFailure;
use Kcms\Features\Members\Domain\PublicApi\ContactsUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Dav\Cards\AddressBook;
use Kcms\Features\Members\Presentation\Dav\Cards\ContactCard;
use Kcms\Features\Members\Presentation\Dav\Xml\DavBody;
use Kcms\Features\Members\Presentation\Dav\Xml\DavPath;
use Kcms\Features\Members\Presentation\Dav\Xml\DavProperties;
use Kcms\Features\Members\Presentation\Dav\Xml\DavXml;
use Kcms\Features\Members\Presentation\Dav\Xml\ParseFailure;

/**
 * The read-only address book of the current members for contacts apps
 * (CardDAV, RFC 6352, ADR 046). It answers for the principal of the
 * device, who is already authenticated.
 *
 * Apps delete their contacts when the address book is empty. So whoever
 * lost the permission gets an empty address book, and every failure
 * answers 500, never an empty or partial one.
 */
final readonly class DavEntry
{
    private const array METHODS = ['OPTIONS', 'GET', 'HEAD', 'PROPFIND', 'REPORT'];

    private const string COMPLIANCE = '1, 3, addressbook';

    /**
     * @param ?string $associationName the name contacts apps show for the
     *                                 account, the address book, and as the company
     *                                 of every contact, null while none is set
     * @param ?string $profileBaseUrl  the absolute URL of a profile without the member ID, null for no links
     */
    public function __construct(private MembersFacade $members, private ?string $associationName, private ?string $profileBaseUrl = null) {}

    /**
     * What contacts sync offers. It needs neither a login nor the facade.
     */
    public static function options(): Response
    {
        return new Response(200, [['DAV', self::COMPLIANCE], ['Allow', implode(', ', self::METHODS)]]);
    }

    public function respond(Request $request): Response
    {
        $path = DavPath::normalized($request->path);

        $response = match ($request->method) {
            'OPTIONS' => self::options(),
            'GET', 'HEAD' => $this->card($path, $request),
            'PROPFIND' => $this->listing($path, $request),
            'REPORT' => $this->report($path, $request),
            default => self::readOnly($request),
        };

        return $response->withHeader('DAV', self::COMPLIANCE)->withHeader('Cache-Control', 'private, no-store');
    }

    /**
     * A single card. Collections have no content to download.
     */
    private function card(string $path, Request $request): Response
    {
        if (DavPath::isCollection($path)) {
            return Problem::methodNotAllowed(['OPTIONS', 'PROPFIND', 'REPORT'])->toResponse();
        }
        $memberId = DavPath::memberId($path);
        if (null === $memberId) {
            return self::notFound();
        }
        $book = $this->book();
        if ($book instanceof Response) {
            return $book;
        }
        $card = $book->card($memberId);
        if (null === $card) {
            return self::notFound();
        }
        if ($request->matchesEntityTag($card->etag)) {
            return new Response(304, [['ETag', $card->etag]]);
        }

        return new Response(200, [['Content-Type', ContactCard::CONTENT_TYPE], ['ETag', $card->etag], ['X-Content-Type-Options', 'nosniff']], $card->vcard);
    }

    /**
     * PROPFIND: the properties of a resource and, with "Depth: 1", of
     * those directly in it.
     */
    private function listing(string $path, Request $request): Response
    {
        $memberId = DavPath::memberId($path);
        if (null === $memberId && !DavPath::isCollection($path)) {
            return self::notFound();
        }
        $depth = trim($request->header('depth') ?? '');
        if (!in_array($depth, ['0', '1'], true)) {
            return self::forbidden(DavXml::DAV.'propfind-finite-depth');
        }
        // An empty body asks for all properties (RFC 4918, section 9.1).
        $body = '' === $request->body && !$request->bodyTooLarge ? new DavBody(DavXml::DAV.'propfind') : self::body($request);
        if ($body instanceof Response) {
            return $body;
        }
        if (DavXml::DAV.'propfind' !== $body->root) {
            return Problem::badRequest('The body of a PROPFIND is a propfind element.')->toResponse();
        }

        $withChildren = '1' === $depth;
        if (DavPath::ROOT === $path) {
            return self::multistatus($body, [
                $path => DavProperties::ofRoot($this->associationName),
                ...($withChildren ? [DavPath::PRINCIPAL => DavProperties::ofPrincipal($this->associationName), DavPath::HOME => DavProperties::ofHome()] : []),
            ]);
        }
        if (DavPath::PRINCIPAL === $path) {
            return self::multistatus($body, [$path => DavProperties::ofPrincipal($this->associationName)]);
        }

        $book = $this->book();
        if ($book instanceof Response) {
            return $book;
        }
        if (null !== $memberId) {
            $card = $book->card($memberId);

            return null === $card ? self::notFound() : self::multistatus($body, [DavPath::ofCard($memberId) => DavProperties::ofCard($card)]);
        }
        if (DavPath::HOME === $path) {
            return self::multistatus($body, [
                $path => DavProperties::ofHome(),
                ...($withChildren ? [DavPath::BOOK => DavProperties::ofBook($book, $this->associationName)] : []),
            ]);
        }
        $resources = [$path => DavProperties::ofBook($book, $this->associationName)];
        foreach ($withChildren ? $book->cards() : [] as $card) {
            $resources[DavPath::ofCard($card->memberId)] = DavProperties::ofCard($card);
        }

        return self::multistatus($body, $resources);
    }

    /**
     * REPORT: the cards an app names, or all of them. A filter is refused
     * rather than ignored, so an app never takes all cards for the
     * matching ones.
     */
    private function report(string $path, Request $request): Response
    {
        if (null === DavPath::memberId($path) && !DavPath::isCollection($path)) {
            return self::notFound();
        }
        $body = self::body($request);
        if ($body instanceof Response) {
            return $body;
        }
        $isMultiget = DavXml::CARDDAV.'addressbook-multiget' === $body->root;
        if (DavPath::BOOK !== $path || (!$isMultiget && DavXml::CARDDAV.'addressbook-query' !== $body->root)) {
            return self::forbidden(DavXml::DAV.'supported-report');
        }
        if (!$isMultiget && $body->hasFilter) {
            return self::forbidden(DavXml::CARDDAV.'supported-filter');
        }
        $book = $this->book();
        if ($book instanceof Response) {
            return $book;
        }

        $cards = $isMultiget ? [] : $book->cards();
        $missing = [];
        foreach ($isMultiget ? $body->hrefs : [] as $href) {
            $card = $book->card(DavPath::memberId(DavPath::ofHref($href, $request->header('host')) ?? '') ?? '');
            if (null === $card) {
                $missing[$href] = DavXml::missing($href);
            } else {
                // By member, so a card named twice is sent once.
                $cards[$card->memberId] = $card;
            }
        }
        $withData = in_array(DavXml::CARDDAV.'address-data', $body->properties ?? [], true);
        $responses = array_map(
            static fn (ContactCard $card): array => DavProperties::response(
                DavPath::ofCard($card->memberId),
                [...DavProperties::ofCard($card), ...($withData ? [DavXml::CARDDAV.'address-data' => $card->vcard] : [])],
                $body,
            ),
            array_values($cards),
        );

        return self::xml(207, DavXml::multistatus([...$responses, ...array_values($missing)]));
    }

    /**
     * The address book of the principal: empty without the permission. A
     * failure is a 500 response instead, never an empty address book.
     */
    private function book(): AddressBook|Response
    {
        $contacts = $this->members->contacts();
        if ($contacts instanceof ContactsFailure) {
            return match (true) {
                $contacts instanceof ContactsDenied => AddressBook::of([]),
                $contacts instanceof ContactsUnavailable => match ($contacts) {
                    ContactsUnavailable::DatabaseFailed, ContactsUnavailable::RelationsUnavailable => Problem::internalError()->toResponse(),
                },
            };
        }

        return AddressBook::of($contacts, $this->associationName, $this->profileBaseUrl);
    }

    private static function body(Request $request): DavBody|Response
    {
        if ($request->bodyTooLarge) {
            return Problem::payloadTooLarge()->toResponse();
        }
        $body = DavXml::parse($request->body);

        return $body instanceof ParseFailure ? Problem::badRequest(match ($body) {
            ParseFailure::Malformed => 'The request body is not valid XML.',
            ParseFailure::DocumentType => 'The request body must not have a document type.',
        })->toResponse() : $body;
    }

    /**
     * @param array<string, array<string, null|array<int|string, mixed>|string>> $resources properties by path
     */
    private static function multistatus(DavBody $body, array $resources): Response
    {
        $responses = [];
        foreach ($resources as $href => $properties) {
            $responses[] = DavProperties::response($href, $properties, $body);
        }

        return self::xml(207, DavXml::multistatus($responses));
    }

    /**
     * Every other method would write or lock, for which nobody has the
     * privilege.
     */
    private static function readOnly(Request $request): Response
    {
        $href = preg_replace_callback('/[^\x21-\x7E]/', static fn (array $byte): string => rawurlencode($byte[0]), $request->path) ?? '';

        return self::forbidden(DavXml::DAV.'need-privileges', [
            DavXml::DAV.'resource' => [
                DavXml::DAV.'href' => $href,
                DavXml::DAV.'privilege' => [DavXml::DAV.'write' => null],
            ],
        ]);
    }

    /**
     * @param null|array<string, mixed> $detail
     */
    private static function forbidden(string $condition, ?array $detail = null): Response
    {
        return self::xml(403, DavXml::error($condition, $detail));
    }

    private static function notFound(): Response
    {
        return Problem::notFound('Nothing exists at this address.')->toResponse();
    }

    private static function xml(int $status, string $xml): Response
    {
        return new Response($status, [['Content-Type', DavXml::CONTENT_TYPE]], $xml);
    }
}
