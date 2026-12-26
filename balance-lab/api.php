<?php
declare(strict_types=1);

const BALANCE_DB_PATH = __DIR__ . '/data/balance.sqlite';
const BALANCE_LEASE_SECONDS = 90;
const BALANCE_ROLE_KEYS = ['Shield', 'Cavalry', 'Bow', 'Mage', 'DragonRider', 'Troll', 'Priest', 'Infantry'];
const BALANCE_SOURCE_FILES = [
    'constants.js' => __DIR__ . '/../src/constants.js',
    'balance-rules.js' => __DIR__ . '/../src/balance-rules.js',
    'commanders.js' => __DIR__ . '/../src/commanders.js',
    'commander-runtime.js' => __DIR__ . '/../src/commander-runtime.js',
    'commander-ai.js' => __DIR__ . '/../src/commander-ai.js',
    'simulation.js' => __DIR__ . '/../src/simulation.js',
];
const BALANCE_WORKER_MODULES = [
    'constants.js' => __DIR__ . '/../src/constants.js',
    'balance-rules.js' => __DIR__ . '/../src/balance-rules.js',
    'commanders.js' => __DIR__ . '/../src/commanders.js',
    'commander-runtime.js' => __DIR__ . '/../src/commander-runtime.js',
    'commander-ai.js' => __DIR__ . '/../src/commander-ai.js',
    'simulation.js' => __DIR__ . '/../src/simulation.js',
    'simulation/combat.js' => __DIR__ . '/../src/simulation/combat.js',
    'simulation/dragon.js' => __DIR__ . '/../src/simulation/dragon.js',
    'simulation/economy.js' => __DIR__ . '/../src/simulation/economy.js',
    'simulation/projectiles.js' => __DIR__ . '/../src/simulation/projectiles.js',
    'simulation/state.js' => __DIR__ . '/../src/simulation/state.js',
    'simulation/strategies.js' => __DIR__ . '/../src/simulation/strategies.js',
    'simulation/terrain.js' => __DIR__ . '/../src/simulation/terrain.js',
    'simulation/units.js' => __DIR__ . '/../src/simulation/units.js',
    'simulation/weather.js' => __DIR__ . '/../src/simulation/weather.js',
    'commanders/ai-formations.js' => __DIR__ . '/../src/commanders/ai-formations.js',
    'commanders/ai-planner.js' => __DIR__ . '/../src/commanders/ai-planner.js',
    'commanders/ai-profiles-arcane.js' => __DIR__ . '/../src/commanders/ai-profiles-arcane.js',
    'commanders/ai-profiles-martial.js' => __DIR__ . '/../src/commanders/ai-profiles-martial.js',
    'commanders/ai-snapshot.js' => __DIR__ . '/../src/commanders/ai-snapshot.js',
    'commanders/hero-ai.js' => __DIR__ . '/../src/commanders/hero-ai.js',
    'commanders/roster-arcane.js' => __DIR__ . '/../src/commanders/roster-arcane.js',
    'commanders/roster-martial.js' => __DIR__ . '/../src/commanders/roster-martial.js',
    'commanders/runtime-events.js' => __DIR__ . '/../src/commanders/runtime-events.js',
    'commanders/runtime-helpers.js' => __DIR__ . '/../src/commanders/runtime-helpers.js',
    'commanders/runtime-modifiers.js' => __DIR__ . '/../src/commanders/runtime-modifiers.js',
    'commanders/runtime-skills.js' => __DIR__ . '/../src/commanders/runtime-skills.js',
    'commanders/runtime-specs.js' => __DIR__ . '/../src/commanders/runtime-specs.js',
    'commanders/svg.js' => __DIR__ . '/../src/commanders/svg.js',
    'sim-harness.js' => __DIR__ . '/sim-harness.js',
    'rework-config.js' => __DIR__ . '/rework-config.js',
    'balance-worker.js' => __DIR__ . '/balance-worker.js',
];

