<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Circulars\Domain\PublicApi\CircularsFacade;
use Kcms\Features\Circulars\Presentation\Api\Controllers\ComposeController;
use Kcms\Features\Circulars\Presentation\Api\Controllers\SendController;

/**
 * The API operations of the Circulars feature
 * (Presentation/Api/openapi.yaml). Sending is an upload: it carries the
 * attachments (ADR 032).
 */
final readonly class CircularsApiEntry implements ApiRoutes
{
    public function __construct(private CircularsFacade $circulars) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/circulars.compose', fn (): OperationHandler => new ComposeController($this->circulars));
        $operations->register('v1/circulars.send', fn (): OperationHandler => new SendController($this->circulars), upload: true);
    }
}
