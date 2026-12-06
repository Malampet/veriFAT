"""Shared dialogue processing and a durable, ordered queue for the GoWA test adapter."""
import hashlib
import json
import sqlite3
from dataclasses import asdict, replace
from datetime import date

from .dialogue import Decision, Offer, Session, advance
from .intake import Turn
from .llm.router import (
    handle_detail_followup,
    handle_learning_command,
    is_layer1_fallback,
    route_with_llm,
)
from .sources import respond
from .verifat import _assert_clean_wa_layout, find_pii_violations


_SCOPE_FIELDS = ("company_id", "device_key", "chat_key", "actor_key")
_PRIVATE = "Mohon ulangi pertanyaannya tanpa data pribadi."
_UNSAFE = "Balasan belum dapat ditampilkan. Ketik menu untuk memilih topik lain."
_QUOTE = "Kutipan itu tidak sesuai dengan sesi ini. Ketik menu untuk memulai permintaan."


def event_key(identifier):
    return hashlib.sha256(identifier.encode()).hexdigest()


def scope_key(profile):
    return event_key(json.dumps([profile[k] for k in _SCOPE_FIELDS]))


def route_key(route):
    return event_key(json.dumps(route))


def _scope(profile, route_digest):
    return event_key("gowa:" + scope_key(profile) + ":" + route_digest)


def _access(entities):
    # Order is significant when the operator replies with a unit number.
    return event_key(json.dumps(list(entities.items())))


def _begin(db):
    db.execute("PRAGMA secure_delete=ON")
    db.execute("BEGIN IMMEDIATE")


def initialize(db):
    with db:
        _begin(db)
        db.execute("""CREATE TABLE IF NOT EXISTS sessions (
            scope TEXT PRIMARY KEY, state TEXT NOT NULL, access TEXT)""")
        db.execute("""CREATE TABLE IF NOT EXISTS turns (
            scope TEXT NOT NULL, event_key TEXT NOT NULL, entity TEXT NOT NULL,
            topic TEXT, period TEXT, PRIMARY KEY(scope,event_key))""")
        if "access" not in {r[1] for r in db.execute("PRAGMA table_info(sessions)")}:
            db.execute("ALTER TABLE sessions ADD COLUMN access TEXT")
            for table in ("sessions", "turns"):
                old = db.execute(f"SELECT DISTINCT scope FROM {table}").fetchall()
                for (scope,) in old:
                    db.execute(f"UPDATE {table} SET scope=? WHERE scope=?", (event_key(scope), scope))
        columns = {row[1] for row in db.execute("PRAGMA table_info(turns)")}
        for name in ("topic", "period"):
            if name not in columns:
                db.execute(f"ALTER TABLE turns ADD COLUMN {name} TEXT")
        db.execute("""CREATE TABLE IF NOT EXISTS outbox (
            id INTEGER PRIMARY KEY, scope TEXT NOT NULL, access TEXT NOT NULL,
            delivery_key TEXT UNIQUE NOT NULL, today TEXT NOT NULL, body TEXT, quoted TEXT,
            status TEXT NOT NULL CHECK(status IN ('QUEUED','PENDING','SENT','REVOKED')),
            proposed_state TEXT, outbound_key TEXT)""")
        db.execute("CREATE INDEX IF NOT EXISTS outbox_status ON outbox(status,id)")
        db.execute("""CREATE UNIQUE INDEX IF NOT EXISTS one_pending_per_scope
                      ON outbox(scope) WHERE status='PENDING'""")


def _restore(state):
    saved = json.loads(state)
    if "offer_id" in saved:
        saved["prompt_id"] = saved.pop("offer_id")
    if saved.get("offer"):
        saved["offer"] = Offer(**saved["offer"])
    return Session(**saved)


def _private(text):
    return "@" in text or bool(find_pii_violations(text))


def _needs_current_reply(state):
    return bool(state.offer or state.waiting or state.scenario or state.pending_rule)