function bl_open_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dir = dirname(BALANCE_DB_PATH);
    if (!is_dir($dir)) {
        mkdir($dir, 0775, true);
    }

    $pdo = new PDO('sqlite:' . BALANCE_DB_PATH, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_TIMEOUT => 5,
    ]);

    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA synchronous = NORMAL;');
    $pdo->exec('PRAGMA busy_timeout = 5000;');
    $pdo->exec('PRAGMA foreign_keys = ON;');

    $pdo->exec(<<<'SQL'
        CREATE TABLE IF NOT EXISTS runs (
            id TEXT PRIMARY KEY,
            label TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'running',
            config_hash TEXT NOT NULL,
            config_snapshot_json TEXT NOT NULL DEFAULT '{}',
            suites_json TEXT NOT NULL DEFAULT '[]',
            total_tasks INTEGER NOT NULL DEFAULT 0,
            completed_tasks INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            completed_at INTEGER NULL
        );

        CREATE TABLE IF NOT EXISTS tasks (
            run_id TEXT NOT NULL,
            task_index INTEGER NOT NULL,
            suite TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            lease_owner TEXT NULL,
            lease_until INTEGER NOT NULL DEFAULT 0,
            attempts INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (run_id, task_index),
            FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_tasks_claim
            ON tasks (run_id, status, lease_until, task_index);

        CREATE TABLE IF NOT EXISTS matches (
            run_id TEXT NOT NULL,
            task_index INTEGER NOT NULL,
            suite TEXT NOT NULL,
            winner INTEGER NOT NULL,
            duration REAL NOT NULL,
            fever_reached INTEGER NOT NULL,
            left_key TEXT NOT NULL,
            right_key TEXT NOT NULL,
            terrain TEXT NOT NULL,
            result_json TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            PRIMARY KEY (run_id, task_index),
            FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_matches_suite
            ON matches (run_id, suite);
    SQL);

    return $pdo;
}

function bl_compute_meta(): array
{
    $files = [];
    $hashCtx = hash_init('sha256');
    foreach (BALANCE_SOURCE_FILES as $name => $path) {
        if (is_file($path)) {
            $mtime = (int)filemtime($path);
            $size = (int)filesize($path);
            $fileHash = hash_file('sha256', $path);
            hash_update($hashCtx, $name . ':' . $fileHash . "\n");
            $files[$name] = [
                'mtime' => $mtime,
                'size' => $size,
                'sha256' => substr($fileHash, 0, 16),
            ];
        } else {
            hash_update($hashCtx, $name . ":missing\n");
            $files[$name] = ['mtime' => 0, 'size' => 0, 'sha256' => 'missing'];
        }
    }
    $configHash = substr(hash_final($hashCtx), 0, 16);
    return [
        'config_hash' => $configHash,
        'files' => $files,
        'worker_mtime' => is_file(__DIR__ . '/balance-worker.js') ? (int)filemtime(__DIR__ . '/balance-worker.js') : 0,
        'server_time' => time(),
        'php_version' => PHP_VERSION,
        'lease_seconds' => BALANCE_LEASE_SECONDS,
    ];
}

function bl_get_run_progress(PDO $pdo, string $runId): array
{
    $stmt = $pdo->prepare('SELECT * FROM runs WHERE id = ?');
    $stmt->execute([$runId]);
    $run = $stmt->fetch();
    if (!$run) {
        throw new RuntimeException("Run not found: {$runId}");
    }

    $now = time();
    $bySuite = [];
    $q = $pdo->prepare(
        'SELECT suite,
                COUNT(*) AS total,
                SUM(CASE WHEN status = "done" THEN 1 ELSE 0 END) AS done,
                SUM(CASE WHEN status = "leased" AND lease_until >= ? THEN 1 ELSE 0 END) AS leased,
                SUM(CASE WHEN status = "pending" OR (status = "leased" AND lease_until < ?) THEN 1 ELSE 0 END) AS pending
         FROM tasks
         WHERE run_id = ?
         GROUP BY suite'
    );
    $q->execute([$now, $now, $runId]);
    $totalDone = 0;
    $totalAll = 0;
    $totalLeased = 0;
    foreach ($q->fetchAll() as $row) {
        $suite = (string)$row['suite'];
        $t = (int)$row['total'];
        $d = (int)$row['done'];
        $l = (int)$row['leased'];
        $p = (int)$row['pending'];
        $bySuite[$suite] = [
            'total' => $t,
            'done' => $d,
            'leased' => $l,
            'pending' => $p,
        ];
        $totalAll += $t;
        $totalDone += $d;
        $totalLeased += $l;
    }

    return [
        'id' => (string)$run['id'],
        'label' => (string)$run['label'],
        'status' => (string)$run['status'],
        'config_hash' => (string)$run['config_hash'],
        'suites' => json_decode((string)$run['suites_json'], true) ?: [],
        'total_tasks' => $totalAll > 0 ? $totalAll : (int)$run['total_tasks'],
        'completed_tasks' => $totalDone,
        'leased_tasks' => $totalLeased,
        'by_suite' => $bySuite,
        'created_at' => (int)$run['created_at'],
        'updated_at' => (int)$run['updated_at'],
        'completed_at' => $run['completed_at'] !== null ? (int)$run['completed_at'] : null,
    ];
}

function bl_list_runs(PDO $pdo, int $limit = 30): array
{
    $limit = max(1, min(100, $limit));
    $stmt = $pdo->prepare('SELECT id FROM runs ORDER BY created_at DESC LIMIT ?');
    $stmt->bindValue(1, $limit, PDO::PARAM_INT);
    $stmt->execute();
    $runs = [];
    foreach ($stmt->fetchAll() as $row) {
        $runs[] = bl_get_run_progress($pdo, (string)$row['id']);
    }
    return $runs;
}

function bl_resolve_run_id(PDO $pdo, string $runId): string
{
    if ($runId === '' || $runId === 'latest') {
        $row = $pdo->query(
            'SELECT id FROM runs ORDER BY CASE WHEN status = "completed" THEN 0 ELSE 1 END, updated_at DESC LIMIT 1'
        )->fetch();
        if (!$row) {
            throw new RuntimeException('No runs found in database.');
        }
        return (string)$row['id'];
    }
    return $runId;
}

function bl_round(float $v, int $precision = 4): float
{
    if (!is_finite($v)) {
        return 0.0;
    }
    return round($v, $precision);
}

function bl_empty_role_acc(): array
{
    return [
        'recruited' => 0,
        'died' => 0,
        'popCostSum' => 0.0,
        'trainSecSum' => 0.0,
        'damageDealt' => 0.0,
        'damageTaken' => 0.0,
        'overkill' => 0.0,
        'healReceived' => 0.0,
        'healDone' => 0.0,
        'shieldAbsorbed' => 0.0,
        'shieldBlockedCount' => 0,
        'shieldMitigated' => 0.0,
        'lifetimeSum' => 0.0,
        'quickDeaths' => 0,
        'firstDmgTimeSum' => 0.0,
        'firstDmgTimeCount' => 0,
        'zeroDmgDeaths' => 0,
        'outRangePokeDamage' => 0.0,
        'attacksSum' => 0,
        'theoryAttackTimeSum' => 0.0,
        'chargeHits' => 0,
        'headshots' => 0,
        'dragonBreathHits' => 0,
    ];
}

function bl_build_summary(PDO $pdo, string $runId = 'latest'): array
{
    $resolvedId = bl_resolve_run_id($pdo, $runId);
    $progress = bl_get_run_progress($pdo, $resolvedId);

    $stmtRun = $pdo->prepare('SELECT config_snapshot_json FROM runs WHERE id = ?');
    $stmtRun->execute([$resolvedId]);
    $snapshotRaw = (string)($stmtRun->fetchColumn() ?: '{}');
    $configSnapshot = json_decode($snapshotRaw, true) ?: [];

    $roleCount = count(BALANCE_ROLE_KEYS);
    $roleAcc = [];
    for ($r = 0; $r < $roleCount; $r++) {
        $roleAcc[$r] = bl_empty_role_acc();
    }
    $roleDamageMatrix = array_fill(0, $roleCount, array_fill(0, $roleCount, 0.0));
    $roleKillMatrix = array_fill(0, $roleCount, array_fill(0, $roleCount, 0));

    // Suite 1: unit_matrix
    $pureMatrix = []; // left_key => right_key => stats
    $synergyStats = []; // key => stats

    // Suite 2: economy_tempo
    $compStats = []; // key => stats
    $winnerPopRatioSum = array_fill(0, $roleCount, 0.0);
    $loserPopRatioSum = array_fill(0, $roleCount, 0.0);
    $economySamples = 0;

    // Suite 3: sensitivity
    $sensStats = []; // key => stats

    // Suite 4: commander_skills (passive vs full vs baseline)
    $cmdSkillStats = []; // commanderId => { passive: ..., full: ... }

    // Suite 5: commander_rr
    $cmdStats = []; // commanderId => stats
    $cmdH2H = []; // cid => oppId => { games, wins }
    $formationOrderCounts = [];
    $targetedTotals = null;
    $terrainStats = []; // terrain => stats

    // Suite 5: weather_impact
    $weatherStats = []; // weatherId => stats

    // Suite 6: terrain_impact
    $terrainImpactStats = []; // terrain => stats

    $anomalies = [];
    $totalMatches = 0;
    $feverMatches = 0;
    $leftWins = 0;
    $rightWins = 0;
    $draws = 0;

    $bossAcc = [
        'spawnedMatches' => 0,
        'killedMatches' => 0,
        'lifetimeSum' => 0.0,
        'damageTakenSum' => 0.0,
        'damageDealtSum' => 0.0,
        'damageToLeftSum' => 0.0,
        'damageToRightSum' => 0.0,
        'killsDealtSum' => 0,
        'grabsSum' => 0,
        'breathsSum' => 0,
        'durWithBossSum' => 0.0,
        'durWithoutBossSum' => 0.0,
        'withoutBossMatches' => 0,
        'damageByRole' => array_fill(0, $roleCount, 0.0),
    ];

    $stmt = $pdo->prepare(
        'SELECT task_index, suite, winner, duration, fever_reached, left_key, right_key, terrain, result_json
         FROM matches
         WHERE run_id = ?
         ORDER BY task_index ASC'
    );
    $stmt->execute([$resolvedId]);

    while ($row = $stmt->fetch()) {
        $totalMatches++;
        $winner = (int)$row['winner'];
        $duration = (float)$row['duration'];
        $fever = (int)$row['fever_reached'] === 1;
        $suite = (string)$row['suite'];
        $leftKey = (string)$row['left_key'];
        $rightKey = (string)$row['right_key'];
        $terrain = (string)$row['terrain'];
        $taskIndex = (int)$row['task_index'];
        $res = json_decode((string)$row['result_json'], true);
        if (!is_array($res)) {
            continue;
        }

        if ($fever) {
            $feverMatches++;
        }
        $bossData = $res['boss'] ?? null;
        if (is_array($bossData) && !empty($bossData['spawned'])) {
            $bossAcc['spawnedMatches']++;
            if (!empty($bossData['killed'])) {
                $bossAcc['killedMatches']++;
            }
            $bossAcc['lifetimeSum'] += (float)($bossData['lifetime'] ?? 0);
            $bossAcc['damageTakenSum'] += (float)($bossData['damageTaken'] ?? 0);
            $bossAcc['damageDealtSum'] += (float)($bossData['damageDealt'] ?? 0);
            $bossAcc['damageToLeftSum'] += (float)($bossData['damageToLeft'] ?? 0);
            $bossAcc['damageToRightSum'] += (float)($bossData['damageToRight'] ?? 0);
            $bossAcc['killsDealtSum'] += (int)($bossData['killsDealt'] ?? 0);
            $bossAcc['grabsSum'] += (int)($bossData['grabs'] ?? 0);
            $bossAcc['breathsSum'] += (int)($bossData['breaths'] ?? 0);
            $bossAcc['durWithBossSum'] += $duration;
            $bByRole = $bossData['damageByRole'] ?? [];
            for ($r = 0; $r < $roleCount; $r++) {
                $bossAcc['damageByRole'][$r] += (float)($bByRole[$r] ?? 0);
            }
        } else {
            $bossAcc['withoutBossMatches']++;
            $bossAcc['durWithoutBossSum'] += $duration;
        }
        if ($winner === 0) {
            $leftWins++;
        } elseif ($winner === 1) {
            $rightWins++;
        } else {
            $draws++;
        }

        // Accumulate causal role metrics across all matches
        $sides = $res['sides'] ?? [];
        $matchZeroDmgDeaths = 0;
        $matchTotalDeaths = 0;

        for ($side = 0; $side < 2; $side++) {
            $sd = $sides[$side] ?? null;
            if (!is_array($sd)) {
                continue;
            }
            $roles = $sd['roles'] ?? [];
            for ($r = 0; $r < $roleCount; $r++) {
                $rd = $roles[$r] ?? null;
                if (!is_array($rd)) {
                    continue;
                }
                $acc = &$roleAcc[$r];
                $acc['recruited'] += (int)($rd['recruited'] ?? 0);
                $acc['died'] += (int)($rd['died'] ?? 0);
                $acc['popCostSum'] += (float)($rd['popCostSum'] ?? 0);
                $acc['trainSecSum'] += (float)($rd['trainSecSum'] ?? 0);
                $acc['damageDealt'] += (float)($rd['damageDealt'] ?? 0);
                $acc['damageTaken'] += (float)($rd['damageTaken'] ?? 0);
                $acc['overkill'] += (float)($rd['overkill'] ?? 0);
                $acc['healReceived'] += (float)($rd['healReceived'] ?? 0);
                $acc['healDone'] += (float)($rd['healDone'] ?? 0);
                $acc['shieldAbsorbed'] += (float)($rd['shieldAbsorbed'] ?? 0);
                $acc['shieldBlockedCount'] += (int)($rd['shieldBlockedCount'] ?? 0);
                $acc['shieldMitigated'] += (float)($rd['shieldMitigated'] ?? 0);
                $acc['lifetimeSum'] += (float)($rd['lifetimeSum'] ?? 0);
                $acc['quickDeaths'] += (int)($rd['quickDeaths'] ?? 0);
                $acc['firstDmgTimeSum'] += (float)($rd['firstDmgTimeSum'] ?? 0);
                $acc['firstDmgTimeCount'] += (int)($rd['firstDmgTimeCount'] ?? 0);
                $acc['zeroDmgDeaths'] += (int)($rd['zeroDmgDeaths'] ?? 0);
                $acc['outRangePokeDamage'] += (float)($rd['outRangePokeDamage'] ?? 0);
                $acc['attacksSum'] += (int)($rd['attacksSum'] ?? 0);
                $acc['theoryAttackTimeSum'] += (float)($rd['theoryAttackTimeSum'] ?? 0);
                $acc['chargeHits'] += (int)($rd['chargeHits'] ?? 0);
                $acc['headshots'] += (int)($rd['headshots'] ?? 0);
                $acc['dragonBreathHits'] += (int)($rd['dragonBreathHits'] ?? 0);
                $matchZeroDmgDeaths += (int)($rd['zeroDmgDeaths'] ?? 0);
                $matchTotalDeaths += (int)($rd['died'] ?? 0);
                unset($acc);
            }
        }

        // Accumulate 6x6 damage & kill matrices (compatible with 5x5 legacy runs)
        $dmgMat = $res['roleDamageMatrix'] ?? [];
        $killMat = $res['roleKillMatrix'] ?? [];
        for ($a = 0; $a < $roleCount; $a++) {
            for ($b = 0; $b < $roleCount; $b++) {
                $roleDamageMatrix[$a][$b] += (float)($dmgMat[$a][$b] ?? 0);
                $roleKillMatrix[$a][$b] += (int)($killMat[$a][$b] ?? 0);
            }
        }

        $castleHpEnd = $res['castleHpEnd'] ?? [0, 0];
        $castleHpMargin = (float)($castleHpEnd[0] ?? 0) - (float)($castleHpEnd[1] ?? 0);

        // Suite-specific aggregation
        if ($suite === 'unit_matrix') {
            $isPure = in_array($leftKey, BALANCE_ROLE_KEYS, true) && in_array($rightKey, BALANCE_ROLE_KEYS, true);
            if ($isPure) {
                $pureMatrix[$leftKey][$rightKey] ??= ['games' => 0, 'wins' => 0, 'draws' => 0, 'hpMarginSum' => 0.0, 'durSum' => 0.0];
                $pureMatrix[$leftKey][$rightKey]['games']++;
                if ($winner === 0) {
                    $pureMatrix[$leftKey][$rightKey]['wins']++;
                } elseif ($winner === -1) {
                    $pureMatrix[$leftKey][$rightKey]['draws']++;
                }
                $pureMatrix[$leftKey][$rightKey]['hpMarginSum'] += $castleHpMargin;
                $pureMatrix[$leftKey][$rightKey]['durSum'] += $duration;

                if ($leftKey !== $rightKey) {
                    $pureMatrix[$rightKey][$leftKey] ??= ['games' => 0, 'wins' => 0, 'draws' => 0, 'hpMarginSum' => 0.0, 'durSum' => 0.0];
                    $pureMatrix[$rightKey][$leftKey]['games']++;
                    if ($winner === 1) {
                        $pureMatrix[$rightKey][$leftKey]['wins']++;
                    } elseif ($winner === -1) {
                        $pureMatrix[$rightKey][$leftKey]['draws']++;
                    }
                    $pureMatrix[$rightKey][$leftKey]['hpMarginSum'] -= $castleHpMargin;
                    $pureMatrix[$rightKey][$leftKey]['durSum'] += $duration;
                }
            } else {
                foreach ([[$leftKey, 0, $castleHpMargin], [$rightKey, 1, -$castleHpMargin]] as [$k, $s, $margin]) {
                    $synergyStats[$k] ??= ['key' => $k, 'games' => 0, 'wins' => 0, 'draws' => 0, 'hpMarginSum' => 0.0, 'durSum' => 0.0];
                    $synergyStats[$k]['games']++;
                    if ($winner === $s) {
                        $synergyStats[$k]['wins']++;
                    } elseif ($winner === -1) {
                        $synergyStats[$k]['draws']++;
                    }
                    $synergyStats[$k]['hpMarginSum'] += $margin;
                    $synergyStats[$k]['durSum'] += $duration;
                }
            }
        } elseif ($suite === 'economy_tempo') {
            foreach ([[$leftKey, 0, $castleHpMargin], [$rightKey, 1, -$castleHpMargin]] as [$k, $s, $margin]) {
                $sd = $sides[$s] ?? [];
                $econ = $sd['economy'] ?? [];
                $compStats[$k] ??= [
                    'key' => $k, 'games' => 0, 'wins' => 0, 'draws' => 0,
                    'hpMarginSum' => 0.0, 'durSum' => 0.0,
                    'slotUtilSum' => 0.0, 'queueBlockedSecSum' => 0.0, 'popCapWasteSecSum' => 0.0,
                    'popShareSum' => array_fill(0, $roleCount, 0.0),
                ];
                $compStats[$k]['games']++;
                if ($winner === $s) {
                    $compStats[$k]['wins']++;
                } elseif ($winner === -1) {
                    $compStats[$k]['draws']++;
                }
                $compStats[$k]['hpMarginSum'] += $margin;
                $compStats[$k]['durSum'] += $duration;
                $compStats[$k]['slotUtilSum'] += (float)($econ['slotUtilization'] ?? 0);
                $compStats[$k]['queueBlockedSecSum'] += (float)($econ['queueBlockedSec'] ?? 0);
                $compStats[$k]['popCapWasteSecSum'] += (float)($econ['popCapWasteSec'] ?? 0);
                $compStats[$k]['popShareSum'] ??= array_fill(0, $roleCount, 0.0);
                $popShares = $econ['popShare'] ?? [];
                for ($r = 0; $r < $roleCount; $r++) {
                    $compStats[$k]['popShareSum'][$r] += (float)($popShares[$r] ?? 0);
                }
            }
            if ($winner === 0 || $winner === 1) {
                $wShare = $sides[$winner]['economy']['popShare'] ?? [];
                $lShare = $sides[1 - $winner]['economy']['popShare'] ?? [];
                for ($r = 0; $r < $roleCount; $r++) {
                    $winnerPopRatioSum[$r] += (float)($wShare[$r] ?? 0);
                    $loserPopRatioSum[$r] += (float)($lShare[$r] ?? 0);
                }
                $economySamples++;
            }
        } elseif ($suite === 'sensitivity') {
            $probeKey = $leftKey !== 'baseline' ? $leftKey : $rightKey;
            $probeSide = $leftKey !== 'baseline' ? 0 : 1;
            $probeMargin = $probeSide === 0 ? $castleHpMargin : -$castleHpMargin;
            $sensStats[$probeKey] ??= [
                'key' => $probeKey, 'games' => 0, 'wins' => 0, 'draws' => 0,
                'hpMarginSum' => 0.0, 'durSum' => 0.0,
            ];
            $sensStats[$probeKey]['games']++;
            if ($winner === $probeSide) {
                $sensStats[$probeKey]['wins']++;
            } elseif ($winner === -1) {
                $sensStats[$probeKey]['draws']++;
            }
            $sensStats[$probeKey]['hpMarginSum'] += $probeMargin;
            $sensStats[$probeKey]['durSum'] += $duration;
        } elseif ($suite === 'commander_skills') {
            $probeKey = $leftKey !== 'baseline' ? $leftKey : $rightKey;
            $probeSide = $leftKey !== 'baseline' ? 0 : 1;
            $probeMargin = $probeSide === 0 ? $castleHpMargin : -$castleHpMargin;
            $parts = explode(':', $probeKey, 2);
            $cid = $parts[0] ?? '';
            $mode = $parts[1] ?? 'full';
            if ($cid !== '' && ($mode === 'passive' || $mode === 'full')) {
                $cmdSkillStats[$cid] ??= [
                    'id' => $cid,
                    'passive' => ['games' => 0, 'wins' => 0, 'hpMarginSum' => 0.0],
                    'full' => ['games' => 0, 'wins' => 0, 'hpMarginSum' => 0.0, 'castsSum' => 0],
                ];
                $cmdSkillStats[$cid][$mode]['games']++;
                if ($winner === $probeSide) {
                    $cmdSkillStats[$cid][$mode]['wins']++;
                }
                $cmdSkillStats[$cid][$mode]['hpMarginSum'] += $probeMargin;
                if ($mode === 'full') {
                    $casts = $res['skillCasts'][$probeSide] ?? 0;
                    $cmdSkillStats[$cid]['full']['castsSum'] += (int)$casts;
                }
            }
        } elseif ($suite === 'commander_rr' || str_starts_with($suite, 'commander_rr_')) {
            $targeted = $res['targetedMetrics'] ?? null;
            if (is_array($targeted)) {
                $targetedTotals ??= ['shieldBraces' => 0, 'trollSuppressionHits' => 0, 'shieldElementalHits' => 0, 'resources' => []];
                foreach (['shieldBraces', 'trollSuppressionHits', 'shieldElementalHits'] as $key) {
                    $targetedTotals[$key] += (int)($targeted[$key] ?? 0);
                }
                if (is_array($targeted['counterplay'] ?? null)) {
                    $keys = ['huoquMarks', 'huoquVolleyArrows', 'huoquVolleyHits', 'teslaSupportedHits', 'teslaWindows', 'teslaSeparations'];
                    $targetedTotals['counterplay'] ??= array_fill_keys($keys, 0);
                    foreach ($keys as $key) {
                        $targetedTotals['counterplay'][$key] += (int)($targeted['counterplay'][$key] ?? 0);
                    }
                }
            }
            $orderSamples = $res['formationOrders'] ?? [];
            if (!is_array($orderSamples)) $orderSamples = [];
            foreach ([[$leftKey, 0, $castleHpMargin], [$rightKey, 1, -$castleHpMargin]] as [$cid, $s, $margin]) {
                if ($cid === '' || $cid === 'none') {
                    continue;
                }
                if (is_array($targeted['resources'][$s] ?? null)) {
                    $targetedTotals['resources'][$cid] ??= ['games' => 0, 'atStrategyCapSec' => 0.0, 'atPopulationCapSec' => 0.0, 'strategyOverflow' => 0.0];
                    $targetedTotals['resources'][$cid]['games']++;
                    foreach (['atStrategyCapSec', 'atPopulationCapSec', 'strategyOverflow'] as $key) {
                        $targetedTotals['resources'][$cid][$key] += (float)($targeted['resources'][$s][$key] ?? 0);
                    }
                }
                $cmdStats[$cid] ??= [
                    'id' => $cid, 'games' => 0, 'wins' => 0, 'draws' => 0,
                    'leftGames' => 0, 'leftWins' => 0, 'rightGames' => 0, 'rightWins' => 0,
                    'hpMarginSum' => 0.0, 'durSum' => 0.0, 'feverCount' => 0,
                ];
                $cmdStats[$cid]['games']++;
                if ($winner === $s) {
                    $cmdStats[$cid]['wins']++;
                } elseif ($winner === -1) {
                    $cmdStats[$cid]['draws']++;
                }
                if ($s === 0) {
                    $cmdStats[$cid]['leftGames']++;
                    if ($winner === 0) {
                        $cmdStats[$cid]['leftWins']++;
                    }
                } else {
                    $cmdStats[$cid]['rightGames']++;
                    if ($winner === 1) {
                        $cmdStats[$cid]['rightWins']++;
                    }
                }
                $cmdStats[$cid]['hpMarginSum'] += $margin;
                $cmdStats[$cid]['durSum'] += $duration;
                if ($fever) {
                    $cmdStats[$cid]['feverCount']++;
                }
                foreach ($orderSamples as $sample) {
                    $sideOrders = $sample[$s + 1] ?? null;
                    if (!is_array($sideOrders)) continue;
                    foreach ($sideOrders as $role => $order) {
                        if (is_int($role) && $role >= 0 && $role < 5 && is_int($order) && $order >= 0 && $order <= 2) {
                            $formationOrderCounts[$cid][$role] ??= [0, 0, 0];
                            $formationOrderCounts[$cid][$role][$order]++;
                        }
                    }
                }
            }
            if ($leftKey !== '' && $rightKey !== '' && $leftKey !== 'none' && $rightKey !== 'none') {
                $cmdH2H[$leftKey][$rightKey] ??= ['games' => 0, 'wins' => 0];
                $cmdH2H[$leftKey][$rightKey]['games']++;
                if ($winner === 0) $cmdH2H[$leftKey][$rightKey]['wins']++;
                $cmdH2H[$rightKey][$leftKey] ??= ['games' => 0, 'wins' => 0];
                $cmdH2H[$rightKey][$leftKey]['games']++;
                if ($winner === 1) $cmdH2H[$rightKey][$leftKey]['wins']++;
            }

            $terrainStats[$terrain] ??= ['terrain' => $terrain, 'games' => 0, 'leftWins' => 0, 'rightWins' => 0, 'draws' => 0, 'durSum' => 0.0, 'feverCount' => 0];
            $terrainStats[$terrain]['games']++;
            if ($winner === 0) {
                $terrainStats[$terrain]['leftWins']++;
            } elseif ($winner === 1) {
                $terrainStats[$terrain]['rightWins']++;
            } else {
                $terrainStats[$terrain]['draws']++;
            }
            $terrainStats[$terrain]['durSum'] += $duration;
            if ($fever) {
                $terrainStats[$terrain]['feverCount']++;
            }

            // Also aggregate weather & terrain impact directly from Suite 4 (commander_rr)
            $wId = isset($res['weather']) ? (int)$res['weather'] : -1;
            if ($wId >= 0) {
                $weatherStats[$wId] ??= [
                    'weather' => $wId,
                    'games' => 0,
                    'leftWins' => 0,
                    'draws' => 0,
                    'durSum' => 0.0,
                    'feverCount' => 0,
                    'comps' => [],
                ];
                $ws = &$weatherStats[$wId];
                $ws['games']++;
                if ($winner === 0) $ws['leftWins']++;
                elseif ($winner === -1) $ws['draws']++;
                $ws['durSum'] += $duration;
                if ($fever) $ws['feverCount']++;
                foreach ([[$leftKey, 0], [$rightKey, 1]] as [$ck, $cs]) {
                    $ws['comps'][$ck] ??= ['games' => 0, 'wins' => 0];
                    $ws['comps'][$ck]['games']++;
                    if ($winner === $cs) $ws['comps'][$ck]['wins']++;
                }
                unset($ws);
            }

            $terrainImpactStats[$terrain] ??= [
                'terrain' => $terrain,
                'games' => 0,
                'leftWins' => 0,
                'draws' => 0,
                'durSum' => 0.0,
                'feverCount' => 0,
                'comps' => [],
            ];
            $ts = &$terrainImpactStats[$terrain];
            $ts['games']++;
            if ($winner === 0) $ts['leftWins']++;
            elseif ($winner === -1) $ts['draws']++;
            $ts['durSum'] += $duration;
            if ($fever) $ts['feverCount']++;
            foreach ([[$leftKey, 0], [$rightKey, 1]] as [$ck, $cs]) {
                $ts['comps'][$ck] ??= ['games' => 0, 'wins' => 0];
                $ts['comps'][$ck]['games']++;
                if ($winner === $cs) $ts['comps'][$ck]['wins']++;
            }
            unset($ts);
        } elseif ($suite === 'weather_impact') {
            $wId = isset($res['weather']) ? (int)$res['weather'] : -1;
            if ($wId >= 0) {
                $weatherStats[$wId] ??= [
                    'weather' => $wId,
                    'games' => 0,
                    'leftWins' => 0,
                    'draws' => 0,
                    'durSum' => 0.0,
                    'feverCount' => 0,
                    'comps' => [],
                ];
                $ws = &$weatherStats[$wId];
                $ws['games']++;
                if ($winner === 0) $ws['leftWins']++;
                elseif ($winner === -1) $ws['draws']++;
                $ws['durSum'] += $duration;
                if ($fever) $ws['feverCount']++;
                foreach ([[$leftKey, 0], [$rightKey, 1]] as [$ck, $cs]) {
                    $ws['comps'][$ck] ??= ['games' => 0, 'wins' => 0];
                    $ws['comps'][$ck]['games']++;
                    if ($winner === $cs) $ws['comps'][$ck]['wins']++;
                }
                unset($ws);
            }
        } elseif ($suite === 'terrain_impact') {
            $terrainImpactStats[$terrain] ??= [
                'terrain' => $terrain,
                'games' => 0,
                'leftWins' => 0,
                'draws' => 0,
                'durSum' => 0.0,
                'feverCount' => 0,
                'comps' => [],
            ];
            $ts = &$terrainImpactStats[$terrain];
            $ts['games']++;
            if ($winner === 0) $ts['leftWins']++;
            elseif ($winner === -1) $ts['draws']++;
            $ts['durSum'] += $duration;
            if ($fever) $ts['feverCount']++;
            foreach ([[$leftKey, 0], [$rightKey, 1]] as [$ck, $cs]) {
                $ts['comps'][$ck] ??= ['games' => 0, 'wins' => 0];
                $ts['comps'][$ck]['games']++;
                if ($winner === $cs) $ts['comps'][$ck]['wins']++;
            }
            unset($ts);
        }

        // Anomaly collection
        $zeroDeathRatio = $matchTotalDeaths > 0 ? ($matchZeroDmgDeaths / $matchTotalDeaths) : 0.0;
        if ($duration < 28.0 || $duration > 180.0 || $zeroDeathRatio >= 0.65) {
            $reason = $duration < 28.0 ? 'fast_stomp' : ($duration > 180.0 ? 'long_stalemate' : 'high_zero_dmg_death');
            $anomalies[] = [
                'task_index' => $taskIndex,
                'suite' => $suite,
                'left_key' => $leftKey,
                'right_key' => $rightKey,
                'terrain' => $terrain,
                'winner' => $winner,
                'duration' => bl_round($duration, 2),
                'zero_dmg_death_ratio' => bl_round($zeroDeathRatio, 3),
                'reason' => $reason,
            ];
        }
    }

    // Format role causal metrics (5 standard roles + Troll)
    $roleCausal = [];
    for ($r = 0; $r < $roleCount; $r++) {
        $acc = $roleAcc[$r];
        $recruited = max(1, $acc['recruited']);
        $died = max(1, $acc['died']);
        $popSum = max(1.0, $acc['popCostSum']);
        $trainSum = max(1.0, $acc['trainSecSum']);
        $theoryTime = max(0.001, $acc['theoryAttackTimeSum']);
        $roleKey = BALANCE_ROLE_KEYS[$r];

        $roleCausal[$roleKey] = [
            'role' => $r,
            'key' => $roleKey,
            'recruited' => $acc['recruited'],
            'died' => $acc['died'],
            'damageDealt' => bl_round($acc['damageDealt'], 1),
            'damageTaken' => bl_round($acc['damageTaken'], 1),
            'damagePerPop' => bl_round($acc['damageDealt'] / $popSum, 3),
            'damageTakenPerPop' => bl_round($acc['damageTaken'] / $popSum, 3),
            'healDonePerPop' => bl_round($acc['healDone'] / $popSum, 3),
            'damagePerTrainSec' => bl_round($acc['damageDealt'] / $trainSum, 3),
            'avgLifetime' => bl_round($acc['lifetimeSum'] / $died, 2),
            'ehp' => bl_round(($acc['damageTaken'] + $acc['shieldAbsorbed'] + $acc['healReceived']) / $died, 2),
            'quickDeathRate' => bl_round($acc['quickDeaths'] / $died, 4),
            'overkillRatio' => bl_round($acc['overkill'] / max(1.0, $acc['damageTaken'] + $acc['overkill']), 4),
            'avgFirstDamageTime' => $acc['firstDmgTimeCount'] > 0 ? bl_round($acc['firstDmgTimeSum'] / $acc['firstDmgTimeCount'], 2) : null,
            'zeroDamageDeathRate' => bl_round($acc['zeroDmgDeaths'] / $died, 4),
            'outRangePokeDamage' => bl_round($acc['outRangePokeDamage'], 1),
            'avgAttacksPerUnit' => bl_round($acc['attacksSum'] / $died, 2),
            'actualVsTheoryAttackRate' => bl_round($acc['attacksSum'] / $theoryTime, 3),
            'shieldBlockCount' => $acc['shieldBlockedCount'],
            'shieldMitigated' => bl_round($acc['shieldMitigated'], 1),
            'shieldAbsorbed' => bl_round($acc['shieldAbsorbed'], 1),
            'chargeHits' => $acc['chargeHits'],
            'headshots' => $acc['headshots'],
            'healDone' => bl_round($acc['healDone'], 1),
            'dragonBreathHits' => $acc['dragonBreathHits'],
        ];
    }

    // Format Suite 1 matrix (5 standard recruitable roles)
    $pureRoleKeys = array_slice(BALANCE_ROLE_KEYS, 0, 5);
    $pureMatrixOut = [];
    foreach ($pureRoleKeys as $rk) {
        $pureMatrixOut[$rk] = [];
        foreach ($pureRoleKeys as $ck) {
            $cell = $pureMatrix[$rk][$ck] ?? null;
            if (!$cell) {
                $pureMatrixOut[$rk][$ck] = null;
                continue;
            }
            $g = max(1, $cell['games']);
            $pureMatrixOut[$rk][$ck] = [
                'games' => $cell['games'],
                'winRate' => bl_round($cell['wins'] / $g, 4),
                'drawRate' => bl_round($cell['draws'] / $g, 4),
                'avgHpMargin' => bl_round($cell['hpMarginSum'] / $g, 1),
                'avgDuration' => bl_round($cell['durSum'] / $g, 1),
            ];
        }
    }

    $synergyOut = [];
    foreach ($synergyStats as $st) {
        $g = max(1, $st['games']);
        $synergyOut[] = [
            'key' => $st['key'],
            'games' => $st['games'],
            'winRate' => bl_round($st['wins'] / $g, 4),
            'avgHpMargin' => bl_round($st['hpMarginSum'] / $g, 1),
            'avgDuration' => bl_round($st['durSum'] / $g, 1),
        ];
    }
    usort($synergyOut, fn($a, $b) => $b['winRate'] <=> $a['winRate']);

    // Format Suite 2 economy
    $compOut = [];
    foreach ($compStats as $st) {
        $g = max(1, $st['games']);
        $shares = [];
        for ($r = 0; $r < $roleCount; $r++) {
            $shares[BALANCE_ROLE_KEYS[$r]] = bl_round(($st['popShareSum'][$r] ?? 0.0) / $g, 4);
        }
        $compOut[] = [
            'key' => $st['key'],
            'games' => $st['games'],
            'winRate' => bl_round($st['wins'] / $g, 4),
            'avgHpMargin' => bl_round($st['hpMarginSum'] / $g, 1),
            'avgDuration' => bl_round($st['durSum'] / $g, 1),
            'avgSlotUtilization' => bl_round($st['slotUtilSum'] / $g, 4),
            'avgQueueBlockedSec' => bl_round($st['queueBlockedSecSum'] / $g, 2),
            'avgPopCapWasteSec' => bl_round($st['popCapWasteSecSum'] / $g, 2),
            'popShare' => $shares,
        ];
    }
    usort($compOut, fn($a, $b) => $b['winRate'] <=> $a['winRate']);

    $winnerPopShare = [];
    $loserPopShare = [];
    for ($r = 0; $r < $roleCount; $r++) {
        $rk = BALANCE_ROLE_KEYS[$r];
        $winnerPopShare[$rk] = $economySamples > 0 ? bl_round($winnerPopRatioSum[$r] / $economySamples, 4) : 0.0;
        $loserPopShare[$rk] = $economySamples > 0 ? bl_round($loserPopRatioSum[$r] / $economySamples, 4) : 0.0;
    }

    // Format Suite 3 sensitivity
    $sensOut = [];
    foreach ($sensStats as $st) {
        $g = max(1, $st['games']);
        $wr = $st['wins'] / $g;
        $sensOut[] = [
            'key' => $st['key'],
            'games' => $st['games'],
            'winRate' => bl_round($wr, 4),
            'deltaWinRate' => bl_round($wr - 0.5, 4),
            'avgHpMargin' => bl_round($st['hpMarginSum'] / $g, 1),
            'avgDuration' => bl_round($st['durSum'] / $g, 1),
        ];
    }
    usort($sensOut, fn($a, $b) => abs($b['deltaWinRate']) <=> abs($a['deltaWinRate']));

    // Format Suite 4 commanders
    $cmdOut = [];
    foreach ($cmdStats as $st) {
        $g = max(1, $st['games']);
        $lg = max(1, $st['leftGames']);
        $rg = max(1, $st['rightGames']);
        $lwr = $st['leftWins'] / $lg;
        $rwr = $st['rightWins'] / $rg;
        $h2hList = [];
        foreach (($cmdH2H[$st['id']] ?? []) as $oppId => $hst) {
            $hg = max(1, $hst['games']);
            $h2hList[] = ['id' => $oppId, 'games' => $hst['games'], 'winRate' => bl_round($hst['wins'] / $hg, 4)];
        }
        usort($h2hList, fn($a, $b) => $b['winRate'] <=> $a['winRate']);
        $bestM = array_slice($h2hList, 0, 2);
        $worstM = count($h2hList) > 0 ? array_slice(array_reverse($h2hList), 0, 2) : [];
        $spread = (count($bestM) > 0 && count($worstM) > 0) ? bl_round($bestM[0]['winRate'] - $worstM[0]['winRate'], 4) : 0.0;

        $cmdOut[] = [
            'id' => $st['id'],
            'games' => $st['games'],
            'winRate' => bl_round($st['wins'] / $g, 4),
            'drawRate' => bl_round($st['draws'] / $g, 4),
            'leftWinRate' => bl_round($lwr, 4),
            'rightWinRate' => bl_round($rwr, 4),
            'sideBias' => bl_round($lwr - $rwr, 4),
            'avgHpMargin' => bl_round($st['hpMarginSum'] / $g, 1),
            'avgDuration' => bl_round($st['durSum'] / $g, 1),
            'feverRate' => bl_round($st['feverCount'] / $g, 4),
            'bestMatchups' => $bestM,
            'worstMatchups' => $worstM,
            'matchupSpread' => $spread,
        ];
    }
    usort($cmdOut, fn($a, $b) => $b['winRate'] <=> $a['winRate']);

    $terrainOut = [];
    foreach ($terrainStats as $st) {
        $g = max(1, $st['games']);
        $terrainOut[] = [
            'terrain' => $st['terrain'],
            'games' => $st['games'],
            'leftWinRate' => bl_round($st['leftWins'] / $g, 4),
            'rightWinRate' => bl_round($st['rightWins'] / $g, 4),
            'drawRate' => bl_round($st['draws'] / $g, 4),
            'avgDuration' => bl_round($st['durSum'] / $g, 1),
            'feverRate' => bl_round($st['feverCount'] / $g, 4),
        ];
    }

    // Round damage matrix
    $dmgMatOut = [];
    $killMatOut = [];
    for ($a = 0; $a < $roleCount; $a++) {
        $ak = BALANCE_ROLE_KEYS[$a];
        $dmgMatOut[$ak] = [];
        $killMatOut[$ak] = [];
        for ($b = 0; $b < $roleCount; $b++) {
            $bk = BALANCE_ROLE_KEYS[$b];
            $dmgMatOut[$ak][$bk] = bl_round($roleDamageMatrix[$a][$b], 1);
            $killMatOut[$ak][$bk] = $roleKillMatrix[$a][$b];
        }
    }

    usort($anomalies, function ($a, $b) {
        $sa = $a['reason'] === 'fast_stomp' ? (30 - $a['duration']) : ($a['reason'] === 'long_stalemate' ? $a['duration'] : $a['zero_dmg_death_ratio'] * 100);
        $sb = $b['reason'] === 'fast_stomp' ? (30 - $b['duration']) : ($b['reason'] === 'long_stalemate' ? $b['duration'] : $b['zero_dmg_death_ratio'] * 100);
        return $sb <=> $sa;
    });

    $bs = max(1, $bossAcc['spawnedMatches']);
    $bossDmgByRole = [];
    for ($r = 0; $r < $roleCount; $r++) {
        $bossDmgByRole[BALANCE_ROLE_KEYS[$r]] = bl_round($bossAcc['damageByRole'][$r], 1);
    }
    $bossOut = [
        'spawnedMatches' => $bossAcc['spawnedMatches'],
        'killRate' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['killedMatches'] / $bs, 4) : 0.0,
        'avgLifetime' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['lifetimeSum'] / $bs, 2) : 0.0,
        'avgDamageTaken' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['damageTakenSum'] / $bs, 1) : 0.0,
        'avgDamageDealt' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['damageDealtSum'] / $bs, 1) : 0.0,
        'avgDamageToLeft' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['damageToLeftSum'] / $bs, 1) : 0.0,
        'avgDamageToRight' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['damageToRightSum'] / $bs, 1) : 0.0,
        'avgKillsDealt' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['killsDealtSum'] / $bs, 2) : 0.0,
        'avgGrabs' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['grabsSum'] / $bs, 2) : 0.0,
        'avgBreaths' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['breathsSum'] / $bs, 2) : 0.0,
        'avgMatchDurationWithBoss' => $bossAcc['spawnedMatches'] > 0 ? bl_round($bossAcc['durWithBossSum'] / $bs, 1) : 0.0,
        'avgMatchDurationWithoutBoss' => $bossAcc['withoutBossMatches'] > 0 ? bl_round($bossAcc['durWithoutBossSum'] / $bossAcc['withoutBossMatches'], 1) : 0.0,
        'damageByRole' => $bossDmgByRole,
    ];

    $weatherOut = [];
    foreach ($weatherStats as $ws) {
        $g = max(1, $ws['games']);
        $comps = [];
        foreach ($ws['comps'] as $ck => $cst) {
            $cg = max(1, $cst['games']);
            $comps[] = [
                'key' => $ck,
                'games' => $cst['games'],
                'winRate' => bl_round($cst['wins'] / $cg, 4),
            ];
        }
        usort($comps, fn($a, $b) => $b['winRate'] <=> $a['winRate']);
        $weatherOut[] = [
            'weather' => $ws['weather'],
            'games' => $ws['games'],
            'leftWinRate' => bl_round($ws['leftWins'] / $g, 4),
            'drawRate' => bl_round($ws['draws'] / $g, 4),
            'avgDuration' => bl_round($ws['durSum'] / $g, 1),
            'feverRate' => bl_round($ws['feverCount'] / $g, 4),
            'compositions' => $comps,
        ];
    }
    usort($weatherOut, fn($a, $b) => $a['weather'] <=> $b['weather']);

    $terrainImpactOut = [];
    foreach ($terrainImpactStats as $ts) {
        $g = max(1, $ts['games']);
        $comps = [];
        foreach ($ts['comps'] as $ck => $cst) {
            $cg = max(1, $cst['games']);
            $comps[] = [
                'key' => $ck,
                'games' => $cst['games'],
                'winRate' => bl_round($cst['wins'] / $cg, 4),
            ];
        }
        usort($comps, fn($a, $b) => $b['winRate'] <=> $a['winRate']);
        $terrainImpactOut[] = [
            'terrain' => $ts['terrain'],
            'games' => $ts['games'],
            'leftWinRate' => bl_round($ts['leftWins'] / $g, 4),
            'drawRate' => bl_round($ts['draws'] / $g, 4),
            'avgDuration' => bl_round($ts['durSum'] / $g, 1),
            'feverRate' => bl_round($ts['feverCount'] / $g, 4),
            'compositions' => $comps,
        ];
    }

    $cmdSkillOut = [];
    foreach ($cmdSkillStats as $st) {
        $pg = max(1, $st['passive']['games']);
        $fg = max(1, $st['full']['games']);
        $pWr = $st['passive']['wins'] / $pg;
        $fWr = $st['full']['wins'] / $fg;
        $pMargin = $st['passive']['hpMarginSum'] / $pg;
        $fMargin = $st['full']['hpMarginSum'] / $fg;
        $cmdSkillOut[] = [
            'id' => $st['id'],
            'passiveGames' => $st['passive']['games'],
            'passiveWinRate' => bl_round($pWr, 4),
            'passiveHpMargin' => bl_round($pMargin, 1),
            'fullGames' => $st['full']['games'],
            'fullWinRate' => bl_round($fWr, 4),
            'fullHpMargin' => bl_round($fMargin, 1),
            'activeGainWinRate' => bl_round($fWr - $pWr, 4),
            'activeGainHpMargin' => bl_round($fMargin - $pMargin, 1),
            'avgSkillCasts' => bl_round($st['full']['castsSum'] / $fg, 2),
        ];
    }
    usort($cmdSkillOut, fn($a, $b) => $b['fullWinRate'] <=> $a['fullWinRate']);

    return [
        'run' => $progress,
        'config_snapshot' => $configSnapshot,
        'overview' => [
            'totalMatches' => $totalMatches,
            'leftWins' => $leftWins,
            'rightWins' => $rightWins,
            'draws' => $draws,
            'leftWinRate' => $totalMatches > 0 ? bl_round($leftWins / $totalMatches, 4) : 0.0,
            'feverRate' => $totalMatches > 0 ? bl_round($feverMatches / $totalMatches, 4) : 0.0,
        ],
        'role_causal_metrics' => $roleCausal,
        'role_damage_matrix' => $dmgMatOut,
        'role_kill_matrix' => $killMatOut,
        'boss' => $bossOut,
        'unit_matrix' => [
            'pure' => $pureMatrixOut,
            'synergy' => $synergyOut,
        ],
        'economy_tempo' => [
            'compositions' => $compOut,
            'winnerPopShare' => $winnerPopShare,
            'loserPopShare' => $loserPopShare,
            'samples' => $economySamples,
        ],
        'sensitivity' => $sensOut,
        'commander_skills' => $cmdSkillOut,
        'commander_rr' => [
            'commanders' => $cmdOut,
            'terrains' => $terrainOut,
            'formationOrderCounts' => $formationOrderCounts,
            'targetedMetrics' => $targetedTotals,
        ],
        'weather_impact' => $weatherOut,
        'terrain_impact' => $terrainImpactOut,
        'anomalies' => array_slice($anomalies, 0, 12),
    ];
}

