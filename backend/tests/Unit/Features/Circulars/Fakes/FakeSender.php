<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Circulars\Fakes;

use Kcms\Features\Circulars\Domain\Extensions\CircularAuthor;
use Kcms\Features\Circulars\Domain\Extensions\CircularSender;
use Kcms\Features\Circulars\Domain\Extensions\SenderFailure;

final readonly class FakeSender implements CircularSender
{
    public function __construct(private CircularAuthor|SenderFailure $author = new CircularAuthor('Max Muster', 'max@example.org', 'login@example.org')) {}

    public function sender(): CircularAuthor|SenderFailure
    {
        return $this->author;
    }
}
