<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * The configuration file config/repositories.php that names the package
 * source of an installation (ADR 015, ADR 016, ADR 019). The interim
 * install zip ships it, so a fresh installation checks the official
 * repository for updates.
 *
 * The file has the format the application's configuration store reads:
 * a PHP file that returns an array written with var_export.
 */
final readonly class SourceConfiguration
{
    private const string HEADER = "<?php\n\n// Written by KCMS. Requested over HTTP, this file outputs nothing.\n\nreturn ";

    public string $rootPublicKey;

    /**
     * @param string $url           the repository URL: https, ending in "/"
     * @param string $repository    the repository name in its index, e.g. "kcms-official"
     * @param string $rootPublicKey the Ed25519 root public key in canonical Base64, as root_key.pub holds it
     */
    public function __construct(
        public string $url,
        public string $repository,
        string $rootPublicKey,
    ) {
        $parts = parse_url($url);
        if (!is_array($parts) || 'https' !== ($parts['scheme'] ?? null) || '' === ($parts['host'] ?? '')
            || isset($parts['user']) || isset($parts['pass']) || isset($parts['query']) || isset($parts['fragment'])
            || !str_ends_with($url, '/') || 1 === preg_match('/\s/', $url)) {
            throw new \InvalidArgumentException(sprintf('Repository URL "%s" must be an https URL without credentials, query, or fragment that ends in "/".', $url));
        }
        if (1 !== preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/D', $repository)) {
            throw new \InvalidArgumentException(sprintf('Repository name "%s" must be lowercase letters and digits separated by single hyphens.', $repository));
        }
        // A key file ends with a newline; the key itself must be canonical.
        $this->rootPublicKey = trim($rootPublicKey);
        IndexSignature::requireCanonical($this->rootPublicKey, SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES, 'root public key');
    }

    /**
     * "<?php … return ['sources' => [[url, repository, rootPublicKey, official: true]]];".
     */
    public function toPhpFile(): string
    {
        return self::HEADER.var_export($this->toArray(), true).";\n";
    }

    /**
     * @return array{sources: list<array{url: string, repository: string, rootPublicKey: string, official: true}>}
     */
    public function toArray(): array
    {
        return ['sources' => [[
            'url' => $this->url,
            'repository' => $this->repository,
            'rootPublicKey' => $this->rootPublicKey,
            'official' => true,
        ]]];
    }
}
