<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Model;

enum RequestProblem
{
    case InvalidData;
    case UnknownRequest;
}
