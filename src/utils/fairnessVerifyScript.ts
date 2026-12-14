import type {
  FairnessRollPublicView,
  PublicFairnessCertificate,
  PublicFairnessPoolResponse,
} from '../api/fairness.api';
import { DRAND_QUICKNET_CHAIN_INFO, isV2Roll } from './provablyFairVerifier';

function pyStr(value: string): string {
  return JSON.stringify(value);
}

function buildPoolRows(
  cert: PublicFairnessCertificate,
  poolData: PublicFairnessPoolResponse | null,
): { rowsText: string; truncated: boolean } {
  if (poolData && !poolData.truncated && poolData.entries.length > 0) {
    const rowsText = poolData.entries
      .map((entry) => `    [${pyStr(entry.twitchUserId)}, ${pyStr(entry.username)}, ${entry.entryWeight}],`)
      .join('\n');
    return { rowsText, truncated: false };
  }

  if (poolData?.truncated || cert.totalParticipants > 15000) {
    return { rowsText: '', truncated: true };
  }

  // Fallback only when poolData is empty (e.g. 0 participants)
  return { rowsText: '', truncated: false };
}

function buildV2Script(
  cert: PublicFairnessCertificate,
  won: FairnessRollPublicView,
  poolData: PublicFairnessPoolResponse | null,
): string {
  const drand = won.drand!;
  const chainHash = drand.chainHash || DRAND_QUICKNET_CHAIN_INFO.hash;
  const channelName = cert.channel.displayName || cert.channel.login;
  const { rowsText, truncated } = buildPoolRows(cert, poolData);

  return `#!/usr/bin/env python3
"""
Независимая проверка честности розыгрыша (Provably Fair)
Алгоритм: DRAND-HMAC-SHA256-V2 (drand quicknet + HMAC-SHA256 rejection sampling)
Зависимости: только стандартная библиотека Python 3.8+ (без pip install)
"""

import base64
import datetime
import hashlib
import hmac
import json
import math
import re
import sys
import urllib.request

# ─── Данные сертификата ───────────────────────────────────────────────────────
DRAW_ID = ${pyStr(cert.giveawayId)}
CHANNEL = ${pyStr(channelName)}
ROLL_INDEX = ${won.rollIndex}
ALGORITHM = ${pyStr(won.algorithm || 'DRAND-HMAC-SHA256-V2')}

SERVER_SEED_HASH = ${pyStr(cert.fairness.serverSeedHash)}
SERVER_SEED = ${pyStr(cert.fairness.serverSeed ?? '')}

DRAND_CHAIN_HASH = ${pyStr(chainHash)}
DRAND_ROUND = ${drand.round}
DRAND_RANDOMNESS = ${pyStr(drand.randomness)}
DRAND_SIGNATURE = ${pyStr(drand.signature)}
DRAND_GENESIS = ${DRAND_QUICKNET_CHAIN_INFO.genesis_time}
DRAND_PERIOD = ${DRAND_QUICKNET_CHAIN_INFO.period}

# Фиксация броска до выхода раунда: строка и метка времени RFC 3161 на sha256(строки)
COMMIT_PAYLOAD = ${pyStr(won.commit?.payload ?? '')}
COMMIT_STAMP_B64 = ${pyStr(won.commit?.stampToken ?? '')}
COMMIT_TSA = ${pyStr(won.commit?.tsa ?? '')}

PARTICIPANTS_HASH = ${pyStr(won.participantsHash)}
TOTAL_TICKETS = ${won.totalTickets}
WINNING_TICKET = ${won.winningTicket}
WINNER_USERNAME = ${pyStr(won.winnerUsername)}
WINNER_TWITCH_ID = ${pyStr(won.winnerTwitchUserId)}
POOL_TRUNCATED = ${truncated ? 'True' : 'False'}

DRAND_MIRRORS = [
    "https://api.drand.sh",
    "https://api2.drand.sh",
    "https://api3.drand.sh",
    "https://drand.cloudflare.com",
]

# Полный пул участников для броска #${won.rollIndex} в каноничном порядке:
# [twitch_user_id, username, weight]
PARTICIPANTS = [
${rowsText}
]

TWO_POW_52 = 1 << 52


class Audit:
    def __init__(self) -> None:
        self.passed = 0
        self.failed = 0
        self.warned = 0

    def ok(self, message: str) -> None:
        self.passed += 1
        print(f"  [OK]   {message}")

    def fail(self, message: str) -> None:
        self.failed += 1
        print(f"  [FAIL] {message}")

    def warn(self, message: str) -> None:
        self.warned += 1
        print(f"  [WARN] {message}")


def fetch_drand_round(chain_hash: str, round_num: int):
    last_error = None
    for base in DRAND_MIRRORS:
        url = f"{base}/{chain_hash}/public/{round_num}"
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "ProvablyFairVerifier/2.0",
                "Accept": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return json.loads(resp.read().decode("utf-8")), base
        except Exception as err:
            last_error = err
    return None, last_error


def compute_ticket_v2(
    draw_id,
    participants_hash,
    roll_index,
    drand_round,
    drand_randomness,
    server_seed,
    total_tickets,
):
    payload = f"{draw_id}:{participants_hash}:{roll_index}:{drand_round}:{drand_randomness}"
    limit = (TWO_POW_52 // total_tickets) * total_tickets
    attempt = 0
    while True:
        msg = payload if attempt == 0 else f"{payload}:{attempt}"
        digest = hmac.new(
            server_seed.encode("utf-8"),
            msg.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        for idx in range(4):
            chunk = int(digest[idx * 13 : (idx + 1) * 13], 16)
            if chunk < limit:
                return (chunk % total_tickets) + 1, digest, attempt
        attempt += 1


def main() -> int:
    audit = Audit()
    print(f"Проверка розыгрыша {DRAW_ID} (@{CHANNEL}, бросок #{ROLL_INDEX})")
    print(f"Алгоритм: {ALGORITHM}")

    # 1. Commit / Reveal серверного сида
    print("\\n1. Проверка commit серверного сида (SHA-256)")
    if not SERVER_SEED:
        audit.fail("Серверный сид ещё не раскрыт (розыгрыш не завершён)")
    else:
        computed_commit = hashlib.sha256(SERVER_SEED.encode("utf-8")).hexdigest()
        if computed_commit == SERVER_SEED_HASH.lower():
            audit.ok("sha256(SERVER_SEED) совпадает с SERVER_SEED_HASH")
        else:
            audit.fail(f"Несовпадение commit: получено {computed_commit[:16]}…, ожидалось {SERVER_SEED_HASH[:16]}…")

    # 2. Независимая сверка маяка случайности drand quicknet
    print(f"\\n2. Проверка маяка случайности drand quicknet (раунд #{DRAND_ROUND})")
    beacon, meta = fetch_drand_round(DRAND_CHAIN_HASH, DRAND_ROUND)
    if beacon is None:
        audit.warn(f"Нет доступа к сети drand ({meta}). Проверьте вручную:")
        print(f"         https://api.drand.sh/{DRAND_CHAIN_HASH}/public/{DRAND_ROUND}")
    else:
        round_ok = int(beacon.get("round", -1)) == DRAND_ROUND
        rand_ok = str(beacon.get("randomness", "")).lower() == DRAND_RANDOMNESS.lower()
        sig_ok = str(beacon.get("signature", "")).lower() == DRAND_SIGNATURE.lower()
        if round_ok and rand_ok and sig_ok:
            audit.ok(f"round, randomness и BLS-подпись совпали с {meta}")
        else:
            audit.fail("Данные раунда drand НЕ совпадают с официальным ответом сети drand")

    # 2б. Пул и номер раунда зафиксированы до того, как раунд вышел
    print("\\n2б. Фиксация броска до выхода раунда drand (метка времени RFC 3161)")
    # Новый формат: строка без раунда, раунд выводится из метки; старый — раунд вписан в строку
    round_from_stamp = COMMIT_PAYLOAD.count(":") == 2
    expected_commit = (
        f"{DRAW_ID}:{PARTICIPANTS_HASH}:{ROLL_INDEX}"
        if round_from_stamp
        else f"{DRAW_ID}:{PARTICIPANTS_HASH}:{ROLL_INDEX}:{DRAND_ROUND}"
    )
    round_time = DRAND_GENESIS + (DRAND_ROUND - 1) * DRAND_PERIOD
    if not COMMIT_PAYLOAD:
        audit.warn("Фиксация для этого броска не записана")
    elif COMMIT_PAYLOAD != expected_commit:
        audit.fail("Строка фиксации не совпадает с данными броска")
    elif not COMMIT_STAMP_B64:
        audit.warn("Служба меток времени не ответила — момент фиксации не подтверждён")
    else:
        stamp = base64.b64decode(COMMIT_STAMP_B64)
        digest = hashlib.sha256(COMMIT_PAYLOAD.encode("utf-8")).digest()
        found = re.search(rb"(20\\d{12})(?:\\.\\d+)?Z", stamp)
        if digest not in stamp:
            audit.fail("Метка времени поставлена на другие данные")
        elif not found:
            audit.fail("В метке времени нет даты")
        else:
            gen = datetime.datetime.strptime(found.group(1).decode(), "%Y%m%d%H%M%S").replace(
                tzinfo=datetime.timezone.utc
            )
            lead = round_time - (gen.timestamp() + 1)
            rule_round = math.ceil((gen.timestamp() + 1 - DRAND_GENESIS) / DRAND_PERIOD) + 1
            if round_from_stamp:
                if rule_round == DRAND_ROUND:
                    audit.ok(f"Раунд #{DRAND_ROUND} выбран по метке {COMMIT_TSA or 'TSA'}: первый после неё")
                else:
                    audit.fail(f"По метке положен раунд #{rule_round}, а взят #{DRAND_ROUND}")
            elif lead >= 0:
                audit.ok(f"Метка {COMMIT_TSA or 'TSA'} поставлена за {lead:.0f} с до выхода раунда #{DRAND_ROUND}")
            else:
                audit.warn("Метка поставлена позже выхода раунда — фиксацию не подтверждает")
            with open("commit.tsr", "wb") as f:
                f.write(stamp)
            with open("commit.txt", "wb") as f:
                f.write(COMMIT_PAYLOAD.encode("utf-8"))
            print("         подпись службы меток: openssl ts -verify -data commit.txt -in commit.tsr -CAfile <корневые сертификаты>")

    # 3. Пересчёт выигрышного билета по формуле DRAND-HMAC-SHA256-V2
    print("\\n3. Пересчёт формулы DRAND-HMAC-SHA256-V2 (52-bit rejection sampling)")
    if not SERVER_SEED:
        audit.fail("Невозможно пересчитать формулу без раскрытого сида")
    elif TOTAL_TICKETS <= 0:
        audit.fail(f"Некорректное число билетов: {TOTAL_TICKETS}")
    else:
        ticket, digest, attempt = compute_ticket_v2(
            DRAW_ID,
            PARTICIPANTS_HASH,
            ROLL_INDEX,
            DRAND_ROUND,
            DRAND_RANDOMNESS,
            SERVER_SEED,
            TOTAL_TICKETS,
        )
        if ticket == WINNING_TICKET:
            audit.ok(f"Выигрышный билет совпал: #{ticket} из {TOTAL_TICKETS} (итерация {attempt}, hmac={digest[:16]}…)")
        else:
            audit.fail(f"Получился билет #{ticket}, а в сертификате записан #{WINNING_TICKET}")

    # 4. Целостность списка участников и владелец билета
    print("\\n4. Проверка списка участников и владельца билета")
    if POOL_TRUNCATED:
        audit.warn("Пул содержит более 15 000 записей и не встроен в скрипт целиком")
    elif not PARTICIPANTS:
        audit.fail("Список участников пуст")
    else:
        tickets_sum = sum(weight for _uid, _name, weight in PARTICIPANTS)
        if tickets_sum == TOTAL_TICKETS:
            audit.ok(f"Сумма билетов совпала: {tickets_sum} ({len(PARTICIPANTS)} участников)")
        else:
            audit.fail(f"Сумма билетов в списке ({tickets_sum}) != TOTAL_TICKETS ({TOTAL_TICKETS})")

        canonical = "|".join(f"{uid}:{weight}" for uid, _name, weight in PARTICIPANTS)
        pool_hash = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        if pool_hash == PARTICIPANTS_HASH.lower():
            audit.ok("SHA-256 каноничного списка участников совпадает с PARTICIPANTS_HASH")
        else:
            audit.fail(f"Хэш списка НЕ совпадает: получено {pool_hash[:16]}…, ожидалось {PARTICIPANTS_HASH[:16]}…")

        cursor = 1
        owner = None
        for uid, name, weight in PARTICIPANTS:
            if cursor <= WINNING_TICKET <= cursor + weight - 1:
                owner = (uid, name, cursor, cursor + weight - 1)
                break
            cursor += weight

        if owner is None:
            audit.fail(f"Билет #{WINNING_TICKET} не найден в диапазоне участников")
        else:
            owner_uid, owner_name, t_from, t_to = owner
            id_match = owner_uid == WINNER_TWITCH_ID
            name_match = owner_name.lower() == WINNER_USERNAME.lower()
            if id_match and name_match:
                audit.ok(f"Владелец билета #{WINNING_TICKET} (#{t_from}–#{t_to}): @{owner_name} (ID {owner_uid})")
            else:
                audit.fail(
                    f"Владелец билета по пулу: @{owner_name} (ID {owner_uid}), "
                    f"а объявлен @{WINNER_USERNAME} (ID {WINNER_TWITCH_ID})"
                )

    print("\\n" + "─" * 60)
    if audit.failed == 0 and audit.warned == 0:
        print(f"ИТОГ: ПРОЙДЕНО ({audit.passed} проверок) ✓")
        return 0
    if audit.failed == 0:
        print(f"ИТОГ: ПРОЙДЕНО С ПРЕДУПРЕЖДЕНИЯМИ (OK: {audit.passed}, WARN: {audit.warned})")
        return 0
    print(f"ИТОГ: ЕСТЬ РАСХОЖДЕНИЯ (OK: {audit.passed}, FAIL: {audit.failed}, WARN: {audit.warned}) ✗")
    return 1


if __name__ == "__main__":
    sys.exit(main())
`;
}

