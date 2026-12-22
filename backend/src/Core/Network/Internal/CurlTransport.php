<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

/**
 * Sends one GET request with cURL, which works without URL stream
 * wrappers (ADR 024): TLS verification on, no automatic redirects, a
 * connection pinned to the addresses the guard checked, and a body limit
 * that aborts the transfer as soon as it is exceeded.
 */
final readonly class CurlTransport
{
    private const int CONNECT_TIMEOUT_SECONDS = 10;

    /**
     * @param non-empty-list<string> $addresses the checked addresses of the host
     * @param array<string, string>  $headers
     * @param null|resource          $sink      the stream the body is written to; collected in memory if null
     *
     * @return array{status: int, location: ?string, body: string}|SendFailure
     */
    #[\NoDiscard]
    public function send(TargetUrl $url, array $addresses, array $headers, mixed $sink, int $maxBytes, int $timeoutSeconds): array|SendFailure
    {
        $handle = curl_init();
        $body = '';
        $received = 0;
        $location = null;
        $tooLarge = false;
        $pinned = array_map(static fn (string $address): string => str_contains($address, ':') ? '['.$address.']' : $address, $addresses);

        curl_setopt_array($handle, [
            CURLOPT_URL => $url->url,
            CURLOPT_HTTPGET => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_PROTOCOLS_STR => 'http,https',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_CONNECTTIMEOUT => min(self::CONNECT_TIMEOUT_SECONDS, $timeoutSeconds),
            CURLOPT_TIMEOUT => $timeoutSeconds,
            CURLOPT_RESOLVE => [sprintf('%s:%d:%s', $url->host, $url->port, implode(',', $pinned))],
            CURLOPT_HTTPHEADER => array_map(static fn (string $name, string $value): string => $name.': '.$value, array_keys($headers), $headers),
            CURLOPT_USERAGENT => 'KCMS',
            CURLOPT_ENCODING => '',
            CURLOPT_HEADERFUNCTION => static function (mixed $handle, string $line) use (&$location): int {
                if (1 === preg_match('/^location:\s*(\S+)/i', $line, $match)) {
                    $location = $match[1];
                }

                return strlen($line);
            },
            CURLOPT_WRITEFUNCTION => static function (mixed $handle, string $chunk) use (&$body, &$received, &$tooLarge, $sink, $maxBytes): int {
                $received += strlen($chunk);
                if ($received > $maxBytes) {
                    $tooLarge = true;

                    return 0;
                }
                if (null === $sink) {
                    $body .= $chunk;

                    return strlen($chunk);
                }

                return (int) fwrite($sink, $chunk);
            },
        ]);

        $completed = curl_exec($handle);
        $status = (int) curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        $error = curl_errno($handle);

        if ($tooLarge) {
            return SendFailure::TooLarge;
        }
        if (false === $completed) {
            return match ($error) {
                CURLE_COULDNT_RESOLVE_HOST, CURLE_COULDNT_CONNECT => SendFailure::ConnectionFailed,
                CURLE_SSL_CONNECT_ERROR, CURLE_SSL_PEER_CERTIFICATE, CURLE_SSL_CERTPROBLEM, CURLE_SSL_CIPHER, CURLE_SSL_CACERT_BADFILE => SendFailure::TlsFailed,
                CURLE_OPERATION_TIMEDOUT => SendFailure::TimedOut,
                default => SendFailure::TransferFailed,
            };
        }

        return ['status' => $status, 'location' => $location, 'body' => $body];
    }
}
