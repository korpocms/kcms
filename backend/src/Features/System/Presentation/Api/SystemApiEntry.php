<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Presentation\Api\Controllers\HealthGetController;
use Kcms\Features\System\Presentation\Api\Controllers\InfoGetController;
use Kcms\Features\System\Presentation\Api\Controllers\JobsRunController;
use Kcms\Features\System\Presentation\Api\Controllers\MailGetController;
use Kcms\Features\System\Presentation\Api\Controllers\MailSaveController;
use Kcms\Features\System\Presentation\Api\Controllers\MailTestController;
use Kcms\Features\System\Presentation\Api\Controllers\TickController;
use Kcms\Features\System\Presentation\Api\Controllers\WorkerLimitSaveController;

/**
 * The API operations of the System feature (Presentation/Api/openapi.yaml).
 */
final readonly class SystemApiEntry implements ApiRoutes
{
    /**
     * The operation that stays available during the update pause of
     * ADR 018, so the pause notice can trigger the next step.
     */
    public const string TICK_OPERATION = 'v1/system.tick';

    public function __construct(private SystemFacade $system) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register(self::TICK_OPERATION, fn (): OperationHandler => new TickController($this->system));
        $operations->register('v1/system.jobs.run', fn (): OperationHandler => new JobsRunController($this->system));
        $operations->register('v1/system.info.get', fn (): OperationHandler => new InfoGetController($this->system));
        $operations->register('v1/system.mail.get', fn (): OperationHandler => new MailGetController($this->system));
        $operations->register('v1/system.mail.save', fn (): OperationHandler => new MailSaveController($this->system));
        $operations->register('v1/system.mail.test', fn (): OperationHandler => new MailTestController($this->system));
        $operations->register('v1/system.health.get', fn (): OperationHandler => new HealthGetController($this->system));
        $operations->register('v1/system.health.workerLimit.save', fn (): OperationHandler => new WorkerLimitSaveController($this->system));
    }
}
