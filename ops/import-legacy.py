#!/usr/bin/env python3
"""One-time import from the LOM MySQL and anniversary SQLite databases."""
import argparse
import json
import sqlite3
import subprocess

MAIN = {
    "User": "id username password avatar last_login_region email gold_coins is_admin "
            "last_checkin_date checkin_streak created_at updated_at",
    "ForumPost": "id userId title content attachments region createdAt updatedAt",
    "ForumReply": "id postId userId content attachments region createdAt",
    "Article": "id title content attachments region createdAt updatedAt userId",
    "Like": "id userId entityType entityId createdAt",
    "Notification": "id userId type content entityType entityId isRead createdAt",
}
ANNIVERSARY = {
    "users": ("AnniversaryParticipant",
              "id username nickname password is_admin need_reset_pwd score enable",
              "id username nickname legacyPassword legacyAdmin legacyNeedsReset score enable"),
    "announcements": ("AnniversaryAnnouncement", "id content created_at", "id content created_at"),
    "activities": ("AnniversaryActivity", "id name image start_time end_time description",
                   "id name image start_time end_time description"),
    "milestones": ("AnniversaryMilestone", "id target rewards position", "id target rewards position"),
    "prizes": ("AnniversaryPrize", "id user_id score_change created_at",
               "id participantId score_change created_at"),
}
JSON_FIELDS = {"last_login_region", "attachments", "rewards"}
APPROVED_TARGETS = {"lom-postgres", "lom-postgres-rehearsal"}


def mysql(query):
    command = [
        "docker", "exec", "-i", "lom-mysql", "sh", "-c",
        'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mysql --default-character-set=utf8mb4 '
        '--protocol=socket -uroot --batch --raw --skip-column-names lom',
    ]
    result = subprocess.run(command, input=query.encode(), stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        raise RuntimeError("MySQL export failed; check source container and schema")
    return result.stdout.decode().splitlines()


def export_main():
    names = set(mysql("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='lom';"))
    if names != set(MAIN) | {"_prisma_migrations"}:
        raise RuntimeError("Unexpected MySQL tables; review the import mapping")
    queries = ["SET SESSION time_zone = '+00:00';", "START TRANSACTION WITH CONSISTENT SNAPSHOT;"]
    for table, schema in MAIN.items():
        fields = ", ".join(
            ("CAST(CAST(" + column + " AS CHAR) AS CHAR CHARACTER SET utf8mb4)")
            if column in JSON_FIELDS else chr(96) + column + chr(96)
            for column in schema.split()
        )
        name = chr(96) + table + chr(96)
        queries.append("SELECT '" + table + "';")
        queries.append("SELECT JSON_ARRAY(" + fields + ") FROM " + name + " ORDER BY id;")
    queries.append(
        "SELECT 'sequences'; SELECT JSON_ARRAY(TABLE_NAME,AUTO_INCREMENT) FROM information_schema.TABLES "
        "WHERE TABLE_SCHEMA='lom' AND AUTO_INCREMENT IS NOT NULL; COMMIT;"
    )
    rows = {}
    for line in mysql("\n".join(queries)):
        if line in MAIN or line == "sequences":
            current = rows.setdefault(line, [])
        else:
            current.append(json.loads(line))
    next_id = dict(rows.pop("sequences"))
    return [(name, fields, rows[name], next_id.get(name, 1)) for name, fields in MAIN.items()]


def export_anniversary(path):
    source = sqlite3.connect("file:" + path + "?mode=ro", uri=True)
    with source:
        source.execute("BEGIN")
        tables = {row[0] for row in source.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        )}
        if tables != set(ANNIVERSARY):
            raise RuntimeError("Unexpected anniversary SQLite tables; review the import mapping")
        last_ids = dict(source.execute("SELECT name,seq FROM sqlite_sequence"))
        exports = []
        for table, (target, fields, destination) in ANNIVERSARY.items():
            columns = fields.replace(" ", ",")
            rows = [list(row) for row in source.execute("SELECT " + columns + " FROM " + table + " ORDER BY id")]
            if table == "users":
                for row in rows:
                    row[4:8] = [value if value is not None else 0 for value in row[4:8]]
            exports.append((target, destination, rows, last_ids.get(table, 0) + 1))
        return exports


def copy_value(value):
    if value is None:
        return r"\N"
    return (str(value).replace("\\", "\\\\").replace("\t", r"\t")
            .replace("\r", r"\r").replace("\n", r"\n"))


def quoted(identifier):
    return '"' + identifier + '"'


def build_import(exports):
    yield "BEGIN;"
    yield 'LOCK TABLE ' + ', '.join(quoted(table) for table, _, _, _ in exports) + ' IN ACCESS EXCLUSIVE MODE;'
    for table, fields, rows, next_id in exports:
        relation = quoted(table)
        columns = ", ".join(quoted(column) for column in fields.split())
        yield "DO $$ BEGIN IF EXISTS (SELECT FROM " + relation + ") THEN RAISE EXCEPTION 'Import target not empty'; END IF; END $$;"
        yield "CREATE TEMP TABLE import_rows AS SELECT " + columns + " FROM " + relation + " WITH NO DATA;"
        yield "COPY import_rows FROM STDIN;"
        for row in rows:
            yield "\t".join(copy_value(value) for value in row)
        yield r"\."
        yield "INSERT INTO " + relation + " (" + columns + ") SELECT * FROM import_rows ORDER BY id;"
        yield (
            "DO $$ BEGIN IF EXISTS ((SELECT " + columns + " FROM " + relation +
            " EXCEPT ALL SELECT * FROM import_rows) UNION ALL (SELECT * FROM import_rows EXCEPT ALL SELECT " +
            columns + " FROM " + relation + ")) THEN RAISE EXCEPTION 'Imported contents differ'; END IF; END $$;"
        )
        # ALTER SEQUENCE RESTART rolls back with the transaction if a later table fails.
        following = max([int(next_id), 1] + [int(row[0]) + 1 for row in rows])
        yield "ALTER SEQUENCE " + quoted(table + "_id_seq") + " RESTART WITH " + str(following) + ";"
        yield "DROP TABLE import_rows;"
    yield "COMMIT;"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", choices=sorted(APPROVED_TARGETS), required=True)
    parser.add_argument("--source", default="/root/minecraft/anniversary/data/database.db")
    args = parser.parse_args()
    exports = export_main() + export_anniversary(args.source)
    if args.target == "lom-postgres":
        for name in ("lom-app", "lom-10th-anniversary"):
            running = subprocess.check_output(["docker", "inspect", "-f", "{{.State.Running}}", name])
            if running.strip() != b"false":
                raise RuntimeError("Stop the legacy writers before importing into production")
    sql = "\n".join(build_import(exports)) + "\n"
    result = subprocess.run(
        ["docker", "exec", "-i", args.target, "sh", "-c",
         'exec psql -Xq -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'],
        input=sql.encode("utf-8"), stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    if result.returncode:
        # Never print COPY error context, which may contain account or private post contents.
        codes = [line.split(":")[0] for line in result.stderr.decode(errors="replace").splitlines()
                 if line.startswith(("ERROR:", "FATAL:"))]
        raise RuntimeError("PostgreSQL import failed and rolled back ({})".format(", ".join(codes)))
    for table, _, rows, _ in exports:
        print("{}: {} rows verified".format(table, len(rows)))


if __name__ == "__main__":
    main()
