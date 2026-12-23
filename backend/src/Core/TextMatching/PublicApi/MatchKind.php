<?php

declare(strict_types=1);

namespace Kcms\Core\TextMatching\PublicApi;

/**
 * How a record matched a search, from best to worst (ADR 044). The value
 * orders the kinds: higher is better.
 */
enum MatchKind: int
{
    /** The whole text equals the query. */
    case Exact = 5;

    /** Every query word starts a word. */
    case AllWordStarts = 4;

    /** Every query word occurs inside a word. */
    case AllContained = 3;

    /** A file matched only through the folders on its path. */
    case PathOnly = 2;

    /** Every query word is close to a word by edit distance or sound. */
    case Guess = 1;
}