function bl_build_diff(PDO $pdo, string $baseId, string $targetId): array
{
    $base = bl_build_summary($pdo, $baseId);
    $target = bl_build_summary($pdo, $targetId);

    $roleDelta = [];
    foreach (BALANCE_ROLE_KEYS as $rk) {
        $b = $base['role_causal_metrics'][$rk] ?? [];
        $t = $target['role_causal_metrics'][$rk] ?? [];
        $roleDelta[$rk] = [
            'damagePerPop' => bl_round((float)($t['damagePerPop'] ?? 0) - (float)($b['damagePerPop'] ?? 0), 3),
            'damagePerTrainSec' => bl_round((float)($t['damagePerTrainSec'] ?? 0) - (float)($b['damagePerTrainSec'] ?? 0), 3),
            'avgLifetime' => bl_round((float)($t['avgLifetime'] ?? 0) - (float)($b['avgLifetime'] ?? 0), 2),
            'ehp' => bl_round((float)($t['ehp'] ?? 0) - (float)($b['ehp'] ?? 0), 2),
            'quickDeathRate' => bl_round((float)($t['quickDeathRate'] ?? 0) - (float)($b['quickDeathRate'] ?? 0), 4),
            'zeroDamageDeathRate' => bl_round((float)($t['zeroDamageDeathRate'] ?? 0) - (float)($b['zeroDamageDeathRate'] ?? 0), 4),
            'actualVsTheoryAttackRate' => bl_round((float)($t['actualVsTheoryAttackRate'] ?? 0) - (float)($b['actualVsTheoryAttackRate'] ?? 0), 3),
        ];
    }

    $baseCmd = [];
    foreach ($base['commander_rr']['commanders'] as $c) {
        $baseCmd[$c['id']] = $c;
    }
    $cmdDelta = [];
    foreach ($target['commander_rr']['commanders'] as $c) {
        $bc = $baseCmd[$c['id']] ?? null;
        $cmdDelta[] = [
            'id' => $c['id'],
            'baseWinRate' => $bc ? $bc['winRate'] : null,
            'targetWinRate' => $c['winRate'],
            'deltaWinRate' => $bc ? bl_round($c['winRate'] - $bc['winRate'], 4) : null,
        ];
    }
    usort($cmdDelta, fn($a, $b) => abs((float)($b['deltaWinRate'] ?? 0)) <=> abs((float)($a['deltaWinRate'] ?? 0)));

    return [
        'base' => $base['run'],
        'target' => $target['run'],
        'role_delta' => $roleDelta,
        'commander_delta' => $cmdDelta,
    ];
}

