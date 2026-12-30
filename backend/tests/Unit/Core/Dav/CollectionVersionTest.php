<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Dav;

use Kcms\Core\Dav\PublicApi\DavItem;
use Kcms\Core\Dav\PublicApi\DavServer;
use Kcms\Core\Http\PublicApi\Request;
use PHPUnit\Framework\TestCase;

/**
 * The versions of a collection and its items (ADR 046).
 *
 * @internal
 *
 * @coversNothing
 */
final class CollectionVersionTest extends TestCase
{
    public function testTheSameItemsHaveTheSameVersionInAnyOrder(): void
    {
        $anna = new DavItem('m-1', 'Anna');
        $ben = new DavItem('m-2', 'Ben');

        self::assertSame(self::version([$anna, $ben]), self::version([$ben, $anna]));
        self::assertSame(self::version([]), self::version([]));
    }

    public function testTheVersionHashesTheSortedIdsAndEntityTags(): void
    {
        $anna = '"'.hash('sha256', 'Anna').'"';
        $ben = '"'.hash('sha256', 'Ben').'"';

        self::assertSame($anna, new DavItem('m-1', 'Anna')->etag);
        self::assertSame(hash('sha256', "m-1 {$anna}\nm-2 {$ben}"), self::version([new DavItem('m-2', 'Ben'), new DavItem('m-1', 'Anna')]));
        self::assertSame(hash('sha256', ''), self::version([]));
    }

    public function testAChangedItemChangesItsEntityTagAndTheVersion(): void
    {
        $before = new DavItem('m-1', 'Anna');
        $after = new DavItem('m-1', 'Anna 0170 1');
        $ben = new DavItem('m-2', 'Ben');

        self::assertNotSame($before->etag, $after->etag);
        self::assertSame($ben->etag, new DavItem('m-2', 'Ben')->etag);
        self::assertNotSame(self::version([$before, $ben]), self::version([$after, $ben]));
    }

    public function testAddingAndRemovingAnItemChangesTheVersion(): void
    {
        $versions = [
            self::version([]),
            self::version([new DavItem('m-1', 'Anna')]),
            self::version([new DavItem('m-1', 'Anna'), new DavItem('m-2', 'Anna')]),
        ];

        self::assertSame($versions, array_values(array_unique($versions)));
    }

    public function testAnUnknownItemIsNotFound(): void
    {
        $server = new DavServer(null, [new FakeAddressBook([new DavItem('m-1', 'Anna')])]);

        self::assertSame(404, $server->respond(new Request('GET', '/dav/books/members/m-2.vcf'))->status);
    }

    /**
     * The getctag a device reads.
     *
     * @param list<DavItem> $items
     */
    private static function version(array $items): string
    {
        $response = new DavServer(null, [new FakeAddressBook($items)])->respond(new Request(
            'PROPFIND',
            '/dav/books/members/',
            ['depth' => '0'],
            '<propfind xmlns="DAV:"><prop><getctag xmlns="http://calendarserver.org/ns/"/></prop></propfind>',
        ));
        self::assertSame(1, preg_match('#<cs:getctag>([0-9a-f]{64})</cs:getctag>#', $response->body, $matches), $response->body);

        return $matches[1];
    }
}
