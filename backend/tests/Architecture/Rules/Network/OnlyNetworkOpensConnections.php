<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Network;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\MessageRule;
use Kcms\Tools\Architecture\PhpStan\SourceTree;
use Kcms\Tools\Architecture\PhpStan\Violation;
use PhpParser\Node;
use PhpParser\Node\Expr\FuncCall;
use PhpParser\Node\Name;
use PHPStan\Analyser\Scope;
use PHPStan\Reflection\ReflectionProvider;

/**
 * A PHPStan rule that runs during `composer analyse`. It restricts the PHP
 * functions that open outgoing connections (ADR 024, ADR 031) and forbids
 * changing stream wrappers in the source tree: only backend/bootstrap.php,
 * outside it, removes the URL wrappers. The class part of ARCH-12, HTTP
 * client and PHPMailer namespaces, is checked by OnlyNetworkUsesHttpClients
 * and OnlyMailUsesPhpMailer.
 *
 * @extends MessageRule<FuncCall>
 */
final readonly class OnlyNetworkOpensConnections extends MessageRule
{
    /**
     * Function names, or prefixes ending in "*", by the core module whose
     * Internal unit alone may call them.
     */
    private const array FUNCTIONS = [
        'Network' => [
            'curl_*',
            'fsockopen',
            'pfsockopen',
            'stream_socket_client',
            'socket_*',
            'get_headers',
            'ftp_*',
        ],
        'Mail' => [
            'mail',
            'mb_send_mail',
        ],
    ];

    /**
     * Functions that change stream wrappers. Registering or restoring one
     * would bring back the URL wrappers that bootstrap.php removes.
     */
    private const array WRAPPER_FUNCTIONS = [
        'stream_wrapper_register',
        'stream_register_wrapper',
        'stream_wrapper_unregister',
        'stream_wrapper_restore',
    ];

    public function __construct(
        SourceTree $sourceTree,
        private ReflectionProvider $reflectionProvider,
    ) {
        parent::__construct($sourceTree);
    }

    public function matrixId(): string
    {
        return 'ARCH-12';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'PHP functions that open outgoing connections are called only in the Internal unit of the core Network module; functions that send mail only in the Internal unit of the core Mail module. Network: curl_*, fsockopen, pfsockopen, stream_socket_client, socket_*, get_headers, ftp_*. Mail: mail, mb_send_mail. No source file changes stream wrappers: stream_wrapper_register, stream_register_wrapper, stream_wrapper_unregister, stream_wrapper_restore.',
            why: 'The Network module refuses requests to the instance itself and to private addresses, and marks every request so that a loopback fails fast (ADR 024). A direct call bypasses that guard, can deadlock the instance on shared hosting, and opens the door to server-side request forgery. Mail goes through the Mail module so that every send is configured and logged in one place (ADR 031). backend/bootstrap.php removes the URL stream wrappers before application code runs; a wrapper registered or restored later lets filesystem functions reach URLs past the Network module.',
            howToFix: 'Send HTTP requests through the PublicApi of the core Network module, and mail through the PublicApi of the core Mail module. If Network itself needs a new function, call it in Core/Network/Internal. Leave stream wrappers to backend/bootstrap.php.',
            bad: <<<'PHP'
                namespace Kcms\Features\Feeds\DataAccess;

                $handle = curl_init('https://example.org/feed.xml');
                PHP,
            good: <<<'PHP'
                namespace Kcms\Features\Feeds\DataAccess;

                $response = $this->http->get('https://example.org/feed.xml');
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return FuncCall::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        if (!$node->name instanceof Name) {
            return [];
        }
        $function = strtolower($this->reflectionProvider->resolveFunctionName($node->name, $scope) ?? $node->name->getLast());
        if (in_array($function, self::WRAPPER_FUNCTIONS, true)) {
            return [new Violation(
                sprintf('Function %s() may not be called in the source tree.', $function),
                sprintf('%s() changes stream wrappers; only backend/bootstrap.php does that.', $function),
            )];
        }
        $module = self::moduleFor($function);
        if (null === $module) {
            return [];
        }
        $unit = $this->sourceTree->unitOf($scope->getFile());
        if ('core:internal' === $unit?->unitId && $module === $unit->core) {
            return [];
        }

        return [new Violation(
            sprintf('Function %s() may be called only in Core/%s/Internal.', $function, $module),
            sprintf('%s() opens an outgoing connection and belongs to the core %s module.', $function, $module),
        )];
    }

    private static function moduleFor(string $function): ?string
    {
        foreach (self::FUNCTIONS as $module => $patterns) {
            foreach ($patterns as $pattern) {
                $matches = str_ends_with($pattern, '*')
                    ? str_starts_with($function, substr($pattern, 0, -1))
                    : $function === $pattern;
                if ($matches) {
                    return $module;
                }
            }
        }

        return null;
    }
}
