<?php
lib('tree-follow');

// When the notes tree follows the open note (discussion 1865). index.php
// hands the result to the browser as-is, so only known ids may come out.

test('a value never set keeps the behaviour of before the setting', function () {
    $default = ['favorites', 'recent', 'links', 'quick_open', 'mobile_landing'];
    assertSame($default, poznoteTreeFollowCases(null));
    assertSame($default, poznoteTreeFollowCases(''));
    assertSame($default, poznoteTreeFollowCases(null, '0'));
});

test('the old Follow the open note switch adds the other case', function () {
    assertSame(['favorites', 'recent', 'links', 'quick_open', 'mobile_landing', 'other'], poznoteTreeFollowCases(null, '1'));
    // Once cases are stored, the old switch is not read any more
    assertSame(['links'], poznoteTreeFollowCases('["links"]', '1'));
});

test('stored cases keep the known ids, in the window order', function () {
    assertSame(['recent', 'other'], poznoteTreeFollowCases('["other","recent","other"]'));
    assertSame(['links'], poznoteTreeFollowCases('["links","evil\" onclick",42]'));
});

test('an emptied list stays empty', function () {
    assertSame([], poznoteTreeFollowCases('[]'));
    assertSame([], poznoteTreeFollowCases('[]', '1'));
});

test('anything that is not a list reads as never set', function () {
    foreach (['links', '{"a":"links"}', '42', '{'] as $value) {
        assertSame(['favorites', 'recent', 'links', 'quick_open', 'mobile_landing'], poznoteTreeFollowCases($value));
    }
});
