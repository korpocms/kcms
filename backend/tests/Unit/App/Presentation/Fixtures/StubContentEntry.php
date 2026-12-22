<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Presentation\Fixtures;

use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;

/**
 * A content entry that records the rests it receives and answers with
 * its callback, or with the rest as text.
 */
final class StubContentEntry implements ContentEntry
{
    /** @var list<string> */
    public array $rests = [];

    /**
     * @param null|\Closure(string, Request): Response $respond
     */
    public function __construct(
        private readonly string $prefix = 'stub',
        private readonly ?\Closure $respond = null,
    ) {}

    public function prefix(): string
    {
        return $this->prefix;
    }

    public function respond(string $rest, Request $request): Response
    {
        $this->rests[] = $rest;

        return null === $this->respond ? new Response(200, [['Content-Type', 'text/plain; charset=utf-8']], $rest) : ($this->respond)($rest, $request);
    }
}