def _prepare(
    db,
    scope,
    turn,
    quoted,
    today,
    catalog,
    board,
    *,
    llm_client=None,
    narrator=None,
    learning_store=None,
    mistake_logger=None,
):
    state = db.execute("SELECT state,access FROM sessions WHERE scope=?", (scope,)).fetchone()
    session = _restore(state[0]) if state else Session()
    if state and state[1] and state[1] != _access(turn.entities):
        session = Session()
    if session.entity and session.entity not in turn.entities:
        session = Session(pdf=session.pdf)
    ref = None
    if quoted:
        row = db.execute("SELECT entity,topic,period FROM turns WHERE scope=? AND event_key=?",
                         (scope, quoted)).fetchone()
        ref = tuple(row) if row is not None else None
    routed = None
    if not turn.body or _private(turn.body):
        decision = Decision(replace(session, offer=None, prompt_id=""), _PRIVATE)
    elif quoted and (ref != (session.entity, session.topic, session.period)
                     or _needs_current_reply(session) and session.prompt_id != quoted):
        reset = Session(pdf=session.pdf) if session.waiting or session.scenario else replace(session, offer=None, prompt_id="")
        decision = Decision(reset, _QUOTE)
    else:
        learned_cmd = handle_learning_command(turn, session, learning_store)
        if learned_cmd is not None:
            routed = learned_cmd
            decision = Decision(session, "")
        else:
            detail_cmd = handle_detail_followup(turn, session, catalog)
            if detail_cmd is not None:
                routed = detail_cmd
                decision = Decision(session, "")
            else:
                decision = advance(turn, session, today=today)
                if llm_client is not None and is_layer1_fallback(turn.body, session, decision):
                    routed = route_with_llm(
                        turn,
                        session,
                        today,
                        catalog,
                        llm_client,
                        narrator=narrator,
                        learning_store=learning_store,
                        mistake_logger=mistake_logger,
                    )
    if routed is not None:
        next_state, reply = routed
    else:
        reply = decision.text
        next_state = decision.session
        if decision.query:
            response = respond(decision.query, catalog=catalog, board_delivery_enabled=board)
            reply = response.text
            next_state = replace(next_state, last_context=None)
            if response.offer:
                next_state = replace(next_state, offer=response.offer)
    next_state = replace(next_state, prompt_id="")
    try:
        _assert_clean_wa_layout(reply, "percakapan bot")
        if "@" in reply or _private(json.dumps(asdict(next_state), ensure_ascii=False)):
            raise ValueError("Data pribadi dalam sesi.")
    except ValueError:
        next_state = Session(pdf=session.pdf)
        reply = _UNSAFE
        _assert_clean_wa_layout(reply, "pesan pengganti")
    return next_state, reply


def _save(db, scope, access, state, key):
    if _needs_current_reply(state):
        state = replace(state, prompt_id=key)
    db.execute("INSERT INTO turns (scope,event_key,entity,topic,period) VALUES (?, ?, ?, ?, ?)",
               (scope, key, state.entity, state.topic, state.period))
    db.execute("INSERT OR REPLACE INTO sessions (scope,state,access) VALUES (?, ?, ?)",
               (scope, json.dumps(asdict(state)), access))


def transact(
    db,
    turn,
    today,
    catalog,
    board,
    *,
    llm_client=None,
    narrator=None,
    learning_store=None,
    mistake_logger=None,
):
    """Commit one local turn. The fixture's incoming ID doubles as its synthetic response ID."""
    scope, key = scope_key(vars(turn)), event_key(turn.event_id)
    quoted = event_key(turn.reply_to) if turn.reply_to else None
    with db:
        _begin(db)
        if db.execute("SELECT 1 FROM turns WHERE scope=? AND event_key=?", (scope, key)).fetchone():
            return None
        state, text = _prepare(
            db,
            scope,
            turn,
            quoted,
            today,
            catalog,
            board,
            llm_client=llm_client,
            narrator=narrator,
            learning_store=learning_store,
            mistake_logger=mistake_logger,
        )
        _save(db, scope, _access(turn.entities), state, key)
    return text


def enqueue(db, turn, today, *, route_key):
    """Atomically record the inbound event and its work item before returning an acknowledgement."""
    scope = _scope(vars(turn), route_key)
    delivery_key = event_key(scope + event_key(turn.event_id))
    with db:
        _begin(db)
        cur = db.execute("""INSERT INTO outbox(scope,access,delivery_key,today,body,quoted,status)
            VALUES(?,?,?,?,?,?,'QUEUED') ON CONFLICT(delivery_key) DO NOTHING""",
            (scope, _access(turn.entities), delivery_key, today.isoformat(),
             None if _private(turn.body) else turn.body,
             event_key(turn.reply_to) if turn.reply_to else None))
    return cur.rowcount == 1


