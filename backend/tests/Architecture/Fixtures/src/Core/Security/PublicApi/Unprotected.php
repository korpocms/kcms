<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

#[\Attribute(\Attribute::TARGET_METHOD)]
final readonly class Unprotected {}