function bl_json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function bl_read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        throw new InvalidArgumentException('Invalid JSON request body.');
    }
    return $decoded;
}

if (!defined('BALANCE_LAB_CLI')) {
    try {
        $pdo = bl_open_db();
        $action = (string)($_GET['action'] ?? 'meta');

        if ($action === 'meta') {
            bl_json_response(['ok' => true, 'data' => bl_compute_meta()]);
        }

        if ($action === 'mod') {
            $file = (string)($_GET['f'] ?? '');
            if (!isset(BALANCE_WORKER_MODULES[$file]) || !is_file(BALANCE_WORKER_MODULES[$file])) {
                bl_json_response(['ok' => false, 'error' => 'Module not allowed'], 404);
            }
            $currentReal = realpath(BALANCE_WORKER_MODULES[$file]);
            $currentDir = $currentReal !== false ? dirname($currentReal) : dirname(BALANCE_WORKER_MODULES[$file]);
            $byRealPath = [];
            foreach (BALANCE_WORKER_MODULES as $key => $path) {
                $rp = realpath($path);
                if ($rp !== false) {
                    $byRealPath[$rp] = [$key, $path];
                }
            }
            $code = (string)file_get_contents(BALANCE_WORKER_MODULES[$file]);
            $code = preg_replace_callback(
                '/\bfrom\s+([\'"])(\.{1,2}\/[^\'"]+\.js)\1/',
                static function (array $m) use ($currentDir, $byRealPath): string {
                    $target = realpath($currentDir . '/' . $m[2]);
                    if ($target === false || !isset($byRealPath[$target])) {
                        return $m[0];
                    }
                    [$key, $path] = $byRealPath[$target];
                    $mtime = (int)filemtime($path);
                    return "from {$m[1]}./api.php?action=mod&f={$key}&v={$mtime}{$m[1]}";
                },
                $code
            ) ?? $code;
            header('Content-Type: application/javascript; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate');
            echo $code;
            exit;
        }

        if ($action === 'list_runs') {
            $limit = (int)($_GET['limit'] ?? 30);
            bl_json_response(['ok' => true, 'runs' => bl_list_runs($pdo, $limit)]);
        }

        if ($action === 'create_run') {
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                bl_json_response(['ok' => false, 'error' => 'POST required'], 405);
            }
            $body = bl_read_json_body();
            $tasks = $body['tasks'] ?? [];
            if (!is_array($tasks) || count($tasks) === 0) {
                bl_json_response(['ok' => false, 'error' => 'tasks must be a non-empty array'], 400);
            }

            $meta = bl_compute_meta();
            $now = time();
            $requestId = (string)($body['request_id'] ?? '');
            if ($requestId !== '' && !preg_match('/\A[0-9a-f]{32}_[1-9][0-9]?\z/', $requestId)) {
                bl_json_response(['ok' => false, 'error' => 'Invalid request_id'], 400);
            }
            $runId = $requestId === ''
                ? 'run_' . date('Ymd_His', $now) . '_' . substr(bin2hex(random_bytes(3)), 0, 4)
                : 'run_auto_' . $requestId;
            $label = trim((string)($body['label'] ?? ''));
            $suites = is_array($body['suites'] ?? null) ? array_values($body['suites']) : [];
            $configSnapshot = is_array($body['configSnapshot'] ?? null) ? $body['configSnapshot'] : [];

            $pdo->beginTransaction();
            try {
                $stmtRun = $pdo->prepare(
                    'INSERT INTO runs (id, label, status, config_hash, config_snapshot_json, suites_json, total_tasks, completed_tasks, created_at, updated_at)
                     VALUES (?, ?, "running", ?, ?, ?, ?, 0, ?, ?)'
                    . ($requestId !== '' ? ' ON CONFLICT(id) DO NOTHING' : '')
                );
                $stmtRun->execute([
                    $runId,
                    $label,
                    $meta['config_hash'],
                    json_encode($configSnapshot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    json_encode($suites, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    count($tasks),
                    $now,
                    $now,
                ]);

                $stmtTask = $pdo->prepare(
                    'INSERT INTO tasks (run_id, task_index, suite, payload_json, status, lease_owner, lease_until, attempts)
                     VALUES (?, ?, ?, ?, "pending", NULL, 0, 0)'
                );
                if ($stmtRun->rowCount() > 0) {
                    foreach ($tasks as $idx => $task) {
                        $taskIndex = isset($task['task_index']) ? (int)$task['task_index'] : (int)$idx;
                        $suite = (string)($task['suite'] ?? 'unknown');
                        $stmtTask->execute([
                            $runId,
                            $taskIndex,
                            $suite,
                            json_encode($task, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        ]);
                    }
                }

                $pdo->commit();
            } catch (Throwable $e) {
                $pdo->rollBack();
                throw $e;
            }

            $run = bl_get_run_progress($pdo, $runId);
            bl_json_response([
                'ok' => true,
                'run_id' => $runId,
                'config_hash' => $run['config_hash'],
                'run' => $run,
            ]);
        }

        if ($action === 'claim') {
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                bl_json_response(['ok' => false, 'error' => 'POST required'], 405);
            }
            $body = bl_read_json_body();
            $runId = trim((string)($body['run_id'] ?? ''));
            $clientId = trim((string)($body['client_id'] ?? 'anon'));
            $batchSize = max(1, min(24, (int)($body['batch_size'] ?? 8)));
            if ($runId === '') {
                bl_json_response(['ok' => false, 'error' => 'run_id required'], 400);
            }

            $now = time();
            $leaseUntil = $now + BALANCE_LEASE_SECONDS;
            $claimed = [];

            $pdo->exec('BEGIN IMMEDIATE');
            try {
                // Reclaim expired leases automatically so dropped clients never stall a run.
                $reclaim = $pdo->prepare(
                    'UPDATE tasks
                     SET status = "pending", lease_owner = NULL, lease_until = 0
                     WHERE run_id = ? AND status = "leased" AND lease_until < ?'
                );
                $reclaim->execute([$runId, $now]);

                $select = $pdo->prepare(
                    'SELECT task_index, suite, payload_json
                     FROM tasks
                     WHERE run_id = ? AND status = "pending"
                     ORDER BY task_index ASC
                     LIMIT ?'
                );
                $select->bindValue(1, $runId, PDO::PARAM_STR);
                $select->bindValue(2, $batchSize, PDO::PARAM_INT);
                $select->execute();
                $rows = $select->fetchAll();

                $update = $pdo->prepare(
                    'UPDATE tasks
                     SET status = "leased", lease_owner = ?, lease_until = ?, attempts = attempts + 1
                     WHERE run_id = ? AND task_index = ?'
                );
                foreach ($rows as $row) {
                    $update->execute([$clientId, $leaseUntil, $runId, (int)$row['task_index']]);
                    $payload = json_decode((string)$row['payload_json'], true) ?: [];
                    $payload['task_index'] = (int)$row['task_index'];
                    $payload['suite'] = (string)$row['suite'];
                    $claimed[] = $payload;
                }

                $pdo->exec('COMMIT');
            } catch (Throwable $e) {
                $pdo->exec('ROLLBACK');
                throw $e;
            }

            bl_json_response([
                'ok' => true,
                'tasks' => $claimed,
                'lease_until' => $leaseUntil,
                'run' => bl_get_run_progress($pdo, $runId),
            ]);
        }

        if ($action === 'submit') {
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                bl_json_response(['ok' => false, 'error' => 'POST required'], 405);
            }
            $body = bl_read_json_body();
            $runId = trim((string)($body['run_id'] ?? ''));
            $results = $body['results'] ?? [];
            if ($runId === '' || !is_array($results)) {
                bl_json_response(['ok' => false, 'error' => 'run_id and results[] required'], 400);
            }

            $now = time();
            $accepted = 0;

            $pdo->exec('BEGIN IMMEDIATE');
            try {
                $insertMatch = $pdo->prepare(
                    'INSERT OR IGNORE INTO matches
                     (run_id, task_index, suite, winner, duration, fever_reached, left_key, right_key, terrain, result_json, created_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $markDone = $pdo->prepare(
                    'UPDATE tasks SET status = "done", lease_owner = NULL, lease_until = 0 WHERE run_id = ? AND task_index = ?'
                );

                foreach ($results as $item) {
                    if (!is_array($item) || !isset($item['task_index'])) {
                        continue;
                    }
                    $taskIndex = (int)$item['task_index'];
                    $suite = (string)($item['suite'] ?? 'unknown');
                    $winner = (int)($item['winner'] ?? -1);
                    $duration = (float)($item['duration'] ?? 0);
                    $fever = !empty($item['fever_reached']) ? 1 : 0;
                    $leftKey = (string)($item['left_key'] ?? '');
                    $rightKey = (string)($item['right_key'] ?? '');
                    $terrain = (string)($item['terrain'] ?? '');
                    $resultJson = json_encode($item['result'] ?? [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

                    $insertMatch->execute([
                        $runId, $taskIndex, $suite, $winner, $duration, $fever,
                        $leftKey, $rightKey, $terrain, $resultJson, $now,
                    ]);
                    $accepted += $insertMatch->rowCount();
                    $markDone->execute([$runId, $taskIndex]);
                }

                $countStmt = $pdo->prepare('SELECT COUNT(*) FROM tasks WHERE run_id = ? AND status = "done"');
                $countStmt->execute([$runId]);
                $doneCount = (int)$countStmt->fetchColumn();

                $totalStmt = $pdo->prepare('SELECT total_tasks FROM runs WHERE id = ?');
                $totalStmt->execute([$runId]);
                $totalCount = (int)$totalStmt->fetchColumn();

                if ($totalCount > 0 && $doneCount >= $totalCount) {
                    $upd = $pdo->prepare('UPDATE runs SET completed_tasks = ?, status = "completed", updated_at = ?, completed_at = ? WHERE id = ?');
                    $upd->execute([$doneCount, $now, $now, $runId]);
                } else {
                    $upd = $pdo->prepare('UPDATE runs SET completed_tasks = ?, updated_at = ? WHERE id = ?');
                    $upd->execute([$doneCount, $now, $runId]);
                }

                $pdo->exec('COMMIT');
            } catch (Throwable $e) {
                $pdo->exec('ROLLBACK');
                throw $e;
            }

            bl_json_response([
                'ok' => true,
                'accepted' => $accepted,
                'run' => bl_get_run_progress($pdo, $runId),
            ]);
        }

        if ($action === 'set_status') {
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                bl_json_response(['ok' => false, 'error' => 'POST required'], 405);
            }
            $body = bl_read_json_body();
            $runId = trim((string)($body['run_id'] ?? ''));
            $status = (string)($body['status'] ?? '');
            if (!in_array($status, ['running', 'paused'], true)) {
                bl_json_response(['ok' => false, 'error' => 'Invalid status'], 400);
            }
            $upd = $pdo->prepare('UPDATE runs SET status = ?, updated_at = ? WHERE id = ? AND status != "completed"');
            $upd->execute([$status, time(), $runId]);
            bl_json_response(['ok' => true, 'run' => bl_get_run_progress($pdo, $runId)]);
        }

        if ($action === 'delete_run') {
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
                bl_json_response(['ok' => false, 'error' => 'POST required'], 405);
            }
            $body = bl_read_json_body();
            $runId = trim((string)($body['run_id'] ?? ''));
            $del = $pdo->prepare('DELETE FROM runs WHERE id = ?');
            $del->execute([$runId]);
            bl_json_response(['ok' => true, 'deleted' => $del->rowCount()]);
        }

        if ($action === 'summary') {
            $runId = (string)($_GET['run_id'] ?? 'latest');
            bl_json_response(['ok' => true, 'summary' => bl_build_summary($pdo, $runId)]);
        }

        if ($action === 'diff') {
            $base = (string)($_GET['base'] ?? '');
            $target = (string)($_GET['target'] ?? 'latest');
            if ($base === '') {
                bl_json_response(['ok' => false, 'error' => 'base run_id required'], 400);
            }
            bl_json_response(['ok' => true, 'diff' => bl_build_diff($pdo, $base, $target)]);
        }

        if ($action === 'matches') {
            $runId = bl_resolve_run_id($pdo, (string)($_GET['run_id'] ?? 'latest'));
            $suite = trim((string)($_GET['suite'] ?? ''));
            $key = trim((string)($_GET['key'] ?? ''));
            $limit = max(1, min(200, (int)($_GET['limit'] ?? 50)));
            $offset = max(0, (int)($_GET['offset'] ?? 0));

            $where = ['run_id = ?'];
            $params = [$runId];
            if ($suite !== '') {
                if ($suite === 'commander_rr') {
                    $where[] = '(suite = ? OR suite LIKE ?)';
                    $params[] = 'commander_rr';
                    $params[] = 'commander_rr_%';
                } else {
                    $where[] = 'suite = ?';
                    $params[] = $suite;
                }
            }
            if ($key !== '') {
                $where[] = '(left_key = ? OR right_key = ?)';
                $params[] = $key;
                $params[] = $key;
            }
            $sql = 'SELECT task_index, suite, winner, duration, fever_reached, left_key, right_key, terrain, result_json
                    FROM matches WHERE ' . implode(' AND ', $where) . ' ORDER BY task_index ASC LIMIT ? OFFSET ?';
            $stmt = $pdo->prepare($sql);
            $pIdx = 1;
            foreach ($params as $p) {
                $stmt->bindValue($pIdx++, $p);
            }
            $stmt->bindValue($pIdx++, $limit, PDO::PARAM_INT);
            $stmt->bindValue($pIdx++, $offset, PDO::PARAM_INT);
            $stmt->execute();

            $items = [];
            foreach ($stmt->fetchAll() as $row) {
                $row['result'] = json_decode((string)$row['result_json'], true);
                unset($row['result_json']);
                $items[] = $row;
            }
            bl_json_response(['ok' => true, 'run_id' => $runId, 'matches' => $items]);
        }

        bl_json_response(['ok' => false, 'error' => "Unknown action: {$action}"], 400);
    } catch (Throwable $e) {
        bl_json_response(['ok' => false, 'error' => $e->getMessage()], 500);
    }
}