def _authorized(directory, job):
    if callable(directory):
        directory = directory()
    for route, profile in directory.items():
        if (_scope(profile, route_key(route)) == job["scope"] and profile["entities"]
                and _access(profile["entities"]) == job["access"]):
            return route, profile
    return None


def _jobs(db, sql, args=()):
    cur = db.cursor()
    cur.row_factory = sqlite3.Row
    return cur.execute(sql, args)


def _revoke(db, job):
    db.execute("""UPDATE outbox SET status='REVOKED',body=NULL,quoted=NULL,proposed_state=NULL
                  WHERE id=?""", (job["id"],))
    db.execute("DELETE FROM sessions WHERE scope=?", (job["scope"],))
    db.execute("DELETE FROM turns WHERE scope=?", (job["scope"],))
    return "REVOKED"


def _confirm(db, delivery_key, confirmed_id):
    if not isinstance(confirmed_id, str) or not confirmed_id.strip() or len(confirmed_id) > 256:
        return False
    key = event_key(confirmed_id)
    with db:
        _begin(db)
        job = _jobs(db, "SELECT * FROM outbox WHERE delivery_key=? AND status='PENDING'",
                    (delivery_key,)).fetchone()
        if not job:
            return False
        if db.execute("SELECT 1 FROM turns WHERE scope=? AND event_key=?", (job["scope"], key)).fetchone():
            return False
        _save(db, job["scope"], job["access"], _restore(job["proposed_state"]), key)
        db.execute("UPDATE outbox SET status='SENT', proposed_state=NULL, outbound_key=? WHERE id=?",
                   (key, job["id"]))
    return True


def deliver_next(
    db,
    *,
    directory,
    catalog,
    send,
    board=False,
    llm_client=None,
    narrator=None,
    learning_store=None,
    mistake_logger=None,
):
    """Pass a directory loader to refresh access after preparation, before committing to send."""
    with db:
        _begin(db)
        job = _jobs(db, """SELECT q.* FROM outbox q WHERE q.status='QUEUED' AND NOT EXISTS (
            SELECT 1 FROM outbox p WHERE p.scope=q.scope AND p.status='PENDING')
            ORDER BY q.id LIMIT 1""").fetchone()
        if job is None:
            return None
        auth = _authorized(directory, job)
        if not auth:
            return _revoke(db, job)
        route, profile = auth
        key = job["delivery_key"]
        turn = Turn(**profile, event_id=key, timestamp="", body=job["body"] or "", reply_to=None)
        try:
            state, text = _prepare(
                db,
                job["scope"],
                turn,
                job["quoted"],
                date.fromisoformat(job["today"]),
                catalog,
                board,
                llm_client=llm_client,
                narrator=narrator,
                learning_store=learning_store,
                mistake_logger=mistake_logger,
            )
        except (ValueError, TypeError, LookupError, ArithmeticError, AttributeError, FileNotFoundError):
            state, text = Session(), _UNSAFE
            _assert_clean_wa_layout(text, "pesan pengganti")
        if not _authorized(directory, job):
            return _revoke(db, job)
        db.execute("""UPDATE outbox SET status='PENDING',proposed_state=?,body=NULL,quoted=NULL
                      WHERE id=?""", (json.dumps(asdict(state)), job["id"]))

    # PENDING must be committed before handing the message to the transport.
    try:
        confirmed_id = send(route, text, key)
    except Exception:
        return "PENDING"
    return "SENT" if _confirm(db, key, confirmed_id) else "PENDING"


def reconcile_pending(db, *, directory, lookup):
    """Finalize only receipts that lookup(route, delivery_key) confirms. Never call send here."""
    pending = _jobs(db, "SELECT * FROM outbox WHERE status='PENDING' ORDER BY id").fetchall()
    count = 0
    for job in pending:
        if auth := _authorized(directory, job):
            key = job["delivery_key"]
            confirmed_id = lookup(auth[0], key)
            count += _confirm(db, key, confirmed_id)
    return count