function buildV1Script(
  cert: PublicFairnessCertificate,
  won: FairnessRollPublicView | null,
  poolData: PublicFairnessPoolResponse | null,
): string {
  const channelName = cert.channel.displayName || cert.channel.login;
  const { rowsText, truncated } = buildPoolRows(cert, poolData);
  const randomJson = won?.randomOrg ? JSON.stringify(won.randomOrg.random) : '';

  return `#!/usr/bin/env python3
"""
Независимая проверка честности розыгрыша (архивный формат V1)
Зависимости: только стандартная библиотека Python 3.8+ (без pip install)
"""

import hashlib
import hmac
import json
import sys

# ─── Данные сертификата ───────────────────────────────────────────────────────
DRAW_ID = ${pyStr(cert.giveawayId)}
CHANNEL = ${pyStr(channelName)}
ROLL_INDEX = ${won?.rollIndex ?? 1}
SOURCE = ${pyStr(won?.randomOrg ? 'randomorg' : 'local')}

SERVER_SEED_HASH = ${pyStr(cert.fairness.serverSeedHash)}
SERVER_SEED = ${pyStr(cert.fairness.serverSeed ?? '')}
RANDOM_ORG_JSON = ${pyStr(randomJson)}

PARTICIPANTS_HASH = ${pyStr(won?.participantsHash ?? cert.fairness.participantsHash ?? '')}
TOTAL_TICKETS = ${won?.totalTickets ?? cert.totalTickets}
WINNING_TICKET = ${won?.winningTicket ?? 0}
WINNER_USERNAME = ${pyStr(won?.winnerUsername ?? '')}
WINNER_TWITCH_ID = ${pyStr(won?.winnerTwitchUserId ?? '')}
POOL_TRUNCATED = ${truncated ? 'True' : 'False'}

# Полный пул участников для броска #${won?.rollIndex ?? 1} в каноничном порядке:
# [twitch_user_id, username, weight]
PARTICIPANTS = [
${rowsText}
]


class Audit:
    def __init__(self) -> None:
        self.passed = 0
        self.failed = 0
        self.warned = 0

    def ok(self, message: str) -> None:
        self.passed += 1
        print(f"  [OK]   {message}")

    def fail(self, message: str) -> None:
        self.failed += 1
        print(f"  [FAIL] {message}")

    def warn(self, message: str) -> None:
        self.warned += 1
        print(f"  [WARN] {message}")


def main() -> int:
    audit = Audit()
    print(f"Проверка розыгрыша {DRAW_ID} (@{CHANNEL}, бросок #{ROLL_INDEX}, архивный формат V1)")

    print("\\n1. Проверка commit серверного сида (SHA-256)")
    if not SERVER_SEED:
        audit.fail("Серверный сид ещё не раскрыт")
    else:
        computed_commit = hashlib.sha256(SERVER_SEED.encode("utf-8")).hexdigest()
        if computed_commit == SERVER_SEED_HASH.lower():
            audit.ok("sha256(SERVER_SEED) совпадает с SERVER_SEED_HASH")
        else:
            audit.fail("sha256(SERVER_SEED) НЕ совпадает с SERVER_SEED_HASH")

    print("\\n2. Проверка выигрышного билета")
    if SOURCE == "randomorg" and RANDOM_ORG_JSON:
        ro = json.loads(RANDOM_ORG_JSON)
        user_data = ro.get("userData") or {}
        numbers = ro.get("data") or []
        if numbers and int(numbers[0]) == WINNING_TICKET:
            audit.ok(f"Число RANDOM.ORG совпадает с билетом #{WINNING_TICKET}")
        else:
            audit.fail("Число RANDOM.ORG отличается от записанного билета")
        if user_data.get("commit") and user_data.get("draw_id"):
            if (
                str(user_data.get("commit", "")).lower() == SERVER_SEED_HASH.lower()
                and str(user_data.get("draw_id")) == DRAW_ID
            ):
                audit.ok("userData RANDOM.ORG привязаны к этому розыгрышу")
            else:
                audit.fail("userData RANDOM.ORG не совпадают с розыгрышем")
        else:
            audit.fail("Ответ RANDOM.ORG не содержит привязки userData к розыгрышу")
    elif SERVER_SEED and TOTAL_TICKETS > 0:
        payload = f"{DRAW_ID}:{PARTICIPANTS_HASH}:{ROLL_INDEX}"
        digest = hmac.new(SERVER_SEED.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()
        computed = (int(digest[:13], 16) % TOTAL_TICKETS) + 1
        if computed == WINNING_TICKET:
            audit.ok(f"Билет HMAC-SHA256-V1 совпал: #{computed} из {TOTAL_TICKETS}")
        else:
            audit.fail(f"Получился билет #{computed}, а записан #{WINNING_TICKET}")
    else:
        audit.fail("Недостаточно данных для пересчёта билета")

    print("\\n3. Проверка списка участников и владельца билета")
    if POOL_TRUNCATED:
        audit.warn("Пул содержит более 15 000 записей и не встроен в скрипт целиком")
    elif not PARTICIPANTS:
        audit.fail("Список участников пуст")
    else:
        canonical = "|".join(f"{uid}:{weight}" for uid, _name, weight in PARTICIPANTS)
        pool_hash = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        if PARTICIPANTS_HASH and pool_hash == PARTICIPANTS_HASH.lower():
            audit.ok(f"Хэш списка из {len(PARTICIPANTS)} участников совпадает с PARTICIPANTS_HASH")
        else:
            audit.fail("Хэш списка участников НЕ совпадает с PARTICIPANTS_HASH")

        cursor = 1
        owner = None
        for uid, name, weight in PARTICIPANTS:
            if cursor <= WINNING_TICKET <= cursor + weight - 1:
                owner = (uid, name)
                break
            cursor += weight
        if owner and owner[0] == WINNER_TWITCH_ID and owner[1].lower() == WINNER_USERNAME.lower():
            audit.ok(f"Владелец билета #{WINNING_TICKET}: @{owner[1]} (ID {owner[0]})")
        else:
            audit.fail("Владелец билета не совпадает с объявленным победителем")

    print("\\n" + "─" * 60)
    if audit.failed == 0 and audit.warned == 0:
        print(f"ИТОГ: ПРОЙДЕНО ({audit.passed} проверок) ✓")
        return 0
    if audit.failed == 0:
        print(f"ИТОГ: ПРОЙДЕНО С ПРЕДУПРЕЖДЕНИЯМИ (OK: {audit.passed}, WARN: {audit.warned})")
        return 0
    print(f"ИТОГ: ЕСТЬ РАСХОЖДЕНИЯ (OK: {audit.passed}, FAIL: {audit.failed}, WARN: {audit.warned}) ✗")
    return 1


if __name__ == "__main__":
    sys.exit(main())
`;
}

export function buildFairnessVerifyScript(
  cert: PublicFairnessCertificate,
  won: FairnessRollPublicView | null,
  poolData: PublicFairnessPoolResponse | null,
): string {
  if (won && isV2Roll(won) && won.drand) {
    return buildV2Script(cert, won, poolData);
  }
  return buildV1Script(cert, won, poolData);
}
