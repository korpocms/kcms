<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;

/**
 * The answers of WebDAV (RFC 4918) that do not depend on what a server
 * offers. What reads a request returns the answer that refuses it
 * instead.
 */
final class DavResponses
{
    private function __construct() {}

    /**
     * Whether a PROPFIND also asks for the resources directly in this
     * one. Any depth but 0 and 1 is refused.
     */
    public static function withChildren(Request $request): bool|Response
    {
        return match (trim($request->header('depth') ?? '')) {
            '0' => false,
            '1' => true,
            default => self::forbidden(DavXml::DAV.'propfind-finite-depth'),
        };
    }

    public static function propfindBody(Request $request): DavBody|Response
    {
        // An empty body asks for all properties (RFC 4918, section 9.1).
        $body = '' === $request->body && !$request->bodyTooLarge ? new DavBody(DavXml::DAV.'propfind') : self::body($request);
        if ($body instanceof Response) {
            return $body;
        }

        return DavXml::DAV.'propfind' === $body->root ? $body : Problem::badRequest('The body of a PROPFIND is a propfind element.')->toResponse();
    }

    public static function body(Request $request): DavBody|Response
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
    public static function multistatus(DavBody $body, array $resources): Response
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
    public static function readOnly(Request $request): Response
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
    public static function forbidden(string $condition, ?array $detail = null): Response
    {
        return self::xml(403, DavXml::error($condition, $detail));
    }

    public static function notFound(): Response
    {
        return Problem::notFound('Nothing exists at this address.')->toResponse();
    }

    public static function xml(int $status, string $xml): Response
    {
        return new Response($status, [['Content-Type', DavXml::CONTENT_TYPE]], $xml);
    }
}
