<?php

declare(strict_types=1);

namespace Kcms\Tests\Benchmark;

/**
 * The IDs of the seeded rows that the benchmark's requests name.
 */
final readonly class BenchmarkData
{
    public function __construct(
        public string $member,
        public string $newestSemester,
        public string $largestFolder,
        public string $smallFolder,
    ) {}
}
