<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Presentation\Content;

use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Domain\PublicApi\ExportDenied;
use Kcms\Features\Activity\Domain\PublicApi\ExportFailure;
use Kcms\Features\Activity\Domain\PublicApi\ExportUnavailable;
use Kcms\Features\Activity\Domain\PublicApi\LogFilter;
use Kcms\Features\Activity\Domain\PublicApi\LogLevel;

/**
 * The export of the technical log (ADR 035) at
 * /content/activity/kcms-log-<any>.jsonl?minLevel=…: the entries the
 * filter in the query string matches, as a JSON Lines download. The
 * query takes minLevel (required), channel, from, and to (RFC 3339
 * times), and correlation (any text of up to 128 characters; one that
 * matches no entry yields no entries). An address that is not such a file name, or
 * a query that is no such filter, answers 404 like missing content
 * (ADR 039); nothing below /content/ explains.
 */
final readonly class ActivityContentEntry implements ContentEntry
{
    public const string PREFIX = 'activity';

    /** The header that names the time of the oldest entry of an export a limit cut. */
    public const string CUT_OFF_HEADER = 'Kcms-Export-Cut-Off';

    private const string FILE_NAME = '/^kcms-log-[^\/]*\.jsonl$/D';

    /** The longest channel the API accepts. */
    private const int MAX_CHANNEL_LENGTH = 64;

    /** The longest correlation the API accepts. */
    private const int MAX_CORRELATION_LENGTH = 128;

    private const array KEYS = ['minLevel', 'channel', 'from', 'to', 'correlation'];

    public function __construct(private ActivityFacade $activity) {}

    public function prefix(): string
    {
        return self::PREFIX;
    }

    public function respond(string $rest, Request $request): Response
    {
        $filter = str_contains($rest, '/') || 1 !== preg_match(self::FILE_NAME, rawurldecode($rest)) ? null : self::filter($request->query);
        if (null === $filter) {
            return Problem::notFound('No content exists at this address.')->toResponse();
        }
        $export = $this->activity->export($filter);
        if ($export instanceof ExportFailure) {
            $problem = match (true) {
                $export instanceof ExportDenied => $export->principalIsAnonymous
                    ? Problem::unauthorized('This content needs a session.')
                    : Problem::notFound('No content exists at this address.'),
                $export instanceof ExportUnavailable => match ($export) {
                    ExportUnavailable::LogUnreadable => new Problem(503, 'Service Unavailable', 'The log cannot be read right now.'),
                },
            };

            return $problem->toResponse();
        }

        $response = new Response(200, [
            ['Content-Type', 'application/x-ndjson; charset=utf-8'],
            ['Content-Disposition', sprintf('attachment; filename="%s"', $export->fileName)],
            ['Cache-Control', 'no-store'],
        ], $export->body);

        return null === $export->cutOffAt ? $response : $response->withHeader(self::CUT_OFF_HEADER, $export->cutOffAt->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z'));
    }

    /**
     * The filter of a query string, or null if a key is unknown or
     * repeated, minLevel is missing, or a value is invalid.
     */
    private static function filter(string $query): ?LogFilter
    {
        $values = [];
        foreach ('' === $query ? [] : explode('&', $query) as $pair) {
            [$key, $value] = array_map(urldecode(...), explode('=', $pair, 2)) + [1 => ''];
            if (!in_array($key, self::KEYS, true) || isset($values[$key])) {
                return null;
            }
            $values[$key] = $value;
        }
        $minLevel = LogLevel::tryFrom($values['minLevel'] ?? '');
        $channel = $values['channel'] ?? null;
        $from = isset($values['from']) ? self::time($values['from']) : null;
        $to = isset($values['to']) ? self::time($values['to']) : null;
        $correlation = $values['correlation'] ?? null;
        $valid = null !== $minLevel
            && (null === $channel || ('' !== $channel && mb_check_encoding($channel, 'UTF-8') && mb_strlen($channel) <= self::MAX_CHANNEL_LENGTH))
            && (isset($values['from']) === (null !== $from))
            && (isset($values['to']) === (null !== $to))
            && (null === $correlation || ('' !== $correlation && mb_check_encoding($correlation, 'UTF-8') && mb_strlen($correlation) <= self::MAX_CORRELATION_LENGTH));

        return $valid ? new LogFilter($minLevel, $channel, $from, $to, $correlation) : null;
    }

    private static function time(string $timestamp): ?\DateTimeImmutable
    {
        foreach (['!Y-m-d\TH:i:sP', '!Y-m-d\TH:i:s.uP'] as $format) {
            $time = \DateTimeImmutable::createFromFormat($format, strtoupper($timestamp));
            if (false !== $time) {
                return $time;
            }
        }

        return null;
    }
}
