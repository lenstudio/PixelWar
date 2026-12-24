<?php
declare(strict_types=1);

define('BALANCE_LAB_CLI', true);
require_once __DIR__ . '/api.php';

$cmd = $argv[1] ?? 'summary';
$arg1 = $argv[2] ?? 'latest';
$arg2 = $argv[3] ?? 'latest';

try {
    $pdo = bl_open_db();
    if ($cmd === 'list') {
        $runs = bl_list_runs($pdo, 30);
        echo json_encode(['ok' => true, 'runs' => $runs], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL;
        exit(0);
    }
    if ($cmd === 'summary') {
        $summary = bl_build_summary($pdo, $arg1);
        echo json_encode(['ok' => true, 'summary' => $summary], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL;
        exit(0);
    }
    if ($cmd === 'diff') {
        if ($arg1 === 'latest' || $arg1 === '') {
            fwrite(STDERR, "Usage: php balance-lab/export_for_agent.php diff <base_run_id> <target_run_id|latest>\n");
            exit(1);
        }
        $diff = bl_build_diff($pdo, $arg1, $arg2);
        echo json_encode(['ok' => true, 'diff' => $diff], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL;
        exit(0);
    }

    fwrite(STDERR, "Usage: php balance-lab/export_for_agent.php [list|summary [latest|<run_id>]|diff <base_id> <target_id>]\n");
    exit(1);
} catch (Throwable $e) {
    fwrite(STDERR, json_encode(['ok' => false, 'error' => $e->getMessage()], JSON_UNESCAPED_UNICODE) . PHP_EOL);
    exit(1);
}
