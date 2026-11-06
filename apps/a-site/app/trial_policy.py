"""Fixed anonymous trial deadlines, measured by server time."""

SECONDS = 14 * 24 * 60 * 60


def initialize(db):
    if 'trial_started_at' not in {row['name'] for row in db.execute('PRAGMA table_info(users)')}:
        db.execute('ALTER TABLE users ADD COLUMN trial_started_at INTEGER')
    # Only legacy trials lack a start timestamp. Never reset a deadline on restart.
    legacy = db.execute("SELECT id,COALESCE(CAST(strftime('%s',created_at) AS INTEGER),expires_at-3600) AS started "
                        "FROM users WHERE kind='guest' AND trial_started_at IS NULL").fetchall()
    for row in legacy:
        deadline = row['started'] + SECONDS
        db.execute('UPDATE users SET trial_started_at=?,expires_at=? WHERE id=?',
                   (row['started'], deadline, row['id']))
        db.execute('UPDATE sessions SET expires_at=? WHERE user_id=?', (deadline, row['id']))
