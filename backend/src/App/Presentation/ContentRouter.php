<?php

declare(strict_types=1);

namespace Kcms\App\Presentation;

use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * Routes every request below /content/ (ADR 041) to the entry whose
 * prefix is the first segment: /content/<prefix>/<rest>. An unknown
 * prefix or a path without a rest answers 404. The router checks no
 * permission; the entry's facade does. The kernel has already checked
 * the method, the update pause, and the installation, and authenticated
 * the principal.
 *
 * The rest is passed on as the client sent it, still percent-encoded, so
 * an encoded "/" inside a file name stays apart from the separators. A
 * rest with a "." or ".." segment, encoded or not, answers 404: no entry
 * has to tell such a path from its own.
 */
final readonly class ContentRouter
{
    public const string PATH = '/content/';

    private const string PREFIX_PATTERN = '/^[a-z0-9]+(?:-[a-z0-9]+)*$/D';

    /** @var array<string, ContentEntry> */
    private array $entries;

    /**
     * @param list<ContentEntry> $entries the entries the composition registers
     */
    public function __construct(array $entries)
    {
        $byPrefix = [];
        foreach ($entries as $entry) {
            $prefix = $entry->prefix();
            if (1 !== preg_match(self::PREFIX_PATTERN, $prefix)) {
                throw new Unrecoverable(sprintf('Content prefixes are lower-case letters, digits, and inner hyphens, but "%s" is not.', $prefix));
            }
            if (isset($byPrefix[$prefix])) {
                throw new Unrecoverable(sprintf('Each content prefix belongs to one entry, but "%s" is registered twice.', $prefix));
            }
            $byPrefix[$prefix] = $entry;
        }
        $this->entries = $byPrefix;
    }

    public function route(Request $request): Response
    {
        [$prefix, $rest] = self::split($request->path) ?? [null, null];
        $entry = null === $prefix ? null : $this->entries[$prefix] ?? null;
        $response = null === $entry
            ? Problem::notFound('No content exists at this address.')->toResponse()
            : $entry->respond($rest, $request);

        return self::withContentHeaders($response);
    }

    /**
     * The prefix of the entry the path belongs to, or null if no entry
     * is registered for it. The kernel names the request by it in the
     * request log (ADR 045), never by the rest, which may carry a file
     * name.
     */
    public function registeredPrefix(string $path): ?string
    {
        $prefix = self::split($path)[0] ?? null;

        return null !== $prefix && isset($this->entries[$prefix]) ? $prefix : null;
    }

    /**
     * The headers every response below /content/ carries (ADR 041): the
     * browser never guesses the type, and no shared cache keeps the
     * response unless its owner says otherwise.
     */
    public static function withContentHeaders(Response $response): Response
    {
        $response = $response->withHeader('X-Content-Type-Options', 'nosniff');

        return null === $response->header('Cache-Control') ? $response->withHeader('Cache-Control', 'private') : $response;
    }

    /**
     * The prefix and the rest of a path below /content/, or null if the
     * path has no prefix, no rest, or a dot segment in the rest.
     *
     * @return null|array{string, string}
     */
    public static function split(string $path): ?array
    {
        if (!str_starts_with($path, self::PATH)) {
            return null;
        }
        $parts = explode('/', substr($path, strlen(self::PATH)), 2);
        if (2 !== count($parts) || '' === $parts[0] || '' === $parts[1]) {
            return null;
        }
        foreach (explode('/', $parts[1]) as $segment) {
            if (in_array(rawurldecode($segment), ['.', '..'], true)) {
                return null;
            }
        }

        return [$parts[0], $parts[1]];
    }
}
