<?php

declare(strict_types=1);

namespace Kcms\App\Presentation;

use Kcms\Core\Http\PublicApi\HttpProblem;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Http\PublicApi\OriginCheck;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestValidationFailed;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Psr\Log\LoggerInterface;

/**
 * Routes every request below /api/ (ADR 032): body size, Origin check,
 * authentication of the request's principal, then the operation registry. Errors become problem details; unexpected
 * errors are logged and answered with 500 without details.
 */
final readonly class ApiRouter
{
    /**
     * The operational health check that the Docker setup, the end-to-end
     * tests, and monitoring request with GET. It is the one route outside
     * the RPC conventions of ADR 032: it changes nothing, needs no session,
     * and reports only whether the application and its database answer.
     */
    public const string HEALTH_PATH = '/api/health';

    private const int MAX_LOGGED_PATH_LENGTH = 128;

    public function __construct(
        private OperationRegistry $operations,
        private OriginCheck $originCheck,
        private OperationHandler $healthCheck,
        private RequestAuthenticator $authenticator,
        private LoggerInterface $logger,
    ) {}

    public function handle(Request $request): Response
    {
        try {
            $response = $this->route($request);
        } catch (HttpProblem $problem) {
            $response = $problem->problem->toResponse();
        } catch (RequestValidationFailed $failure) {
            $response = Problem::fromValidationFailure($failure)->toResponse();
        } catch (AuthorizationFailed $failure) {
            $response = Problem::fromAuthorizationFailure($failure)->toResponse();
        } catch (\Throwable $error) {
            $this->logger->error('API request failed', ['exception' => $error]);
            $response = Problem::internalError()->toResponse();
        }

        // Request log (ADR 032): operation and status, never the body.
        $this->logger->info('API request handled', [
            'method' => $request->method,
            'operation' => substr(OperationRegistry::operationId($request) ?? $request->path, 0, self::MAX_LOGGED_PATH_LENGTH),
            'status' => $response->status,
        ]);

        return $response;
    }

    private function route(Request $request): Response
    {
        if (self::HEALTH_PATH === $request->path) {
            return in_array($request->method, ['GET', 'HEAD'], true)
                ? $this->healthCheck->handle($request)
                : Problem::methodNotAllowed(['GET', 'HEAD'])->toResponse();
        }
        if ($request->bodyTooLarge) {
            return Problem::payloadTooLarge()->toResponse();
        }
        if (!$this->originCheck->allows($request)) {
            return Problem::forbidden('The request does not come from an origin of this installation.')->toResponse();
        }

        // The principal is known before any feature code runs (ADR 027).
        $this->authenticator->authenticate($request);

        return $this->operations->dispatch($request);
    }
}
