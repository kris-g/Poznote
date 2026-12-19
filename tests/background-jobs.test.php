<?php
require_once dirname(__DIR__) . '/src/background_jobs.php';

// Cancelling an export kills its worker, found by its arguments: matching the
// wrong process would kill something else.

test('only the worker of this very job is recognised', function () {
    $job = str_repeat('a1', 16);
    $other = str_repeat('b2', 16);
    $runner = "php\0/var/www/html/src/workers/job-runner.php\0" . "1\0";

    assertTrue(poznoteJobCmdlineIsRunner($runner . $job . "\0", $job));
    assertTrue(poznoteJobCmdlineIsRunner("nohup\0" . $runner . $job . "\0", $job));
    assertFalse(poznoteJobCmdlineIsRunner($runner . $other . "\0", $job), 'another job');
    assertFalse(poznoteJobCmdlineIsRunner("sh\0-c\0nohup php job-runner.php 1 $job\0", $job), 'a shell quoting the command');
    assertFalse(poznoteJobCmdlineIsRunner("cat\0$job\0", $job), 'another program');
    assertFalse(poznoteJobCmdlineIsRunner('', $job), 'a kernel thread');
    assertFalse(poznoteJobCmdlineIsRunner("php\0job-runner.php\0", ''), 'no job id');
});

test('stopping a job kills its worker and no other', function () {
    if (!is_dir('/proc/self') || !function_exists('posix_kill')) {
        return;
    }
    $dir = sys_get_temp_dir() . '/poznote_job_test_' . bin2hex(random_bytes(6));
    mkdir($dir);
    file_put_contents($dir . '/job-runner.php', '<?php sleep(30);');
    $job = bin2hex(random_bytes(16));
    $other = bin2hex(random_bytes(16));
    try {
        foreach ([$job, $other] as $id) {
            exec(sprintf('nohup %s %s 1 %s > /dev/null 2>&1 &', escapeshellarg(PHP_BINARY), escapeshellarg($dir . '/job-runner.php'), $id));
        }
        for ($i = 0; $i < 50 && (poznoteJobRunnerPids($job) === [] || poznoteJobRunnerPids($other) === []); $i++) {
            usleep(20000);
        }
        assertSame(1, count(poznoteJobRunnerPids($job)), 'worker running');
        assertTrue(poznoteJobStopRunner($job));
        assertSame([], poznoteJobRunnerPids($job));
        assertSame(1, count(poznoteJobRunnerPids($other)), 'the other job is untouched');
    } finally {
        poznoteJobStopRunner($other);
        unlink($dir . '/job-runner.php');
        rmdir($dir);
    }
});
